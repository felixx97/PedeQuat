/**
 * =============================================================================
 * src/app/lojista/pedidos/page.tsx — Fila de Atendimento de Pedidos (RF07)
 * =============================================================================
 */

import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth/guards";
import { couriersRepo, ordersRepo, storesRepo } from "@/lib/repositories";
import { MerchantShell } from "@/components/merchant/MerchantShell";
import { MerchantOrdersClient } from "@/components/merchant/MerchantOrdersClient";

export const dynamic = "force-dynamic";

export default async function MerchantOrdersPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/entrar?next=/lojista/pedidos");
  if (user.role !== "MERCHANT") redirect("/");

  const store = await storesRepo.findByOwnerId(user.id);
  if (!store || store.status !== "APPROVED") {
    redirect("/lojista/aguardando-aprovacao");
  }

  const [orders, couriers] = await Promise.all([
    ordersRepo.listByStore(store.id),
    couriersRepo.listByStore(store.id),
  ]);

  return (
    <MerchantShell storeName={store.name} storeSlug={store.slug}>
      <MerchantOrdersClient initialOrders={orders} couriers={couriers} />
    </MerchantShell>
  );
}
