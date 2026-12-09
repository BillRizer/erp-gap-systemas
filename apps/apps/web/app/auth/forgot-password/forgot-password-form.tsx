"use client";

import { useForm } from "@tanstack/react-form";
import { z } from "zod";
import { AuthCard, AuthLink } from "@/components/auth/auth-card";
import { FormField } from "@/components/auth/form-field";
import { PageContainer } from "@/components/layout/page-container";
import { SiteNav } from "@/components/layout/site-nav";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useRequestPasswordResetMutation } from "@/hooks/auth/use-auth-mutations";

const emailSchema = z.string().email("E-mail inválido");

export function ForgotPasswordForm() {
  const resetMutation = useRequestPasswordResetMutation();

  const form = useForm({
    defaultValues: { email: "" },
    onSubmit: async ({ value }) => {
      await resetMutation.mutateAsync(value);
    },
  });

  const successMessage = resetMutation.isSuccess ? resetMutation.data : null;

  return (
    <PageContainer>
      <SiteNav />
      <main className="flex flex-1 items-center justify-center p-6">
        <AuthCard
          title="Esqueci minha senha"
          description="Informe seu e-mail. Se estiver cadastrado, enviaremos um link para redefinir a senha."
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

              <Button type="submit" className="w-full" disabled={resetMutation.isPending}>
                {resetMutation.isPending ? "Enviando..." : "Enviar link"}
              </Button>
            </form>
          )}
        </AuthCard>
      </main>
    </PageContainer>
  );
}
