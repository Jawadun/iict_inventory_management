import { z } from 'zod';

export const createRequestSchema = z.object({
  item_id: z.number().int().positive('Item ID must be a positive integer'),
  quantity_requested: z.number().int().positive('Quantity must be greater than zero'),
  purpose: z.string().max(500, 'Purpose must be at most 500 characters').optional().or(z.literal('')),
  department: z.string().max(150, 'Department must be at most 150 characters').optional().or(z.literal('')),
  recipient_room: z.string().max(100, 'Recipient room must be at most 100 characters').optional().or(z.literal('')),
});

export const approveRequestSchema = z.object({
  note: z.string().max(500).optional(),
});

export const rejectRequestSchema = z.object({
  rejection_reason: z.string().min(1, 'Rejection reason is required').max(500, 'Rejection reason must be at most 500 characters'),
});

export const filterRequestsSchema = z.object({
  item_id: z.number().int().positive().optional(),
  requested_by: z.number().int().positive().optional(),
  status: z.enum(['pending', 'approved', 'rejected', 'issued']).optional(),
  department: z.string().max(150).optional(),
  page: z.number().int().min(1).default(1).optional(),
  limit: z.number().int().min(1).max(100).default(20).optional(),
});

export type CreateRequestInput = z.infer<typeof createRequestSchema>;
export type ApproveRequestInput = z.infer<typeof approveRequestSchema>;
export type RejectRequestInput = z.infer<typeof rejectRequestSchema>;
export type FilterRequestsInput = z.infer<typeof filterRequestsSchema>;
