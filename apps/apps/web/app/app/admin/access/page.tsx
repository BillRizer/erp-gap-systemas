"use client";

import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  createGlobalGroup,
  listGlobalGroups,
  listPermissionCatalog,
  updateGlobalGroup,
} from "@/lib/admin/api";
import { adminKeys } from "@/lib/admin/keys";
import { ApiClientError } from "@/lib/api/client";
import { RequirePermission } from "@/components/admin/require-permission";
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

export default function AdminAccessPage() {
  const queryClient = useQueryClient();
  const [error, setError] = useState<string | null>(null);
  const [editingGroupId, setEditingGroupId] = useState<string | null>(null);

  const groupsQuery = useQuery({
    queryKey: adminKeys.groups(),
    queryFn: listGlobalGroups,
  });

  const permissionsQuery = useQuery({
    queryKey: adminKeys.permissions(),
    queryFn: listPermissionCatalog,
  });

  const invalidate = () => {
    void queryClient.invalidateQueries({ queryKey: adminKeys.groups() });
  };

  const createMutation = useMutation({
    mutationFn: createGlobalGroup,
    onSuccess: invalidate,
    onError: (err) =>
      setError(err instanceof ApiClientError ? err.message : "Erro ao criar grupo"),
  });

  const updateMutation = useMutation({
    mutationFn: ({
      id,
      ...input
    }: {
      id: string;
      name?: string;
      permissionKeys?: string[];
    }) => updateGlobalGroup(id, input),
    onSuccess: () => {
      setEditingGroupId(null);
      invalidate();
    },
  });

  const editingGroup = groupsQuery.data?.find((g) => g.id === editingGroupId);
  const catalog = permissionsQuery.data ?? [];

  return (
    <RequirePermission permission="admin.access.manage">
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-semibold">Grupos e permissões</h1>
          <p className="text-sm text-muted-foreground">
            Grupos globais da plataforma e catálogo de permissões RBAC.
          </p>
        </div>
        <div className="flex items-center justify-between">
          <h2 className="sr-only">Grupos</h2>
          <CreateGroupDialog
            catalog={catalog}
            onSubmit={(data) => createMutation.mutate(data)}
            pending={createMutation.isPending}
          />
        </div>

        {error && <p className="text-sm text-destructive">{error}</p>}

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Grupos de permissão</CardTitle>
          </CardHeader>
          <CardContent>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Slug</TableHead>
                  <TableHead>Nome</TableHead>
                  <TableHead>Permissões</TableHead>
                  <TableHead className="w-[80px]" />
                </TableRow>
              </TableHeader>
              <TableBody>
                {groupsQuery.data?.map((group) => (
                  <TableRow key={group.id}>
                    <TableCell className="font-mono text-xs">{group.slug}</TableCell>
                    <TableCell>{group.name}</TableCell>
                    <TableCell className="max-w-xs truncate text-xs text-muted-foreground">
                      {group.permissionKeys.join(", ") || "—"}
                    </TableCell>
                    <TableCell>
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => setEditingGroupId(group.id)}
                      >
                        Editar
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Catálogo de permissões</CardTitle>
          </CardHeader>
          <CardContent>
            <ul className="max-h-64 space-y-1 overflow-y-auto text-sm">
              {catalog.map((p) => (
                <li key={p.key} className="font-mono text-xs">
                  <span className="text-foreground">{p.key}</span>
                  {p.description && (
                    <span className="ml-2 text-muted-foreground">— {p.description}</span>
                  )}
                </li>
              ))}
            </ul>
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
                initialKeys={editingGroup.permissionKeys}
                catalog={catalog}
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
  catalog,
  onSubmit,
  pending,
}: {
  catalog: { key: string; description: string | null }[];
  onSubmit: (data: {
    slug: string;
    name: string;
    permissionKeys: string[];
  }) => void;
  pending: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [slug, setSlug] = useState("");
  const [name, setName] = useState("");
  const [selected, setSelected] = useState<string[]>([]);

  const toggle = (key: string) => {
    setSelected((prev) =>
      prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key],
    );
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button size="sm">Novo grupo</Button>
      </DialogTrigger>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>Novo grupo global</DialogTitle>
        </DialogHeader>
        <form
          className="space-y-4"
          onSubmit={(e) => {
            e.preventDefault();
            onSubmit({ slug, name, permissionKeys: selected });
            setOpen(false);
            setSlug("");
            setName("");
            setSelected([]);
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
            <Input id="g-name" value={name} onChange={(e) => setName(e.target.value)} required />
          </div>
          <PermissionChecklist
            catalog={catalog}
            selected={selected}
            onToggle={toggle}
          />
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
  initialKeys,
  catalog,
  pending,
  onSubmit,
}: {
  initialName: string;
  initialKeys: string[];
  catalog: { key: string; description: string | null }[];
  pending: boolean;
  onSubmit: (data: { name: string; permissionKeys: string[] }) => void;
}) {
  const [name, setName] = useState(initialName);
  const [selected, setSelected] = useState<string[]>(initialKeys);

  const toggle = (key: string) => {
    setSelected((prev) =>
      prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key],
    );
  };

  return (
    <form
      className="space-y-4"
      onSubmit={(e) => {
        e.preventDefault();
        onSubmit({ name, permissionKeys: selected });
      }}
    >
      <div className="space-y-2">
        <Label htmlFor="edit-g-name">Nome</Label>
        <Input id="edit-g-name" value={name} onChange={(e) => setName(e.target.value)} />
      </div>
      <PermissionChecklist catalog={catalog} selected={selected} onToggle={toggle} />
      <Button type="submit" disabled={pending} className="w-full">
        Salvar
      </Button>
    </form>
  );
}

function PermissionChecklist({
  catalog,
  selected,
  onToggle,
}: {
  catalog: { key: string; description: string | null }[];
  selected: string[];
  onToggle: (key: string) => void;
}) {
  return (
    <div className="space-y-2">
      <Label>Permissões</Label>
      <div className="max-h-48 space-y-1 overflow-y-auto rounded border p-2">
        {catalog.map((p) => (
          <label key={p.key} className="flex items-start gap-2 text-xs">
            <input
              type="checkbox"
              className="mt-0.5"
              checked={selected.includes(p.key)}
              onChange={() => onToggle(p.key)}
            />
            <span>
              <span className="font-mono">{p.key}</span>
              {p.description && (
                <span className="block text-muted-foreground">{p.description}</span>
              )}
            </span>
          </label>
        ))}
      </div>
    </div>
  );
}
