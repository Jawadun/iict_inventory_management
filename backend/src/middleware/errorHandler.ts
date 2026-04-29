import type { Request, Response, NextFunction } from 'express';
import { AppError, InternalError } from '../shared/errors/AppError';

interface DatabaseError extends Error {
  code?: string;
  detail?: string;
  table?: string;
  constraint?: string;
}

export function errorHandler(
  err: Error,
  _req: Request,
  res: Response,
  _next: NextFunction
): void {
  if (err instanceof AppError) {
    res.status(err.statusCode).json({
      error: {
        code: err.code,
        message: err.message,
        details: err.details || [],
      },
    });
    return;
  }

  const dbErr = err as DatabaseError;

  if (dbErr.code === '23505') {
    res.status(409).json({
      error: {
        code: 'CONFLICT_ERROR',
        message: 'Resource already exists',
        details: dbErr.detail ? [{ field: 'unique_constraint', message: dbErr.detail }] : [],
      },
    });
    return;
  }

  if (dbErr.code === '23503') {
    res.status(409).json({
      error: {
        code: 'CONFLICT_ERROR',
        message: 'Referenced resource does not exist',
        details: dbErr.detail ? [{ field: 'foreign_key', message: dbErr.detail }] : [],
      },
    });
    return;
  }

  if (dbErr.code === '23514') {
    res.status(422).json({
      error: {
        code: 'VALIDATION_ERROR',
        message: 'Database constraint violation',
        details: dbErr.detail ? [{ field: 'constraint', message: dbErr.detail }] : [],
      },
    });
    return;
  }

  if (dbErr.code === '23502') {
    res.status(422).json({
      error: {
        code: 'VALIDATION_ERROR',
        message: 'Required field is missing',
        details: dbErr.detail ? [{ field: 'not_null', message: dbErr.detail }] : [],
      },
    });
    return;
  }

  if (dbErr.message?.includes('Insufficient stock')) {
    res.status(409).json({
      error: {
        code: 'INSUFFICIENT_STOCK',
        message: dbErr.message,
        details: [],
      },
    });
    return;
  }

  console.error('Unhandled error:', err);

  const internalErr = new InternalError();
  res.status(internalErr.statusCode).json({
    error: {
      code: internalErr.code,
      message: process.env.NODE_ENV === 'production' ? 'Internal server error' : err.message,
      details: [],
    },
  });
}
