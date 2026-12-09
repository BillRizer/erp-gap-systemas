"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useAuthSession } from "@/hooks/auth/use-auth-session";
import { hasPermission } from "@/lib/auth/access";

export function RequirePermission({
  permission,
  permissions,
  children,
}: {
  permission?: string;
  /** Qualquer uma das permissões concede acesso. */
  permissions?: string[];
  children: React.ReactNode;
}) {
  const router = useRouter();
  const { data: user, isLoading, isFetched } = useAuthSession();

  const allowed =
    permissions && permissions.length > 0
      ? permissions.some((p) => hasPermission(user, p))
      : permission
        ? hasPermission(user, permission)
        : false;

  useEffect(() => {
    if (isFetched && user && !allowed) {
      router.replace("/app");
    }
  }, [isFetched, user, allowed, router]);

  if (isLoading || !user) {
    return (
      <main className="flex min-h-[50vh] items-center justify-center text-muted-foreground">
        Carregando...
      </main>
    );
  }

  if (!allowed) {
    return null;
  }

  return <>{children}</>;
}
