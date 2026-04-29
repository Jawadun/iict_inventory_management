import { z } from 'zod';

const NOTIFICATION_TYPES = ['info', 'warning', 'alert', 'success'] as const;

export const createNotificationSchema = z.object({
  user_id: z.number().int().positive('User ID must be a positive integer'),
  title: z.string().min(1, 'Title is required').max(200, 'Title must be at most 200 characters'),
  message: z.string().min(1, 'Message is required').max(1000, 'Message must be at most 1000 characters'),
  type: z.enum(NOTIFICATION_TYPES).default('info'),
});

export const markManyReadSchema = z.object({
  ids: z.array(z.number().int().positive()).min(1, 'At least one notification ID is required'),
});

export const filterNotificationsSchema = z.object({
  type: z.enum(NOTIFICATION_TYPES).optional(),
  is_read: z.enum(['true', 'false']).optional(),
  page: z.number().int().min(1).default(1).optional(),
  limit: z.number().int().min(1).max(100).default(20).optional(),
});

export type CreateNotificationInput = z.infer<typeof createNotificationSchema>;
export type MarkManyReadInput = z.infer<typeof markManyReadSchema>;
