import { pool } from '../../config/database';
import type { User } from '../../shared/types/db.types';

class AuthRepository {
  async findByEmail(email: string): Promise<User | null> {
    const query = 'SELECT * FROM users WHERE email = $1';
    const { rows } = await pool.query<User>(query, [email]);
    return rows[0] || null;
  }

  async findById(id: number): Promise<User | null> {
    const query = 'SELECT id, name, email, role, is_active, created_at FROM users WHERE id = $1';
    const { rows } = await pool.query<User>(query, [id]);
    return rows[0] || null;
  }

  async emailExists(email: string): Promise<boolean> {
    const query = 'SELECT 1 FROM users WHERE email = $1';
    const { rows } = await pool.query(query, [email]);
    return rows.length > 0;
  }

  async createUser(
    name: string,
    email: string,
    passwordHash: string,
    role: string
  ): Promise<User> {
    const query = `
      INSERT INTO users (name, email, password_hash, role)
      VALUES ($1, $2, $3, $4)
      RETURNING id, name, email, role, is_active, created_at
    `;
    const { rows } = await pool.query<User>(query, [name, email, passwordHash, role]);
    return rows[0];
  }
}

export const authRepository = new AuthRepository();
