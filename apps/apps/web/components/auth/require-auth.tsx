"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useAuthSession } from "@/hooks/auth/use-auth-session";

export function RequireAuth({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const { data: user, isLoading, isFetched } = useAuthSession();

  useEffect(() => {
    if (isFetched && !user) {
      router.replace("/login");
    }
  }, [isFetched, user, router]);

  if (isLoading || !user) {
    return (
      <main className="flex min-h-[50vh] items-center justify-center text-muted-foreground">
        Carregando...
      </main>
    );
  }

  return <>{children}</>;
}
