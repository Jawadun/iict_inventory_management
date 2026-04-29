import { z } from 'zod';

export const createIssuanceSchema = z.object({
  request_id: z.number().int().positive().optional(),
  item_id: z.number().int().positive('Item ID must be a positive integer'),
  quantity_issued: z.number().int().positive('Quantity must be greater than zero'),
  recipient_name: z.string().max(150).optional().or(z.literal('')),
  recipient_room: z.string().max(100).optional().or(z.literal('')),
  recipient_dept: z.string().max(150).optional().or(z.literal('')),
  issued_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Date must be in YYYY-MM-DD format').optional(),
});

export type CreateIssuanceInput = z.infer<typeof createIssuanceSchema>;
