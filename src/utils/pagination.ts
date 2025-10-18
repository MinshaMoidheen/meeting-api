import config from '@/config';

export interface PaginationOptions {
  page?: number;
  limit?: number;
  search?: string;
  sortBy?: string;
  sortOrder?: 'asc' | 'desc';
}

export interface PaginationResult {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
  hasNextPage: boolean;
  hasPrevPage: boolean;
  totalItems: number;
}

export interface PaginatedResponse<T> {
  data: T[];
  pagination: PaginationResult;
}

export function parsePaginationOptions(query: any): Required<PaginationOptions> {
  const page = Math.max(1, parseInt(query.page as string) || 1);
  const limit = Math.min(
    Math.max(1, parseInt(query.limit as string) || config.defaultResLimit),
    100 // Max limit of 100
  );
  const search = (query.search as string) || '';
  const sortBy = (query.sortBy as string) || 'createdAt';
  const sortOrder = (query.sortOrder as 'asc' | 'desc') || 'desc';

  return {
    page,
    limit,
    search,
    sortBy,
    sortOrder,
  };
}

export function calculatePagination(total: number, page: number, limit: number): PaginationResult {
  const totalPages = Math.ceil(total / limit);
  const hasNextPage = page < totalPages;
  const hasPrevPage = page > 1;

  return {
    page,
    limit,
    total,
    totalPages,
    hasNextPage,
    hasPrevPage,
    totalItems: total,
  };
}

export function createSearchQuery(searchTerm: string, searchFields: string[]): any {
  if (!searchTerm || !searchTerm.trim() || !searchFields.length) {
    return {};
  }

  const searchRegex = new RegExp(searchTerm.trim(), 'i');
  return {
    $or: searchFields.map(field => ({
      [field]: searchRegex
    }))
  };
}

export function createSortQuery(sortBy: string, sortOrder: 'asc' | 'desc'): any {
  if (!sortBy) {
    return { createdAt: -1 }; // Default sort
  }

  const order = sortOrder === 'asc' ? 1 : -1;
  return { [sortBy]: order };
}
