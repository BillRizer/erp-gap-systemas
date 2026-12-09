"use client";

import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  createTenant,
  getTenantFeatures,
  listFeatures,
  listTenants,
  setTenantFeatures,
  updateTenant,
} from "@/lib/admin/api";
import { adminKeys } from "@/lib/admin/keys";
import { ApiClientError } from "@/lib/api/client";
import { TenantUsersDialog } from "@/components/admin/tenant-users-dialog";
import { RequirePermission } from "@/components/admin/require-permission";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

export default function AdminTenantsPage() {
  const queryClient = useQueryClient();
  const [error, setError] = useState<string | null>(null);
  const [featuresTenantId, setFeaturesTenantId] = useState<string | null>(null);
  const [usersTenant, setUsersTenant] = useState<{ id: string; name: string } | null>(null);

  const tenantsQuery = useQuery({
    queryKey: adminKeys.tenants(),
    queryFn: listTenants,
  });

  const featuresCatalogQuery = useQuery({
    queryKey: adminKeys.features(),
    queryFn: listFeatures,
  });

  const tenantFeaturesQuery = useQuery({
    queryKey: adminKeys.tenantFeatures(featuresTenantId ?? ""),
    queryFn: () => getTenantFeatures(featuresTenantId!),
    enabled: !!featuresTenantId,
  });

  const invalidate = () => {
    void queryClient.invalidateQueries({ queryKey: adminKeys.tenants() });
  };

  const createMutation = useMutation({
    mutationFn: createTenant,
    onSuccess: invalidate,
    onError: (err) =>
      setError(err instanceof ApiClientError ? err.message : "Erro ao criar"),
  });

  const updateMutation = useMutation({
    mutationFn: ({ id, name }: { id: string; name: string }) =>
      updateTenant(id, { name }),
    onSuccess: invalidate,
  });

  const setFeaturesMutation = useMutation({
    mutationFn: ({
      tenantId,
      featureIds,
    }: {
      tenantId: string;
      featureIds: string[];
    }) => setTenantFeatures(tenantId, featureIds),
    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: adminKeys.tenantFeatures(featuresTenantId ?? ""),
      });
    },
  });

  const editingTenant = tenantsQuery.data?.find((t) => t.id === featuresTenantId);

  return (
    <RequirePermission permission="admin.tenants.read">
      <div className="space-y-4">
        <div>
          <h1 className="text-2xl font-semibold">Empresas</h1>
          <p className="text-sm text-muted-foreground">
            Tenants da plataforma e features habilitadas por tenant.
          </p>
        </div>
        <div className="flex items-center justify-between">
          <h2 className="sr-only">Lista</h2>
          <CreateTenantDialog
            onSubmit={(data) => createMutation.mutate(data)}
            pending={createMutation.isPending}
          />
        </div>

        {error && <p className="text-sm text-destructive">{error}</p>}
        {usersTenant && <TenantUsersDialog tenantId={usersTenant.id} tenantName={usersTenant.name} onClose={() => setUsersTenant(null)} />}

        <Card>
          <CardContent className="pt-6">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Slug</TableHead>
                  <TableHead>Nome</TableHead>
                  <TableHead className="w-[200px]" />
                </TableRow>
              </TableHeader>
              <TableBody>
                {tenantsQuery.data?.map((tenant) => (
                  <TableRow key={tenant.id}>
                    <TableCell className="font-mono text-xs">{tenant.slug}</TableCell>
                    <TableCell>{tenant.name}</TableCell>
                    <TableCell className="space-x-2 text-right">
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => {
                          const name = prompt("Novo nome:", tenant.name);
                          if (name) updateMutation.mutate({ id: tenant.id, name });
                        }}
                      >
                        Renomear
                      </Button>
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => setFeaturesTenantId(tenant.id)}
                      >
                        Módulos
                      </Button>
                      <Button variant="outline" size="sm" onClick={() => setUsersTenant({ id: tenant.id, name: tenant.name })}>
                        Usuários
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>

        <Dialog
          open={!!featuresTenantId}
          onOpenChange={(open) => !open && setFeaturesTenantId(null)}
        >
          <DialogContent className="max-w-md">
            <DialogHeader>
              <DialogTitle>
                Features — {editingTenant?.name ?? ""}
              </DialogTitle>
            </DialogHeader>
            {tenantFeaturesQuery.data && featuresCatalogQuery.data && (
              <FeaturePicker
                catalog={featuresCatalogQuery.data}
                enabled={tenantFeaturesQuery.data.map((f) => f.id)}
                onSave={(featureIds) => {
                  setFeaturesMutation.mutate({
                    tenantId: featuresTenantId!,
                    featureIds,
                  });
                  setFeaturesTenantId(null);
                }}
                pending={setFeaturesMutation.isPending}
              />
            )}
          </DialogContent>
        </Dialog>
      </div>
    </RequirePermission>
  );
}

function CreateTenantDialog({
  onSubmit,
  pending,
}: {
  onSubmit: (data: { slug: string; name: string }) => void;
  pending: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [slug, setSlug] = useState("");
  const [name, setName] = useState("");

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button size="sm">Nova empresa</Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Nova empresa</DialogTitle>
        </DialogHeader>
        <form
          className="space-y-4"
          onSubmit={(e) => {
            e.preventDefault();
            onSubmit({ slug, name });
            setOpen(false);
            setSlug("");
            setName("");
          }}
        >
          <div className="space-y-2">
            <Label htmlFor="slug">Slug</Label>
            <Input
              id="slug"
              value={slug}
              onChange={(e) => setSlug(e.target.value)}
              pattern="[a-z0-9]+(?:-[a-z0-9]+)*"
              required
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="name">Nome</Label>
            <Input id="name" value={name} onChange={(e) => setName(e.target.value)} required />
          </div>
          <Button type="submit" disabled={pending} className="w-full">
            Criar
          </Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function FeaturePicker({
  catalog,
  enabled,
  onSave,
  pending,
}: {
  catalog: { id: string; slug: string; name: string }[];
  enabled: string[];
  onSave: (ids: string[]) => void;
  pending: boolean;
}) {
  const [selected, setSelected] = useState<string[]>(enabled);

  const toggle = (id: string) => {
    setSelected((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id],
    );
  };

  return (
    <form
      className="space-y-4"
      onSubmit={(e) => {
        e.preventDefault();
        onSave(selected);
      }}
    >
      <div className="max-h-48 space-y-1 overflow-y-auto rounded border p-2">
        {catalog.map((f) => (
          <label key={f.id} className="flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              checked={selected.includes(f.id)}
              onChange={() => toggle(f.id)}
            />
            {f.name} ({f.slug})
          </label>
        ))}
      </div>
      <Button type="submit" disabled={pending} className="w-full">
        Salvar features
      </Button>
    </form>
  );
}
