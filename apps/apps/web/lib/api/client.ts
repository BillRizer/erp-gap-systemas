/**
 * Fetch wrapper para a API NestJS com:
 * - credentials: 'include' (envio de cookies HttpOnly)
 * - retry em 401 via POST /auth/refresh e nova tentativa do request
 * - base URL da API via NEXT_PUBLIC_API_URL
 */

import { internalApiUrl, publicApiUrl } from '@/config/env';

const getBaseUrl = (): string => {
  if (typeof window === 'undefined') return internalApiUrl || publicApiUrl || '';
  return publicApiUrl || '';
};

export class ApiClientError extends Error {
  constructor(
    message: string,
    public statusCode: number,
    public body?: unknown
  ) {
    super(message);
    this.name = 'ApiClientError';
  }
}

/** Indica que o refresh falhou e o usuário deve ser deslogado */
export const REFRESH_FAILED = Symbol('REFRESH_FAILED');

let isRefreshing = false;
let refreshPromise: Promise<boolean> | null = null;

async function doRefresh(): Promise<boolean> {
  const base = getBaseUrl();
  if (!base) return false;
  const res = await fetch(`${base}/auth/refresh`, {
    method: 'POST',
    credentials: 'include',
    headers: { 'Content-Type': 'application/json' },
  });
  if (!res.ok) return false;
  return true;
}

async function tryRefresh(): Promise<boolean> {
  if (isRefreshing && refreshPromise) return refreshPromise;
  isRefreshing = true;
  refreshPromise = doRefresh().finally(() => {
    isRefreshing = false;
    refreshPromise = null;
  });
  return refreshPromise;
}

export interface ApiRequestOptions extends RequestInit {
  /** Se false, não tenta refresh em 401. Default true. */
  retryOn401?: boolean;
}

/**
 * Fetch para a API com credentials e retry em 401.
 * Em 401: chama POST /auth/refresh; se sucesso, repete o request original.
 * Se refresh falhar, rejeita com ApiClientError e statusCode 401 (caller pode deslogar).
 */
export async function apiFetch(
  path: string,
  options: ApiRequestOptions = {}
): Promise<Response> {
  const { retryOn401 = true, ...init } = options;
  const base = getBaseUrl();
  if (!base) {
    throw new ApiClientError('NEXT_PUBLIC_API_URL is not set', 0);
  }
  const url = path.startsWith('http') ? path : `${base.replace(/\/$/, '')}${path.startsWith('/') ? path : `/${path}`}`;
  const isFormData = init.body instanceof FormData;
  const defaultHeaders: HeadersInit = {
    ...(isFormData ? {} : { 'Content-Type': 'application/json' }),
    ...((init.headers as Record<string, string>) || {}),
  };

  let res = await fetch(url, {
    ...init,
    credentials: 'include',
    headers: defaultHeaders,
  });

  if (res.status === 401 && retryOn401) {
    const refreshed = await tryRefresh();
    if (refreshed) {
      res = await fetch(url, {
        ...init,
        credentials: 'include',
        headers: defaultHeaders,
      });
    }
  }

  return res;
}

/**
 * Chama apiFetch e parseia JSON. Em erro HTTP, lança ApiClientError com status e body.
 */
export async function apiJson<T>(path: string, options: ApiRequestOptions = {}): Promise<T> {
  const res = await apiFetch(path, options);
  const body = await res.json().catch(() => ({}));
  if (!res.ok) {
    const message = (body && typeof body.message === 'string') ? body.message : res.statusText || 'Request failed';
    throw new ApiClientError(message, res.status, body);
  }
  return body as T;
}
