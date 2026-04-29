import { z } from 'zod';

export const filterAuditLogsSchema = z.object({
  user_id: z.number().int().positive().optional(),
  action: z.string().max(100).optional(),
  table_name: z.string().max(100).optional(),
  record_id: z.number().int().positive().optional(),
  date_from: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Date must be YYYY-MM-DD').optional(),
  date_to: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Date must be YYYY-MM-DD').optional(),
  page: z.number().int().min(1).default(1).optional(),
  limit: z.number().int().min(1).max(100).default(50).optional(),
});

export type FilterAuditLogsInput = z.infer<typeof filterAuditLogsSchema>;
