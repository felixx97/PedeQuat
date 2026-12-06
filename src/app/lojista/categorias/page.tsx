/**
 * =============================================================================
 * src/app/lojista/categorias/page.tsx
 * =============================================================================
 */

import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth/guards";
import { storesRepo } from "@/lib/repositories";
import { MerchantShell } from "@/components/merchant/MerchantShell";
import { CategoriesManager } from "@/components/merchant/MerchantSubpagesClient";

export const dynamic = "force-dynamic";

export default async function MerchantCategoriesPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/entrar?next=/lojista/categorias");
  if (user.role !== "MERCHANT") redirect("/");
  const store = storesRepo.findByOwnerId(user.id);
  if (!store || store.status !== "APPROVED") redirect("/lojista/aguardando-aprovacao");

  return (
    <MerchantShell storeName={store.name} storeSlug={store.slug}>
      <CategoriesManager initialCategories={storesRepo.listCategories(store.id)} />
    </MerchantShell>
  );
}
