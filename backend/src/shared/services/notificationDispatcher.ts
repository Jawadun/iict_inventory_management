import type { TransactionClient } from '../../config/database';

export interface NotificationEntry {
  userId: number;
  title: string;
  message: string;
  type: 'info' | 'warning' | 'alert' | 'success';
}

class NotificationDispatcherService {
  async notifyUser(entry: NotificationEntry, client?: TransactionClient): Promise<void> {
    const query = `
      INSERT INTO notifications (user_id, title, message, type)
      VALUES ($1, $2, $3, $4)
    `;

    const values = [entry.userId, entry.title, entry.message, entry.type];

    if (client) {
      await client.query(query, values);
    } else {
      const { pool } = await import('../../config/database');
      await pool.query(query, values);
    }
  }

  async notifyByRole(
    role: string,
    title: string,
    message: string,
    type: 'info' | 'warning' | 'alert' | 'success',
    client?: TransactionClient
  ): Promise<void> {
    const query = `
      INSERT INTO notifications (user_id, title, message, type)
      SELECT id, $1, $2, $3 FROM users WHERE role = $4 AND is_active = true
    `;

    const values = [title, message, type, role];

    if (client) {
      await client.query(query, values);
    } else {
      const { pool } = await import('../../config/database');
      await pool.query(query, values);
    }
  }

  async notifyAll(
    title: string,
    message: string,
    type: 'info' | 'warning' | 'alert' | 'success',
    client?: TransactionClient
  ): Promise<void> {
    const query = `
      INSERT INTO notifications (user_id, title, message, type)
      SELECT id, $1, $2, $3 FROM users WHERE is_active = true
    `;

    const values = [title, message, type];

    if (client) {
      await client.query(query, values);
    } else {
      const { pool } = await import('../../config/database');
      await pool.query(query, values);
    }
  }
}

export const notificationDispatcher = new NotificationDispatcherService();
