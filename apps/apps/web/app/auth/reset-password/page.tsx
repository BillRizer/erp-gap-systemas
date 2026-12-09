import { Suspense } from "react";
import { GuestOnly } from "@/components/auth/guest-only";
import { ResetPasswordForm } from "./reset-password-form";

export default function ResetPasswordPage() {
  return (
    <GuestOnly>
      <Suspense
        fallback={
          <main className="flex min-h-[50vh] items-center justify-center text-muted-foreground">
            Carregando...
          </main>
        }
      >
        <ResetPasswordForm />
      </Suspense>
    </GuestOnly>
  );
}
