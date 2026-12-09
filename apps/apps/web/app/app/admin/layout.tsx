import { RequirePermission } from "@/components/admin/require-permission";

export default function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <RequirePermission permission="admin.users.read">
      <div className="space-y-6">{children}</div>
    </RequirePermission>
  );
}
