"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useAuthSession } from "@/hooks/auth/use-auth-session";

export function GuestOnly({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const { data: user, isLoading, isFetched } = useAuthSession();

  useEffect(() => {
    if (isFetched && user) {
      router.replace("/app");
    }
  }, [isFetched, user, router]);

  if (isLoading) {
    return (
      <main className="flex min-h-[50vh] items-center justify-center text-muted-foreground">
        Carregando...
      </main>
    );
  }

  if (user) {
    return null;
  }

  return <>{children}</>;
}
