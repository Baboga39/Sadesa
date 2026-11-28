import type { Request } from 'express';

export interface ParsedPagination {
  isAll: boolean;
  page: number;
  limit: number;
  skip: number;
}

export function parsePagination(
  req: Request,
  defaultLimit = 10,
  allowAll = true,
): ParsedPagination {
  const rawLimit = typeof req.query.limit === 'string' ? req.query.limit.trim().toLowerCase() : '';
  if (rawLimit === 'all' || rawLimit === '0') {
    if (allowAll) {
      return {
        isAll: true,
        page: 1,
        limit: 0,
        skip: 0,
      };
    }
    return {
      isAll: false,
      page: 1,
      limit: 200,
      skip: 0,
    };
  }

  const page = Math.max(1, Number(req.query.page) || 1);
  const maxLimit = allowAll ? 100 : 200;
  const limit = Math.min(maxLimit, Math.max(1, Number(req.query.limit) || defaultLimit));
  return {
    isAll: false,
    page,
    limit,
    skip: (page - 1) * limit,
  };
}

export function buildPaginationMeta(parsed: ParsedPagination, total: number) {
  if (parsed.isAll) {
    return {
      page: 1,
      limit: total,
      total,
      totalPages: 1,
    };
  }
  return {
    page: parsed.page,
    limit: parsed.limit,
    total,
    totalPages: Math.max(1, Math.ceil(total / parsed.limit)),
  };
}
