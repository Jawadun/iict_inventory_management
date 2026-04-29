import { requestsRepository } from './requests.repository';
import { transactionManager } from '../../shared/services/transactionManager';
import { auditWriter } from '../../shared/services/auditWriter';
import { notificationDispatcher } from '../../shared/services/notificationDispatcher';
import { AUDIT_ACTIONS } from '../../shared/constants/auditActions';
import { ROLES, MANAGER_ROLES } from '../../shared/constants/roles';
import {
  NotFoundError,
  ConflictError,
  ForbiddenError,
} from '../../shared/errors/AppError';
import type { TransactionClient } from '../../config/database';

interface CreateRequestInput {
  item_id: number;
  quantity_requested: number;
  purpose?: string;
  department?: string;
  recipient_room?: string;
  actorId: number;
}

interface ListFilters {
  item_id?: number;
  requested_by?: number;
  status?: string;
  department?: string;
}

interface PublicRequest {
  id: number;
  item_id: number;
  item_name: string;
  requested_by: number;
  requested_by_name: string;
  approved_by: number | null;
  approved_by_name: string | null;
  quantity_requested: number;
  purpose: string | null;
  department: string | null;
  recipient_room: string | null;
  status: string;
  rejection_reason: string | null;
  requested_at: Date;
  reviewed_at: Date | null;
}

class RequestsService {
  async list(
    filters: ListFilters,
    page: number,
    limit: number,
    requesterId?: number,
    userRole?: string
  ): Promise<{ requests: PublicRequest[]; total: number }> {
    const effectiveFilters = { ...filters };

    if (requesterId && userRole && !MANAGER_ROLES.includes(userRole as typeof MANAGER_ROLES[number])) {
      effectiveFilters.requested_by = requesterId;
    }

    const offset = (page - 1) * limit;
    const result = await requestsRepository.list(effectiveFilters, limit, offset);
    return { requests: result.rows, total: result.total };
  }

  async getPending(page: number, limit: number): Promise<{ requests: PublicRequest[]; total: number }> {
    const offset = (page - 1) * limit;
    const result = await requestsRepository.getPending(limit, offset);
    return { requests: result.rows, total: result.total };
  }

  async getById(id: number, userId: number, userRole: string): Promise<PublicRequest> {
    const request = await requestsRepository.findById(id);
    if (!request) {
      throw new NotFoundError('Request not found');
    }

    if (userRole !== 'admin' && userRole !== 'inventory_manager' && request.requested_by !== userId) {
      throw new ForbiddenError('You can only view your own requests');
    }

    return request;
  }

  async create(input: CreateRequestInput): Promise<PublicRequest> {
    if (input.quantity_requested < 1) {
      throw new ConflictError('Quantity requested must be greater than zero', [
        { field: 'quantity_requested', message: 'Must be a positive integer' },
      ]);
    }

    const request = await requestsRepository.create({
      item_id: input.item_id,
      requested_by: input.actorId,
      quantity_requested: input.quantity_requested,
      purpose: input.purpose || null,
      department: input.department || null,
      recipient_room: input.recipient_room || null,
    });

    const fullRequest = await requestsRepository.findById(request.id);
    if (!fullRequest) {
      throw new Error('Failed to retrieve created request');
    }

    await transactionManager.execute(async (client: TransactionClient) => {
      await auditWriter.log({
        userId: input.actorId,
        action: AUDIT_ACTIONS.REQUEST_CREATED,
        tableName: 'item_requests',
        recordId: request.id,
        details: {
          item_id: input.item_id,
          quantity_requested: input.quantity_requested,
          purpose: input.purpose,
          department: input.department,
        },
      }, client);

      await notificationDispatcher.notifyByRole(
        ROLES.INVENTORY_MANAGER,
        'New item request',
        `${fullRequest.requested_by_name} requested ${input.quantity_requested} ${fullRequest.item_name} for ${input.department || 'their department'}`,
        'info',
        client
      );

      await notificationDispatcher.notifyByRole(
        ROLES.ADMIN,
        'New item request',
        `${fullRequest.requested_by_name} requested ${input.quantity_requested} ${fullRequest.item_name} for ${input.department || 'their department'}`,
        'info',
        client
      );
    });

    return fullRequest;
  }

  async approve(
    id: number,
    approverId: number,
    _note?: string
  ): Promise<PublicRequest> {
    const existing = await requestsRepository.findRawById(id);
    if (!existing) {
      throw new NotFoundError('Request not found');
    }

    if (existing.status !== 'pending') {
      throw new ConflictError(`Request is already ${existing.status}`, [
        { field: 'status', message: `Only pending requests can be approved. Current status: ${existing.status}` },
      ]);
    }

    if (existing.requested_by === approverId) {
      throw new ForbiddenError('You cannot approve your own request');
    }

    const reviewedAt = new Date();

    await transactionManager.execute(async (client: TransactionClient) => {
      await requestsRepository.updateStatus(
        id,
        'approved',
        approverId,
        reviewedAt,
        null,
        client
      );

      await auditWriter.log({
        userId: approverId,
        action: AUDIT_ACTIONS.REQUEST_APPROVED,
        tableName: 'item_requests',
        recordId: id,
        details: {
          item_id: existing.item_id,
          quantity_requested: existing.quantity_requested,
        },
      }, client);

      await notificationDispatcher.notifyUser(
        {
          userId: existing.requested_by,
          title: 'Request approved',
          message: `Your request for ${existing.quantity_requested} items has been approved and is ready for issuance.`,
          type: 'success',
        },
        client
      );
    });

    const updated = await requestsRepository.findById(id);
    if (!updated) {
      throw new Error('Failed to retrieve updated request');
    }
    return updated;
  }

  async reject(
    id: number,
    reviewerId: number,
    rejectionReason: string
  ): Promise<PublicRequest> {
    const existing = await requestsRepository.findRawById(id);
    if (!existing) {
      throw new NotFoundError('Request not found');
    }

    if (existing.status !== 'pending') {
      throw new ConflictError(`Request is already ${existing.status}`, [
        { field: 'status', message: `Only pending requests can be rejected. Current status: ${existing.status}` },
      ]);
    }

    if (existing.requested_by === reviewerId) {
      throw new ForbiddenError('You cannot reject your own request');
    }

    if (!rejectionReason || rejectionReason.trim().length === 0) {
      throw new ConflictError('Rejection reason is required', [
        { field: 'rejection_reason', message: 'Must provide a reason for rejection' },
      ]);
    }

    const reviewedAt = new Date();

    await transactionManager.execute(async (client: TransactionClient) => {
      await requestsRepository.updateStatus(
        id,
        'rejected',
        reviewerId,
        reviewedAt,
        rejectionReason.trim(),
        client
      );

      await auditWriter.log({
        userId: reviewerId,
        action: AUDIT_ACTIONS.REQUEST_REJECTED,
        tableName: 'item_requests',
        recordId: id,
        details: {
          item_id: existing.item_id,
          rejection_reason: rejectionReason.trim(),
        },
      }, client);

      await notificationDispatcher.notifyUser(
        {
          userId: existing.requested_by,
          title: 'Request rejected',
          message: `Your request has been rejected. Reason: ${rejectionReason.trim()}`,
          type: 'warning',
        },
        client
      );
    });

    const updated = await requestsRepository.findById(id);
    if (!updated) {
      throw new Error('Failed to retrieve updated request');
    }
    return updated;
  }

  async markAsIssued(id: number, client: TransactionClient): Promise<void> {
    await requestsRepository.markAsIssued(id, client);
  }

  async getApprovedForUser(userId: number, limit: number): Promise<PublicRequest[]> {
    return requestsRepository.getApprovedRequestsForUser(userId, limit);
  }
}

export const requestsService = new RequestsService();
