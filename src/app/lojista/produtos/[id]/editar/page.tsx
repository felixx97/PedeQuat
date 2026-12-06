/**
 * =============================================================================
 * src/app/lojista/produtos/[id]/editar/page.tsx — Editar Produto Existente
 * =============================================================================
 */

import { notFound, redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth/guards";
import { productsRepo, storesRepo } from "@/lib/repositories";
import { MerchantShell } from "@/components/merchant/MerchantShell";
import { ProductFormClient } from "@/components/merchant/ProductFormClient";

export const dynamic = "force-dynamic";

export default async function EditProductPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const user = await getCurrentUser();
  if (!user) redirect("/entrar");
  if (user.role !== "MERCHANT") redirect("/");

  const store = await storesRepo.findByOwnerId(user.id);
  if (!store || store.status !== "APPROVED") {
    redirect("/lojista/aguardando-aprovacao");
  }

  const { id } = await params;
  const [product, categories] = await Promise.all([
    productsRepo.findById(id),
    storesRepo.listCategories(store.id),
  ]);
  if (!product || product.storeId !== store.id) {
    notFound();
  }

  return (
    <MerchantShell storeName={store.name} storeSlug={store.slug}>
      <ProductFormClient categories={categories} initialProduct={product} />
    </MerchantShell>
  );
}
