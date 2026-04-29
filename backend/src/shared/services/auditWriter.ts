import type { TransactionClient } from '../../config/database';

export interface AuditLogEntry {
  userId: number | null;
  action: string;
  tableName: string;
  recordId: number | null;
  details?: Record<string, unknown>;
}

class AuditWriterService {
  async log(entry: AuditLogEntry, client?: TransactionClient): Promise<void> {
    const query = `
      INSERT INTO audit_logs (user_id, action, table_name, record_id, details)
      VALUES ($1, $2, $3, $4, $5)
    `;

    const values = [
      entry.userId,
      entry.action,
      entry.tableName,
      entry.recordId,
      entry.details ? JSON.stringify(entry.details) : null,
    ];

    if (client) {
      await client.query(query, values);
    } else {
      const { pool } = await import('../../config/database');
      await pool.query(query, values);
    }
  }
}

export const auditWriter = new AuditWriterService();
