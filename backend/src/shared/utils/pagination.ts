import type { PaginationParams, PaginatedResponse, SortParams } from '../types/api.types';

export function parsePagination(query: Record<string, unknown>): PaginationParams {
  const page = Math.max(1, parseInt((query.page as string) || '1', 10));
  const limit = Math.min(100, Math.max(1, parseInt((query.limit as string) || '20', 10)));
  return { page, limit };
}

export function parseSorting(query: Record<string, unknown>, defaults: SortParams = {}): SortParams {
  const sort = (query.sort as string) || defaults.sort;
  const order = ((query.order as string) || defaults.order || 'desc') as 'asc' | 'desc';

  if (order !== 'asc' && order !== 'desc') {
    return { sort, order: 'desc' };
  }

  return { sort, order };
}

export function buildPaginatedResponse<T>(
  data: T[],
  total: number,
  pagination: PaginationParams
): PaginatedResponse<T> {
  return {
    data,
    meta: {
      total,
      page: pagination.page,
      limit: pagination.limit,
      lastPage: Math.ceil(total / pagination.limit) || 1,
    },
  };
}

export function buildPaginationQuery(pagination: PaginationParams): string {
  return `LIMIT ${pagination.limit} OFFSET ${(pagination.page - 1) * pagination.limit}`;
}
