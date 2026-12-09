"use client";

import { Suspense, use } from "react";
import { PageHeader, WithResource } from "@/components/erp/erp-page";
import { ResourceList } from "@/components/erp/resource-list";
import { SingletonForm } from "@/components/erp/singleton-form";
import { AuditList } from "@/components/erp/audit-list";

export default function ErpListPage({ params }: { params: Promise<{ resource: string }> }) {
  const { resource } = use(params);
  return (
    <WithResource resourceKey={resource}>
      {(res, meta) => (
        <>
          <PageHeader title={res.title} />
          {res.singleton ? <SingletonForm res={res} meta={meta} /> : res.source === "audit" ? <AuditList res={res} /> : <Suspense><ResourceList res={res} meta={meta} /></Suspense>}
        </>
      )}
    </WithResource>
  );
}
