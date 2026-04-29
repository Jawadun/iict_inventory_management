import { z } from 'zod';

export const createReceiptSchema = z.object({
  item_id: z.number().int().positive('Item ID must be a positive integer'),
  quantity_received: z.number().int().positive('Quantity must be greater than zero'),
  supplier_name: z.string().max(200).optional().or(z.literal('')),
  challan_no: z.string().max(100).optional().or(z.literal('')),
  quality_status: z.enum(['good', 'damaged', 'partial']).default('good'),
  bill_status: z.enum(['paid', 'unpaid', 'pending']).default('unpaid'),
  receipt_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Date must be in YYYY-MM-DD format').optional(),
});

export const updateReceiptSchema = z.object({
  supplier_name: z.string().max(200).optional(),
  challan_no: z.string().max(100).optional(),
  quality_status: z.enum(['good', 'damaged', 'partial']).optional(),
  bill_status: z.enum(['paid', 'unpaid', 'pending']).optional(),
  receipt_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Date must be in YYYY-MM-DD format').optional(),
});

export type CreateReceiptInput = z.infer<typeof createReceiptSchema>;
export type UpdateReceiptInput = z.infer<typeof updateReceiptSchema>;
