/**
 * =============================================================================
 * src/app/admin/page.tsx — Página do Painel de Aprovação Exclusivo do Admin
 * =============================================================================
 * Valida no servidor se o usuário logado tem papel `ADMIN` E e-mail igual ao
 * configurado em `ADMIN_APPROVAL_EMAIL`. Qualquer outra conta é bloqueada.
 */

import { redirect } from "next/navigation";
import { AppShell } from "@/components/layout/AppShell";
import { AdminApprovalClient } from "@/components/admin/AdminApprovalClient";
import { getCurrentUser } from "@/lib/auth/guards";
import { getAdminApprovalEmail } from "@/lib/auth/session";
import { citiesRepo, emailsRepo, storesRepo } from "@/lib/repositories";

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

  return (
    <AppShell hideFloatingCart>
      <AdminApprovalClient
        adminEmail={allowedEmail}
        initialStores={storesRepo.listAllForAdmin()}
        cities={citiesRepo.listAll()}
        emailLogs={emailsRepo.listAll()}
      />
    </AppShell>
  );
}
