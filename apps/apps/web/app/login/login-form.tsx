"use client";

import { useForm } from "@tanstack/react-form";
import { useRouter } from "next/navigation";
import { z } from "zod";
import { AuthCard, AuthLink } from "@/components/auth/auth-card";
import { FormField } from "@/components/auth/form-field";
import { PageContainer } from "@/components/layout/page-container";
import { SiteNav } from "@/components/layout/site-nav";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useLoginMutation } from "@/hooks/auth/use-auth-mutations";
import { ApiClientError } from "@/lib/api/client";

const loginSchema = z.object({
  email: z.string().email("E-mail inválido"),
  password: z.string().min(1, "Senha obrigatória"),
});

export function LoginForm() {
  const router = useRouter();
  const loginMutation = useLoginMutation();

  const form = useForm({
    defaultValues: { email: "", password: "" },
    onSubmit: async ({ value }) => {
      await loginMutation.mutateAsync(value);
      router.push("/app");
    },
  });

  return (
    <PageContainer>
      <SiteNav />
      <main className="flex flex-1 items-center justify-center p-6">
        <AuthCard
          title="Entrar"
          description="Use seu e-mail e senha para acessar."
          footer={
            <div className="flex flex-col gap-2">
              <span>
                <AuthLink href="/auth/forgot-password">Esqueci minha senha</AuthLink>
              </span>
              <span>
                <AuthLink href="/auth/magic-link">Entrar com magic link</AuthLink>
              </span>
            </div>
          }
        >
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
                  const result = loginSchema.shape.email.safeParse(value);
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

            <form.Field
              name="password"
              validators={{
                onSubmit: ({ value }) => {
                  const result = loginSchema.shape.password.safeParse(value);
                  return result.success ? undefined : result.error.issues[0]?.message;
                },
              }}
            >
              {(field) => (
                <FormField field={field} label="Senha">
                  <Input
                    id={field.name}
                    type="password"
                    autoComplete="current-password"
                    value={field.state.value}
                    onBlur={field.handleBlur}
                    onChange={(e) => field.handleChange(e.target.value)}
                  />
                </FormField>
              )}
            </form.Field>

            {loginMutation.isError ? (
              <p className="text-sm text-destructive" role="alert">
                {loginMutation.error instanceof ApiClientError
                  ? loginMutation.error.message
                  : "Não foi possível entrar. Tente novamente."}
              </p>
            ) : null}

            <Button type="submit" className="w-full" disabled={loginMutation.isPending}>
              {loginMutation.isPending ? "Entrando..." : "Entrar"}
            </Button>
          </form>
        </AuthCard>
      </main>
    </PageContainer>
  );
}
