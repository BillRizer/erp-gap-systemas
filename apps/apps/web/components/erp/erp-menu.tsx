"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { LayoutDashboard, Boxes, BriefcaseBusiness, Car, ChartColumn, ChevronRight, CircleDollarSign, Download, FileText, Handshake, Hammer, Home, PenLine, Settings, Share2, ShoppingCart, Users, type LucideIcon } from "lucide-react";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { SidebarGroup, SidebarGroupLabel, SidebarMenu, SidebarMenuButton, SidebarMenuItem, SidebarMenuSub, SidebarMenuSubButton, SidebarMenuSubItem } from "@/components/ui/sidebar";
import { Star } from "lucide-react";
import { usePins } from "@/lib/erp/pins";
import { cn } from "@/lib/utils";
import { useErpMeta } from "./erp-page";

const ICONS: Record<string, LucideIcon> = {
  dollar: CircleDollarSign, cart: ShoppingCart, share: Share2, tools: Hammer, edit: PenLine, boxes: Boxes, home: Home,
  car: Car, pen: Handshake, users: Users, doc: FileText, gear: Settings, chart: ChartColumn, down: Download, work: BriefcaseBusiness,
};

const pathOf = (i: { resource?: string; href?: string }) => i.href?.split("?")[0] ?? `/app/erp/${i.resource}`;
const hrefOf = (i: { resource?: string; href?: string; query?: string }) => i.href ?? `/app/erp/${i.resource}${i.query ? `?${i.query}` : ""}`;

export function ErpMenu() {
  const pathname = usePathname();
  const { data } = useErpMeta();
  const { pins, toggle } = usePins();
  return (
    <SidebarGroup>
      <SidebarGroupLabel>ERP</SidebarGroupLabel>
      <SidebarMenu>
        <SidebarMenuItem>
          <SidebarMenuButton asChild isActive={pathname === "/app"} tooltip="Dashboard">
            <Link href="/app"><LayoutDashboard className="size-4" /><span>Dashboard</span></Link>
          </SidebarMenuButton>
        </SidebarMenuItem>
        {(data?.menu ?? []).map((g) => {
          const Icon = ICONS[g.icon] ?? FileText;
          const active = g.items.some((i) => pathname.startsWith(pathOf(i)));
          return (
            <Collapsible key={g.id} asChild defaultOpen={active} className="group/collapsible">
              <SidebarMenuItem>
                <CollapsibleTrigger asChild>
                  <SidebarMenuButton tooltip={g.label}>
                    <Icon className="size-4" /><span>{g.label}</span>
                    <ChevronRight className="ml-auto size-4 transition-transform group-data-[state=open]/collapsible:rotate-90" />
                  </SidebarMenuButton>
                </CollapsibleTrigger>
                <CollapsibleContent>
                  <SidebarMenuSub className="my-1 rounded-md bg-sidebar-accent/50 py-1">
                    {g.items.map((i) => (
                      <SidebarMenuSubItem key={g.id + i.label} className="group/sub relative">
                        <SidebarMenuSubButton asChild className="h-auto min-h-7 py-1" isActive={!i.query && !i.href?.includes("?") && (pathname === pathOf(i) || pathname.startsWith(pathOf(i) + "/"))}>
                          <Link href={hrefOf(i)} className="pr-6">{i.label}</Link>
                        </SidebarMenuSubButton>
                        <button type="button" aria-label="Fixar atalho" onClick={() => toggle(hrefOf(i))} className={cn("absolute right-1 top-1.5 p-0.5 opacity-0 transition group-hover/sub:opacity-100", pins.includes(hrefOf(i)) && "opacity-100")}>
                          <Star className={cn("size-3.5", pins.includes(hrefOf(i)) ? "fill-amber-400 text-amber-400" : "text-muted-foreground")} />
                        </button>
                      </SidebarMenuSubItem>
                    ))}
                  </SidebarMenuSub>
                </CollapsibleContent>
              </SidebarMenuItem>
            </Collapsible>
          );
        })}
      </SidebarMenu>
    </SidebarGroup>
  );
}
