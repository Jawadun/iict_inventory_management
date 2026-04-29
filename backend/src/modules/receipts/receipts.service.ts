import { receiptsRepository } from './receipts.repository';
import { transactionManager } from '../../shared/services/transactionManager';
import { auditWriter } from '../../shared/services/auditWriter';
import { notificationDispatcher } from '../../shared/services/notificationDispatcher';
import { AUDIT_ACTIONS } from '../../shared/constants/auditActions';
import { ROLES, MANAGER_ROLES } from '../../shared/constants/roles';
import {
  NotFoundError,
  ConflictError,
  ValidationError,
} from '../../shared/errors/AppError';
import type { TransactionClient } from '../../config/database';

interface CreateReceiptInput {
  item_id: number;
  quantity_received: number;
  supplier_name?: string;
  challan_no?: string;
  quality_status?: string;
  bill_status?: string;
  receipt_date?: string;
  actorId: number;
}

interface UpdateReceiptInput {
  supplier_name?: string;
  challan_no?: string;
  quality_status?: string;
  bill_status?: string;
  receipt_date?: string;
}

interface ListFilters {
  item_id?: number;
  received_by?: number;
  quality_status?: string;
  bill_status?: string;
  date_from?: string;
  date_to?: string;
}

interface PublicReceipt {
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

class ReceiptsService {
  async list(
    filters: ListFilters,
    page: number,
    limit: number
  ): Promise<{ receipts: PublicReceipt[]; total: number }> {
    const offset = (page - 1) * limit;
    const result = await receiptsRepository.list(filters, limit, offset);
    return { receipts: result.rows, total: result.total };
  }

  async getById(id: number): Promise<PublicReceipt> {
    const receipt = await receiptsRepository.findById(id);
    if (!receipt) {
      throw new NotFoundError('Receipt not found');
    }
    return receipt;
  }

  async create(input: CreateReceiptInput): Promise<PublicReceipt & { new_stock: number }> {
    if (!input.quantity_received || input.quantity_received < 1) {
      throw new ValidationError('Quantity received must be greater than zero', [
        { field: 'quantity_received', message: 'Must be a positive integer' },
      ]);
    }

    const receiptDate = input.receipt_date
      ? new Date(input.receipt_date)
      : new Date();

    let createdReceipt: PublicReceipt | null = null;
    let newStock = 0;

    await transactionManager.execute(async (client: TransactionClient) => {
      const receipt = await receiptsRepository.create(
        {
          item_id: input.item_id,
          received_by: input.actorId,
          quantity_received: input.quantity_received,
          supplier_name: input.supplier_name || null,
          challan_no: input.challan_no || null,
          quality_status: input.quality_status || 'good',
          bill_status: input.bill_status || 'unpaid',
          receipt_date: receiptDate,
        },
        client
      );

      createdReceipt = await receiptsRepository.findById(receipt.id);
      if (!createdReceipt) {
        throw new Error('Failed to retrieve created receipt');
      }

      newStock = await receiptsRepository.getItemStock(input.item_id, client);

      await auditWriter.log({
        userId: input.actorId,
        action: AUDIT_ACTIONS.RECEIPT_CREATED,
        tableName: 'item_receipts',
        recordId: receipt.id,
        details: {
          item_id: input.item_id,
          quantity_received: input.quantity_received,
          supplier_name: input.supplier_name,
          challan_no: input.challan_no,
          quality_status: receipt.quality_status,
          bill_status: receipt.bill_status,
          new_stock: newStock,
        },
      }, client);

      const pendingRequests = await receiptsRepository.getPendingRequestsForItem(input.item_id);
      if (pendingRequests > 0) {
        await notificationDispatcher.notifyByRole(
          ROLES.INVENTORY_MANAGER,
          'Stock replenished',
          `Received ${input.quantity_received} units of ${createdReceipt.item_name}. ${pendingRequests} pending request(s) for this item.`,
          'info',
          client
        );
      }
    });

    if (!createdReceipt) {
      throw new Error('Receipt creation failed');
    }

    return Object.assign({}, createdReceipt, { new_stock: newStock });
  }

  async update(
    id: number,
    input: UpdateReceiptInput,
    actorId: number
  ): Promise<PublicReceipt> {
    const existing = await receiptsRepository.findById(id);
    if (!existing) {
      throw new NotFoundError('Receipt not found');
    }

    const updates: {
      supplier_name?: string | null;
      challan_no?: string | null;
      quality_status?: string;
      bill_status?: string;
      receipt_date?: Date;
    } = {};

    if (input.supplier_name !== undefined) updates.supplier_name = input.supplier_name || null;
    if (input.challan_no !== undefined) updates.challan_no = input.challan_no || null;
    if (input.quality_status !== undefined) updates.quality_status = input.quality_status;
    if (input.bill_status !== undefined) updates.bill_status = input.bill_status;
    if (input.receipt_date !== undefined) updates.receipt_date = new Date(input.receipt_date);

    if (Object.keys(updates).length === 0) {
      return existing;
    }

    const updated = await receiptsRepository.update(id, updates);

    await auditWriter.log({
      userId: actorId,
      action: AUDIT_ACTIONS.RECEIPT_UPDATED,
      tableName: 'item_receipts',
      recordId: id,
      details: {
        updated_fields: Object.keys(updates),
        ...updates,
        receipt_date: updates.receipt_date ? updates.receipt_date.toISOString().split('T')[0] : undefined,
      },
    });

    return receiptsRepository.findById(id) as Promise<PublicReceipt>;
  }

  async delete(id: number, actorId: number): Promise<void> {
    const existing = await receiptsRepository.findById(id);
    if (!existing) {
      throw new NotFoundError('Receipt not found');
    }

    await transactionManager.execute(async (client: TransactionClient) => {
      const stockBefore = await receiptsRepository.getItemStock(existing.item_id, client);

      if (stockBefore < existing.quantity_received) {
        throw new ConflictError(
          `Cannot delete receipt: current stock (${stockBefore}) is less than received quantity (${existing.quantity_received}). Adjust stock manually before deleting this receipt.`,
          [
            {
              field: 'stock',
              message: `Current stock ${stockBefore} < received quantity ${existing.quantity_received}`,
            },
          ]
        );
      }

      const query = 'UPDATE items SET current_stock = current_stock - $1 WHERE id = $2';
      await client.query(query, [existing.quantity_received, existing.item_id]);

      await receiptsRepository.delete(id, client);

      await auditWriter.log({
        userId: actorId,
        action: AUDIT_ACTIONS.RECEIPT_DELETED,
        tableName: 'item_receipts',
        recordId: id,
        details: {
          item_id: existing.item_id,
          quantity_received: existing.quantity_received,
          stock_before: stockBefore,
          stock_after: stockBefore - existing.quantity_received,
        },
      }, client);
    });
  }
}

export const receiptsService = new ReceiptsService();
