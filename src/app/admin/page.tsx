/**
 * =============================================================================
 * src/app/admin/page.tsx — Central Mestre do Administrador (Super-Admin)
 * =============================================================================
 * Valida no servidor se o usuário logado tem papel `ADMIN` E e-mail igual ao
 * configurado em `ADMIN_APPROVAL_EMAIL`. Qualquer outra conta é bloqueada.
 */

import { redirect } from "next/navigation";
import { AppShell } from "@/components/layout/AppShell";
import { AdminApprovalClient } from "@/components/admin/AdminApprovalClient";
import { getCurrentUser } from "@/lib/auth/guards";
import { getAdminApprovalEmail } from "@/lib/auth/session";
import {
  citiesRepo,
  emailsRepo,
  ordersRepo,
  platformSettingsRepo,
  storesRepo,
  usersRepo,
} from "@/lib/repositories";
import { isMysqlEnabled } from "@/lib/repositories/mysql-store";

export const dynamic = "force-dynamic";

export default async function AdminPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/entrar?next=/admin");

  const allowedEmail = getAdminApprovalEmail();
  if (
    user.role !== "ADMIN" ||
    user.email.trim().toLowerCase() !== allowedEmail
  ) {
    redirect("/");
  }

  const [
    initialStores,
    cities,
    emailLogs,
    users,
    recentOrders,
    visibleHomeCategories,
  ] = await Promise.all([
    storesRepo.listAllForAdmin(),
    citiesRepo.listAll(),
    emailsRepo.listAll(),
    usersRepo.listAllPublic(),
    ordersRepo.listAllForAdmin(50),
    platformSettingsRepo.getVisibleHomeCategories(),
  ]);

  return (
    <AppShell hideFloatingCart>
      <AdminApprovalClient
        adminEmail={allowedEmail}
        initialStores={initialStores}
        cities={cities}
        emailLogs={emailLogs}
        initialUsers={users}
        recentOrders={recentOrders}
        initialVisibleCategories={visibleHomeCategories}
        storageMode={isMysqlEnabled() ? "mysql" : "local"}
      />
    </AppShell>
  );
}
