"use client";

import { useEffect } from "react";
import { useForm } from "@tanstack/react-form";
import { useRouter, useSearchParams } from "next/navigation";
import { z } from "zod";
import { AuthCard, AuthLink } from "@/components/auth/auth-card";
import { FormField } from "@/components/auth/form-field";
import { PageContainer } from "@/components/layout/page-container";
import { SiteNav } from "@/components/layout/site-nav";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  useRequestMagicLinkMutation,
  useVerifyMagicLinkMutation,
} from "@/hooks/auth/use-auth-mutations";
import { ApiClientError } from "@/lib/api/client";

const emailSchema = z.string().email("E-mail inválido");

export function MagicLinkContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const token = searchParams.get("token");

  const requestMutation = useRequestMagicLinkMutation();
  const verifyMutation = useVerifyMagicLinkMutation();

  useEffect(() => {
    if (!token) return;
    verifyMutation.mutate(
      { token },
      {
        onSuccess: () => router.replace("/app"),
      },
    );
    // Only re-run when the token from the URL changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token]);

  const form = useForm({
    defaultValues: { email: "" },
    onSubmit: async ({ value }) => {
      await requestMutation.mutateAsync(value);
    },
  });

  if (token) {
    return (
      <PageContainer>
        <SiteNav />
        <main className="flex flex-1 items-center justify-center p-6">
          <AuthCard title="Magic link" description="Validando seu link de acesso...">
            {verifyMutation.isError ? (
              <p className="text-sm text-destructive" role="alert">
                {verifyMutation.error instanceof ApiClientError
                  ? verifyMutation.error.message
                  : "Link inválido ou expirado."}
              </p>
            ) : (
              <p className="text-sm text-muted-foreground">
                {verifyMutation.isPending ? "Entrando..." : "Redirecionando..."}
              </p>
            )}
            <p className="mt-2 text-sm">
              <AuthLink href="/auth/magic-link">Solicitar novo link</AuthLink>
            </p>
          </AuthCard>
        </main>
      </PageContainer>
    );
  }

  const successMessage = requestMutation.isSuccess ? requestMutation.data : null;

  return (
    <PageContainer>
      <SiteNav />
      <main className="flex flex-1 items-center justify-center p-6">
        <AuthCard
          title="Magic link"
          description="Enviaremos um link de acesso único para o seu e-mail."
          footer={
            <span>
              <AuthLink href="/login">Voltar ao login</AuthLink>
            </span>
          }
        >
          {successMessage ? (
            <p className="text-sm text-muted-foreground" role="status">
              {successMessage}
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
                name="email"
                validators={{
                  onSubmit: ({ value }) => {
                    const result = emailSchema.safeParse(value);
                    return result.success ? undefined : result.error.issues[0]?.message;
                  },
                }}
              >
                {(field) => (
                  <FormField field={field} label="E-mail">
                    <Input
                      id={field.name}
                      type="email"
                      autoComplete="email"
                      value={field.state.value}
                      onBlur={field.handleBlur}
                      onChange={(e) => field.handleChange(e.target.value)}
                    />
                  </FormField>
                )}
              </form.Field>

              {requestMutation.isError ? (
                <p className="text-sm text-destructive" role="alert">
                  Não foi possível enviar o link. Tente novamente.
                </p>
              ) : null}

              <Button type="submit" className="w-full" disabled={requestMutation.isPending}>
                {requestMutation.isPending ? "Enviando..." : "Enviar magic link"}
              </Button>
            </form>
          )}
        </AuthCard>
      </main>
    </PageContainer>
  );
}
