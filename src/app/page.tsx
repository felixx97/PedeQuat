/**
 * =============================================================================
 * src/app/page.tsx — Tela Inicial e Vitrine Comunitária (Figura 3 / Figma 5:2)
 * =============================================================================
 * Server Component (SSR): o HTML completo das lojas e produtos já vem pronto do
 * servidor — isso garante carregamento instantâneo em 3G/4G lento (RNF02) e
 * excelente indexação no Google (SEO).
 */

import Link from "next/link";
import {
  ChevronRight,
  Search,
  SlidersHorizontal,
  Star,
  Store as StoreIcon,
} from "lucide-react";
import { AppShell } from "@/components/layout/AppShell";
import { HomeBannerCarousel } from "@/components/storefront/HomeBannerCarousel";
import { HomeCategories } from "@/components/storefront/HomeCategories";
import { ProductCard } from "@/components/storefront/ProductCard";
import {
  evaluateStoreOpenStatus,
  formatBRL,
  getStoreLogoUrl,
} from "@/lib/format";
import {
  platformSettingsRepo,
  productsRepo,
  storesRepo,
} from "@/lib/repositories";

export const dynamic = "force-dynamic";

/**
 * Intercala produtos em destaque de várias lojas (round-robin) para que a
 * vitrine "Destaques da semana" funcione como um catálogo comunitário justo,
 * exibindo itens disponíveis de diferentes comércios do bairro.
 */
function interleaveByStore<T extends { storeId: string }>(
  items: T[],
  maxItems: number
): T[] {
  const buckets = new Map<string, T[]>();
  for (const item of items) {
    const list = buckets.get(item.storeId) ?? [];
    list.push(item);
    buckets.set(item.storeId, list);
  }

  const queues = Array.from(buckets.values());
  const result: T[] = [];

  while (result.length < maxItems && queues.some((q) => q.length > 0)) {
    for (const queue of queues) {
      if (result.length >= maxItems) break;
      const next = queue.shift();
      if (next) result.push(next);
    }
  }

  return result;
}

export default async function HomePage() {
  // 1) Busca lojas aprovadas e categorias visíveis configuradas pelo admin
  const [stores, allPublicProducts, visibleHomeCategories] = await Promise.all([
    storesRepo.listApproved(),
    productsRepo.listPublic(),
    platformSettingsRepo.getVisibleHomeCategories(),
  ]);
  const primaryStore =
    stores.find((s) => s.slug === "mercadinho-do-abraao") ?? stores[0];

  // Regra de vitrine: itens sem estoque nunca aparecem nos destaques da Home
  const availableProducts = allPublicProducts.filter(
    (p) => p.isActive && p.stock > 0
  );

  // 3) Destaques da semana: prioriza itens marcados pelo lojista (isFeatured = true),
  // intercalando várias lojas para formar uma vitrine justa e compartilhada.
  const featuredInStock = availableProducts.filter((p) => p.isFeatured);
  const weeklyHighlights = interleaveByStore(
    featuredInStock.length > 0
      ? featuredInStock
      : availableProducts.filter(
          (p) => p.categoryName !== "Frios, Queijos & Laticínios"
        ),
    8
  );

  // 4) Vitrine individual por loja cadastrada (Mercadinho do Abraão e todas as
  //    futuras lojas aprovadas que tiverem produtos ativos com estoque > 0)
  const storeShowcases = stores
    .map((store) => ({
      store,
      openStatus: evaluateStoreOpenStatus(store),
      products: availableProducts
        .filter((p) => p.storeId === store.id)
        .slice(0, 4),
    }))
    .filter((entry) => entry.products.length > 0)
    .slice(0, 6);

  // 5) "Outras lojas na vizinhança": exibe dinamicamente os comércios ativos
  // (se existir apenas a loja principal cadastrada, exibe ela mesma para não ficar vazio)
  const otherStores = stores.filter((s) => s.id !== primaryStore?.id);
  const neighborhoodStores =
    otherStores.length > 0 ? otherStores.slice(0, 6) : stores;

  // Dados estruturados JSON-LD para SEO (Google entende que é um marketplace local de Quatipuru)
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "WebSite",
    name: "PedeQuat",
    url: process.env.NEXT_PUBLIC_APP_URL || "https://pedequat.com.br",
    description:
      "Marketplace comunitário hiperlocal para pedir em mercadinhos, padarias, farmácias e comércios de Quatipuru - PA.",
    potentialAction: {
      "@type": "SearchAction",
      target: `${
        process.env.NEXT_PUBLIC_APP_URL || "https://pedequat.com.br"
      }/busca?q={search_term_string}`,
      "query-input": "required name=search_term_string",
    },
  };

  return (
    <AppShell>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />

      <div className="space-y-6 pt-3 md:space-y-8 md:pt-6">
        {/* Barra de busca unificada no Mobile (RF03) — envia foco automático para abrir o teclado */}
        <section className="px-4 md:hidden">
          <Link
            href="/busca?foco=1"
            className="flex h-12 w-full items-center justify-between rounded-2xl border border-slate-200/80 bg-white px-4 text-sm text-slate-400 shadow-xs"
          >
            <span className="flex items-center gap-2.5">
              <Search className="h-4 w-4 text-slate-400" />
              Buscar lojas ou produtos na vizinhança...
            </span>
            <SlidersHorizontal className="h-4 w-4 text-slate-500" />
          </Link>
        </section>

        {/* Cabeçalho de Lojas Parceiras + Carrossel "Ofertas do Bairro" */}
        <section className="space-y-3">
          <div className="flex items-center justify-between px-4 md:px-0">
            <div className="flex items-center gap-2.5">
              <span className="flex h-9 w-9 items-center justify-center rounded-full border border-emerald-200 bg-emerald-50 text-[#1B6B44]">
                <StoreIcon className="h-4 w-4" />
              </span>
              <div>
                <h1 className="font-display text-base font-extrabold leading-tight text-[#1E293B] md:text-xl">
                  Lojas parceiras
                </h1>
                <p className="text-xs text-slate-500">
                  Mercados e comércios locais de Quatipuru
                </p>
              </div>
            </div>

            <Link
              href="/lojas"
              className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1.5 font-display text-xs font-bold text-[#1B6B44] hover:bg-emerald-100"
            >
              Ver todas
              <ChevronRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          {/* Carrossel interativo: Loja em Destaque + Banner "Cadastre sua loja" */}
          <HomeBannerCarousel featuredStore={primaryStore} />
        </section>

        {/* Categorias no Bairro (RF02) — controladas pelo administrador em /admin */}
        <HomeCategories visibleSlugs={visibleHomeCategories} />

        {/* Destaques da Semana — Vitrine multi-loja (somente itens com estoque > 0) */}
        {weeklyHighlights.length > 0 && (
          <section className="px-4 md:px-0">
            <div className="mb-3 flex items-end justify-between">
              <div>
                <h2 className="font-display text-base font-extrabold text-[#1E293B] md:text-lg">
                  Destaques da semana
                </h2>
                <p className="text-xs text-slate-500">
                  Vitrine selecionada pelos comércios de Quatipuru
                </p>
              </div>
              <Link
                href="/busca"
                className="font-display text-xs font-bold text-[#1B6B44] hover:underline"
              >
                Ver todos
              </Link>
            </div>

            <div className="grid grid-cols-2 gap-3 md:grid-cols-4 md:gap-4">
              {weeklyHighlights.map((item) => (
                <ProductCard
                  key={item.id}
                  product={item}
                  showStoreLink
                  store={{
                    id: item.storeId,
                    name: item.storeName,
                    slug: item.storeSlug,
                  }}
                />
              ))}
            </div>
          </section>
        )}

        {/* Vitrines por Loja Cadastrada (Mercadinho do Abraão e futuras lojas) */}
        {storeShowcases.map(({ store, openStatus, products }) => (
          <section key={store.id} className="px-4 md:px-0">
            <div className="mb-3 flex items-center justify-between gap-2">
              <Link
                href={`/loja/${store.slug}`}
                className="flex min-w-0 items-center gap-2.5 group"
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={getStoreLogoUrl(store)}
                  alt={store.name}
                  className="h-10 w-10 shrink-0 rounded-xl border border-slate-200 bg-white object-cover shadow-2xs"
                />
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <h2 className="truncate font-display text-base font-extrabold text-[#1E293B] group-hover:text-[#1B6B44] md:text-lg">
                      {store.name}
                    </h2>
                    <span
                      className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-extrabold ${
                        openStatus.isOpenNow
                          ? "bg-emerald-50 text-[#1B6B44]"
                          : "bg-slate-100 text-slate-500"
                      }`}
                    >
                      {openStatus.isOpenNow ? "Aberto" : "Fechado"}
                    </span>
                  </div>
                  <p className="truncate text-xs text-slate-500">
                    {store.estimatedTimeMin}–{store.estimatedTimeMax} min •{" "}
                    {store.deliveryFeeCents === 0
                      ? "Frete grátis"
                      : `Entrega ${formatBRL(store.deliveryFeeCents)}`}
                  </p>
                </div>
              </Link>

              <Link
                href={`/loja/${store.slug}`}
                className="inline-flex shrink-0 items-center gap-0.5 font-display text-xs font-bold text-[#1B6B44] hover:underline"
              >
                Ver loja
                <ChevronRight className="h-3.5 w-3.5" />
              </Link>
            </div>

            <div className="grid grid-cols-2 gap-3 md:grid-cols-4 md:gap-4">
              {products.map((item) => (
                <ProductCard
                  key={item.id}
                  product={item}
                  brandColor={store.brandColor}
                  store={{
                    id: store.id,
                    name: store.name,
                    slug: store.slug,
                  }}
                />
              ))}
            </div>
          </section>
        ))}

        {/* Outras Lojas na Vizinhança — lista dinâmica sincronizada com o banco */}
        {neighborhoodStores.length > 0 && (
          <section className="px-4 md:px-0">
            <div className="mb-3 flex items-end justify-between">
              <div>
                <h2 className="font-display text-base font-extrabold text-[#1E293B] md:text-lg">
                  Outras Lojas na Vizinhança
                </h2>
                <p className="text-xs text-slate-500">
                  Lojas com entrega rápida até sua casa
                </p>
              </div>
              <Link
                href="/lojas"
                className="font-display text-xs font-bold text-[#1B6B44] hover:underline"
              >
                Ver todas
              </Link>
            </div>

            <div className="grid gap-3 md:grid-cols-2">
              {neighborhoodStores.map((store) => {
                const status = evaluateStoreOpenStatus(store);
                return (
                <Link
                  key={store.id}
                  href={`/loja/${store.slug}`}
                  className="flex items-center justify-between gap-3 rounded-2xl border border-slate-100 bg-white p-3.5 shadow-xs transition hover:border-emerald-200"
                >
                  <div className="flex min-w-0 items-center gap-3">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={getStoreLogoUrl(store)}
                      alt={store.name}
                      className="h-12 w-12 shrink-0 rounded-xl border border-slate-200 bg-white object-cover"
                    />
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <h3 className="truncate font-display text-sm font-extrabold text-[#1E293B]">
                          {store.name}
                        </h3>
                        <span
                          className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-bold ${
                            status.isOpenNow
                              ? "bg-emerald-50 text-[#1B6B44]"
                              : "bg-rose-50 text-rose-700"
                          }`}
                        >
                          {status.shortLabel}
                        </span>
                      </div>
                      <p className="truncate text-xs text-slate-500">
                        {store.shortTagline}
                      </p>
                      <div className="mt-1 flex flex-wrap items-center gap-2 text-[11px] font-semibold text-slate-600">
                        <span className="inline-flex items-center gap-0.5 text-amber-600">
                          <Star className="h-3 w-3 fill-amber-400 text-amber-400" />
                          {store.rating.toFixed(1)}
                        </span>
                        <span>•</span>
                        <span>{store.distanceLabel}</span>
                        <span>•</span>
                        <span>
                          {store.estimatedTimeMin}–{store.estimatedTimeMax} min
                        </span>
                      </div>
                    </div>
                  </div>
                  <ChevronRight className="h-5 w-5 shrink-0 text-slate-400" />
                </Link>
                );
              })}
            </div>
          </section>
        )}
      </div>
    </AppShell>
  );
}
