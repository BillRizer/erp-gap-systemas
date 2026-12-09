"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { LogOut, Search, Settings, Star, UserCog } from "lucide-react";
import { useErpMeta } from "@/components/erp/erp-page";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Breadcrumb, BreadcrumbItem, BreadcrumbLink, BreadcrumbList, BreadcrumbPage, BreadcrumbSeparator } from "@/components/ui/breadcrumb";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Kbd } from "@/components/ui/kbd";
import { Separator } from "@/components/ui/separator";
import { SidebarTrigger } from "@/components/ui/sidebar";
import { useAuth } from "@/hooks/use-auth";
import { crumbsFor, flatMenu } from "@/lib/erp/nav";
import { usePins } from "@/lib/erp/pins";
import { CommandPalette, useCommandK } from "./command-palette";

export function AppHeader() {
  const pathname = usePathname();
  const search = useSearchParams().toString();
  const router = useRouter();
  const { user, signOut, isSigningOut } = useAuth();
  const { data: meta } = useErpMeta();
  const { open, setOpen } = useCommandK();
  const { pins } = usePins();
  const crumbs = useMemo(() => crumbsFor(meta, pathname, search ? `?${search}` : ""), [meta, pathname, search]);
  const items = useMemo(() => flatMenu(meta), [meta]);
  const pinned = pins.map((h) => items.find((i) => i.href === h)).filter((i): i is NonNullable<typeof i> => !!i);
  const isMac = useIsMac();
  const initials = user?.profile.fullName?.split(" ").map((n) => n[0]).join("").slice(0, 2).toUpperCase() || "?";

  return (
    <>
      <header className="flex h-14 shrink-0 items-center gap-2 border-b px-3">
        <SidebarTrigger />
        <Separator orientation="vertical" className="mr-1 h-4" />
        <Breadcrumb className="min-w-0">
          <BreadcrumbList className="flex-nowrap">
            {crumbs.group && (
              <>
                <BreadcrumbItem className="hidden md:block"><BreadcrumbLink className="cursor-default">{crumbs.group}</BreadcrumbLink></BreadcrumbItem>
                <BreadcrumbSeparator className="hidden md:block" />
              </>
            )}
            <BreadcrumbItem className="min-w-0"><BreadcrumbPage className="truncate">{crumbs.page}</BreadcrumbPage></BreadcrumbItem>
          </BreadcrumbList>
        </Breadcrumb>

        <div className="ml-auto flex items-center gap-1">
          <Button variant="outline" className="h-9 w-56 justify-start gap-2 text-muted-foreground max-md:hidden" onClick={() => setOpen(true)}>
            <Search className="size-4" /> Buscar…
            <span className="ml-auto flex gap-1"><Kbd>{isMac ? "⌘" : "Ctrl"}</Kbd><Kbd>K</Kbd></span>
          </Button>
          <Button variant="ghost" size="icon" className="md:hidden" aria-label="Busca rápida" onClick={() => setOpen(true)}><Search /></Button>
          <DropdownMenu>
            <DropdownMenuTrigger asChild><Button variant="ghost" size="sm"><Star className="size-4" /><span className="max-lg:hidden">Atalhos</span></Button></DropdownMenuTrigger>
            <DropdownMenuContent align="end" sideOffset={8} className="w-60">
              <DropdownMenuLabel>Atalhos fixados</DropdownMenuLabel>
              {pinned.length === 0 && <div className="px-2 py-1.5 text-sm text-muted-foreground">Fixe telas com a estrela do menu lateral</div>}
              {pinned.map((p) => <DropdownMenuItem key={p.href} asChild><Link href={p.href}>{p.label}</Link></DropdownMenuItem>)}
            </DropdownMenuContent>
          </DropdownMenu>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" size="sm" className="h-9 gap-2 px-2">
                <Avatar className="size-7"><AvatarFallback className="text-xs">{initials}</AvatarFallback></Avatar>
                <span className="text-xs max-xl:hidden">{user?.email}</span>
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" sideOffset={8} className="w-60">
              <DropdownMenuLabel className="flex flex-col gap-0.5 font-normal">
                <span className="truncate text-sm font-medium">{user?.profile.fullName}</span>
                <span className="truncate text-xs text-muted-foreground">{user?.email}</span>
              </DropdownMenuLabel>
              <DropdownMenuSeparator />
              <DropdownMenuItem asChild><Link href="/app/profile"><UserCog /> Alterar meus dados</Link></DropdownMenuItem>
              {items.some((i) => i.path === "/app/erp/config-erp") && <DropdownMenuItem asChild><Link href="/app/erp/config-erp"><Settings /> Configurações do ERP</Link></DropdownMenuItem>}
              <DropdownMenuSeparator />
              <DropdownMenuItem disabled={isSigningOut} onSelect={async () => { await signOut(); router.push("/login"); }}><LogOut /> Sair</DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </header>
      <CommandPalette open={open} onOpenChange={setOpen} />
    </>
  );
}

function useIsMac() {
  const [mac, setMac] = useState(false);
  useEffect(() => setMac(/Mac|iPhone|iPad/.test(navigator.platform)), []);
  return mac;
}
