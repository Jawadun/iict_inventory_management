import { z } from 'zod';
import { ROLES } from '../../shared/constants/roles';

export const registerSchema = z.object({
  name: z.string().min(1, 'Name is required').max(150, 'Name must be at most 150 characters'),
  email: z.string().email('Invalid email format').max(255, 'Email must be at most 255 characters'),
  password: z.string().min(8, 'Password must be at least 8 characters').max(128, 'Password must be at most 128 characters'),
  role: z.enum([ROLES.ADMIN, ROLES.INVENTORY_MANAGER, ROLES.STAFF]).default(ROLES.STAFF),
});

export const loginSchema = z.object({
  email: z.string().email('Invalid email format'),
  password: z.string().min(1, 'Password is required'),
});

export const refreshTokenSchema = z.object({
  refresh_token: z.string().min(1, 'Refresh token is required'),
});

export const updateProfileSchema = z.object({
  name: z.string().min(1, 'Name is required').max(150).optional(),
  current_password: z.string().min(1, 'Current password is required').optional(),
  new_password: z.string().min(8, 'New password must be at least 8 characters').max(128).optional(),
}).refine((data) => {
  if (data.new_password && !data.current_password) {
    return { success: false, error: { message: 'Current password is required to set a new password' } };
  }
  return { success: true };
});

export type RegisterInput = z.infer<typeof registerSchema>;
export type LoginInput = z.infer<typeof loginSchema>;
export type RefreshTokenInput = z.infer<typeof refreshTokenSchema>;
export type UpdateProfileInput = z.infer<typeof updateProfileSchema>;
