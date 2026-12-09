"use client";

import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  createAdminUser,
  deleteAdminUser,
  listAdminUsers,
  listGlobalGroups,
  listTenants,
  resetAdminUserPassword,
  setAdminUserAccess,
  updateAdminUser,
  updateAdminUserApproval,
} from "@/lib/admin/api";
import { adminKeys } from "@/lib/admin/keys";
import { ApiClientError } from "@/lib/api/client";
import type { ApprovalStatus } from "@/lib/api/types";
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
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

export default function AdminUsersPage() {
  const queryClient = useQueryClient();
  const [error, setError] = useState<string | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);

  const usersQuery = useQuery({
    queryKey: adminKeys.users(),
    queryFn: listAdminUsers,
  });

  const tenantsQuery = useQuery({
    queryKey: adminKeys.tenants(),
    queryFn: listTenants,
  });

  const groupsQuery = useQuery({
    queryKey: adminKeys.groups(),
    queryFn: listGlobalGroups,
  });

  const invalidate = () => {
    void queryClient.invalidateQueries({ queryKey: adminKeys.users() });
  };

  const createMutation = useMutation({
    mutationFn: createAdminUser,
    onSuccess: () => {
      setError(null);
      invalidate();
    },
    onError: (err) =>
      setError(err instanceof ApiClientError ? err.message : "Erro ao criar"),
  });

  const updateMutation = useMutation({
    mutationFn: ({
      id,
      ...input
    }: {
      id: string;
      fullName?: string;
      tenantId?: string | null;
      approvalStatus?: ApprovalStatus;
      groupIds?: string[];
      password?: string;
    }) => {
      const tasks: Promise<unknown>[] = [];
      if (input.fullName !== undefined || input.tenantId !== undefined) {
        tasks.push(
          updateAdminUser(id, {
            fullName: input.fullName,
            tenantId: input.tenantId,
          }),
        );
      }
      if (input.approvalStatus) {
        tasks.push(updateAdminUserApproval(id, { status: input.approvalStatus }));
      }
      if (input.groupIds) {
        tasks.push(
          setAdminUserAccess(id, {
            groupIds: input.groupIds,
            extraPermissionKeys: [],
          }),
        );
      }
      if (input.password) {
        tasks.push(resetAdminUserPassword(id, input.password));
      }
      return Promise.all(tasks);
    },
    onSuccess: () => {
      setError(null);
      setEditingId(null);
      invalidate();
    },
    onError: (err) =>
      setError(err instanceof ApiClientError ? err.message : "Erro ao salvar"),
  });

  const deleteMutation = useMutation({
    mutationFn: deleteAdminUser,
    onSuccess: invalidate,
  });

  const editingUser = usersQuery.data?.find((u) => u.id === editingId);

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-2xl font-semibold">Usuários</h1>
        <p className="text-sm text-muted-foreground">
          Criar e gerenciar qualquer usuário da plataforma.
        </p>
      </div>
      <div className="flex items-center justify-between">
        <h2 className="sr-only">Lista</h2>
        <CreateUserDialog
          tenants={tenantsQuery.data ?? []}
          onSubmit={(data) => createMutation.mutate(data)}
          pending={createMutation.isPending}
        />
      </div>

      {error && <p className="text-sm text-destructive">{error}</p>}

      <Card>
        <CardContent className="pt-6">
          {usersQuery.isLoading && (
            <p className="text-sm text-muted-foreground">Carregando...</p>
          )}
          {usersQuery.error && (
            <p className="text-sm text-destructive">
              {usersQuery.error instanceof Error
                ? usersQuery.error.message
                : "Erro ao carregar"}
            </p>
          )}
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>E-mail</TableHead>
                <TableHead>Nome</TableHead>
                <TableHead>Empresa</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="w-[120px]" />
              </TableRow>
            </TableHeader>
            <TableBody>
              {usersQuery.data?.map((user) => (
                <TableRow key={user.id}>
                  <TableCell className="font-mono text-xs">{user.email}</TableCell>
                  <TableCell>{user.fullName}</TableCell>
                  <TableCell>{user.tenantSlug ?? "—"}</TableCell>
                  <TableCell>{user.approvalStatus}</TableCell>
                  <TableCell className="space-x-2 text-right">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => setEditingId(user.id)}
                    >
                      Editar
                    </Button>
                    <Button
                      variant="ghost"
                      size="sm"
                      className="text-destructive"
                      disabled={deleteMutation.isPending}
                      onClick={() => {
                        if (confirm(`Excluir ${user.email}?`)) {
                          deleteMutation.mutate(user.id);
                        }
                      }}
                    >
                      Excluir
                    </Button>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      <Dialog open={!!editingId} onOpenChange={(open) => !open && setEditingId(null)}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Editar usuário</DialogTitle>
          </DialogHeader>
          {editingUser && (
            <EditUserForm
              user={editingUser}
              tenants={tenantsQuery.data ?? []}
              groups={groupsQuery.data ?? []}
              pending={updateMutation.isPending}
              onSubmit={(data) =>
                updateMutation.mutate({ id: editingUser.id, ...data })
              }
            />
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}

function CreateUserDialog({
  tenants,
  onSubmit,
  pending,
}: {
  tenants: { id: string; slug: string; name: string }[];
  onSubmit: (data: {
    email: string;
    password: string;
    fullName: string;
    tenantId?: string | null;
    approvalStatus?: ApprovalStatus;
  }) => void;
  pending: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [fullName, setFullName] = useState("");
  const [tenantId, setTenantId] = useState<string>("none");

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button size="sm">Novo usuário</Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Novo usuário</DialogTitle>
        </DialogHeader>
        <form
          className="space-y-4"
          onSubmit={(e) => {
            e.preventDefault();
            onSubmit({
              email,
              password,
              fullName,
              tenantId: tenantId === "none" ? null : tenantId,
              approvalStatus: "approved",
            });
            setOpen(false);
            setEmail("");
            setPassword("");
            setFullName("");
          }}
        >
          <div className="space-y-2">
            <Label htmlFor="email">E-mail</Label>
            <Input id="email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
          </div>
          <div className="space-y-2">
            <Label htmlFor="password">Senha</Label>
            <Input id="password" type="password" value={password} onChange={(e) => setPassword(e.target.value)} required minLength={8} />
          </div>
          <div className="space-y-2">
            <Label htmlFor="fullName">Nome</Label>
            <Input id="fullName" value={fullName} onChange={(e) => setFullName(e.target.value)} required />
          </div>
          <div className="space-y-2">
            <Label>Empresa (tenant)</Label>
            <Select value={tenantId} onValueChange={setTenantId}>
              <SelectTrigger>
                <SelectValue placeholder="Nenhuma" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="none">Nenhuma</SelectItem>
                {tenants.map((t) => (
                  <SelectItem key={t.id} value={t.id}>
                    {t.name} ({t.slug})
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <Button type="submit" disabled={pending} className="w-full">
            Criar
          </Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function EditUserForm({
  user,
  tenants,
  groups,
  pending,
  onSubmit,
}: {
  user: {
    id: string;
    fullName: string;
    approvalStatus: ApprovalStatus;
    tenantId: string | null;
    groupIds: string[];
  };
  tenants: { id: string; slug: string; name: string }[];
  groups: { id: string; slug: string; name: string }[];
  pending: boolean;
  onSubmit: (data: {
    fullName?: string;
    tenantId?: string | null;
    approvalStatus?: ApprovalStatus;
    groupIds?: string[];
    password?: string;
  }) => void;
}) {
  const [fullName, setFullName] = useState(user.fullName);
  const [tenantId, setTenantId] = useState(user.tenantId ?? "none");
  const [approvalStatus, setApprovalStatus] = useState<ApprovalStatus>(user.approvalStatus);
  const [selectedGroups, setSelectedGroups] = useState<string[]>(user.groupIds);
  const [password, setPassword] = useState("");

  const toggleGroup = (id: string) => {
    setSelectedGroups((prev) =>
      prev.includes(id) ? prev.filter((g) => g !== id) : [...prev, id],
    );
  };

  return (
    <form
      className="space-y-4"
      onSubmit={(e) => {
        e.preventDefault();
        onSubmit({
          fullName,
          tenantId: tenantId === "none" ? null : tenantId,
          approvalStatus,
          groupIds: selectedGroups,
          password: password || undefined,
        });
      }}
    >
      <div className="space-y-2">
        <Label htmlFor="edit-fullName">Nome</Label>
        <Input id="edit-fullName" value={fullName} onChange={(e) => setFullName(e.target.value)} />
      </div>
      <div className="space-y-2">
        <Label>Empresa</Label>
        <Select value={tenantId} onValueChange={setTenantId}>
          <SelectTrigger>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="none">Nenhuma</SelectItem>
            {tenants.map((t) => (
              <SelectItem key={t.id} value={t.id}>
                {t.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
      <div className="space-y-2">
        <Label>Status de aprovação</Label>
        <Select value={approvalStatus} onValueChange={(v) => setApprovalStatus(v as ApprovalStatus)}>
          <SelectTrigger>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="pending">Pendente</SelectItem>
            <SelectItem value="approved">Aprovado</SelectItem>
            <SelectItem value="rejected">Rejeitado</SelectItem>
          </SelectContent>
        </Select>
      </div>
      <div className="space-y-2">
        <Label>Grupos globais</Label>
        <div className="max-h-32 space-y-1 overflow-y-auto rounded border p-2">
          {groups.map((g) => (
            <label key={g.id} className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={selectedGroups.includes(g.id)}
                onChange={() => toggleGroup(g.id)}
              />
              {g.name} ({g.slug})
            </label>
          ))}
        </div>
      </div>
      <div className="space-y-2">
        <Label htmlFor="new-password">Nova senha (opcional)</Label>
        <Input
          id="new-password"
          type="password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          minLength={8}
          placeholder="Deixe em branco para não alterar"
        />
      </div>
      <Button type="submit" disabled={pending} className="w-full">
        Salvar
      </Button>
    </form>
  );
}
