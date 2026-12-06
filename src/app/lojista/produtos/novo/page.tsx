/**
 * =============================================================================
 * src/app/lojista/produtos/novo/page.tsx — Novo Produto (Figura 8 / RF09)
 * =============================================================================
 */

import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth/guards";
import { storesRepo } from "@/lib/repositories";
import { MerchantShell } from "@/components/merchant/MerchantShell";
import { ProductFormClient } from "@/components/merchant/ProductFormClient";

export const dynamic = "force-dynamic";

export default async function NewProductPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/entrar?next=/lojista/produtos/novo");
  if (user.role !== "MERCHANT") redirect("/");

  const store = await storesRepo.findByOwnerId(user.id);
  if (!store || store.status !== "APPROVED") {
    redirect("/lojista/aguardando-aprovacao");
  }

  const categories = await storesRepo.listCategories(store.id);

  return (
    <MerchantShell storeName={store.name} storeSlug={store.slug}>
      <ProductFormClient categories={categories} />
    </MerchantShell>
  );
}
