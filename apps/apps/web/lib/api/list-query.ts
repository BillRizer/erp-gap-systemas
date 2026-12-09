import type { ListParams } from "@/lib/api/types";

/**
 * Serializes list params into the query string accepted by every paginated API
 * endpoint: `?q=&page=&size=&sort=`. Empty/undefined values are omitted.
 */
export function buildListQuery(params: ListParams = {}): string {
  const search = new URLSearchParams();
  if (params.q && params.q.trim()) search.set("q", params.q.trim());
  if (params.page) search.set("page", String(params.page));
  if (params.size) search.set("size", String(params.size));
  if (params.sort) search.set("sort", params.sort);
  const qs = search.toString();
  return qs ? `?${qs}` : "";
}
