import type { Request, Response, NextFunction } from 'express';
import type { ZodSchema, ZodError } from 'zod';
import { ValidationError } from '../shared/errors/AppError';

export function validate(schema: ZodSchema, location: 'body' | 'query' | 'params' = 'body') {
  return (req: Request, _res: Response, next: NextFunction): void => {
    try {
      const parsed = schema.parse(req[location]);
      req[location] = parsed;
      next();
    } catch (error) {
      const zodError = error as ZodError;
      const details = zodError.issues.map((err) => ({
        field: err.path.join('.'),
        message: err.message,
      }));
      next(new ValidationError('Validation failed', details));
    }
  };
}
