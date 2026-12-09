"use client";

import { useState } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { RequirePermission } from "@/components/admin/require-permission";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { listMailTestTemplates, sendTestEmail } from "@/lib/admin/api";
import { ApiClientError } from "@/lib/api/client";

type EmailKind = "template" | "plain";

export default function AdminEmailTestPage() {
  const [to, setTo] = useState("");
  const [kind, setKind] = useState<EmailKind>("template");
  const [template, setTemplate] = useState("");
  const [subject, setSubject] = useState("E-mail de teste");
  const [body, setBody] = useState(
    "Este é um e-mail de teste enviado pelo painel administrativo.",
  );
  const [success, setSuccess] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const templatesQuery = useQuery({
    queryKey: ["admin", "mail-templates"],
    queryFn: listMailTestTemplates,
  });

  const sendMutation = useMutation({
    mutationFn: sendTestEmail,
    onSuccess: (result) => {
      setError(null);
      setSuccess(`E-mail enfileirado (job ${result.jobId}). Verifique a caixa de entrada em instantes.`);
    },
    onError: (err) => {
      setSuccess(null);
      setError(err instanceof ApiClientError ? err.message : "Falha ao enfileirar e-mail");
    },
  });

  const templates = templatesQuery.data ?? [];
  const selectedTemplate = template || templates[0]?.id || "";

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setSuccess(null);
    setError(null);

    if (kind === "template") {
      sendMutation.mutate({
        to: to.trim(),
        kind: "template",
        template: selectedTemplate,
      });
      return;
    }

    sendMutation.mutate({
      to: to.trim(),
      kind: "plain",
      subject: subject.trim(),
      body: body.trim(),
    });
  };

  return (
    <RequirePermission permission="admin.users.write">
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-semibold">Teste de e-mail</h1>
          <p className="text-sm text-muted-foreground">
            Enfileira um envio via Mailgun (processado pelo worker). Use para validar credenciais e
            destinatários autorizados no sandbox.
          </p>
        </div>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Enviar teste</CardTitle>
            <CardDescription>
              O worker precisa estar em execução. No sandbox Mailgun, o destinatário deve estar na
              lista de authorized recipients.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSubmit} className="max-w-lg space-y-4">
              <div className="space-y-2">
                <Label htmlFor="to">Destinatário</Label>
                <Input
                  id="to"
                  type="email"
                  required
                  placeholder="voce@exemplo.com"
                  value={to}
                  onChange={(e) => setTo(e.target.value)}
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="kind">Tipo</Label>
                <Select value={kind} onValueChange={(v) => setKind(v as EmailKind)}>
                  <SelectTrigger id="kind">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="template">Template do sistema</SelectItem>
                    <SelectItem value="plain">Texto simples</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              {kind === "template" ? (
                <div className="space-y-2">
                  <Label htmlFor="template">Template</Label>
                  <Select
                    value={selectedTemplate}
                    onValueChange={setTemplate}
                    disabled={templatesQuery.isLoading || templates.length === 0}
                  >
                    <SelectTrigger id="template">
                      <SelectValue placeholder="Carregando…" />
                    </SelectTrigger>
                    <SelectContent>
                      {templates.map((t) => (
                        <SelectItem key={t.id} value={t.id}>
                          {t.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <p className="text-xs text-muted-foreground">
                    Dados de exemplo (links fictícios). O assunto será prefixado com [TESTE].
                  </p>
                </div>
              ) : (
                <>
                  <div className="space-y-2">
                    <Label htmlFor="subject">Assunto</Label>
                    <Input
                      id="subject"
                      required
                      value={subject}
                      onChange={(e) => setSubject(e.target.value)}
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="body">Corpo</Label>
                    <Textarea
                      id="body"
                      required
                      rows={5}
                      value={body}
                      onChange={(e) => setBody(e.target.value)}
                    />
                  </div>
                </>
              )}

              {error && <p className="text-sm text-destructive">{error}</p>}
              {success && <p className="text-sm text-green-600 dark:text-green-500">{success}</p>}

              <Button type="submit" disabled={sendMutation.isPending}>
                {sendMutation.isPending ? "Enfileirando…" : "Enviar teste"}
              </Button>
            </form>
          </CardContent>
        </Card>
      </div>
    </RequirePermission>
  );
}
