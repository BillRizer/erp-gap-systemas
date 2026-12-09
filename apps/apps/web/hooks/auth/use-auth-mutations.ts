"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import {
  login,
  logout,
  requestMagicLink,
  requestPasswordReset,
  resetPassword,
  verifyMagicLink,
} from "@/lib/auth/api";
import { authKeys } from "@/lib/auth/keys";
import type { UserWithProfile } from "@/lib/api/types";

function useInvalidateAuth() {
  const queryClient = useQueryClient();
  return () => queryClient.invalidateQueries({ queryKey: authKeys.me() });
}

function useSetAuthUser() {
  const queryClient = useQueryClient();
  return (user: UserWithProfile | null) => {
    queryClient.setQueryData(authKeys.me(), user);
  };
}

export function useLoginMutation() {
  const invalidate = useInvalidateAuth();
  const setUser = useSetAuthUser();

  return useMutation({
    mutationFn: ({ email, password }: { email: string; password: string }) =>
      login(email, password),
    onSuccess: (user) => {
      setUser(user);
      void invalidate();
    },
  });
}

export function useLogoutMutation() {
  const setUser = useSetAuthUser();

  return useMutation({
    mutationFn: logout,
    onSuccess: () => setUser(null),
  });
}

export function useRequestMagicLinkMutation() {
  return useMutation({
    mutationFn: ({ email }: { email: string }) => requestMagicLink(email),
  });
}

export function useVerifyMagicLinkMutation() {
  const setUser = useSetAuthUser();
  const invalidate = useInvalidateAuth();

  return useMutation({
    mutationFn: ({ token }: { token: string }) => verifyMagicLink(token),
    onSuccess: (user) => {
      setUser(user);
      void invalidate();
    },
  });
}

export function useRequestPasswordResetMutation() {
  return useMutation({
    mutationFn: ({ email }: { email: string }) => requestPasswordReset(email),
  });
}

export function useResetPasswordMutation() {
  return useMutation({
    mutationFn: ({
      token,
      newPassword,
    }: {
      token: string;
      newPassword: string;
    }) => resetPassword(token, newPassword),
  });
}
