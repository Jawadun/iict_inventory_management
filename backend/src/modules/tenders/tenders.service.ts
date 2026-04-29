import { tendersRepository } from './tenders.repository';
import { transactionManager } from '../../shared/services/transactionManager';
import { auditWriter } from '../../shared/services/auditWriter';
import { notificationDispatcher } from '../../shared/services/notificationDispatcher';
import { AUDIT_ACTIONS } from '../../shared/constants/auditActions';
import { ROLES } from '../../shared/constants/roles';
import {
  NotFoundError,
  ConflictError,
  ValidationError,
  ForbiddenError,
} from '../../shared/errors/AppError';
import type { TransactionClient } from '../../config/database';

interface CreateTenderInput {
  title: string;
  rfq_number?: string;
  description?: string;
  submission_deadline?: string;
  status?: string;
  actorId: number;
  actorRole: string;
}

interface UpdateTenderInput {
  title?: string;
  rfq_number?: string;
  description?: string;
  submission_deadline?: string;
  status?: string;
}

interface ListFilters {
  status?: string;
  created_by?: number;
  q?: string;
}

interface PublicTender {
  id: number;
  created_by: number;
  created_by_name: string;
  title: string;
  rfq_number: string | null;
  description: string | null;
  submission_deadline: Date | null;
  status: string;
  published_at: Date | null;
  created_at: Date;
}

const VALID_TRANSITIONS: Record<string, string[]> = {
  draft: ['published', 'cancelled'],
  published: ['closed', 'cancelled'],
  closed: [],
  cancelled: [],
};

class TendersService {
  async list(
    filters: ListFilters,
    page: number,
    limit: number,
    userRole: string
  ): Promise<{ tenders: PublicTender[]; total: number }> {
    const offset = (page - 1) * limit;
    const repoFilters: typeof filters & { show_drafts?: boolean } = { ...filters };

    const canSeeDrafts = userRole === 'admin' || userRole === 'inventory_manager';
    repoFilters.show_drafts = canSeeDrafts;

    const result = await tendersRepository.list(repoFilters, limit, offset);
    return { tenders: result.rows, total: result.total };
  }

  async getById(id: number, userRole: string): Promise<PublicTender> {
    const tender = await tendersRepository.findById(id);
    if (!tender) {
      throw new NotFoundError('Tender not found');
    }

    if (tender.status === 'draft' && userRole !== 'admin' && userRole !== 'inventory_manager') {
      throw new ForbiddenError('Draft tenders are only visible to administrators and inventory managers');
    }

    return tender;
  }

  async create(input: CreateTenderInput): Promise<PublicTender> {
    const effectiveStatus = input.status || 'draft';

    if (effectiveStatus === 'published') {
      if (input.submission_deadline) {
        const deadline = new Date(input.submission_deadline);
        const today = new Date();
        today.setHours(0, 0, 0, 0);

        if (deadline < today) {
          throw new ValidationError('Submission deadline must be a future date', [
            { field: 'submission_deadline', message: 'Deadline cannot be in the past when publishing' },
          ]);
        }
      }
    }

    const deadlineDate = input.submission_deadline ? new Date(input.submission_deadline) : null;
    const publishedAt = effectiveStatus === 'published' ? new Date() : null;

    const tender = await tendersRepository.create({
      created_by: input.actorId,
      title: input.title,
      rfq_number: input.rfq_number || null,
      description: input.description || null,
      submission_deadline: deadlineDate,
      status: effectiveStatus,
      published_at: publishedAt,
    });

    const fullTender = await tendersRepository.findById(tender.id);
    if (!fullTender) {
      throw new Error('Failed to retrieve created tender');
    }

    await transactionManager.execute(async (client: TransactionClient) => {
      await auditWriter.log({
        userId: input.actorId,
        action: AUDIT_ACTIONS.TENDER_CREATED,
        tableName: 'tender_notices',
        recordId: tender.id,
        details: {
          title: tender.title,
          rfq_number: tender.rfq_number,
          status: tender.status,
        },
      }, client);

      if (effectiveStatus === 'published') {
        await auditWriter.log({
          userId: input.actorId,
          action: AUDIT_ACTIONS.TENDER_PUBLISHED,
          tableName: 'tender_notices',
          recordId: tender.id,
        }, client);

        await notificationDispatcher.notifyAll(
          'New tender published',
          `Tender "${tender.title}" has been published. RFQ: ${tender.rfq_number || 'N/A'}`,
          'info',
          client
        );
      }
    });

    return fullTender;
  }

  async update(
    id: number,
    input: UpdateTenderInput,
    actorId: number,
    actorRole: string
  ): Promise<PublicTender> {
    const existing = await tendersRepository.findRawById(id);
    if (!existing) {
      throw new NotFoundError('Tender not found');
    }

    const isCreator = existing.created_by === actorId;
    const isManager = actorRole === 'admin' || actorRole === 'inventory_manager';

    if (existing.status === 'draft') {
      if (!isCreator && !isManager) {
        throw new ForbiddenError('Only the creator or a manager can modify a draft tender');
      }
    } else {
      if (!isManager) {
        throw new ForbiddenError('Only administrators and inventory managers can modify published or closed tenders');
      }
    }

    if (input.status && input.status !== existing.status) {
      const allowedTransitions = VALID_TRANSITIONS[existing.status] || [];
      if (!allowedTransitions.includes(input.status)) {
        throw new ConflictError(
          `Cannot transition tender from "${existing.status}" to "${input.status}"`,
          [
            {
              field: 'status',
              message: `Valid transitions from "${existing.status}": ${allowedTransitions.length > 0 ? allowedTransitions.join(', ') : 'none (terminal state)'}`,
            },
          ]
        );
      }
    }

    if (input.status === 'published' && existing.status === 'draft') {
      if (input.submission_deadline || (existing.submission_deadline && new Date(existing.submission_deadline) < new Date())) {
        const deadline = input.submission_deadline ? new Date(input.submission_deadline) : existing.submission_deadline;
        const today = new Date();
        today.setHours(0, 0, 0, 0);

        if (deadline && new Date(deadline) < today) {
          throw new ValidationError('Submission deadline must be a future date', [
            { field: 'submission_deadline', message: 'Deadline cannot be in the past when publishing' },
          ]);
        }
      }
    }

    const updates: {
      title?: string;
      rfq_number?: string | null;
      description?: string | null;
      submission_deadline?: Date | null;
      status?: string;
      published_at?: Date | null;
    } = {};

    if (input.title !== undefined) updates.title = input.title;
    if (input.rfq_number !== undefined) updates.rfq_number = input.rfq_number || null;
    if (input.description !== undefined) updates.description = input.description || null;

    if (input.submission_deadline !== undefined) {
      updates.submission_deadline = input.submission_deadline ? new Date(input.submission_deadline) : null;
    }

    if (input.status !== undefined) {
      updates.status = input.status;

      if (input.status === 'published' && existing.status === 'draft') {
        updates.published_at = new Date();
      }
    }

    if (Object.keys(updates).length === 0) {
      return tendersRepository.findById(id) as Promise<PublicTender>;
    }

    const updated = await tendersRepository.update(id, updates);

    await transactionManager.execute(async (client: TransactionClient) => {
      if (input.status === 'published' && existing.status === 'draft') {
        await auditWriter.log({
          userId: actorId,
          action: AUDIT_ACTIONS.TENDER_PUBLISHED,
          tableName: 'tender_notices',
          recordId: id,
        }, client);

        await notificationDispatcher.notifyAll(
          'New tender published',
          `Tender "${updated.title}" has been published. RFQ: ${updated.rfq_number || 'N/A'}`,
          'info',
          client
        );
      }

      if (input.status === 'closed') {
        await auditWriter.log({
          userId: actorId,
          action: AUDIT_ACTIONS.TENDER_CLOSED,
          tableName: 'tender_notices',
          recordId: id,
        }, client);
      }

      if (input.status === 'cancelled') {
        await auditWriter.log({
          userId: actorId,
          action: AUDIT_ACTIONS.TENDER_CANCELLED,
          tableName: 'tender_notices',
          recordId: id,
        }, client);
      }

      if (input.title || input.description || input.rfq_number || input.submission_deadline) {
        await auditWriter.log({
          userId: actorId,
          action: 'TENDER_UPDATED',
          tableName: 'tender_notices',
          recordId: id,
          details: {
            updated_fields: Object.keys(updates),
            ...updates,
            submission_deadline: updates.submission_deadline ? updates.submission_deadline.toISOString().split('T')[0] : undefined,
          },
        }, client);
      }
    });

    return tendersRepository.findById(id) as Promise<PublicTender>;
  }

  async delete(id: number, actorId: number): Promise<void> {
    const existing = await tendersRepository.findRawById(id);
    if (!existing) {
      throw new NotFoundError('Tender not found');
    }

    await transactionManager.execute(async (client: TransactionClient) => {
      await tendersRepository.delete(id, client);

      await auditWriter.log({
        userId: actorId,
        action: 'TENDER_DELETED',
        tableName: 'tender_notices',
        recordId: id,
        details: { title: existing.title, status: existing.status },
      }, client);
    });
  }
}

export const tendersService = new TendersService();
