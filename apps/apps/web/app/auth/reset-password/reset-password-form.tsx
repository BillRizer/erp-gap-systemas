"use client";

import { useForm } from "@tanstack/react-form";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { z } from "zod";
import { AuthCard } from "@/components/auth/auth-card";
import { FormField } from "@/components/auth/form-field";
import { PageContainer } from "@/components/layout/page-container";
import { SiteNav } from "@/components/layout/site-nav";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useResetPasswordMutation } from "@/hooks/auth/use-auth-mutations";
import { ApiClientError } from "@/lib/api/client";

const resetSchema = z
  .object({
    newPassword: z.string().min(8, "A senha deve ter pelo menos 8 caracteres"),
    confirmPassword: z.string().min(1, "Confirme a senha"),
  })
  .refine((data) => data.newPassword === data.confirmPassword, {
    message: "As senhas não coincidem",
    path: ["confirmPassword"],
  });

export function ResetPasswordForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const token = searchParams.get("token") ?? "";
  const resetMutation = useResetPasswordMutation();

  const form = useForm({
    defaultValues: { newPassword: "", confirmPassword: "" },
    onSubmit: async ({ value }) => {
      const parsed = resetSchema.safeParse(value);
      if (!parsed.success) {
        throw new Error(parsed.error.issues[0]?.message ?? "Dados inválidos");
      }
      await resetMutation.mutateAsync({
        token,
        newPassword: parsed.data.newPassword,
      });
      router.push("/login");
    },
  });

  if (!token) {
    return (
      <PageContainer>
        <SiteNav />
        <main className="flex flex-1 items-center justify-center p-6">
          <AuthCard title="Redefinir senha" description="Link inválido ou ausente.">
            <Button asChild variant="outline" className="w-full">
              <Link href="/auth/forgot-password">Solicitar novo link</Link>
            </Button>
          </AuthCard>
        </main>
      </PageContainer>
    );
  }

  return (
    <PageContainer>
      <SiteNav />
      <main className="flex flex-1 items-center justify-center p-6">
        <AuthCard
          title="Nova senha"
          description="Defina uma nova senha para sua conta."
        >
          {resetMutation.isSuccess ? (
            <p className="text-sm text-muted-foreground" role="status">
              Senha alterada. Você já pode entrar.
            </p>
          ) : (
            <form
              className="space-y-4"
              onSubmit={(e) => {
                e.preventDefault();
                e.stopPropagation();
                void form.handleSubmit();
              }}
            >
              <form.Field
                name="newPassword"
                validators={{
                  onSubmit: ({ value }) => {
                    const result = resetSchema.shape.newPassword.safeParse(value);
                    return result.success ? undefined : result.error.issues[0]?.message;
                  },
                }}
              >
                {(field) => (
                  <FormField field={field} label="Nova senha">
                    <Input
                      id={field.name}
                      type="password"
                      autoComplete="new-password"
                      value={field.state.value}
                      onBlur={field.handleBlur}
                      onChange={(e) => field.handleChange(e.target.value)}
                    />
                  </FormField>
                )}
              </form.Field>

              <form.Field
                name="confirmPassword"
                validators={{
                  onSubmit: ({ value, fieldApi }) => {
                    const newPassword = fieldApi.form.getFieldValue("newPassword");
                    if (value !== newPassword) {
                      return "As senhas não coincidem";
                    }
                    return undefined;
                  },
                }}
              >
                {(field) => (
                  <FormField field={field} label="Confirmar senha">
                    <Input
                      id={field.name}
                      type="password"
                      autoComplete="new-password"
                      value={field.state.value}
                      onBlur={field.handleBlur}
                      onChange={(e) => field.handleChange(e.target.value)}
                    />
                  </FormField>
                )}
              </form.Field>

              {resetMutation.isError ? (
                <p className="text-sm text-destructive" role="alert">
                  {resetMutation.error instanceof ApiClientError
                    ? resetMutation.error.message
                    : "Não foi possível redefinir a senha."}
                </p>
              ) : null}

              <Button type="submit" className="w-full" disabled={resetMutation.isPending}>
                {resetMutation.isPending ? "Salvando..." : "Salvar senha"}
              </Button>
            </form>
          )}
        </AuthCard>
      </main>
    </PageContainer>
  );
}
