"use client";

import { useAuthSession } from "@/hooks/auth/use-auth-session";
import {
  useLoginMutation,
  useLogoutMutation,
} from "@/hooks/auth/use-auth-mutations";

export function useAuth() {
  const { data: user, isLoading: loading, refetch } = useAuthSession();
  const loginMutation = useLoginMutation();
  const logoutMutation = useLogoutMutation();

  const signIn = async (email: string, password: string) => {
    try {
      await loginMutation.mutateAsync({ email, password });
      return { error: null as Error | null };
    } catch (err) {
      return {
        error: err instanceof Error ? err : new Error("Falha no login"),
      };
    }
  };

  const signOut = async () => {
    await logoutMutation.mutateAsync();
  };

  return {
    user: user ?? null,
    loading,
    refreshUser: async () => {
      await refetch();
    },
    signIn,
    signOut,
    isSigningIn: loginMutation.isPending,
    isSigningOut: logoutMutation.isPending,
  };
}
