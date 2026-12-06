/**
 * =============================================================================
 * src/app/lojista/page.tsx — Página Principal do Painel do Comerciante
 * =============================================================================
 * Proteção server-side estrita:
 * - Se não estiver logado -> redireciona para `/entrar`
 * - Se não for MERCHANT -> redireciona para `/`
 * - Se a loja ainda for PENDING ou REJECTED -> redireciona para `/lojista/aguardando-aprovacao`
 */

import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth/guards";
import {
  couriersRepo,
  ordersRepo,
  productsRepo,
  storesRepo,
} from "@/lib/repositories";
import { MerchantShell } from "@/components/merchant/MerchantShell";
import { MerchantDashboardClient } from "@/components/merchant/MerchantDashboardClient";

export const dynamic = "force-dynamic";

export default async function MerchantHomePage() {
  const user = await getCurrentUser();
  if (!user) redirect("/entrar?next=/lojista");
  if (user.role !== "MERCHANT") redirect("/");

  const store = await storesRepo.findByOwnerId(user.id);
  if (!store || store.status !== "APPROVED") {
    redirect("/lojista/aguardando-aprovacao");
  }

  const [orders, products, couriers] = await Promise.all([
    ordersRepo.listByStore(store.id),
    productsRepo.listByStoreForMerchant(store.id),
    couriersRepo.listByStore(store.id),
  ]);
  const activeCouriersCount = couriers.filter((c) => c.isActive).length;

  return (
    <MerchantShell storeName={store.name} storeSlug={store.slug}>
      <MerchantDashboardClient
        initialStore={store}
        orders={orders}
        products={products}
        activeCouriersCount={activeCouriersCount}
      />
    </MerchantShell>
  );
}
