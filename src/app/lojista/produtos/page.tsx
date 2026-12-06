/**
 * =============================================================================
 * src/app/lojista/produtos/page.tsx — Página de Gestão de Catálogo & Estoque
 * =============================================================================
 */

import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth/guards";
import { productsRepo, storesRepo } from "@/lib/repositories";
import { MerchantShell } from "@/components/merchant/MerchantShell";
import { MerchantProductsClient } from "@/components/merchant/MerchantProductsClient";

export const dynamic = "force-dynamic";

export default async function MerchantProductsPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/entrar?next=/lojista/produtos");
  if (user.role !== "MERCHANT") redirect("/");

  const store = await storesRepo.findByOwnerId(user.id);
  if (!store || store.status !== "APPROVED") {
    redirect("/lojista/aguardando-aprovacao");
  }

  const products = await productsRepo.listByStoreForMerchant(store.id);

  return (
    <MerchantShell storeName={store.name} storeSlug={store.slug}>
      <MerchantProductsClient initialProducts={products} />
    </MerchantShell>
  );
}
