"use client";

import { useQuery } from "@tanstack/react-query";
import { fetchCurrentUser } from "@/lib/auth/api";
import { authKeys } from "@/lib/auth/keys";

export function useAuthSession() {
  return useQuery({
    queryKey: authKeys.me(),
    queryFn: fetchCurrentUser,
    staleTime: 60 * 1000,
  });
}
