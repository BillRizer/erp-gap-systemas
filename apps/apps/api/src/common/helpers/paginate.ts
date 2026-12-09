export interface PaginationMeta {
  currentPage: number;
  perPage: number;
  totalItems: number;
  totalPages: number;
}

export interface PaginatedResponse<T> {
  data: T[];
  meta: PaginationMeta;
}

export function buildMeta(
  totalItems: number,
  page: number,
  size: number,
): PaginationMeta {
  return {
    currentPage: page,
    perPage: size,
    totalItems,
    totalPages: totalItems === 0 ? 0 : Math.ceil(totalItems / size),
  };
}

export function paginatedResponse<T>(
  data: T[],
  totalItems: number,
  page: number,
  size: number,
): PaginatedResponse<T> {
  return { data, meta: buildMeta(totalItems, page, size) };
}

export interface ListParams {
  q?: string;
  page: number;
  size: number;
  sort?: string;
}

function compareValues(a: unknown, b: unknown, direction: 1 | -1): number {
  if (a == null && b == null) return 0;
  if (a == null) return -1 * direction;
  if (b == null) return 1 * direction;
  if (a < b) return -1 * direction;
  if (a > b) return 1 * direction;
  return 0;
}

/**
 * In-memory search + sort + pagination for collections that are not backed by a
 * dedicated paginated query (small/static datasets or domain-port arrays).
 */
export function paginateArray<T>(
  items: T[],
  params: ListParams,
  searchableFields: (keyof T)[] = [],
): PaginatedResponse<T> {
  let result = items;

  const q = params.q?.trim().toLowerCase();
  if (q && searchableFields.length > 0) {
    result = result.filter((item) =>
      searchableFields.some((field) => {
        const value = (item as Record<string, unknown>)[field as string];
        return typeof value === 'string' && value.toLowerCase().includes(q);
      }),
    );
  }

  if (params.sort) {
    const [field, rawDirection] = params.sort.split(',');
    const direction = (rawDirection ?? 'asc').toLowerCase() === 'desc' ? -1 : 1;
    result = [...result].sort((a, b) =>
      compareValues(
        (a as Record<string, unknown>)[field],
        (b as Record<string, unknown>)[field],
        direction,
      ),
    );
  }

  const totalItems = result.length;
  const start = (params.page - 1) * params.size;
  const data = result.slice(start, start + params.size);

  return paginatedResponse(data, totalItems, params.page, params.size);
}

/**
 * Parses a `field,asc|desc` sort string into a TypeORM order object, restricted
 * to an allow-list of sortable columns.
 */
export function parseSort(
  sort: string | undefined,
  allowed: string[],
  fallback: Record<string, 'ASC' | 'DESC'>,
): Record<string, 'ASC' | 'DESC'> {
  if (!sort) return fallback;
  const [field, rawDirection] = sort.split(',');
  if (!allowed.includes(field)) return fallback;
  const direction =
    (rawDirection ?? 'asc').toLowerCase() === 'desc' ? 'DESC' : 'ASC';
  return { [field]: direction };
}
