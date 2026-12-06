/**
 * =============================================================================
 * src/app/lojista/configuracoes/page.tsx
 * =============================================================================
 */

import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth/guards";
import { storesRepo } from "@/lib/repositories";
import { MerchantShell } from "@/components/merchant/MerchantShell";
import { StoreSettingsManager } from "@/components/merchant/MerchantSubpagesClient";

export const dynamic = "force-dynamic";

export default async function MerchantSettingsPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/entrar?next=/lojista/configuracoes");
  if (user.role !== "MERCHANT") redirect("/");
  const store = await storesRepo.findByOwnerId(user.id);
  if (!store || store.status !== "APPROVED") redirect("/lojista/aguardando-aprovacao");

  return (
    <MerchantShell storeName={store.name} storeSlug={store.slug}>
      <StoreSettingsManager initialStore={store} />
    </MerchantShell>
  );
}
