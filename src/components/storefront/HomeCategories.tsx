"use client";

/**
 * =============================================================================
 * src/components/storefront/HomeCategories.tsx — Grade & Carrossel de Categorias
 * =============================================================================
 * Comportamento responsivo natural:
 * - No MOBILE: faixa horizontal deslizável com o dedo (scroll snap suave) para
 *   navegar por todas as 8 categorias sem precisar abrir nada; o botão
 *   "Ver todas" alterna para a grade completa 4×2 caso o usuário queira ver tudo
 *   de uma vez.
 * - No DESKTOP (md+): exibe imediatamente todas as 8 categorias em 1 linha.
 */

import React, { useState } from "react";
import Link from "next/link";
import { ChevronDown, ChevronUp, LayoutGrid } from "lucide-react";
import { STORE_CATEGORIES } from "@/lib/format";
import { CategoryIcon } from "@/components/ui/CategoryIcon";

export function HomeCategories({ activeSlug }: { activeSlug?: string }) {
  const [showGrid, setShowGrid] = useState(false);

  return (
    <section className="md:px-0">
      <div className="mb-3 flex items-center justify-between px-4 md:px-0">
        <div>
          <h2 className="font-display text-base font-extrabold text-[#1E293B] md:text-lg">
            Categorias
          </h2>
        </div>

        {/* No mobile permite alternar entre carrossel deslizável e grade completa */}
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
      </div>

      <div
        className={
          showGrid
            ? "grid grid-cols-4 gap-2.5 px-4 md:grid-cols-8 md:px-0"
            : "no-scrollbar flex snap-x snap-mandatory scroll-px-4 gap-3 overflow-x-auto px-4 pb-1 md:grid md:grid-cols-8 md:gap-2.5 md:overflow-visible md:px-0"
        }
      >
        {STORE_CATEGORIES.map((cat) => {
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
    </section>
  );
}
