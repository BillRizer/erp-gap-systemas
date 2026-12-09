"use client";

import { useEffect, useState } from "react";
import { useAuth } from "@/hooks/use-auth";
import { apiJson } from "@/lib/api/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

export default function ProfilePage() {
  const { user, refreshUser } = useAuth();
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (user) {
      setName(user.profile.fullName ?? "");
      setPhone(user.profile.phone ?? "");
    }
  }, [user]);

  async function submit(path: string, data: object, done: () => Promise<void> | void) {
    setBusy(true);
    setMessage("");
    try {
      await apiJson(path, { method: "PATCH", body: JSON.stringify(data) });
      await done();
      setMessage("Alterações salvas.");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Não foi possível salvar.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="max-w-2xl space-y-6">
      <div className="space-y-1">
        <h1 className="text-2xl font-semibold tracking-tight">Meu perfil</h1>
        <p className="text-sm text-muted-foreground">Gerencie seus dados e sua senha.</p>
      </div>
      {message && <p role="status" className="text-sm">{message}</p>}
      <Card>
      <CardHeader><CardTitle className="text-lg">Dados pessoais</CardTitle><CardDescription>Atualize as informações da sua conta.</CardDescription></CardHeader>
      <CardContent>
      <form className="space-y-4" onSubmit={(event) => { event.preventDefault(); void submit("/auth/profile", { fullName: name, phone: phone || null }, refreshUser); }}>
        <label className="block space-y-1"><span>Nome</span><Input value={name} onChange={(event) => setName(event.target.value)} required maxLength={200} /></label>
        <label className="block space-y-1"><span>E-mail</span><Input value={user?.email ?? ""} disabled /></label>
        <label className="block space-y-1"><span>Telefone</span><Input value={phone} onChange={(event) => setPhone(event.target.value)} maxLength={50} /></label>
        <Button disabled={busy} type="submit">Salvar perfil</Button>
      </form>
      </CardContent>
      </Card>
      <Card>
      <CardHeader><CardTitle className="text-lg">Alterar senha</CardTitle><CardDescription>Informe sua senha atual para definir uma nova senha.</CardDescription></CardHeader>
      <CardContent>
      <form className="space-y-4" onSubmit={(event) => { event.preventDefault(); void submit("/auth/password", { currentPassword, newPassword }, () => { setCurrentPassword(""); setNewPassword(""); }); }}>
        <label className="block space-y-1"><span>Senha atual</span><Input type="password" autoComplete="current-password" value={currentPassword} onChange={(event) => setCurrentPassword(event.target.value)} required /></label>
        <label className="block space-y-1"><span>Nova senha</span><Input type="password" autoComplete="new-password" value={newPassword} onChange={(event) => setNewPassword(event.target.value)} required minLength={8} /></label>
        <Button disabled={busy} type="submit">Alterar senha</Button>
      </form>
      </CardContent>
      </Card>
    </div>
  );
}
