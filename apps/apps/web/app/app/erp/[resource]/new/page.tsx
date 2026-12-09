"use client";

import { Suspense, use } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { PageHeader, WithResource } from "@/components/erp/erp-page";
import { ResourceForm } from "@/components/erp/resource-form";

function NewInner({ resource }: { resource: string }) {
  const router = useRouter();
  const sp = useSearchParams();
  const defaults = Object.fromEntries(sp.entries());
  return (
    <WithResource resourceKey={resource}>
      {(res, meta) => (
        <>
          <PageHeader title={`Novo(a) ${res.singular}`} />
          <ResourceForm res={res} meta={meta} defaults={defaults} onSaved={(r) => router.replace(`/app/erp/${res.key}/${r.id}`)} onCancel={() => router.push(`/app/erp/${res.key}`)} />
        </>
      )}
    </WithResource>
  );
}

export default function ErpNewPage({ params }: { params: Promise<{ resource: string }> }) {
  const { resource } = use(params);
  return <Suspense><NewInner resource={resource} /></Suspense>;
}
