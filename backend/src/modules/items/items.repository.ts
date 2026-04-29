import { pool, type TransactionClient } from '../../config/database';
import type { Item } from '../../shared/types/db.types';

interface ListFilters {
  category_id?: number;
  low_stock?: boolean;
  q?: string;
}

interface ItemWithDetails {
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

interface ListResult {
  rows: ItemWithDetails[];
  total: number;
}

class ItemsRepository {
  async list(
    filters: ListFilters,
    limit: number,
    offset: number
  ): Promise<ListResult> {
    const conditions: string[] = [];
    const values: unknown[] = [];
    let paramIndex = 1;

    if (filters.category_id) {
      conditions.push(`i.category_id = $${paramIndex}`);
      values.push(filters.category_id);
      paramIndex++;
    }

    if (filters.low_stock) {
      conditions.push(`i.current_stock <= i.low_stock_threshold`);
    }

    if (filters.q) {
      conditions.push(`(i.name ILIKE $${paramIndex} OR i.description ILIKE $${paramIndex})`);
      values.push(`%${filters.q}%`);
      paramIndex++;
    }

    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

    const countQuery = `
      SELECT COUNT(*)::int AS total
      FROM items i
      ${whereClause}
    `;
    const { rows: countRows } = await pool.query<{ total: number }>(countQuery, values);

    const dataQuery = `
      SELECT
        i.id,
        i.category_id,
        c.name AS category_name,
        i.name,
        i.description,
        i.unit,
        i.current_stock,
        i.low_stock_threshold,
        CASE WHEN i.current_stock <= i.low_stock_threshold THEN true ELSE false END AS is_low_stock,
        i.created_at
      FROM items i
      JOIN item_categories c ON c.id = i.category_id
      ${whereClause}
      ORDER BY i.name ASC
      LIMIT $${paramIndex} OFFSET $${paramIndex + 1}
    `;
    const { rows } = await pool.query<ItemWithDetails>(dataQuery, [...values, limit, offset]);

    return { rows, total: countRows[0].total };
  }

  async findById(id: number): Promise<ItemWithDetails | null> {
    const query = `
      SELECT
        i.id,
        i.category_id,
        c.name AS category_name,
        i.name,
        i.description,
        i.unit,
        i.current_stock,
        i.low_stock_threshold,
        CASE WHEN i.current_stock <= i.low_stock_threshold THEN true ELSE false END AS is_low_stock,
        i.created_at
      FROM items i
      JOIN item_categories c ON c.id = i.category_id
      WHERE i.id = $1
    `;
    const { rows } = await pool.query<ItemWithDetails>(query, [id]);
    return rows[0] || null;
  }

  async findByName(name: string): Promise<Item | null> {
    const query = 'SELECT * FROM items WHERE name = $1';
    const { rows } = await pool.query<Item>(query, [name]);
    return rows[0] || null;
  }

  async categoryExists(categoryId: number): Promise<boolean> {
    const query = 'SELECT 1 FROM item_categories WHERE id = $1';
    const { rows } = await pool.query(query, [categoryId]);
    return rows.length > 0;
  }

  async create(
    category_id: number,
    name: string,
    description: string | null,
    unit: string,
    low_stock_threshold: number,
    client?: TransactionClient
  ): Promise<Item> {
    const query = `
      INSERT INTO items (category_id, name, description, unit, low_stock_threshold)
      VALUES ($1, $2, $3, $4, $5)
      RETURNING *
    `;
    const executor = client || pool;
    const { rows } = await executor.query<Item>(query, [
      category_id,
      name,
      description,
      unit,
      low_stock_threshold,
    ]);
    return rows[0];
  }

  async update(
    id: number,
    updates: {
      category_id?: number;
      name?: string;
      description?: string | null;
      unit?: string;
      low_stock_threshold?: number;
    },
    client?: TransactionClient
  ): Promise<Item> {
    const fields: string[] = [];
    const values: unknown[] = [];
    let paramIndex = 1;

    if (updates.category_id !== undefined) {
      fields.push(`category_id = $${paramIndex}`);
      values.push(updates.category_id);
      paramIndex++;
    }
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
    if (updates.unit !== undefined) {
      fields.push(`unit = $${paramIndex}`);
      values.push(updates.unit);
      paramIndex++;
    }
    if (updates.low_stock_threshold !== undefined) {
      fields.push(`low_stock_threshold = $${paramIndex}`);
      values.push(updates.low_stock_threshold);
      paramIndex++;
    }

    values.push(id);

    const query = `
      UPDATE items
      SET ${fields.join(', ')}
      WHERE id = $${paramIndex}
      RETURNING *
    `;

    const executor = client || pool;
    const { rows } = await executor.query<Item>(query, values);
    return rows[0];
  }

  async delete(id: number, client?: TransactionClient): Promise<boolean> {
    const query = 'DELETE FROM items WHERE id = $1';
    const executor = client || pool;
    const { rowCount } = await executor.query(query, [id]);
    return rowCount !== null && rowCount > 0;
  }

  async hasReferencedRecords(id: number): Promise<{ receipts: number; requests: number; issuances: number }> {
    const [receipts, requests, issuances] = await Promise.all([
      pool.query<{ count: number }>('SELECT COUNT(*)::int AS count FROM item_receipts WHERE item_id = $1', [id]),
      pool.query<{ count: number }>('SELECT COUNT(*)::int AS count FROM item_requests WHERE item_id = $1', [id]),
      pool.query<{ count: number }>('SELECT COUNT(*)::int AS count FROM item_issuances WHERE item_id = $1', [id]),
    ]);

    return {
      receipts: receipts.rows[0].count,
      requests: requests.rows[0].count,
      issuances: issuances.rows[0].count,
    };
  }

  async getLowStock(limit: number, offset: number): Promise<{ rows: ItemWithDetails[]; total: number }> {
    const countQuery = `
      SELECT COUNT(*)::int AS total
      FROM items
      WHERE current_stock <= low_stock_threshold
    `;
    const { rows: countRows } = await pool.query<{ total: number }>(countQuery);

    const dataQuery = `
      SELECT
        i.id,
        i.category_id,
        c.name AS category_name,
        i.name,
        i.description,
        i.unit,
        i.current_stock,
        i.low_stock_threshold,
        true AS is_low_stock,
        i.created_at
      FROM items i
      JOIN item_categories c ON c.id = i.category_id
      WHERE i.current_stock <= i.low_stock_threshold
      ORDER BY i.current_stock ASC
      LIMIT $1 OFFSET $2
    `;
    const { rows } = await pool.query<ItemWithDetails>(dataQuery, [limit, offset]);

    return { rows, total: countRows[0].total };
  }
}

export const itemsRepository = new ItemsRepository();
