import { categoriesRepository } from './categories.repository';
import { auditWriter } from '../../shared/services/auditWriter';
import { AUDIT_ACTIONS } from '../../shared/constants/auditActions';
import {
  NotFoundError,
  ConflictError,
} from '../../shared/errors/AppError';
import type { TransactionClient } from '../../config/database';
import { transactionManager } from '../../shared/services/transactionManager';

interface CreateCategoryInput {
  name: string;
  description?: string;
  actorId: number;
}

interface UpdateCategoryInput {
  name?: string;
  description?: string;
}

interface ListFilters {
  q?: string;
}

interface PublicCategory {
  id: number;
  name: string;
  description: string | null;
  items_count: number;
}

class CategoriesService {
  async list(
    filters: ListFilters,
    page: number,
    limit: number
  ): Promise<{ categories: PublicCategory[]; total: number }> {
    const offset = (page - 1) * limit;
    const result = await categoriesRepository.list(filters, limit, offset);
    return { categories: result.rows, total: result.total };
  }

  async getById(id: number): Promise<PublicCategory> {
    const category = await categoriesRepository.findById(id);
    if (!category) {
      throw new NotFoundError('Category not found');
    }
    return category;
  }

  async create(input: CreateCategoryInput): Promise<PublicCategory> {
    const existing = await categoriesRepository.findByName(input.name);
    if (existing) {
      throw new ConflictError('Category name already exists', [
        { field: 'name', message: 'A category with this name already exists' },
      ]);
    }

    const category = await categoriesRepository.create(
      input.name,
      input.description || null
    );

    await auditWriter.log({
      userId: input.actorId,
      action: AUDIT_ACTIONS.CATEGORY_CREATED,
      tableName: 'item_categories',
      recordId: category.id,
      details: { name: category.name },
    });

    return {
      id: category.id,
      name: category.name,
      description: category.description,
      items_count: 0,
    };
  }

  async update(
    id: number,
    input: UpdateCategoryInput,
    actorId: number
  ): Promise<PublicCategory> {
    const existing = await categoriesRepository.findById(id);
    if (!existing) {
      throw new NotFoundError('Category not found');
    }

    if (input.name && input.name !== existing.name) {
      const duplicate = await categoriesRepository.findByName(input.name, id);
      if (duplicate) {
        throw new ConflictError('Category name already exists', [
          { field: 'name', message: 'A category with this name already exists' },
        ]);
      }
    }

    const updates: { name?: string; description?: string | null } = {};
    if (input.name !== undefined) updates.name = input.name;
    if (input.description !== undefined) updates.description = input.description;

    if (Object.keys(updates).length === 0) {
      return existing;
    }

    const updated = await categoriesRepository.update(id, updates);

    await auditWriter.log({
      userId: actorId,
      action: AUDIT_ACTIONS.CATEGORY_UPDATED,
      tableName: 'item_categories',
      recordId: id,
      details: { name: updated.name, description: updated.description },
    });

    return categoriesRepository.findById(id) as Promise<PublicCategory>;
  }

  async delete(id: number, actorId: number): Promise<void> {
    const existing = await categoriesRepository.findById(id);
    if (!existing) {
      throw new NotFoundError('Category not found');
    }

    const itemCount = await categoriesRepository.hasReferencedItems(id);
    if (itemCount > 0) {
      throw new ConflictError(
        `Cannot delete category "${existing.name}" because it has ${itemCount} item(s) assigned to it. Reassign or delete those items first.`,
        [
          {
            field: 'items',
            message: `${itemCount} item(s) reference this category`,
          },
        ]
      );
    }

    await transactionManager.execute(async (client: TransactionClient) => {
      await categoriesRepository.delete(id, client);
      await auditWriter.log({
        userId: actorId,
        action: AUDIT_ACTIONS.CATEGORY_DELETED,
        tableName: 'item_categories',
        recordId: id,
        details: { name: existing.name },
      }, client);
    });
  }
}

export const categoriesService = new CategoriesService();
