"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/hooks/use-auth";

export function SiteNav() {
  const router = useRouter();
  const { user, loading, signOut, isSigningOut } = useAuth();

  return (
    <header className="flex h-14 items-center justify-between border-b px-4 md:px-6">
      <Link href="/" className="text-sm font-semibold tracking-tight">
        {"{{APP_NAME}}"}
      </Link>
      <nav className="flex items-center gap-2">
        {loading ? (
          <span className="text-sm text-muted-foreground">...</span>
        ) : user ? (
          <>
            <Button variant="ghost" size="sm" asChild>
              <Link href="/app">Área logada</Link>
            </Button>
            <Button
              variant="outline"
              size="sm"
              disabled={isSigningOut}
              onClick={async () => {
                await signOut();
                router.push("/");
              }}
            >
              Sair
            </Button>
          </>
        ) : (
          <Button size="sm" asChild>
            <Link href="/login">Entrar</Link>
          </Button>
        )}
      </nav>
    </header>
  );
}
