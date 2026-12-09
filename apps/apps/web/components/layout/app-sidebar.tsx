"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Building2,
  KeyRound,
  Mail,
  Shield,
  Users,
  UsersRound,
} from "lucide-react";
import { useAuth } from "@/hooks/use-auth";
import {
  canAccessAdmin,
  canAccessAdminAccess,
  canAccessAdminMailTest,
  canAccessAdminTenants,
  canAccessAdminUsers,
  canAccessTenantGroups,
  canAccessTenantManagement,
  canAccessTenantUsers,
} from "@/lib/auth/access";
import {
  Sidebar,
  SidebarContent,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarRail,
  SidebarSeparator,
} from "@/components/ui/sidebar";
import { ErpMenu } from "@/components/erp/erp-menu";

type NavItem = {
  href: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  match?: (pathname: string) => boolean;
};

function isActivePath(pathname: string, href: string): boolean {
  if (href === "/app") return pathname === "/app";
  return pathname === href || pathname.startsWith(`${href}/`);
}

function NavItems({ items }: { items: NavItem[] }) {
  const pathname = usePathname();

  return (
    <SidebarMenu>
      {items.map((item) => {
        const active = item.match
          ? item.match(pathname)
          : isActivePath(pathname, item.href);
        const Icon = item.icon;
        return (
          <SidebarMenuItem key={item.href}>
            <SidebarMenuButton asChild isActive={active} tooltip={item.label}>
              <Link href={item.href}>
                <Icon className="size-4 shrink-0" />
                <span>{item.label}</span>
              </Link>
            </SidebarMenuButton>
          </SidebarMenuItem>
        );
      })}
    </SidebarMenu>
  );
}

export function AppSidebar() {
  const { user } = useAuth();

  const tenantItems: NavItem[] = [];
  if (canAccessTenantUsers(user)) {
    tenantItems.push({
      href: "/app/tenant/users",
      label: "Usuários",
      icon: Users,
      match: (p) => p.startsWith("/app/tenant/users"),
    });
  }
  if (canAccessTenantGroups(user)) {
    tenantItems.push({
      href: "/app/tenant/groups",
      label: "Grupos",
      icon: UsersRound,
      match: (p) => p.startsWith("/app/tenant/groups"),
    });
  }

  const adminItems: NavItem[] = [];
  if (canAccessAdminUsers(user)) {
    adminItems.push({
      href: "/app/admin/users",
      label: "Usuários",
      icon: Users,
      match: (p) => p.startsWith("/app/admin/users"),
    });
  }
  if (canAccessAdminTenants(user)) {
    adminItems.push({
      href: "/app/admin/tenants",
      label: "Empresas",
      icon: Building2,
      match: (p) => p.startsWith("/app/admin/tenants"),
    });
  }
  if (canAccessAdminAccess(user)) {
    adminItems.push({
      href: "/app/admin/access",
      label: "Grupos e permissões",
      icon: KeyRound,
      match: (p) => p.startsWith("/app/admin/access"),
    });
  }
  if (canAccessAdminMailTest(user)) {
    adminItems.push({
      href: "/app/admin/email",
      label: "Teste de e-mail",
      icon: Mail,
      match: (p) => p.startsWith("/app/admin/email"),
    });
  }


  return (
    <Sidebar collapsible="icon" className="border-r border-sidebar-border">
      <SidebarHeader className="h-14 justify-center border-b border-sidebar-border px-3">
        <Link
          href="/app"
          className="flex items-center gap-2 truncate font-semibold tracking-tight group-data-[collapsible=icon]:justify-center"
        >
          <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-sidebar-primary text-sidebar-primary-foreground text-xs">
            A
          </span>
          <span className="truncate group-data-[collapsible=icon]:hidden">
            GAP ERP
          </span>
        </Link>
      </SidebarHeader>

      <SidebarContent>
        <ErpMenu />

        {canAccessTenantManagement(user) && tenantItems.length > 0 && (
          <>
            <SidebarSeparator />
            <SidebarGroup>
              <SidebarGroupLabel className="flex items-center gap-1.5">
                <Building2 className="size-3.5" />
                Empresa
              </SidebarGroupLabel>
              <SidebarGroupContent>
                <NavItems items={tenantItems} />
              </SidebarGroupContent>
            </SidebarGroup>
          </>
        )}

        {canAccessAdmin(user) && adminItems.length > 0 && (
          <>
            <SidebarSeparator />
            <SidebarGroup>
              <SidebarGroupLabel className="flex items-center gap-1.5">
                <Shield className="size-3.5" />
                Administração
              </SidebarGroupLabel>
              <SidebarGroupContent>
                <NavItems items={adminItems} />
              </SidebarGroupContent>
            </SidebarGroup>
          </>
        )}
      </SidebarContent>

      <SidebarRail />
    </Sidebar>
  );
}
