import { pool, type TransactionClient } from '../../config/database';
import type { User } from '../../shared/types/db.types';

interface ListFilters {
  role?: string;
  is_active?: boolean;
  q?: string;
}

interface ListResult {
  rows: Array<{
    id: number;
    name: string;
    email: string;
    role: string;
    is_active: boolean;
    created_at: Date;
  }>;
  total: number;
}

class UsersRepository {
  async list(
    filters: ListFilters,
    limit: number,
    offset: number
  ): Promise<ListResult> {
    const conditions: string[] = [];
    const values: unknown[] = [];
    let paramIndex = 1;

    if (filters.role) {
      conditions.push(`role = $${paramIndex}`);
      values.push(filters.role);
      paramIndex++;
    }

    if (filters.is_active !== undefined) {
      conditions.push(`is_active = $${paramIndex}`);
      values.push(filters.is_active);
      paramIndex++;
    }

    if (filters.q) {
      conditions.push(`(name ILIKE $${paramIndex} OR email ILIKE $${paramIndex})`);
      values.push(`%${filters.q}%`);
      paramIndex++;
    }

    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

    const countQuery = `SELECT COUNT(*)::int AS total FROM users ${whereClause}`;
    const { rows: countRows } = await pool.query<{ total: number }>(countQuery, values);

    const dataQuery = `
      SELECT id, name, email, role, is_active, created_at
      FROM users
      ${whereClause}
      ORDER BY created_at DESC
      LIMIT $${paramIndex} OFFSET $${paramIndex + 1}
    `;
    const { rows } = await pool.query<User>(dataQuery, [...values, limit, offset]);

    return { rows, total: countRows[0].total };
  }

  async findById(id: number): Promise<User | null> {
    const query = 'SELECT * FROM users WHERE id = $1';
    const { rows } = await pool.query<User>(query, [id]);
    return rows[0] || null;
  }

  async findByEmail(email: string): Promise<User | null> {
    const query = 'SELECT * FROM users WHERE email = $1';
    const { rows } = await pool.query<User>(query, [email]);
    return rows[0] || null;
  }

  async emailExists(email: string, excludeId?: number): Promise<boolean> {
    let query = 'SELECT 1 FROM users WHERE email = $1';
    const values: unknown[] = [email];

    if (excludeId) {
      query += ' AND id != $2';
      values.push(excludeId);
    }

    const { rows } = await pool.query(query, values);
    return rows.length > 0;
  }

  async create(
    name: string,
    email: string,
    passwordHash: string,
    role: string,
    client?: TransactionClient
  ): Promise<User> {
    const query = `
      INSERT INTO users (name, email, password_hash, role)
      VALUES ($1, $2, $3, $4)
      RETURNING id, name, email, role, is_active, created_at
    `;
    const executor = client || pool;
    const { rows } = await executor.query<User>(query, [name, email, passwordHash, role]);
    return rows[0];
  }

  async update(
    id: number,
    updates: {
      name?: string;
      email?: string;
      role?: string;
      is_active?: boolean;
      password_hash?: string;
    },
    client?: TransactionClient
  ): Promise<User> {
    const fields: string[] = [];
    const values: unknown[] = [];
    let paramIndex = 1;

    if (updates.name !== undefined) {
      fields.push(`name = $${paramIndex}`);
      values.push(updates.name);
      paramIndex++;
    }
    if (updates.email !== undefined) {
      fields.push(`email = $${paramIndex}`);
      values.push(updates.email);
      paramIndex++;
    }
    if (updates.role !== undefined) {
      fields.push(`role = $${paramIndex}`);
      values.push(updates.role);
      paramIndex++;
    }
    if (updates.is_active !== undefined) {
      fields.push(`is_active = $${paramIndex}`);
      values.push(updates.is_active);
      paramIndex++;
    }
    if (updates.password_hash !== undefined) {
      fields.push(`password_hash = $${paramIndex}`);
      values.push(updates.password_hash);
      paramIndex++;
    }

    values.push(id);

    const query = `
      UPDATE users
      SET ${fields.join(', ')}
      WHERE id = $${paramIndex}
      RETURNING id, name, email, role, is_active, created_at
    `;

    const executor = client || pool;
    const { rows } = await executor.query<User>(query, values);
    return rows[0];
  }

  async deactivate(id: number, client?: TransactionClient): Promise<User> {
    return this.update(id, { is_active: false }, client);
  }
}

export const usersRepository = new UsersRepository();
