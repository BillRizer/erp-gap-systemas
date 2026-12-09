"use client";

import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { apiJson, ApiClientError } from "@/lib/api/client";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";

interface U { id: string; email: string; fullName: string; isTenantAdmin?: boolean }
const msg = (e: unknown) => (e instanceof ApiClientError ? e.message : "Erro inesperado");

/** Admin global: usuários da empresa, criação e definição do administrador (um por empresa). */
export function TenantUsersDialog({ tenantId, tenantName, onClose }: { tenantId: string; tenantName: string; onClose: () => void }) {
  const qc = useQueryClient();
  const key = ["admin", "tenant-users", tenantId];
  const q = useQuery({ queryKey: key, queryFn: () => apiJson<{ data: U[] }>(`/admin/tenants/${tenantId}/users?size=100`) });
  const [f, setF] = useState({ fullName: "", email: "", password: "", isTenantAdmin: false });
  const refresh = () => qc.invalidateQueries({ queryKey: key });
  const create = useMutation({
    mutationFn: () => apiJson(`/admin/tenants/${tenantId}/users`, { method: "POST", body: JSON.stringify(f) }),
    onSuccess: () => { toast.success("Usuário criado"); setF({ fullName: "", email: "", password: "", isTenantAdmin: false }); refresh(); },
    onError: (e) => toast.error(msg(e)),
  });
  const setAdmin = useMutation({
    mutationFn: (userId: string) => apiJson(`/admin/tenants/${tenantId}/admin`, { method: "PUT", body: JSON.stringify({ userId }) }),
    onSuccess: () => { toast.success("Administrador da empresa atualizado"); refresh(); },
    onError: (e) => toast.error(msg(e)),
  });
  const users = q.data?.data ?? [];
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader><DialogTitle>Usuários — {tenantName}</DialogTitle></DialogHeader>
        <Table>
          <TableHeader><TableRow><TableHead>Nome</TableHead><TableHead>E-mail</TableHead><TableHead className="w-44" /></TableRow></TableHeader>
          <TableBody>
            {users.length === 0 && <TableRow><TableCell colSpan={3} className="text-center text-muted-foreground">Nenhum usuário</TableCell></TableRow>}
            {users.map((u) => (
              <TableRow key={u.id}>
                <TableCell>{u.fullName}</TableCell><TableCell>{u.email}</TableCell>
                <TableCell className="text-right">
                  {u.isTenantAdmin ? <Badge>Administrador</Badge> : <Button size="sm" variant="outline" disabled={setAdmin.isPending} onClick={() => setAdmin.mutate(u.id)}>Tornar administrador</Button>}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
        <form className="grid gap-3 border-t pt-4 sm:grid-cols-2" onSubmit={(e) => { e.preventDefault(); create.mutate(); }}>
          <h3 className="text-sm font-medium sm:col-span-2">Adicionar usuário</h3>
          <div className="space-y-1.5"><Label>Nome</Label><Input required value={f.fullName} onChange={(e) => setF({ ...f, fullName: e.target.value })} /></div>
          <div className="space-y-1.5"><Label>E-mail</Label><Input required type="email" value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} /></div>
          <div className="space-y-1.5"><Label>Senha inicial (mín. 8)</Label><Input required minLength={8} type="password" autoComplete="new-password" value={f.password} onChange={(e) => setF({ ...f, password: e.target.value })} /></div>
          <label className="flex items-end gap-2 pb-2 text-sm"><Checkbox checked={f.isTenantAdmin} onCheckedChange={(c) => setF({ ...f, isTenantAdmin: c === true })} />Definir como administrador da empresa</label>
          <div className="sm:col-span-2"><Button type="submit" disabled={create.isPending}>Adicionar</Button></div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
