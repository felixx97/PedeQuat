"use client";

/**
 * =============================================================================
 * src/components/storefront/HomeCategories.tsx — Grade & Carrossel de Categorias
 * =============================================================================
 * Exibe apenas as categorias habilitadas pelo administrador em `/admin`.
 * Adapta automaticamente o layout:
 * - 0 categorias visíveis: oculta a seção com elegância.
 * - 1 a 3 categorias: exibe em linha limpa com destaque horizontal (sem deixar
 *   lacunas vazias na grade).
 * - 4+ categorias: faixa horizontal deslizável no mobile com botão "Ver todas"
 *   para alternar para a grade completa, e linha organizada no desktop.
 */

import React, { useState } from "react";
import Link from "next/link";
import { ChevronDown, ChevronRight, ChevronUp, LayoutGrid } from "lucide-react";
import type { StoreCategorySlug } from "@/types/domain";
import { STORE_CATEGORIES } from "@/lib/format";
import { CategoryIcon } from "@/components/ui/CategoryIcon";

export function HomeCategories({
  activeSlug,
  visibleSlugs,
}: {
  activeSlug?: string;
  visibleSlugs?: StoreCategorySlug[];
}) {
  const [showGrid, setShowGrid] = useState(false);

  const visibleCategories = visibleSlugs
    ? STORE_CATEGORIES.filter((cat) => visibleSlugs.includes(cat.slug))
    : STORE_CATEGORIES;

  if (visibleCategories.length === 0) return null;

  const isCompactMode = visibleCategories.length <= 3;

  return (
    <section className="md:px-0">
      <div className="mb-3 flex items-center justify-between px-4 md:px-0">
        <div>
          <h2 className="font-display text-base font-extrabold text-[#1E293B] md:text-lg">
            Categorias
          </h2>
        </div>

        {/* No mobile permite alternar entre carrossel deslizável e grade completa quando há 4+ categorias */}
        {!isCompactMode && (
          <button
            type="button"
            onClick={() => setShowGrid((v) => !v)}
            className="inline-flex items-center gap-1 font-display text-xs font-bold text-[#1B6B44] hover:underline md:hidden"
          >
            <LayoutGrid className="h-3.5 w-3.5" />
            {showGrid ? "Deslizar" : "Ver todas"}
            {showGrid ? (
              <ChevronUp className="h-3.5 w-3.5" />
            ) : (
              <ChevronDown className="h-3.5 w-3.5" />
            )}
          </button>
        )}
      </div>

      {isCompactMode ? (
        <div
          className={`grid gap-2.5 px-4 md:px-0 ${
            visibleCategories.length === 1
              ? "grid-cols-1 sm:max-w-md"
              : visibleCategories.length === 2
              ? "grid-cols-2"
              : "grid-cols-3"
          }`}
        >
          {visibleCategories.map((cat) => {
            const isActive = activeSlug === cat.slug;
            return (
              <Link
                key={cat.slug}
                href={`/categorias/${cat.slug}`}
                className={`group flex items-center justify-between gap-3 rounded-2xl border p-3 transition active:scale-[0.98] ${
                  isActive
                    ? "border-[#1B6B44] bg-emerald-50 ring-2 ring-[#1B6B44]/15"
                    : "border-slate-200/80 bg-white shadow-xs hover:border-emerald-300 hover:bg-emerald-50/40"
                }`}
              >
                <div className="flex min-w-0 items-center gap-3">
                  <span
                    className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-xl ${cat.accentBg} ${cat.accentText}`}
                  >
                    <CategoryIcon iconKey={cat.iconKey} className="h-6 w-6" />
                  </span>
                  <div className="min-w-0">
                    <p className="truncate font-display text-sm font-extrabold text-[#1E293B] group-hover:text-[#1B6B44]">
                      {cat.label}
                    </p>
                    <p className="line-clamp-1 text-xs text-slate-500">
                      {cat.description}
                    </p>
                  </div>
                </div>
                <ChevronRight className="h-4 w-4 shrink-0 text-slate-400 group-hover:text-[#1B6B44]" />
              </Link>
            );
          })}
        </div>
      ) : (
        <div
          className={
            showGrid
              ? "grid grid-cols-4 gap-2.5 px-4 md:grid-cols-8 md:px-0"
              : "no-scrollbar flex snap-x snap-mandatory scroll-px-4 gap-3 overflow-x-auto px-4 pb-1 md:grid md:grid-cols-8 md:gap-2.5 md:overflow-visible md:px-0"
          }
        >
          {visibleCategories.map((cat) => {
            const isActive = activeSlug === cat.slug;
            return (
              <Link
                key={cat.slug}
                href={`/categorias/${cat.slug}`}
                className={`group flex flex-col items-center gap-1.5 text-center ${
                  showGrid ? "" : "w-[74px] shrink-0 snap-start md:w-auto"
                }`}
              >
                <span
                  className={`flex h-14 w-14 items-center justify-center rounded-2xl border transition active:scale-95 md:h-16 md:w-16 ${
                    isActive
                      ? "border-[#1B6B44] bg-emerald-50 text-[#1B6B44] ring-2 ring-[#1B6B44]/20"
                      : "border-slate-200/80 bg-white text-slate-700 shadow-xs group-hover:border-emerald-300 group-hover:bg-emerald-50/50"
                  }`}
                >
                  <CategoryIcon
                    iconKey={cat.iconKey}
                    className={`h-6 w-6 transition-transform duration-200 group-hover:scale-110 ${
                      isActive ? "text-[#1B6B44]" : cat.accentText
                    }`}
                  />
                </span>
                <span className="font-display text-[11px] font-bold text-slate-700 group-hover:text-[#1B6B44] md:text-xs">
                  {cat.shortLabel}
                </span>
              </Link>
            );
          })}
        </div>
      )}
    </section>
  );
}
