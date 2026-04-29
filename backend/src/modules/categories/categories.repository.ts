import { pool, type TransactionClient } from '../../config/database';
import type { ItemCategory } from '../../shared/types/db.types';

interface ListFilters {
  q?: string;
}

interface CategoryWithCount {
  id: number;
  name: string;
  description: string | null;
  items_count: number;
}

interface ListResult {
  rows: CategoryWithCount[];
  total: number;
}

class CategoriesRepository {
  async list(
    filters: ListFilters,
    limit: number,
    offset: number
  ): Promise<ListResult> {
    const conditions: string[] = [];
    const values: unknown[] = [];
    let paramIndex = 1;

    if (filters.q) {
      conditions.push(`(c.name ILIKE $${paramIndex} OR c.description ILIKE $${paramIndex})`);
      values.push(`%${filters.q}%`);
      paramIndex++;
    }

    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

    const countQuery = `SELECT COUNT(*)::int AS total FROM item_categories c ${whereClause}`;
    const { rows: countRows } = await pool.query<{ total: number }>(countQuery, values);

    const dataQuery = `
      SELECT c.id, c.name, c.description, COUNT(i.id)::int AS items_count
      FROM item_categories c
      LEFT JOIN items i ON i.category_id = c.id
      ${whereClause}
      GROUP BY c.id
      ORDER BY c.name ASC
      LIMIT $${paramIndex} OFFSET $${paramIndex + 1}
    `;
    const { rows } = await pool.query<CategoryWithCount>(dataQuery, [...values, limit, offset]);

    return { rows, total: countRows[0].total };
  }

  async findById(id: number): Promise<CategoryWithCount | null> {
    const query = `
      SELECT c.id, c.name, c.description, COUNT(i.id)::int AS items_count
      FROM item_categories c
      LEFT JOIN items i ON i.category_id = c.id
      WHERE c.id = $1
      GROUP BY c.id
    `;
    const { rows } = await pool.query<CategoryWithCount>(query, [id]);
    return rows[0] || null;
  }

  async findByName(name: string, excludeId?: number): Promise<ItemCategory | null> {
    let query = 'SELECT * FROM item_categories WHERE name = $1';
    const values: unknown[] = [name];

    if (excludeId) {
      query += ' AND id != $2';
      values.push(excludeId);
    }

    const { rows } = await pool.query<ItemCategory>(query, values);
    return rows[0] || null;
  }

  async create(
    name: string,
    description: string | null,
    client?: TransactionClient
  ): Promise<ItemCategory> {
    const query = `
      INSERT INTO item_categories (name, description)
      VALUES ($1, $2)
      RETURNING *
    `;
    const executor = client || pool;
    const { rows } = await executor.query<ItemCategory>(query, [name, description]);
    return rows[0];
  }

  async update(
    id: number,
    updates: { name?: string; description?: string | null },
    client?: TransactionClient
  ): Promise<ItemCategory> {
    const fields: string[] = [];
    const values: unknown[] = [];
    let paramIndex = 1;

    if (updates.name !== undefined) {
      fields.push(`name = $${paramIndex}`);
      values.push(updates.name);
      paramIndex++;
    }
    if (updates.description !== undefined) {
      fields.push(`description = $${paramIndex}`);
      values.push(updates.description);
      paramIndex++;
    }

    values.push(id);

    const query = `
      UPDATE item_categories
      SET ${fields.join(', ')}
      WHERE id = $${paramIndex}
      RETURNING *
    `;

    const executor = client || pool;
    const { rows } = await executor.query<ItemCategory>(query, values);
    return rows[0];
  }

  async delete(id: number, client?: TransactionClient): Promise<boolean> {
    const query = 'DELETE FROM item_categories WHERE id = $1';
    const executor = client || pool;
    const { rowCount } = await executor.query(query, [id]);
    return rowCount !== null && rowCount > 0;
  }

  async hasReferencedItems(id: number): Promise<number> {
    const query = 'SELECT COUNT(*)::int AS count FROM items WHERE category_id = $1';
    const { rows } = await pool.query<{ count: number }>(query, [id]);
    return rows[0].count;
  }
}

export const categoriesRepository = new CategoriesRepository();
