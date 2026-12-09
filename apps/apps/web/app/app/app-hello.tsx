"use client";

import { useAuthSession } from "@/hooks/auth/use-auth-session";
import { Dashboard } from "@/components/erp/dashboard";
import Link from "next/link";

export function AppHello() {
  const { data: user } = useAuthSession();

  return (
    <div className="space-y-6">
      <div className="space-y-1">
        <h1 className="text-2xl font-semibold tracking-tight">
          {user?.profile.fullName ? `Olá, ${user.profile.fullName.split(" ")[0]}` : "Dashboard"}
        </h1>
        <p className="text-sm text-muted-foreground">Bem-vindo à sua conta.</p>
      </div>
      {user?.tenantId ? (
        <Dashboard />
      ) : user ? (
        <p className="text-muted-foreground">
          Gerencie as empresas em <Link href="/app/admin/tenants" className="underline">Empresas</Link>.
        </p>
      ) : null}
    </div>
  );
}
