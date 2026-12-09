"use client";

import { useAuthSession } from "@/hooks/auth/use-auth-session";
import { Dashboard } from "@/components/erp/dashboard";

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
      <Dashboard />
    </div>
  );
}
