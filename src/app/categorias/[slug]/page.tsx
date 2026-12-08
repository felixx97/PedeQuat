/**
 * =============================================================================
 * src/app/categorias/[slug]/page.tsx — Página de Categoria Otimizada para SEO
 * =============================================================================
 * Cada categoria (ex.: /categorias/mercados, /categorias/farmacias) tem sua
 * própria URL semântica e metadados exclusivos para aparecer nas buscas locais.
 */

import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft, ChevronRight, Star } from "lucide-react";
import { AppShell } from "@/components/layout/AppShell";
import { CategoryIcon } from "@/components/ui/CategoryIcon";
import { ProductCard } from "@/components/storefront/ProductCard";
import { getCategoryMeta, getStoreLogoUrl } from "@/lib/format";
import { productsRepo, storesRepo } from "@/lib/repositories";

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const meta = getCategoryMeta(slug);
  return {
    title: `${meta.label} em Quatipuru - PA`,
    description: `${meta.description}. Peça online nos comércios de Quatipuru pelo PedeQuat.`,
  };
}

export default async function CategoryPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const meta = getCategoryMeta(slug);
  const [stores, products] = await Promise.all([
    storesRepo.listApproved({ category: slug }),
    productsRepo.listPublic({ categorySlug: slug }),
  ]);

  return (
    <AppShell>
      <div className="space-y-6 px-4 pt-4 md:px-0 md:pt-6">
        <div className="flex items-center gap-3">
          <Link
            href="/"
            aria-label="Voltar para o início"
            className="flex h-10 w-10 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
          >
            <ArrowLeft className="h-5 w-5" />
          </Link>
          <div className="flex items-center gap-3">
            <span
              className={`flex h-12 w-12 items-center justify-center rounded-2xl ${meta.accentBg} ${meta.accentText}`}
            >
              <CategoryIcon iconKey={meta.iconKey} className="h-6 w-6" />
            </span>
            <div>
              <h1 className="font-display text-xl font-extrabold text-[#1E293B]">
                {meta.label}
              </h1>
              <p className="text-xs text-slate-500">{meta.description}</p>
            </div>
          </div>
        </div>

        {/* Lojas desta categoria */}
        {stores.length > 0 && (
          <section className="space-y-3">
            <h2 className="font-display text-base font-extrabold text-[#1E293B]">
              Comércios disponíveis ({stores.length})
            </h2>
            <div className="grid gap-3 md:grid-cols-2">
              {stores.map((store) => (
                <Link
                  key={store.id}
                  href={`/loja/${store.slug}`}
                  className="flex items-center justify-between gap-3 rounded-2xl border border-slate-100 bg-white p-4 shadow-xs hover:border-emerald-300"
                >
                  <div className="flex min-w-0 items-center gap-3">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={getStoreLogoUrl(store)}
                      alt={store.name}
                      className="h-12 w-12 shrink-0 rounded-xl border border-slate-200 bg-white object-cover"
                    />
                    <div className="min-w-0">
                      <p className="truncate font-display text-sm font-extrabold text-[#1E293B]">
                        {store.name}
                      </p>
                      <p className="truncate text-xs text-slate-500">
                        {store.shortTagline}
                      </p>
                      <p className="mt-1 inline-flex items-center gap-1 text-xs font-bold text-amber-600">
                        <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" />
                        {store.rating.toFixed(1)} • {store.estimatedTimeMin}–
                        {store.estimatedTimeMax} min
                      </p>
                    </div>
                  </div>
                  <ChevronRight className="h-5 w-5 shrink-0 text-slate-400" />
                </Link>
              ))}
            </div>
          </section>
        )}

        {/* Produtos desta categoria */}
        <section className="space-y-3">
          <h2 className="font-display text-base font-extrabold text-[#1E293B]">
            Produtos em {meta.shortLabel} ({products.length})
          </h2>
          {products.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center">
              <p className="font-display text-sm font-bold text-[#1E293B]">
                Ainda estamos cadastrando os itens desta categoria em Quatipuru.
              </p>
              <Link
                href="/lojas"
                className="mt-3 inline-flex min-h-11 items-center rounded-xl bg-[#1B6B44] px-4 font-display text-xs font-bold text-white"
              >
                Ver todas as lojas disponíveis
              </Link>
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-3 md:grid-cols-4 md:gap-4">
              {products.map((item) => (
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
          )}
        </section>
      </div>
    </AppShell>
  );
}
