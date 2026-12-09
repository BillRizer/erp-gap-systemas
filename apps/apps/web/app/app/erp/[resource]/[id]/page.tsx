"use client";

import { use } from "react";
import { useRouter } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { PageHeader, WithResource } from "@/components/erp/erp-page";
import { ResourceForm } from "@/components/erp/resource-form";
import { Skeleton } from "@/components/ui/skeleton";
import { erpKeys, getRecord } from "@/lib/erp/api";

export default function ErpEditPage({ params }: { params: Promise<{ resource: string; id: string }> }) {
  const { resource, id } = use(params);
  const router = useRouter();
  const rec = useQuery({ queryKey: erpKeys.one(resource, id), queryFn: () => getRecord(resource, id) });
  return (
    <WithResource resourceKey={resource}>
      {(res, meta) => (
        <>
          <PageHeader title={rec.data ? `${res.singular} #${rec.data.code}` : res.singular} />
          {rec.isLoading ? <Skeleton className="h-64 w-full" /> : rec.data ? (
            <ResourceForm key={rec.data.updatedAt} res={res} meta={meta} record={rec.data} onSaved={() => rec.refetch()} onCancel={() => router.push(`/app/erp/${res.key}`)} />
          ) : <p className="text-destructive">Registro não encontrado.</p>}
        </>
      )}
    </WithResource>
  );
}
