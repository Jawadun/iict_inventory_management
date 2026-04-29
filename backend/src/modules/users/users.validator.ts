import { z } from 'zod';
import { ROLES } from '../../shared/constants/roles';

export const createUserSchema = z.object({
  name: z.string().min(1, 'Name is required').max(150, 'Name must be at most 150 characters'),
  email: z.string().email('Invalid email format').max(255, 'Email must be at most 255 characters'),
  password: z.string().min(8, 'Password must be at least 8 characters').max(128, 'Password must be at most 128 characters'),
  role: z.enum([ROLES.ADMIN, ROLES.INVENTORY_MANAGER, ROLES.STAFF]).default(ROLES.STAFF),
});

export const updateUserSchema = z.object({
  name: z.string().min(1, 'Name is required').max(150).optional(),
  email: z.string().email('Invalid email format').max(255).optional(),
  role: z.enum([ROLES.ADMIN, ROLES.INVENTORY_MANAGER, ROLES.STAFF]).optional(),
  is_active: z.boolean().optional(),
});

export type CreateUserInput = z.infer<typeof createUserSchema>;
export type UpdateUserInput = z.infer<typeof updateUserSchema>;
