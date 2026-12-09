"use client";

import { useQuery } from "@tanstack/react-query";
import { Skeleton } from "@/components/ui/skeleton";
import { erpKeys, getSingleton, saveSingleton, type ErpMeta, type Resource } from "@/lib/erp/api";
import { ResourceForm } from "./resource-form";

export function SingletonForm({ res, meta }: { res: Resource; meta: ErpMeta }) {
  const q = useQuery({ queryKey: erpKeys.one(res.key, "singleton"), queryFn: () => getSingleton(res.key) });
  if (q.isLoading) return <Skeleton className="h-64 w-full" />;
  if (!q.data) return <p className="text-destructive">Não foi possível carregar.</p>;
  return <ResourceForm key={q.data.updatedAt ?? "new"} res={res} meta={meta} record={q.data.id ? q.data : undefined} defaults={q.data.data} saveFn={(d) => saveSingleton(res.key, d)} onSaved={() => q.refetch()} />;
}
