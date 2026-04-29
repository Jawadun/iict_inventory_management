import { pool, type TransactionClient } from '../../config/database';
import type { ItemRequest } from '../../shared/types/db.types';

interface ListFilters {
  item_id?: number;
  requested_by?: number;
  status?: string;
  department?: string;
}

interface RequestWithDetails {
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

interface ListResult {
  rows: RequestWithDetails[];
  total: number;
}

class RequestsRepository {
  async list(
    filters: ListFilters,
    limit: number,
    offset: number
  ): Promise<ListResult> {
    const conditions: string[] = [];
    const values: unknown[] = [];
    let paramIndex = 1;

    if (filters.item_id) {
      conditions.push(`r.item_id = $${paramIndex}`);
      values.push(filters.item_id);
      paramIndex++;
    }
    if (filters.requested_by) {
      conditions.push(`r.requested_by = $${paramIndex}`);
      values.push(filters.requested_by);
      paramIndex++;
    }
    if (filters.status) {
      conditions.push(`r.status = $${paramIndex}`);
      values.push(filters.status);
      paramIndex++;
    }
    if (filters.department) {
      conditions.push(`r.department ILIKE $${paramIndex}`);
      values.push(`%${filters.department}%`);
      paramIndex++;
    }

    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

    const countQuery = `SELECT COUNT(*)::int AS total FROM item_requests r ${whereClause}`;
    const { rows: countRows } = await pool.query<{ total: number }>(countQuery, values);

    const dataQuery = `
      SELECT
        r.id,
        r.item_id,
        i.name AS item_name,
        r.requested_by,
        req.name AS requested_by_name,
        r.approved_by,
        app.name AS approved_by_name,
        r.quantity_requested,
        r.purpose,
        r.department,
        r.recipient_room,
        r.status,
        r.rejection_reason,
        r.requested_at,
        r.reviewed_at
      FROM item_requests r
      JOIN items i ON i.id = r.item_id
      JOIN users req ON req.id = r.requested_by
      LEFT JOIN users app ON app.id = r.approved_by
      ${whereClause}
      ORDER BY r.requested_at DESC
      LIMIT $${paramIndex} OFFSET $${paramIndex + 1}
    `;
    const { rows } = await pool.query<RequestWithDetails>(dataQuery, [...values, limit, offset]);

    return { rows, total: countRows[0].total };
  }

  async getPending(
    limit: number,
    offset: number
  ): Promise<ListResult> {
    const countQuery = 'SELECT COUNT(*)::int AS total FROM item_requests WHERE status = \'pending\'';
    const { rows: countRows } = await pool.query<{ total: number }>(countQuery);

    const dataQuery = `
      SELECT
        r.id,
        r.item_id,
        i.name AS item_name,
        r.requested_by,
        req.name AS requested_by_name,
        r.approved_by,
        app.name AS approved_by_name,
        r.quantity_requested,
        r.purpose,
        r.department,
        r.recipient_room,
        r.status,
        r.rejection_reason,
        r.requested_at,
        r.reviewed_at
      FROM item_requests r
      JOIN items i ON i.id = r.item_id
      JOIN users req ON req.id = r.requested_by
      LEFT JOIN users app ON app.id = r.approved_by
      WHERE r.status = 'pending'
      ORDER BY r.requested_at ASC
      LIMIT $1 OFFSET $2
    `;
    const { rows } = await pool.query<RequestWithDetails>(dataQuery, [limit, offset]);

    return { rows, total: countRows[0].total };
  }

  async findById(id: number): Promise<RequestWithDetails | null> {
    const query = `
      SELECT
        r.id,
        r.item_id,
        i.name AS item_name,
        r.requested_by,
        req.name AS requested_by_name,
        r.approved_by,
        app.name AS approved_by_name,
        r.quantity_requested,
        r.purpose,
        r.department,
        r.recipient_room,
        r.status,
        r.rejection_reason,
        r.requested_at,
        r.reviewed_at
      FROM item_requests r
      JOIN items i ON i.id = r.item_id
      JOIN users req ON req.id = r.requested_by
      LEFT JOIN users app ON app.id = r.approved_by
      WHERE r.id = $1
    `;
    const { rows } = await pool.query<RequestWithDetails>(query, [id]);
    return rows[0] || null;
  }

  async findRawById(id: number): Promise<ItemRequest | null> {
    const query = 'SELECT * FROM item_requests WHERE id = $1';
    const { rows } = await pool.query<ItemRequest>(query, [id]);
    return rows[0] || null;
  }

  async create(
    input: {
      item_id: number;
      requested_by: number;
      quantity_requested: number;
      purpose: string | null;
      department: string | null;
      recipient_room: string | null;
    },
    client?: TransactionClient
  ): Promise<ItemRequest> {
    const query = `
      INSERT INTO item_requests (item_id, requested_by, quantity_requested, purpose, department, recipient_room)
      VALUES ($1, $2, $3, $4, $5, $6)
      RETURNING *
    `;
    const executor = client || pool;
    const { rows } = await executor.query<ItemRequest>(query, [
      input.item_id,
      input.requested_by,
      input.quantity_requested,
      input.purpose,
      input.department,
      input.recipient_room,
    ]);
    return rows[0];
  }

  async updateStatus(
    id: number,
    status: 'approved' | 'rejected',
    approvedBy: number,
    reviewedAt: Date,
    rejectionReason: string | null,
    client: TransactionClient
  ): Promise<ItemRequest> {
    const query = `
      UPDATE item_requests
      SET status = $1, approved_by = $2, reviewed_at = $3, rejection_reason = $4
      WHERE id = $5
      RETURNING *
    `;
    const { rows } = await client.query<ItemRequest>(query, [
      status,
      approvedBy,
      reviewedAt,
      rejectionReason,
      id,
    ]);
    return rows[0];
  }

  async markAsIssued(id: number, client: TransactionClient): Promise<ItemRequest> {
    const query = `
      UPDATE item_requests
      SET status = 'issued'
      WHERE id = $1 AND status = 'approved'
      RETURNING *
    `;
    const { rows } = await client.query<ItemRequest>(query, [id]);
    return rows[0] || null;
  }

  async getApprovedRequestsForUser(userId: number, limit: number): Promise<RequestWithDetails[]> {
    const query = `
      SELECT
        r.id,
        r.item_id,
        i.name AS item_name,
        r.requested_by,
        req.name AS requested_by_name,
        r.approved_by,
        app.name AS approved_by_name,
        r.quantity_requested,
        r.purpose,
        r.department,
        r.recipient_room,
        r.status,
        r.rejection_reason,
        r.requested_at,
        r.reviewed_at
      FROM item_requests r
      JOIN items i ON i.id = r.item_id
      JOIN users req ON req.id = r.requested_by
      LEFT JOIN users app ON app.id = r.approved_by
      WHERE r.requested_by = $1 AND r.status = 'approved'
      ORDER BY r.reviewed_at DESC
      LIMIT $2
    `;
    const { rows } = await pool.query<RequestWithDetails>(query, [userId, limit]);
    return rows;
  }

  async getPendingCountForUser(userId: number): Promise<number> {
    const query = 'SELECT COUNT(*)::int FROM item_requests WHERE requested_by = $1 AND status = \'pending\'';
    const { rows } = await pool.query<{ count: number }>(query, [userId]);
    return rows[0].count;
  }
}

export const requestsRepository = new RequestsRepository();
