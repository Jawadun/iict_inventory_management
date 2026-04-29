export interface PaginatedResponse<T> {
  data: T[];
  meta: {
    total: number;
    page: number;
    limit: number;
    lastPage: number;
  };
}

export interface PaginationParams {
  page: number;
  limit: number;
}

export interface SortParams {
  sort?: string;
  order?: 'asc' | 'desc';
}
