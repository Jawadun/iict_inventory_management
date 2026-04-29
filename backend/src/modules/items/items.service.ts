import { itemsRepository } from './items.repository';
import { auditWriter } from '../../shared/services/auditWriter';
import { AUDIT_ACTIONS } from '../../shared/constants/auditActions';
import {
  NotFoundError,
  ConflictError,
  ValidationError,
} from '../../shared/errors/AppError';
import type { TransactionClient } from '../../config/database';
import { transactionManager } from '../../shared/services/transactionManager';

interface CreateItemInput {
  category_id: number;
  name: string;
  description?: string;
  unit: string;
  low_stock_threshold: number;
  actorId: number;
}

interface UpdateItemInput {
  category_id?: number;
  name?: string;
  description?: string;
  unit?: string;
  low_stock_threshold?: number;
}

interface ListFilters {
  category_id?: number;
  low_stock?: boolean;
  q?: string;
}

interface PublicItem {
  id: number;
  category_id: number;
  category_name: string;
  name: string;
  description: string | null;
  unit: string;
  current_stock: number;
  low_stock_threshold: number;
  is_low_stock: boolean;
  created_at: Date;
}

class ItemsService {
  async list(
    filters: ListFilters,
    page: number,
    limit: number
  ): Promise<{ items: PublicItem[]; total: number }> {
    const offset = (page - 1) * limit;
    const result = await itemsRepository.list(filters, limit, offset);
    return { items: result.rows, total: result.total };
  }

  async getById(id: number): Promise<PublicItem> {
    const item = await itemsRepository.findById(id);
    if (!item) {
      throw new NotFoundError('Item not found');
    }
    return item;
  }

  async create(input: CreateItemInput): Promise<PublicItem> {
    const categoryExists = await itemsRepository.categoryExists(input.category_id);
    if (!categoryExists) {
      throw new ValidationError('Category does not exist', [
        { field: 'category_id', message: 'No category found with the given ID' },
      ]);
    }

    const item = await itemsRepository.create(
      input.category_id,
      input.name,
      input.description || null,
      input.unit,
      input.low_stock_threshold
    );

    await auditWriter.log({
      userId: input.actorId,
      action: AUDIT_ACTIONS.ITEM_CREATED,
      tableName: 'items',
      recordId: item.id,
      details: {
        name: item.name,
        category_id: item.category_id,
        unit: item.unit,
        low_stock_threshold: item.low_stock_threshold,
      },
    });

    return {
      id: item.id,
      category_id: item.category_id,
      category_name: '',
      name: item.name,
      description: item.description,
      unit: item.unit,
      current_stock: item.current_stock,
      low_stock_threshold: item.low_stock_threshold,
      is_low_stock: false,
      created_at: item.created_at,
    };
  }

  async update(
    id: number,
    input: UpdateItemInput,
    actorId: number
  ): Promise<PublicItem> {
    const existing = await itemsRepository.findById(id);
    if (!existing) {
      throw new NotFoundError('Item not found');
    }

    if (input.category_id && input.category_id !== existing.category_id) {
      const categoryExists = await itemsRepository.categoryExists(input.category_id);
      if (!categoryExists) {
        throw new ValidationError('Category does not exist', [
          { field: 'category_id', message: 'No category found with the given ID' },
        ]);
      }
    }

    if (input.low_stock_threshold !== undefined && input.low_stock_threshold < 0) {
      throw new ValidationError('Low stock threshold must be 0 or greater', [
        { field: 'low_stock_threshold', message: 'Must be a non-negative integer' },
      ]);
    }

    const updates: {
      category_id?: number;
      name?: string;
      description?: string | null;
      unit?: string;
      low_stock_threshold?: number;
    } = {};

    if (input.category_id !== undefined) updates.category_id = input.category_id;
    if (input.name !== undefined) updates.name = input.name;
    if (input.description !== undefined) updates.description = input.description || null;
    if (input.unit !== undefined) updates.unit = input.unit;
    if (input.low_stock_threshold !== undefined) updates.low_stock_threshold = input.low_stock_threshold;

    if (Object.keys(updates).length === 0) {
      return existing;
    }

    await transactionManager.execute(async (client: TransactionClient) => {
      await itemsRepository.update(id, updates, client);

      await auditWriter.log({
        userId: actorId,
        action: AUDIT_ACTIONS.ITEM_UPDATED,
        tableName: 'items',
        recordId: id,
        details: {
          updated_fields: Object.keys(updates),
          ...updates,
        },
      }, client);
    });

    return this.getById(id);
  }

  async delete(id: number, actorId: number): Promise<void> {
    const existing = await itemsRepository.findById(id);
    if (!existing) {
      throw new NotFoundError('Item not found');
    }

    const references = await itemsRepository.hasReferencedRecords(id);
    const blockers: string[] = [];

    if (references.receipts > 0) {
      blockers.push(`${references.receipts} receipt(s)`);
    }
    if (references.requests > 0) {
      blockers.push(`${references.requests} request(s)`);
    }
    if (references.issuances > 0) {
      blockers.push(`${references.issuances} issuance(s)`);
    }

    if (blockers.length > 0) {
      throw new ConflictError(
        `Cannot delete item "${existing.name}" because it is referenced by: ${blockers.join(', ')}. This item has transaction history that must be preserved.`,
        blockers.map((b) => ({
          field: 'references',
          message: b,
        }))
      );
    }

    await transactionManager.execute(async (client: TransactionClient) => {
      await itemsRepository.delete(id, client);

      await auditWriter.log({
        userId: actorId,
        action: AUDIT_ACTIONS.ITEM_DELETED,
        tableName: 'items',
        recordId: id,
        details: { name: existing.name, category_id: existing.category_id },
      }, client);
    });
  }

  async getLowStock(
    page: number,
    limit: number
  ): Promise<{ items: PublicItem[]; total: number }> {
    const offset = (page - 1) * limit;
    const result = await itemsRepository.getLowStock(limit, offset);
    return { items: result.rows, total: result.total };
  }
}

export const itemsService = new ItemsService();
