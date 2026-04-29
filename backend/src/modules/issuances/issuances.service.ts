import { issuancesRepository } from './issuances.repository';
import { transactionManager } from '../../shared/services/transactionManager';
import { auditWriter } from '../../shared/services/auditWriter';
import { notificationDispatcher } from '../../shared/services/notificationDispatcher';
import { AUDIT_ACTIONS } from '../../shared/constants/auditActions';
import { ROLES } from '../../shared/constants/roles';
import {
  NotFoundError,
  ConflictError,
  ValidationError,
} from '../../shared/errors/AppError';
import type { TransactionClient } from '../../config/database';

interface CreateIssuanceInput {
  request_id?: number;
  item_id: number;
  quantity_issued: number;
  recipient_name?: string;
  recipient_room?: string;
  recipient_dept?: string;
  issued_date?: string;
  actorId: number;
}

interface ListFilters {
  item_id?: number;
  request_id?: number;
  issued_by?: number;
  date_from?: string;
  date_to?: string;
}

interface PublicIssuance {
  id: number;
  request_id: number | null;
  item_id: number;
  item_name: string;
  issued_by: number;
  issued_by_name: string;
  quantity_issued: number;
  recipient_name: string | null;
  recipient_room: string | null;
  recipient_dept: string | null;
  issued_date: Date;
  created_at: Date;
}

class IssuancesService {
  async list(
    filters: ListFilters,
    page: number,
    limit: number
  ): Promise<{ issuances: PublicIssuance[]; total: number }> {
    const offset = (page - 1) * limit;
    const result = await issuancesRepository.list(filters, limit, offset);
    return { issuances: result.rows, total: result.total };
  }

  async getById(id: number): Promise<PublicIssuance> {
    const issuance = await issuancesRepository.findById(id);
    if (!issuance) {
      throw new NotFoundError('Issuance not found');
    }
    return issuance;
  }

  async create(input: CreateIssuanceInput): Promise<PublicIssuance & { new_stock: number }> {
    if (!input.quantity_issued || input.quantity_issued < 1) {
      throw new ValidationError('Quantity issued must be greater than zero', [
        { field: 'quantity_issued', message: 'Must be a positive integer' },
      ]);
    }

    const issuedDate = input.issued_date
      ? new Date(input.issued_date)
      : new Date();

    let requestDetails: { id: number; requested_by: number; quantity_requested: number } | null = null;

    if (input.request_id) {
      const request = await issuancesRepository.getApprovedRequest(input.request_id);
      if (!request) {
        throw new ConflictError(
          `Request ${input.request_id} is not approved or does not exist`,
          [
            {
              field: 'request_id',
              message: 'Only approved requests can be issued. Ensure the request exists and is in "approved" status.',
            },
          ]
        );
      }

      const alreadyIssued = await issuancesRepository.getIssuedQuantityForRequest(input.request_id);
      const remaining = request.quantity_requested - alreadyIssued;

      if (remaining <= 0) {
        throw new ConflictError(
          `Request ${input.request_id} has already been fully issued`,
          [
            {
              field: 'quantity_issued',
              message: `Requested ${request.quantity_requested}, already issued ${alreadyIssued}. Remaining: 0`,
            },
          ]
        );
      }

      if (input.quantity_issued > remaining) {
        throw new ConflictError(
          `Issuance quantity (${input.quantity_issued}) exceeds remaining requested quantity (${remaining})`,
          [
            {
              field: 'quantity_issued',
              message: `Requested ${request.quantity_requested}, already issued ${alreadyIssued}. Remaining: ${remaining}`,
            },
          ]
        );
      }

      requestDetails = {
        id: request.id,
        requested_by: request.requested_by,
        quantity_requested: request.quantity_requested,
      };
    }

    let createdIssuance: PublicIssuance | null = null;
    let newStock = 0;

    await transactionManager.execute(async (client: TransactionClient) => {
      const currentStock = await issuancesRepository.getItemStock(input.item_id, client);

      if (currentStock < input.quantity_issued) {
        throw new ConflictError(
          `Insufficient stock: requested ${input.quantity_issued}, only ${currentStock} available`,
          [
            {
              field: 'quantity_issued',
              message: `Available stock is ${currentStock}. Requested ${input.quantity_issued}.`,
            },
          ]
        );
      }

      const issuance = await issuancesRepository.create(
        {
          request_id: input.request_id || null,
          item_id: input.item_id,
          issued_by: input.actorId,
          quantity_issued: input.quantity_issued,
          recipient_name: input.recipient_name || null,
          recipient_room: input.recipient_room || null,
          recipient_dept: input.recipient_dept || null,
          issued_date: issuedDate,
        },
        client
      );

      createdIssuance = await issuancesRepository.findById(issuance.id);
      if (!createdIssuance) {
        throw new Error('Failed to retrieve created issuance');
      }

      newStock = await issuancesRepository.getItemStock(input.item_id, client);

      if (requestDetails) {
        const totalIssued = await issuancesRepository.getIssuedQuantityForRequest(requestDetails.id);
        const request = await issuancesRepository.findRequestById(requestDetails.id);

        if (request && totalIssued >= request.quantity_requested) {
          const updateQuery = 'UPDATE item_requests SET status = \'issued\' WHERE id = $1 AND status = \'approved\'';
          await client.query(updateQuery, [requestDetails.id]);

          await auditWriter.log({
            userId: input.actorId,
            action: AUDIT_ACTIONS.REQUEST_ISSUED,
            tableName: 'item_requests',
            recordId: requestDetails.id,
            details: {
              total_issued: totalIssued,
              quantity_requested: request.quantity_requested,
            },
          }, client);
        }

        await notificationDispatcher.notifyUser(
          {
            userId: requestDetails.requested_by,
            title: 'Request fulfilled',
            message: `Your request for ${createdIssuance.item_name} has been fulfilled. ${input.quantity_issued} units issued.`,
            type: 'success',
          },
          client
        );
      }

      await auditWriter.log({
        userId: input.actorId,
        action: AUDIT_ACTIONS.ISSUANCE_CREATED,
        tableName: 'item_issuances',
        recordId: issuance.id,
        details: {
          item_id: input.item_id,
          quantity_issued: input.quantity_issued,
          request_id: input.request_id,
          recipient_name: input.recipient_name,
          recipient_dept: input.recipient_dept,
          stock_before: currentStock,
          new_stock: newStock,
        },
      }, client);
    });

    if (!createdIssuance) {
      throw new Error('Issuance creation failed');
    }

    return Object.assign({}, createdIssuance, { new_stock: newStock });
  }

  async delete(id: number, actorId: number): Promise<void> {
    const existing = await issuancesRepository.findById(id);
    if (!existing) {
      throw new NotFoundError('Issuance not found');
    }

    await transactionManager.execute(async (client: TransactionClient) => {
      const currentStock = await issuancesRepository.getItemStock(existing.item_id, client);

      const query = 'UPDATE items SET current_stock = current_stock + $1 WHERE id = $2';
      await client.query(query, [existing.quantity_issued, existing.item_id]);

      if (existing.request_id) {
        const updateQuery = 'UPDATE item_requests SET status = \'approved\' WHERE id = $1 AND status = \'issued\'';
        await client.query(updateQuery, [existing.request_id]);
      }

      await issuancesRepository.delete(id, client);

      await auditWriter.log({
        userId: actorId,
        action: AUDIT_ACTIONS.ISSUANCE_DELETED,
        tableName: 'item_issuances',
        recordId: id,
        details: {
          item_id: existing.item_id,
          quantity_issued: existing.quantity_issued,
          stock_before: currentStock,
          stock_after: currentStock + existing.quantity_issued,
        },
      }, client);
    });
  }
}

export const issuancesService = new IssuancesService();
