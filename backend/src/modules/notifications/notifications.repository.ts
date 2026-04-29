import { pool, type TransactionClient } from '../../config/database';
import type { Notification } from '../../shared/types/db.types';

interface ListFilters {
  type?: string;
  is_read?: boolean;
}

interface ListResult {
  rows: Notification[];
  total: number;
}

class NotificationsRepository {
  async list(
    userId: number,
    filters: ListFilters,
    limit: number,
    offset: number
  ): Promise<ListResult> {
    const conditions = ['n.user_id = $1'];
    const values: unknown[] = [userId];
    let paramIndex = 2;

    if (filters.type) {
      conditions.push(`n.type = $${paramIndex}`);
      values.push(filters.type);
      paramIndex++;
    }

    if (filters.is_read !== undefined) {
      conditions.push(`n.is_read = $${paramIndex}`);
      values.push(filters.is_read);
      paramIndex++;
    }

    const whereClause = `WHERE ${conditions.join(' AND ')}`;

    const countQuery = `SELECT COUNT(*)::int AS total FROM notifications n ${whereClause}`;
    const { rows: countRows } = await pool.query<{ total: number }>(countQuery, values);

    const dataQuery = `
      SELECT n.id, n.user_id, n.title, n.message, n.type, n.is_read, n.created_at
      FROM notifications n
      ${whereClause}
      ORDER BY n.created_at DESC
      LIMIT $${paramIndex} OFFSET $${paramIndex + 1}
    `;
    const { rows } = await pool.query<Notification>(dataQuery, [...values, limit, offset]);

    return { rows, total: countRows[0].total };
  }

  async findById(id: number, userId: number): Promise<Notification | null> {
    const query = 'SELECT * FROM notifications WHERE id = $1 AND user_id = $2';
    const { rows } = await pool.query<Notification>(query, [id, userId]);
    return rows[0] || null;
  }

  async countUnread(userId: number): Promise<number> {
    const query = 'SELECT COUNT(*)::int AS total FROM notifications WHERE user_id = $1 AND is_read = false';
    const { rows } = await pool.query<{ total: number }>(query, [userId]);
    return rows[0].total;
  }

  async create(
    input: {
      user_id: number;
      title: string;
      message: string;
      type: string;
    },
    client?: TransactionClient
  ): Promise<Notification> {
    const query = `
      INSERT INTO notifications (user_id, title, message, type)
      VALUES ($1, $2, $3, $4)
      RETURNING *
    `;
    const executor = client || pool;
    const { rows } = await executor.query<Notification>(query, [
      input.user_id,
      input.title,
      input.message,
      input.type,
    ]);
    return rows[0];
  }

  async markAsRead(id: number, userId: number): Promise<Notification | null> {
    const query = `
      UPDATE notifications
      SET is_read = true
      WHERE id = $1 AND user_id = $2
      RETURNING *
    `;
    const { rows } = await pool.query<Notification>(query, [id, userId]);
    return rows[0] || null;
  }

  async markAllAsRead(userId: number): Promise<number> {
    const query = `
      UPDATE notifications
      SET is_read = true
      WHERE user_id = $1 AND is_read = false
    `;
    const { rowCount } = await pool.query(query, [userId]);
    return rowCount || 0;
  }

  async markManyAsRead(ids: number[], userId: number): Promise<number> {
    const query = `
      UPDATE notifications
      SET is_read = true
      WHERE id = ANY($1::int[]) AND user_id = $2
    `;
    const { rowCount } = await pool.query(query, [ids, userId]);
    return rowCount || 0;
  }

  async delete(id: number, userId: number): Promise<boolean> {
    const query = 'DELETE FROM notifications WHERE id = $1 AND user_id = $2';
    const { rowCount } = await pool.query(query, [id, userId]);
    return rowCount !== null && rowCount > 0;
  }
}

export const notificationsRepository = new NotificationsRepository();
