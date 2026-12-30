/**
 * =============================================================================
 * src/app/loja/[slug]/page.tsx — Página Individual da Loja (Vitrine Dupla)
 * =============================================================================
 * Cada comércio aprovado possui link curto e amigável (`pedequat.com.br/loja/...`)
 * com SEO (JSON-LD LocalBusiness) e adaptação automática do layout conforme o
 * segmento/configuração da loja:
 * - `MARKET`: Mercados, Mercearias, Farmácias, Hortifrúti, Açougues (atalhos
 *   circulares, prateleiras horizontais por categoria e botão "Ver mais").
 * - `FOOD`: Lanchonetes, Pizzarias, Hamburguerias e Restaurantes (banner de
 *   capa, logo central sobreposta, grade de Destaques e cardápio em lista).
 *
 * Também carrega os pedidos anteriores do cliente nesta loja para exibir o
 * bloco "Peça novamente" com 1 toque.
 */

import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { AppShell } from "@/components/layout/AppShell";
import { StoreDetailClient } from "@/components/storefront/StoreDetailClient";
import { getCurrentUser } from "@/lib/auth/guards";
import {
  couponsRepo,
  ordersRepo,
  productsRepo,
  storesRepo,
} from "@/lib/repositories";

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const store = await storesRepo.findBySlug(slug);
  if (!store || store.status !== "APPROVED") {
    return { title: "Loja não encontrada" };
  }
  return {
    title: `${store.name} em Quatipuru - PA`,
    description: `${store.description} Horário: ${store.openingHours}. Peça online sem baixar app no PedeQuat.`,
  };
}

export default async function StorePage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const store = await storesRepo.findBySlug(slug);

  if (!store || store.status !== "APPROVED") {
    notFound();
  }

  const user = await getCurrentUser();
  const [categories, products, allCoupons, customerOrders] = await Promise.all([
    storesRepo.listCategories(store.id),
    productsRepo.listPublic({ storeId: store.id }),
    couponsRepo.listByStore(store.id),
    user ? ordersRepo.listByCustomer(user.id) : Promise.resolve([]),
  ]);

  const activeCoupons = allCoupons.filter((c) => c.isActive);
  const previousStoreOrders = customerOrders
    .filter((o) => o.storeId === store.id && o.status !== "CANCELLED")
    .slice(0, 6);

  const brandColor = store.brandColor || "#1B6B44";

  // JSON-LD LocalBusiness para destacar a loja nas buscas locais do Google
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "LocalBusiness",
    name: store.name,
    description: store.description,
    telephone: store.whatsapp,
    address: {
      "@type": "PostalAddress",
      streetAddress: `${store.address} - ${store.neighborhood}`,
      addressLocality: "Quatipuru",
      addressRegion: "PA",
      addressCountry: "BR",
    },
  };

  return (
    <AppShell brandColor={brandColor}>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />

      <StoreDetailClient
        store={store}
        categories={categories}
        products={products}
        coupons={activeCoupons}
        initialPreviousOrders={previousStoreOrders}
      />
    </AppShell>
  );
}
