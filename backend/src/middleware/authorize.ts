import type { Request, Response, NextFunction } from 'express';
import { ForbiddenError } from '../shared/errors/AppError';

type Role = 'admin' | 'inventory_manager' | 'staff';

export function authorize(allowedRoles: Role[]) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    if (!req.user) {
      return next(new ForbiddenError('Authentication required'));
    }

    if (!allowedRoles.includes(req.user.role as Role)) {
      return next(new ForbiddenError('Insufficient permissions'));
    }

    next();
  };
}
