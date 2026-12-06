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
  Store as StoreIcon,
} from "lucide-react";
import { AppShell } from "@/components/layout/AppShell";
import { HomeBannerCarousel } from "@/components/storefront/HomeBannerCarousel";
import { HomeCategories } from "@/components/storefront/HomeCategories";
import { ProductCard } from "@/components/storefront/ProductCard";
import { productsRepo, storesRepo } from "@/lib/repositories";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const stores = await storesRepo.listApproved();
  const primaryStore =
    stores.find((s) => s.slug === "mercadinho-do-abraao") ?? stores[0];
  const allPublicProducts = primaryStore
    ? await productsRepo.listPublic({ storeId: primaryStore.id })
    : await productsRepo.listPublic();

  // Separa destaques da semana e seção de frios/laticínios
  const weeklyHighlights = allPublicProducts
    .filter((p) => p.categoryName !== "Frios, Queijos & Laticínios")
    .slice(0, 4);

  const dairyAndDeli = allPublicProducts
    .filter((p) => p.categoryName === "Frios, Queijos & Laticínios")
    .slice(0, 4);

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

          {/* Carrossel interativo: Loja em Destaque + Banner "Cadastre sua loja" */}
          <HomeBannerCarousel featuredStore={primaryStore} />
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
      </div>
    </AppShell>
  );
}
