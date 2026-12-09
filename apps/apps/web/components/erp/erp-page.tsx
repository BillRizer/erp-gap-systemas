"use client";

import { useQuery } from "@tanstack/react-query";
import { erpKeys, fetchMeta, type ErpMeta, type Resource } from "@/lib/erp/api";
import { Skeleton } from "@/components/ui/skeleton";
import { useAuthSession } from "@/hooks/auth/use-auth-session";

export function useErpMeta() {
  const { data: user } = useAuthSession();
  return useQuery({ queryKey: erpKeys.meta, queryFn: fetchMeta, staleTime: 5 * 60_000, enabled: !!user?.tenantId });
}

/** Resolve o recurso pela chave da rota e entrega meta+recurso (ou mensagens de erro). */
export function WithResource({ resourceKey, children }: { resourceKey: string; children: (res: Resource, meta: ErpMeta) => React.ReactNode }) {
  const { data, isLoading, error } = useErpMeta();
  if (isLoading) return <Skeleton className="h-64 w-full" />;
  if (error || !data) return <p className="text-destructive">Não foi possível carregar o módulo.</p>;
  const res = data.resources[resourceKey];
  if (!res) return <p className="text-muted-foreground">Tela indisponível: seu perfil ou sua empresa não tem acesso a este módulo.</p>;
  return <>{children(res, data)}</>;
}

export function PageHeader({ title, subtitle, actions }: { title: string; subtitle?: string; actions?: React.ReactNode }) {
  return (
    <div className="mb-4 flex flex-wrap items-end justify-between gap-2">
      <div><h1 className="text-2xl font-semibold tracking-tight">{title}</h1>{subtitle && <p className="text-sm text-muted-foreground">{subtitle}</p>}</div>
      {actions}
    </div>
  );
}
