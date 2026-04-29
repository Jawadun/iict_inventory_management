import { pool, type TransactionClient } from '../../config/database';
import type { ItemIssuance, ItemRequest } from '../../shared/types/db.types';

interface ListFilters {
  item_id?: number;
  request_id?: number;
  issued_by?: number;
  date_from?: string;
  date_to?: string;
}

interface IssuanceWithDetails {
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

interface ListResult {
  rows: IssuanceWithDetails[];
  total: number;
}

class IssuancesRepository {
  async list(
    filters: ListFilters,
    limit: number,
    offset: number
  ): Promise<ListResult> {
    const conditions: string[] = [];
    const values: unknown[] = [];
    let paramIndex = 1;

    if (filters.item_id) {
      conditions.push(`iss.item_id = $${paramIndex}`);
      values.push(filters.item_id);
      paramIndex++;
    }
    if (filters.request_id) {
      conditions.push(`iss.request_id = $${paramIndex}`);
      values.push(filters.request_id);
      paramIndex++;
    }
    if (filters.issued_by) {
      conditions.push(`iss.issued_by = $${paramIndex}`);
      values.push(filters.issued_by);
      paramIndex++;
    }
    if (filters.date_from) {
      conditions.push(`iss.issued_date >= $${paramIndex}`);
      values.push(filters.date_from);
      paramIndex++;
    }
    if (filters.date_to) {
      conditions.push(`iss.issued_date <= $${paramIndex}`);
      values.push(filters.date_to);
      paramIndex++;
    }

    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

    const countQuery = `SELECT COUNT(*)::int AS total FROM item_issuances iss ${whereClause}`;
    const { rows: countRows } = await pool.query<{ total: number }>(countQuery, values);

    const dataQuery = `
      SELECT
        iss.id,
        iss.request_id,
        iss.item_id,
        i.name AS item_name,
        iss.issued_by,
        u.name AS issued_by_name,
        iss.quantity_issued,
        iss.recipient_name,
        iss.recipient_room,
        iss.recipient_dept,
        iss.issued_date,
        iss.created_at
      FROM item_issuances iss
      JOIN items i ON i.id = iss.item_id
      JOIN users u ON u.id = iss.issued_by
      ${whereClause}
      ORDER BY iss.issued_date DESC, iss.created_at DESC
      LIMIT $${paramIndex} OFFSET $${paramIndex + 1}
    `;
    const { rows } = await pool.query<IssuanceWithDetails>(dataQuery, [...values, limit, offset]);

    return { rows, total: countRows[0].total };
  }

  async findById(id: number): Promise<IssuanceWithDetails | null> {
    const query = `
      SELECT
        iss.id,
        iss.request_id,
        iss.item_id,
        i.name AS item_name,
        iss.issued_by,
        u.name AS issued_by_name,
        iss.quantity_issued,
        iss.recipient_name,
        iss.recipient_room,
        iss.recipient_dept,
        iss.issued_date,
        iss.created_at
      FROM item_issuances iss
      JOIN items i ON i.id = iss.item_id
      JOIN users u ON u.id = iss.issued_by
      WHERE iss.id = $1
    `;
    const { rows } = await pool.query<IssuanceWithDetails>(query, [id]);
    return rows[0] || null;
  }

  async create(
    input: {
      request_id: number | null;
      item_id: number;
      issued_by: number;
      quantity_issued: number;
      recipient_name: string | null;
      recipient_room: string | null;
      recipient_dept: string | null;
      issued_date: Date;
    },
    client: TransactionClient
  ): Promise<ItemIssuance> {
    const query = `
      INSERT INTO item_issuances (request_id, item_id, issued_by, quantity_issued, recipient_name, recipient_room, recipient_dept, issued_date)
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
      RETURNING *
    `;
    const { rows } = await client.query<ItemIssuance>(query, [
      input.request_id,
      input.item_id,
      input.issued_by,
      input.quantity_issued,
      input.recipient_name,
      input.recipient_room,
      input.recipient_dept,
      input.issued_date,
    ]);
    return rows[0];
  }

  async delete(id: number, client?: TransactionClient): Promise<boolean> {
    const query = 'DELETE FROM item_issuances WHERE id = $1';
    const executor = client || pool;
    const { rowCount } = await executor.query(query, [id]);
    return rowCount !== null && rowCount > 0;
  }

  async getApprovedRequest(requestId: number): Promise<ItemRequest | null> {
    const query = 'SELECT * FROM item_requests WHERE id = $1 AND status = \'approved\'';
    const { rows } = await pool.query<ItemRequest>(query, [requestId]);
    return rows[0] || null;
  }

  async getIssuedQuantityForRequest(requestId: number): Promise<number> {
    const query = 'SELECT COALESCE(SUM(quantity_issued), 0)::int AS total FROM item_issuances WHERE request_id = $1';
    const { rows } = await pool.query<{ total: number }>(query, [requestId]);
    return rows[0].total;
  }

  async getItemStock(itemId: number, client: TransactionClient): Promise<number> {
    const query = 'SELECT current_stock FROM items WHERE id = $1 FOR UPDATE';
    const { rows } = await client.query<{ current_stock: number }>(query, [itemId]);
    if (rows.length === 0) {
      throw new Error(`Item ${itemId} not found`);
    }
    return rows[0].current_stock;
  }

  async findRequestById(requestId: number): Promise<ItemRequest | null> {
    const query = 'SELECT * FROM item_requests WHERE id = $1';
    const { rows } = await pool.query<ItemRequest>(query, [requestId]);
    return rows[0] || null;
  }
}

export const issuancesRepository = new IssuancesRepository();
