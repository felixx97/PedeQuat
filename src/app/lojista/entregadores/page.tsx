/**
 * =============================================================================
 * src/app/lojista/entregadores/page.tsx
 * =============================================================================
 */

import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth/guards";
import { couriersRepo, storesRepo } from "@/lib/repositories";
import { MerchantShell } from "@/components/merchant/MerchantShell";
import { CouriersManager } from "@/components/merchant/MerchantSubpagesClient";

export const dynamic = "force-dynamic";

export default async function MerchantCouriersPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/entrar?next=/lojista/entregadores");
  if (user.role !== "MERCHANT") redirect("/");
  const store = await storesRepo.findByOwnerId(user.id);
  if (!store || store.status !== "APPROVED") redirect("/lojista/aguardando-aprovacao");
  const initialCouriers = await couriersRepo.listByStore(store.id);

  return (
    <MerchantShell storeName={store.name} storeSlug={store.slug}>
      <CouriersManager initialCouriers={initialCouriers} />
    </MerchantShell>
  );
}
