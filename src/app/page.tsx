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
  ArrowRight,
  ChevronRight,
  Clock,
  Flame,
  Search,
  SlidersHorizontal,
  Sparkles,
  Star,
  Store as StoreIcon,
} from "lucide-react";
import { AppShell } from "@/components/layout/AppShell";
import { HomeCategories } from "@/components/storefront/HomeCategories";
import { ProductCard } from "@/components/storefront/ProductCard";
import { CategoryIcon } from "@/components/ui/CategoryIcon";
import { formatBRL, getCategoryMeta } from "@/lib/format";
import { productsRepo, storesRepo } from "@/lib/repositories";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const stores = await storesRepo.listApproved();
  const featuredStores = stores.filter((s) => s.featuredPromoTitle);
  const allPublicProducts = await productsRepo.listPublic();

  // Separa destaques da semana e seção de frios/laticínios (espelhando a Figura 3)
  const weeklyHighlights = allPublicProducts
    .filter((p) => p.isFeatured && p.categoryName !== "Frios, Queijos & Laticínios")
    .slice(0, 4);

  const dairyAndDeli = allPublicProducts
    .filter((p) => p.categoryName === "Frios, Queijos & Laticínios")
    .slice(0, 4);

  const otherStores = stores.slice(1, 5);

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
        {/* Barra de busca unificada no Mobile (RF03) */}
        <section className="px-4 md:hidden">
          <Link
            href="/busca"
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

          {/* Carrossel horizontal no mobile / grid de 3 colunas no desktop */}
          <div className="no-scrollbar flex gap-3 overflow-x-auto px-4 pb-1 md:grid md:grid-cols-3 md:overflow-visible md:px-0">
            {(featuredStores.length > 0 ? featuredStores : stores.slice(0, 3)).map(
              (store, idx) => {
                const gradient =
                  idx % 2 === 0
                    ? "from-[#1B6B44] to-[#145335]"
                    : "from-[#D97706] to-[#B45309]";

                return (
                  <Link
                    key={store.id}
                    href={`/loja/${store.slug}`}
                    className={`relative flex min-h-[144px] w-[84%] shrink-0 flex-col justify-between overflow-hidden rounded-2xl bg-gradient-to-r ${gradient} p-4 text-white shadow-sm transition hover:scale-[1.01] md:w-auto`}
                  >
                    {/* Brilho decorativo sutil igual ao Figma */}
                    <span className="pointer-events-none absolute -bottom-6 -right-6 h-28 w-28 rounded-full bg-white/10 blur-xl" />

                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1 rounded-full bg-white/20 px-2.5 py-0.5 font-display text-[10px] font-extrabold uppercase tracking-wider">
                        <Flame className="h-3 w-3 text-[#F59E0B]" />
                        Ofertas do Bairro
                      </span>
                      <span className="inline-flex items-center gap-1 rounded-lg bg-black/25 px-2 py-0.5 text-[11px] font-semibold">
                        <Clock className="h-3 w-3" />
                        {store.estimatedTimeMin}–{store.estimatedTimeMax} min
                      </span>
                    </div>

                    <div className="my-2">
                      <h2 className="font-display text-lg font-extrabold leading-tight">
                        {store.name}
                      </h2>
                      <p className="mt-0.5 line-clamp-1 text-xs text-white/90">
                        {store.featuredPromoTitle || store.shortTagline}
                      </p>
                    </div>

                    <div className="flex items-center justify-between">
                      <span className="rounded-full bg-[#F59E0B] px-2.5 py-0.5 font-display text-[11px] font-extrabold text-slate-900">
                        {store.featuredPromoBadge ||
                          (store.deliveryFeeCents === 0
                            ? "Frete Grátis"
                            : `Entrega ${formatBRL(store.deliveryFeeCents)}`)}
                      </span>
                      <span className="inline-flex items-center gap-1 font-display text-xs font-bold">
                        Pedir
                        <ArrowRight className="h-3.5 w-3.5" />
                      </span>
                    </div>
                  </Link>
                );
              }
            )}
          </div>
        </section>

        {/* Categorias no Bairro (RF02) */}
        <HomeCategories />

        {/* Destaques da Semana — Grade 2 colunas no mobile, 4 colunas no desktop (RF01) */}
        <section className="px-4 md:px-0">
          <div className="mb-3 flex items-end justify-between">
            <div>
              <h2 className="font-display text-base font-extrabold text-[#1E293B] md:text-lg">
                Destaques da semana
              </h2>
              <p className="text-xs text-slate-500">
                Os preferidos dos vizinhos esta semana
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
                store={{
                  id: item.storeId,
                  name: item.storeName,
                  slug: item.storeSlug,
                }}
              />
            ))}
          </div>
        </section>

        {/* Frios, Queijos & Laticínios */}
        {dairyAndDeli.length > 0 && (
          <section className="px-4 md:px-0">
            <div className="mb-3 flex items-end justify-between">
              <div>
                <h2 className="flex items-center gap-1.5 font-display text-base font-extrabold text-[#1E293B] md:text-lg">
                  Frios, Queijos &amp; Laticínios
                </h2>
                <p className="text-xs text-slate-500">
                  Fatiados frescos do dia e laticínios selecionados
                </p>
              </div>
              <Link
                href="/loja/mercadinho-do-abraao"
                className="font-display text-xs font-bold text-[#1B6B44] hover:underline"
              >
                Ver todos
              </Link>
            </div>

            <div className="grid grid-cols-2 gap-3 md:grid-cols-4 md:gap-4">
              {dairyAndDeli.map((item) => (
                <ProductCard
                  key={item.id}
                  product={item}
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

        {/* Outras Lojas na Vizinhança */}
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
            {otherStores.map((store) => {
              const catMeta = getCategoryMeta(store.category);
              return (
                <Link
                  key={store.id}
                  href={`/loja/${store.slug}`}
                  className="flex items-center justify-between gap-3 rounded-2xl border border-slate-100 bg-white p-3.5 shadow-xs transition hover:border-emerald-200"
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <span
                      className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-xl ${catMeta.accentBg} ${catMeta.accentText}`}
                    >
                      <CategoryIcon iconKey={catMeta.iconKey} className="h-6 w-6" />
                    </span>
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <h3 className="truncate font-display text-sm font-extrabold text-[#1E293B]">
                          {store.name}
                        </h3>
                        <span
                          className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                            store.isOpen
                              ? "bg-emerald-50 text-[#1B6B44]"
                              : "bg-rose-50 text-rose-700"
                          }`}
                        >
                          {store.isOpen ? "Aberto" : "Fechado"}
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

        {/* Banner de Convite para Comerciantes Locais */}
        <section className="px-4 md:px-0">
          <div className="flex flex-col items-start justify-between gap-4 rounded-2xl border border-emerald-200 bg-emerald-50/70 p-5 md:flex-row md:items-center">
            <div>
              <span className="inline-flex items-center gap-1 rounded-full bg-white px-2.5 py-0.5 font-display text-[11px] font-extrabold text-[#1B6B44]">
                <Sparkles className="h-3.5 w-3.5 text-[#F59E0B]" />
                Projeto Comunitário Open Source
              </span>
              <h2 className="mt-2 font-display text-lg font-extrabold text-[#1E293B]">
                Tem mercadinho, padaria, farmácia ou comércio na cidade?
              </h2>
              <p className="mt-1 text-sm text-slate-600">
                Saia da bagunça de áudios e pedidos perdidos no WhatsApp. Peça o
                cadastro da sua loja no PedeQuat sem taxas abusivas.
              </p>
            </div>
            <Link
              href="/seja-parceiro"
              className="inline-flex min-h-12 shrink-0 items-center justify-center gap-2 rounded-xl bg-[#1B6B44] px-5 font-display text-sm font-bold text-white shadow-sm hover:bg-[#145335]"
            >
              Solicitar cadastro da loja
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        </section>
      </div>
    </AppShell>
  );
}
