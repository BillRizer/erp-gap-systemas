import { Suspense } from "react";
import { GuestOnly } from "@/components/auth/guest-only";
import { MagicLinkContent } from "./magic-link-content";

export default function MagicLinkPage() {
  return (
    <GuestOnly>
      <Suspense
        fallback={
          <main className="flex min-h-[50vh] items-center justify-center text-muted-foreground">
            Carregando...
          </main>
        }
      >
        <MagicLinkContent />
      </Suspense>
    </GuestOnly>
  );
}
