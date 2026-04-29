import { pool, type TransactionClient } from '../../config/database';
import type { ItemReceipt } from '../../shared/types/db.types';

interface ListFilters {
  item_id?: number;
  received_by?: number;
  quality_status?: string;
  bill_status?: string;
  date_from?: string;
  date_to?: string;
}

interface ReceiptWithDetails {
  id: number;
  item_id: number;
  item_name: string;
  received_by: number;
  received_by_name: string;
  quantity_received: number;
  supplier_name: string | null;
  challan_no: string | null;
  quality_status: string;
  bill_status: string;
  receipt_date: Date;
  created_at: Date;
}

interface ListResult {
  rows: ReceiptWithDetails[];
  total: number;
}

class ReceiptsRepository {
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
    if (filters.received_by) {
      conditions.push(`r.received_by = $${paramIndex}`);
      values.push(filters.received_by);
      paramIndex++;
    }
    if (filters.quality_status) {
      conditions.push(`r.quality_status = $${paramIndex}`);
      values.push(filters.quality_status);
      paramIndex++;
    }
    if (filters.bill_status) {
      conditions.push(`r.bill_status = $${paramIndex}`);
      values.push(filters.bill_status);
      paramIndex++;
    }
    if (filters.date_from) {
      conditions.push(`r.receipt_date >= $${paramIndex}`);
      values.push(filters.date_from);
      paramIndex++;
    }
    if (filters.date_to) {
      conditions.push(`r.receipt_date <= $${paramIndex}`);
      values.push(filters.date_to);
      paramIndex++;
    }

    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

    const countQuery = `SELECT COUNT(*)::int AS total FROM item_receipts r ${whereClause}`;
    const { rows: countRows } = await pool.query<{ total: number }>(countQuery, values);

    const dataQuery = `
      SELECT
        r.id,
        r.item_id,
        i.name AS item_name,
        r.received_by,
        u.name AS received_by_name,
        r.quantity_received,
        r.supplier_name,
        r.challan_no,
        r.quality_status,
        r.bill_status,
        r.receipt_date,
        r.created_at
      FROM item_receipts r
      JOIN items i ON i.id = r.item_id
      JOIN users u ON u.id = r.received_by
      ${whereClause}
      ORDER BY r.receipt_date DESC, r.created_at DESC
      LIMIT $${paramIndex} OFFSET $${paramIndex + 1}
    `;
    const { rows } = await pool.query<ReceiptWithDetails>(dataQuery, [...values, limit, offset]);

    return { rows, total: countRows[0].total };
  }

  async findById(id: number): Promise<ReceiptWithDetails | null> {
    const query = `
      SELECT
        r.id,
        r.item_id,
        i.name AS item_name,
        r.received_by,
        u.name AS received_by_name,
        r.quantity_received,
        r.supplier_name,
        r.challan_no,
        r.quality_status,
        r.bill_status,
        r.receipt_date,
        r.created_at
      FROM item_receipts r
      JOIN items i ON i.id = r.item_id
      JOIN users u ON u.id = r.received_by
      WHERE r.id = $1
    `;
    const { rows } = await pool.query<ReceiptWithDetails>(query, [id]);
    return rows[0] || null;
  }

  async create(
    input: {
      item_id: number;
      received_by: number;
      quantity_received: number;
      supplier_name: string | null;
      challan_no: string | null;
      quality_status: string;
      bill_status: string;
      receipt_date: Date;
    },
    client: TransactionClient
  ): Promise<ItemReceipt> {
    const query = `
      INSERT INTO item_receipts (item_id, received_by, quantity_received, supplier_name, challan_no, quality_status, bill_status, receipt_date)
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
      RETURNING *
    `;
    const { rows } = await client.query<ItemReceipt>(query, [
      input.item_id,
      input.received_by,
      input.quantity_received,
      input.supplier_name,
      input.challan_no,
      input.quality_status,
      input.bill_status,
      input.receipt_date,
    ]);
    return rows[0];
  }

  async update(
    id: number,
    updates: {
      supplier_name?: string | null;
      challan_no?: string | null;
      quality_status?: string;
      bill_status?: string;
      receipt_date?: Date;
    },
    client?: TransactionClient
  ): Promise<ItemReceipt> {
    const fields: string[] = [];
    const values: unknown[] = [];
    let paramIndex = 1;

    if (updates.supplier_name !== undefined) {
      fields.push(`supplier_name = $${paramIndex}`);
      values.push(updates.supplier_name);
      paramIndex++;
    }
    if (updates.challan_no !== undefined) {
      fields.push(`challan_no = $${paramIndex}`);
      values.push(updates.challan_no);
      paramIndex++;
    }
    if (updates.quality_status !== undefined) {
      fields.push(`quality_status = $${paramIndex}`);
      values.push(updates.quality_status);
      paramIndex++;
    }
    if (updates.bill_status !== undefined) {
      fields.push(`bill_status = $${paramIndex}`);
      values.push(updates.bill_status);
      paramIndex++;
    }
    if (updates.receipt_date !== undefined) {
      fields.push(`receipt_date = $${paramIndex}`);
      values.push(updates.receipt_date);
      paramIndex++;
    }

    values.push(id);

    const query = `
      UPDATE item_receipts
      SET ${fields.join(', ')}
      WHERE id = $${paramIndex}
      RETURNING *
    `;

    const executor = client || pool;
    const { rows } = await executor.query<ItemReceipt>(query, values);
    return rows[0];
  }

  async delete(id: number, client?: TransactionClient): Promise<boolean> {
    const query = 'DELETE FROM item_receipts WHERE id = $1';
    const executor = client || pool;
    const { rowCount } = await executor.query(query, [id]);
    return rowCount !== null && rowCount > 0;
  }

  async getItemStock(itemId: number, client: TransactionClient): Promise<number> {
    const query = 'SELECT current_stock FROM items WHERE id = $1 FOR UPDATE';
    const { rows } = await client.query<{ current_stock: number }>(query, [itemId]);
    if (rows.length === 0) {
      throw new Error(`Item ${itemId} not found`);
    }
    return rows[0].current_stock;
  }

  async getPendingRequestsForItem(itemId: number): Promise<number> {
    const query = 'SELECT COUNT(*)::int AS count FROM item_requests WHERE item_id = $1 AND status = \'pending\'';
    const { rows } = await pool.query<{ count: number }>(query, [itemId]);
    return rows[0].count;
  }
}

export const receiptsRepository = new ReceiptsRepository();
