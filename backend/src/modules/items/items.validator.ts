import { z } from 'zod';

export const createItemSchema = z.object({
  category_id: z.number().int().positive('Category ID must be a positive integer'),
  name: z.string().min(1, 'Name is required').max(200, 'Name must be at most 200 characters'),
  description: z.string().max(1000, 'Description must be at most 1000 characters').optional().or(z.literal('')),
  unit: z.string().min(1, 'Unit is required').max(50, 'Unit must be at most 50 characters'),
  low_stock_threshold: z.number().int().min(0, 'Low stock threshold must be 0 or greater').default(0),
});

export const updateItemSchema = z.object({
  category_id: z.number().int().positive().optional(),
  name: z.string().min(1, 'Name is required').max(200).optional(),
  description: z.string().max(1000).optional().or(z.literal('')),
  unit: z.string().min(1, 'Unit is required').max(50).optional(),
  low_stock_threshold: z.number().int().min(0, 'Low stock threshold must be 0 or greater').optional(),
});

export type CreateItemInput = z.infer<typeof createItemSchema>;
export type UpdateItemInput = z.infer<typeof updateItemSchema>;
