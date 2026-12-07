/**
 * =============================================================================
 * src/app/admin/lojas/[id]/page.tsx — Painel Completo de Gestão de uma Loja pelo Admin
 * =============================================================================
 */

import { notFound, redirect } from "next/navigation";
import { AppShell } from "@/components/layout/AppShell";
import { AdminStoreDetailClient } from "@/components/admin/AdminStoreDetailClient";
import { getCurrentUser } from "@/lib/auth/guards";
import { getAdminApprovalEmail } from "@/lib/auth/session";
import {
  couponsRepo,
  couriersRepo,
  ordersRepo,
  productsRepo,
  storesRepo,
  toPublicUser,
  usersRepo,
} from "@/lib/repositories";

export const dynamic = "force-dynamic";

export default async function AdminStoreDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const user = await getCurrentUser();
  if (!user) redirect("/entrar?next=/admin");

  const allowedEmail = getAdminApprovalEmail();
  if (
    user.role !== "ADMIN" ||
    user.email.trim().toLowerCase() !== allowedEmail
  ) {
    redirect("/");
  }

  const { id } = await params;
  const store = await storesRepo.findById(id);
  if (!store) notFound();

  const [ownerRecord, products, categories, orders, couriers, coupons] =
    await Promise.all([
      usersRepo.findById(store.ownerId),
      productsRepo.listByStoreForMerchant(store.id),
      storesRepo.listCategories(store.id),
      ordersRepo.listByStore(store.id),
      couriersRepo.listByStore(store.id),
      couponsRepo.listByStore(store.id),
    ]);

  return (
    <AppShell hideFloatingCart>
      <AdminStoreDetailClient
        initialStore={store}
        owner={ownerRecord ? await toPublicUser(ownerRecord) : null}
        initialProducts={products}
        initialCategories={categories}
        initialOrders={orders}
        initialCouriers={couriers}
        initialCoupons={coupons}
      />
    </AppShell>
  );
}
