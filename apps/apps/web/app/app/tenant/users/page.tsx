"use client";

import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { RequirePermission } from "@/components/admin/require-permission";
import { ApiClientError } from "@/lib/api/client";
import {
  createTenantUser,
  listTenantGroups,
  listTenantUsers,
  setTenantUserGroups,
  updateTenantUser,
} from "@/lib/tenant/api";
import { tenantKeys } from "@/lib/tenant/keys";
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

export default function TenantUsersPage() {
  const queryClient = useQueryClient();
  const [error, setError] = useState<string | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);

  const usersQuery = useQuery({
    queryKey: tenantKeys.users(),
    queryFn: listTenantUsers,
  });

  const groupsQuery = useQuery({
    queryKey: tenantKeys.groups(),
    queryFn: listTenantGroups,
  });

  const invalidate = () => {
    void queryClient.invalidateQueries({ queryKey: tenantKeys.users() });
  };

  const createMutation = useMutation({
    mutationFn: createTenantUser,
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
      fullName,
      groupIds,
    }: {
      id: string;
      fullName?: string;
      groupIds?: string[];
    }) => {
      const tasks: Promise<unknown>[] = [];
      if (fullName !== undefined) {
        tasks.push(updateTenantUser(id, { fullName }));
      }
      if (groupIds !== undefined) {
        tasks.push(setTenantUserGroups(id, groupIds));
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

  const editingUser = usersQuery.data?.find((u) => u.id === editingId);

  return (
    <RequirePermission permission="tenant.users.read">
      <div className="space-y-4">
        <div>
          <h1 className="text-2xl font-semibold">Usuários da empresa</h1>
          <p className="text-sm text-muted-foreground">
            Criar e gerenciar usuários do seu tenant.
          </p>
        </div>

        <div className="flex items-center justify-end">
          <RequirePermission permission="tenant.users.write">
            <CreateUserDialog
              onSubmit={(data) => createMutation.mutate(data)}
              pending={createMutation.isPending}
            />
          </RequirePermission>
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
                  <TableHead>Status</TableHead>
                  <TableHead className="w-[100px]" />
                </TableRow>
              </TableHeader>
              <TableBody>
                {usersQuery.data?.map((user) => (
                  <TableRow key={user.id}>
                    <TableCell className="font-mono text-xs">{user.email}</TableCell>
                    <TableCell>{user.fullName}</TableCell>
                    <TableCell>{user.approvalStatus}</TableCell>
                    <TableCell className="text-right">
                      <RequirePermission permission="tenant.users.write">
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => setEditingId(user.id)}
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

        <Dialog open={!!editingId} onOpenChange={(open) => !open && setEditingId(null)}>
          <DialogContent className="max-w-md">
            <DialogHeader>
              <DialogTitle>Editar usuário</DialogTitle>
            </DialogHeader>
            {editingUser && (
              <EditUserForm
                user={editingUser}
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
    </RequirePermission>
  );
}

function CreateUserDialog({
  onSubmit,
  pending,
}: {
  onSubmit: (data: {
    email: string;
    password: string;
    fullName: string;
  }) => void;
  pending: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [fullName, setFullName] = useState("");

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
            onSubmit({ email, password, fullName });
            setOpen(false);
            setEmail("");
            setPassword("");
            setFullName("");
          }}
        >
          <div className="space-y-2">
            <Label htmlFor="email">E-mail</Label>
            <Input
              id="email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="password">Senha</Label>
            <Input
              id="password"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
              minLength={8}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="fullName">Nome</Label>
            <Input
              id="fullName"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              required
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

function EditUserForm({
  user,
  groups,
  pending,
  onSubmit,
}: {
  user: { fullName: string; groupIds: string[] };
  groups: { id: string; slug: string; name: string }[];
  pending: boolean;
  onSubmit: (data: { fullName?: string; groupIds?: string[] }) => void;
}) {
  const [fullName, setFullName] = useState(user.fullName);
  const [selectedGroups, setSelectedGroups] = useState<string[]>(user.groupIds);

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
        onSubmit({ fullName, groupIds: selectedGroups });
      }}
    >
      <div className="space-y-2">
        <Label htmlFor="edit-fullName">Nome</Label>
        <Input
          id="edit-fullName"
          value={fullName}
          onChange={(e) => setFullName(e.target.value)}
        />
      </div>
      <div className="space-y-2">
        <Label>Grupos da empresa</Label>
        <div className="max-h-40 space-y-1 overflow-y-auto rounded border p-2">
          {groups.length === 0 && (
            <p className="text-xs text-muted-foreground">
              Nenhum grupo criado. Crie grupos em Grupos da empresa.
            </p>
          )}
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
      <Button type="submit" disabled={pending} className="w-full">
        Salvar
      </Button>
    </form>
  );
}
