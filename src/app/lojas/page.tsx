/**
 * =============================================================================
 * src/app/lojas/page.tsx — Diretório Completo de Lojas Parceiras de Quatipuru
 * =============================================================================
 */

import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, Clock, MapPin, Star } from "lucide-react";
import { AppShell } from "@/components/layout/AppShell";
import { CategoryIcon } from "@/components/ui/CategoryIcon";
import { STORE_CATEGORIES, formatBRL, getCategoryMeta } from "@/lib/format";
import { storesRepo } from "@/lib/repositories";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Todas as Lojas Parceiras em Quatipuru - PA",
  description:
    "Explore mercadinhos, padarias, farmácias, açougues, lanchonetes e materiais de construção abertos em Quatipuru.",
};

export default async function StoresDirectoryPage({
  searchParams,
}: {
  searchParams: Promise<{ categoria?: string; abertas?: string; gratis?: string }>;
}) {
  const { categoria = "tudo", abertas, gratis } = await searchParams;
  const onlyOpen = abertas === "1";
  const onlyFree = gratis === "1";

  const [stores, allApprovedStores] = await Promise.all([
    storesRepo.listApproved({
      category: categoria,
      onlyOpen,
      onlyFreeDelivery: onlyFree,
    }),
    storesRepo.listApproved(),
  ]);

  return (
    <AppShell>
      <div className="space-y-5 px-4 pt-4 md:px-0 md:pt-6">
        <div className="flex flex-col justify-between gap-3 md:flex-row md:items-end">
          <div>
            <h1 className="font-display text-2xl font-extrabold text-[#1E293B]">
              Lojas em Quatipuru - PA
            </h1>
            <p className="text-sm text-slate-500">
              Todos os comércios aprovados pela coordenação comunitária do PedeQuat.
            </p>
          </div>
          <Link
            href="/seja-parceiro"
            className="inline-flex min-h-11 items-center justify-center gap-1.5 rounded-xl border border-[#1B6B44] bg-white px-4 font-display text-xs font-bold text-[#1B6B44] hover:bg-emerald-50"
          >
            Cadastrar meu comércio
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>

        {/* Filtros por categoria e status */}
        <div className="no-scrollbar flex gap-2 overflow-x-auto pb-1">
          <Link
            href="/lojas"
            className={`min-h-9 shrink-0 rounded-full px-4 py-2 font-display text-xs font-bold ${
              categoria === "tudo" && !onlyOpen && !onlyFree
                ? "bg-[#1B6B44] text-white"
                : "border border-slate-200 bg-white text-slate-700"
            }`}
          >
            Todas ({allApprovedStores.length})
          </Link>
          <Link
            href={onlyOpen ? "/lojas" : "/lojas?abertas=1"}
            className={`min-h-9 shrink-0 rounded-full px-4 py-2 font-display text-xs font-bold ${
              onlyOpen
                ? "bg-[#1B6B44] text-white"
                : "border border-slate-200 bg-white text-slate-700"
            }`}
          >
            Abertas agora
          </Link>
          <Link
            href={onlyFree ? "/lojas" : "/lojas?gratis=1"}
            className={`min-h-9 shrink-0 rounded-full px-4 py-2 font-display text-xs font-bold ${
              onlyFree
                ? "bg-[#F59E0B] text-slate-900"
                : "border border-slate-200 bg-white text-slate-700"
            }`}
          >
            Frete Grátis
          </Link>
          {STORE_CATEGORIES.map((cat) => (
            <Link
              key={cat.slug}
              href={`/lojas?categoria=${cat.slug}`}
              className={`min-h-9 shrink-0 rounded-full px-4 py-2 font-display text-xs font-bold ${
                categoria === cat.slug
                  ? "bg-[#1B6B44] text-white"
                  : "border border-slate-200 bg-white text-slate-700"
              }`}
            >
              {cat.shortLabel}
            </Link>
          ))}
        </div>

        {/* Grade de lojas */}
        {stores.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center">
            <p className="font-display text-base font-bold text-[#1E293B]">
              Nenhuma loja encontrada com esses filtros
            </p>
            <Link
              href="/lojas"
              className="mt-4 inline-flex min-h-11 items-center rounded-xl bg-[#1B6B44] px-5 font-display text-sm font-bold text-white"
            >
              Ver todas as lojas
            </Link>
          </div>
        ) : (
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {stores.map((store) => {
              const catMeta = getCategoryMeta(store.category);
              return (
                <article
                  key={store.id}
                  className="flex flex-col justify-between rounded-2xl border border-slate-200/80 bg-white p-4 shadow-xs transition hover:border-emerald-300"
                >
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-3">
                        <span
                          className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-xl ${catMeta.accentBg} ${catMeta.accentText}`}
                        >
                          <CategoryIcon iconKey={catMeta.iconKey} className="h-6 w-6" />
                        </span>
                        <div>
                          <h2 className="font-display text-base font-extrabold text-[#1E293B]">
                            {store.name}
                          </h2>
                          <p className="flex items-center gap-1 text-xs text-slate-500">
                            <MapPin className="h-3 w-3" />
                            {store.address} • {store.neighborhood}
                          </p>
                        </div>
                      </div>
                      <span
                        className={`shrink-0 rounded-full px-2.5 py-0.5 font-display text-[11px] font-bold ${
                          store.isOpen
                            ? "bg-emerald-100 text-[#1B6B44]"
                            : "bg-rose-100 text-rose-700"
                        }`}
                      >
                        {store.isOpen ? "Aberto" : "Fechado"}
                      </span>
                    </div>

                    <p className="mt-3 line-clamp-2 text-sm text-slate-600">
                      {store.description}
                    </p>
                  </div>

                  <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3">
                    <div className="flex flex-wrap items-center gap-2 text-xs font-semibold text-slate-600">
                      <span className="inline-flex items-center gap-0.5 text-amber-600">
                        <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" />
                        {store.rating.toFixed(1)}
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <Clock className="h-3.5 w-3.5 text-slate-400" />
                        {store.estimatedTimeMin}–{store.estimatedTimeMax} min
                      </span>
                      <span className="rounded-full bg-amber-100 px-2 py-0.5 font-display text-[11px] font-bold text-amber-900">
                        {store.deliveryFeeCents === 0
                          ? "Entrega grátis"
                          : `Entrega ${formatBRL(store.deliveryFeeCents)}`}
                      </span>
                    </div>

                    <Link
                      href={`/loja/${store.slug}`}
                      className="inline-flex min-h-10 items-center rounded-xl bg-[#1B6B44] px-3.5 font-display text-xs font-bold text-white hover:bg-[#145335]"
                    >
                      Ver loja
                    </Link>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </div>
    </AppShell>
  );
}
