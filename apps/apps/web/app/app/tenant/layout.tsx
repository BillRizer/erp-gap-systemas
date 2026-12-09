import { RequirePermission } from "@/components/admin/require-permission";

export default function TenantLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <RequirePermission
      permissions={["tenant.users.read", "tenant.groups.read"]}
    >
      <div className="space-y-6">{children}</div>
    </RequirePermission>
  );
}
