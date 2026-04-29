import { z } from 'zod';

const TENDER_STATUSES = ['draft', 'published', 'closed', 'cancelled'] as const;

export const createTenderSchema = z.object({
  title: z.string().min(1, 'Title is required').max(300, 'Title must be at most 300 characters'),
  rfq_number: z.string().max(100, 'RFQ number must be at most 100 characters').optional().or(z.literal('')),
  description: z.string().max(2000, 'Description must be at most 2000 characters').optional().or(z.literal('')),
  submission_deadline: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Deadline must be in YYYY-MM-DD format').optional(),
  status: z.enum(TENDER_STATUSES).default('draft'),
});

export const updateTenderSchema = z.object({
  title: z.string().min(1, 'Title is required').max(300).optional(),
  rfq_number: z.string().max(100).optional(),
  description: z.string().max(2000).optional(),
  submission_deadline: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Deadline must be in YYYY-MM-DD format').optional(),
  status: z.enum(TENDER_STATUSES).optional(),
});

export const filterTendersSchema = z.object({
  status: z.enum(TENDER_STATUSES).optional(),
  created_by: z.number().int().positive().optional(),
  q: z.string().max(200).optional(),
  page: z.number().int().min(1).default(1).optional(),
  limit: z.number().int().min(1).max(100).default(20).optional(),
});

export type CreateTenderInput = z.infer<typeof createTenderSchema>;
export type UpdateTenderInput = z.infer<typeof updateTenderSchema>;
