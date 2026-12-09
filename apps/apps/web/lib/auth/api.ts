import { apiFetch, apiJson, ApiClientError } from "@/lib/api/client";
import type { UserWithProfile } from "@/lib/api/types";

export async function fetchCurrentUser(): Promise<UserWithProfile | null> {
  try {
    const res = await apiJson<{ user: UserWithProfile }>("/auth/me", {
      retryOn401: false,
    });
    return res.user;
  } catch (err) {
    if (err instanceof ApiClientError && err.statusCode === 401) {
      return null;
    }
    throw err;
  }
}

export async function login(
  email: string,
  password: string,
): Promise<UserWithProfile> {
  const res = await apiJson<{ user: UserWithProfile }>("/auth/login", {
    method: "POST",
    body: JSON.stringify({ email, password }),
    retryOn401: false,
  });
  return res.user;
}

export async function logout(): Promise<void> {
  await apiFetch("/auth/logout", { method: "POST" });
}

export async function requestMagicLink(email: string): Promise<string> {
  const res = await apiJson<{ message: string }>("/auth/magic-link/request", {
    method: "POST",
    body: JSON.stringify({ email }),
    retryOn401: false,
  });
  return res.message;
}

export async function verifyMagicLink(token: string): Promise<UserWithProfile> {
  const res = await apiJson<{ user: UserWithProfile }>("/auth/magic-link/verify", {
    method: "POST",
    body: JSON.stringify({ token }),
    retryOn401: false,
  });
  return res.user;
}

export async function requestPasswordReset(email: string): Promise<string> {
  const res = await apiJson<{ message: string }>("/auth/forgot-password", {
    method: "POST",
    body: JSON.stringify({ email }),
    retryOn401: false,
  });
  return res.message;
}

export async function resetPassword(
  token: string,
  newPassword: string,
): Promise<string> {
  const res = await apiJson<{ message: string }>("/auth/reset-password", {
    method: "POST",
    body: JSON.stringify({ token, newPassword }),
    retryOn401: false,
  });
  return res.message;
}
