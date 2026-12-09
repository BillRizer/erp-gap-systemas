"use client";

import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { RequirePermission } from "@/components/admin/require-permission";
import { ApiClientError } from "@/lib/api/client";
import {
  createTenantGroup,
  listAvailableTenantFeatures,
  listTenantGroups,
  setTenantGroupFeatures,
  updateTenantGroup,
} from "@/lib/tenant/api";
import { tenantKeys } from "@/lib/tenant/keys";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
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

export default function TenantGroupsPage() {
  const queryClient = useQueryClient();
  const [error, setError] = useState<string | null>(null);
  const [editingGroupId, setEditingGroupId] = useState<string | null>(null);

  const groupsQuery = useQuery({
    queryKey: tenantKeys.groups(),
    queryFn: listTenantGroups,
  });

  const featuresQuery = useQuery({
    queryKey: tenantKeys.features(),
    queryFn: listAvailableTenantFeatures,
  });

  const invalidate = () => {
    void queryClient.invalidateQueries({ queryKey: tenantKeys.groups() });
  };

  const createMutation = useMutation({
    mutationFn: createTenantGroup,
    onSuccess: invalidate,
    onError: (err) =>
      setError(err instanceof ApiClientError ? err.message : "Erro ao criar grupo"),
  });

  const updateMutation = useMutation({
    mutationFn: ({
      id,
      name,
      featureIds,
    }: {
      id: string;
      name?: string;
      featureIds?: string[];
    }) => {
      const tasks: Promise<unknown>[] = [];
      if (name !== undefined) {
        tasks.push(updateTenantGroup(id, { name }));
      }
      if (featureIds !== undefined) {
        tasks.push(setTenantGroupFeatures(id, featureIds));
      }
      return Promise.all(tasks);
    },
    onSuccess: () => {
      setEditingGroupId(null);
      invalidate();
    },
    onError: (err) =>
      setError(err instanceof ApiClientError ? err.message : "Erro ao salvar"),
  });

  const editingGroup = groupsQuery.data?.find((g) => g.id === editingGroupId);
  const features = featuresQuery.data ?? [];

  const featureLabel = (id: string) =>
    features.find((f) => f.id === id)?.name ?? id.slice(0, 8);

  return (
    <RequirePermission permission="tenant.groups.read">
      <div className="space-y-4">
        <div>
          <h1 className="text-2xl font-semibold">Grupos da empresa</h1>
          <p className="text-sm text-muted-foreground">
            Grupos de permissão do tenant e módulos (features) habilitados para cada
            grupo.
          </p>
        </div>

        <div className="flex items-center justify-end">
          <RequirePermission permission="tenant.groups.write">
            <CreateGroupDialog
              onSubmit={(data) => createMutation.mutate(data)}
              pending={createMutation.isPending}
            />
          </RequirePermission>
        </div>

        {error && <p className="text-sm text-destructive">{error}</p>}

        {features.length === 0 && (
          <p className="text-sm text-muted-foreground">
            Nenhum módulo habilitado para esta empresa. Peça ao administrador da
            plataforma para ativar features no tenant.
          </p>
        )}

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Grupos</CardTitle>
          </CardHeader>
          <CardContent>
            {groupsQuery.isLoading && (
              <p className="text-sm text-muted-foreground">Carregando...</p>
            )}
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Slug</TableHead>
                  <TableHead>Nome</TableHead>
                  <TableHead>Módulos</TableHead>
                  <TableHead className="w-[80px]" />
                </TableRow>
              </TableHeader>
              <TableBody>
                {groupsQuery.data?.map((group) => (
                  <TableRow key={group.id}>
                    <TableCell className="font-mono text-xs">{group.slug}</TableCell>
                    <TableCell>{group.name}</TableCell>
                    <TableCell className="text-xs text-muted-foreground">
                      {group.featureIds.length > 0
                        ? group.featureIds.map(featureLabel).join(", ")
                        : "—"}
                    </TableCell>
                    <TableCell>
                      <RequirePermission permission="tenant.groups.write">
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => setEditingGroupId(group.id)}
                        >
                          Editar
                        </Button>
                      </RequirePermission>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>

        <Dialog
          open={!!editingGroupId}
          onOpenChange={(open) => !open && setEditingGroupId(null)}
        >
          <DialogContent className="max-w-lg">
            <DialogHeader>
              <DialogTitle>Editar grupo — {editingGroup?.slug}</DialogTitle>
            </DialogHeader>
            {editingGroup && (
              <GroupForm
                initialName={editingGroup.name}
                initialFeatureIds={editingGroup.featureIds}
                features={features}
                pending={updateMutation.isPending}
                onSubmit={(data) =>
                  updateMutation.mutate({ id: editingGroup.id, ...data })
                }
              />
            )}
          </DialogContent>
        </Dialog>
      </div>
    </RequirePermission>
  );
}

function CreateGroupDialog({
  onSubmit,
  pending,
}: {
  onSubmit: (data: {
    slug: string;
    name: string;
    description?: string | null;
  }) => void;
  pending: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [slug, setSlug] = useState("");
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button size="sm">Novo grupo</Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Novo grupo</DialogTitle>
        </DialogHeader>
        <form
          className="space-y-4"
          onSubmit={(e) => {
            e.preventDefault();
            onSubmit({
              slug,
              name,
              description: description || null,
            });
            setOpen(false);
            setSlug("");
            setName("");
            setDescription("");
          }}
        >
          <div className="space-y-2">
            <Label htmlFor="g-slug">Slug</Label>
            <Input
              id="g-slug"
              value={slug}
              onChange={(e) => setSlug(e.target.value)}
              pattern="[a-z0-9]+(?:-[a-z0-9]+)*"
              required
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="g-name">Nome</Label>
            <Input
              id="g-name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="g-desc">Descrição (opcional)</Label>
            <Input
              id="g-desc"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
            />
          </div>
          <Button type="submit" disabled={pending} className="w-full">
            Criar
          </Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function GroupForm({
  initialName,
  initialFeatureIds,
  features,
  pending,
  onSubmit,
}: {
  initialName: string;
  initialFeatureIds: string[];
  features: { id: string; slug: string; name: string; description: string | null }[];
  pending: boolean;
  onSubmit: (data: { name: string; featureIds: string[] }) => void;
}) {
  const [name, setName] = useState(initialName);
  const [selected, setSelected] = useState<string[]>(initialFeatureIds);

  const toggle = (id: string) => {
    setSelected((prev) =>
      prev.includes(id) ? prev.filter((f) => f !== id) : [...prev, id],
    );
  };

  return (
    <form
      className="space-y-4"
      onSubmit={(e) => {
        e.preventDefault();
        onSubmit({ name, featureIds: selected });
      }}
    >
      <div className="space-y-2">
        <Label htmlFor="edit-g-name">Nome</Label>
        <Input
          id="edit-g-name"
          value={name}
          onChange={(e) => setName(e.target.value)}
        />
      </div>
      <div className="space-y-2">
        <Label>Módulos habilitados para a empresa</Label>
        <div className="max-h-48 space-y-1 overflow-y-auto rounded border p-2">
          {features.map((f) => (
            <label key={f.id} className="flex items-start gap-2 text-sm">
              <input
                type="checkbox"
                className="mt-0.5"
                checked={selected.includes(f.id)}
                onChange={() => toggle(f.id)}
              />
              <span>
                {f.name}
                <span className="ml-1 font-mono text-xs text-muted-foreground">
                  ({f.slug})
                </span>
              </span>
            </label>
          ))}
        </div>
      </div>
      <Button type="submit" disabled={pending} className="w-full">
        Salvar
      </Button>
    </form>
  );
}
