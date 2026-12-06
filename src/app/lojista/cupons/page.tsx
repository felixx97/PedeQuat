/**
 * =============================================================================
 * src/app/lojista/cupons/page.tsx
 * =============================================================================
 */

import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth/guards";
import { couponsRepo, storesRepo } from "@/lib/repositories";
import { MerchantShell } from "@/components/merchant/MerchantShell";
import { CouponsManager } from "@/components/merchant/MerchantSubpagesClient";

export const dynamic = "force-dynamic";

export default async function MerchantCouponsPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/entrar?next=/lojista/cupons");
  if (user.role !== "MERCHANT") redirect("/");
  const store = await storesRepo.findByOwnerId(user.id);
  if (!store || store.status !== "APPROVED") redirect("/lojista/aguardando-aprovacao");
  const initialCoupons = await couponsRepo.listByStore(store.id);

  return (
    <MerchantShell storeName={store.name} storeSlug={store.slug}>
      <CouponsManager initialCoupons={initialCoupons} />
    </MerchantShell>
  );
}
