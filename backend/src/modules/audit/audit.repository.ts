import { pool, type TransactionClient } from '../../config/database';
import type { AuditLog } from '../../shared/types/db.types';

interface ListFilters {
  user_id?: number;
  action?: string;
  table_name?: string;
  record_id?: number;
  date_from?: string;
  date_to?: string;
}

interface AuditLogWithDetails {
  id: number;
  user_id: number | null;
  user_name: string | null;
  action: string;
  table_name: string | null;
  record_id: number | null;
  details: string | null;
  created_at: Date;
}

interface ListResult {
  rows: AuditLogWithDetails[];
  total: number;
}

class AuditRepository {
  async list(
    filters: ListFilters,
    limit: number,
    offset: number
  ): Promise<ListResult> {
    const conditions: string[] = [];
    const values: unknown[] = [];
    let paramIndex = 1;

    if (filters.user_id) {
      conditions.push(`a.user_id = $${paramIndex}`);
      values.push(filters.user_id);
      paramIndex++;
    }

    if (filters.action) {
      conditions.push(`a.action = $${paramIndex}`);
      values.push(filters.action);
      paramIndex++;
    }

    if (filters.table_name) {
      conditions.push(`a.table_name = $${paramIndex}`);
      values.push(filters.table_name);
      paramIndex++;
    }

    if (filters.record_id) {
      conditions.push(`a.record_id = $${paramIndex}`);
      values.push(filters.record_id);
      paramIndex++;
    }

    if (filters.date_from) {
      conditions.push(`a.created_at >= $${paramIndex}`);
      values.push(filters.date_from);
      paramIndex++;
    }

    if (filters.date_to) {
      conditions.push(`a.created_at <= $${paramIndex}`);
      values.push(filters.date_to);
      paramIndex++;
    }

    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

    const countQuery = `SELECT COUNT(*)::int AS total FROM audit_logs a ${whereClause}`;
    const { rows: countRows } = await pool.query<{ total: number }>(countQuery, values);

    const dataQuery = `
      SELECT
        a.id,
        a.user_id,
        u.name AS user_name,
        a.action,
        a.table_name,
        a.record_id,
        a.details,
        a.created_at
      FROM audit_logs a
      LEFT JOIN users u ON u.id = a.user_id
      ${whereClause}
      ORDER BY a.created_at DESC
      LIMIT $${paramIndex} OFFSET $${paramIndex + 1}
    `;
    const { rows } = await pool.query<AuditLogWithDetails>(dataQuery, [...values, limit, offset]);

    return { rows, total: countRows[0].total };
  }

  async findById(id: number): Promise<AuditLogWithDetails | null> {
    const query = `
      SELECT
        a.id,
        a.user_id,
        u.name AS user_name,
        a.action,
        a.table_name,
        a.record_id,
        a.details,
        a.created_at
      FROM audit_logs a
      LEFT JOIN users u ON u.id = a.user_id
      WHERE a.id = $1
    `;
    const { rows } = await pool.query<AuditLogWithDetails>(query, [id]);
    return rows[0] || null;
  }

  async log(
    input: {
      user_id: number | null;
      action: string;
      table_name: string | null;
      record_id: number | null;
      details: string | null;
    },
    client: TransactionClient
  ): Promise<AuditLog> {
    const query = `
      INSERT INTO audit_logs (user_id, action, table_name, record_id, details)
      VALUES ($1, $2, $3, $4, $5)
      RETURNING *
    `;
    const { rows } = await client.query<AuditLog>(query, [
      input.user_id,
      input.action,
      input.table_name,
      input.record_id,
      input.details,
    ]);
    return rows[0];
  }
}

export const auditRepository = new AuditRepository();
