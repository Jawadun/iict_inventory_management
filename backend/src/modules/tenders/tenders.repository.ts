import { pool, type TransactionClient } from '../../config/database';
import type { TenderNotice } from '../../shared/types/db.types';

interface ListFilters {
  status?: string;
  created_by?: number;
  q?: string;
  show_drafts?: boolean;
}

interface TenderWithDetails {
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

interface ListResult {
  rows: TenderWithDetails[];
  total: number;
}

class TendersRepository {
  async list(
    filters: ListFilters,
    limit: number,
    offset: number
  ): Promise<ListResult> {
    const conditions: string[] = [];
    const values: unknown[] = [];
    let paramIndex = 1;

    if (filters.status) {
      conditions.push(`t.status = $${paramIndex}`);
      values.push(filters.status);
      paramIndex++;
    }

    if (filters.created_by) {
      conditions.push(`t.created_by = $${paramIndex}`);
      values.push(filters.created_by);
      paramIndex++;
    }

    if (filters.q) {
      conditions.push(`(t.title ILIKE $${paramIndex} OR t.description ILIKE $${paramIndex})`);
      values.push(`%${filters.q}%`);
      paramIndex++;
    }

    if (!filters.show_drafts) {
      conditions.push(`t.status IN ('published', 'closed')`);
    }

    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

    const countQuery = `SELECT COUNT(*)::int AS total FROM tender_notices t ${whereClause}`;
    const { rows: countRows } = await pool.query<{ total: number }>(countQuery, values);

    const dataQuery = `
      SELECT
        t.id,
        t.created_by,
        u.name AS created_by_name,
        t.title,
        t.rfq_number,
        t.description,
        t.submission_deadline,
        t.status,
        t.published_at,
        t.created_at
      FROM tender_notices t
      JOIN users u ON u.id = t.created_by
      ${whereClause}
      ORDER BY t.created_at DESC
      LIMIT $${paramIndex} OFFSET $${paramIndex + 1}
    `;
    const { rows } = await pool.query<TenderWithDetails>(dataQuery, [...values, limit, offset]);

    return { rows, total: countRows[0].total };
  }

  async findById(id: number): Promise<TenderWithDetails | null> {
    const query = `
      SELECT
        t.id,
        t.created_by,
        u.name AS created_by_name,
        t.title,
        t.rfq_number,
        t.description,
        t.submission_deadline,
        t.status,
        t.published_at,
        t.created_at
      FROM tender_notices t
      JOIN users u ON u.id = t.created_by
      WHERE t.id = $1
    `;
    const { rows } = await pool.query<TenderWithDetails>(query, [id]);
    return rows[0] || null;
  }

  async findRawById(id: number): Promise<TenderNotice | null> {
    const query = 'SELECT * FROM tender_notices WHERE id = $1';
    const { rows } = await pool.query<TenderNotice>(query, [id]);
    return rows[0] || null;
  }

  async create(
    input: {
      created_by: number;
      title: string;
      rfq_number: string | null;
      description: string | null;
      submission_deadline: Date | null;
      status: string;
      published_at: Date | null;
    },
    client?: TransactionClient
  ): Promise<TenderNotice> {
    const query = `
      INSERT INTO tender_notices (created_by, title, rfq_number, description, submission_deadline, status, published_at)
      VALUES ($1, $2, $3, $4, $5, $6, $7)
      RETURNING *
    `;
    const executor = client || pool;
    const { rows } = await executor.query<TenderNotice>(query, [
      input.created_by,
      input.title,
      input.rfq_number,
      input.description,
      input.submission_deadline,
      input.status,
      input.published_at,
    ]);
    return rows[0];
  }

  async update(
    id: number,
    updates: {
      title?: string;
      rfq_number?: string | null;
      description?: string | null;
      submission_deadline?: Date | null;
      status?: string;
      published_at?: Date | null;
    },
    client?: TransactionClient
  ): Promise<TenderNotice> {
    const fields: string[] = [];
    const values: unknown[] = [];
    let paramIndex = 1;

    if (updates.title !== undefined) {
      fields.push(`title = $${paramIndex}`);
      values.push(updates.title);
      paramIndex++;
    }
    if (updates.rfq_number !== undefined) {
      fields.push(`rfq_number = $${paramIndex}`);
      values.push(updates.rfq_number);
      paramIndex++;
    }
    if (updates.description !== undefined) {
      fields.push(`description = $${paramIndex}`);
      values.push(updates.description);
      paramIndex++;
    }
    if (updates.submission_deadline !== undefined) {
      fields.push(`submission_deadline = $${paramIndex}`);
      values.push(updates.submission_deadline);
      paramIndex++;
    }
    if (updates.status !== undefined) {
      fields.push(`status = $${paramIndex}`);
      values.push(updates.status);
      paramIndex++;
    }
    if (updates.published_at !== undefined) {
      fields.push(`published_at = $${paramIndex}`);
      values.push(updates.published_at);
      paramIndex++;
    }

    values.push(id);

    const query = `
      UPDATE tender_notices
      SET ${fields.join(', ')}
      WHERE id = $${paramIndex}
      RETURNING *
    `;

    const executor = client || pool;
    const { rows } = await executor.query<TenderNotice>(query, values);
    return rows[0];
  }

  async delete(id: number, client?: TransactionClient): Promise<boolean> {
    const query = 'DELETE FROM tender_notices WHERE id = $1';
    const executor = client || pool;
    const { rowCount } = await executor.query(query, [id]);
    return rowCount !== null && rowCount > 0;
  }
}

export const tendersRepository = new TendersRepository();
