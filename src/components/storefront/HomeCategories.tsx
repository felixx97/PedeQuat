"use client";

/**
 * =============================================================================
 * src/components/storefront/HomeCategories.tsx — Grade de Categorias
 * =============================================================================
 * Comportamento responsivo natural:
 * - No DESKTOP (md+): exibe imediatamente todas as 8 categorias em uma linha
 *   alinhada (sem espaços sobrando e sem precisar clicar em "Ver todas").
 * - No MOBILE: exibe as 4 principais e mantém o botão "Ver todas" para expandir
 *   as outras 4 sem ocupar espaço vertical desnecessário.
 */

import React, { useState } from "react";
import Link from "next/link";
import { ChevronDown, ChevronUp, LayoutGrid } from "lucide-react";
import { STORE_CATEGORIES } from "@/lib/format";
import { CategoryIcon } from "@/components/ui/CategoryIcon";

export function HomeCategories({ activeSlug }: { activeSlug?: string }) {
  const [expanded, setExpanded] = useState(false);

  return (
    <section className="px-4 md:px-0">
      <div className="mb-3 flex items-center justify-between">
        <h2 className="font-display text-base font-extrabold text-[#1E293B] md:text-lg">
          Categorias
        </h2>

        {/* Botão de expandir aparece apenas no mobile (no desktop todas as 8 já ficam visíveis) */}
        <button
          type="button"
          onClick={() => setExpanded((v) => !v)}
          className="inline-flex items-center gap-1 font-display text-xs font-bold text-[#1B6B44] hover:underline md:hidden"
        >
          <LayoutGrid className="h-3.5 w-3.5" />
          {expanded ? "Ver menos" : "Ver todas"}
          {expanded ? (
            <ChevronUp className="h-3.5 w-3.5" />
          ) : (
            <ChevronDown className="h-3.5 w-3.5" />
          )}
        </button>
      </div>

      <div className="grid grid-cols-4 gap-2.5 md:grid-cols-8">
        {STORE_CATEGORIES.map((cat, idx) => {
          const isActive = activeSlug === cat.slug;
          const hiddenOnMobile = !expanded && idx >= 4;
          return (
            <Link
              key={cat.slug}
              href={`/categorias/${cat.slug}`}
              className={`group flex-col items-center gap-1.5 text-center ${
                hiddenOnMobile ? "hidden md:flex" : "flex"
              }`}
            >
              <span
                className={`flex h-14 w-14 items-center justify-center rounded-2xl border transition md:h-16 md:w-16 ${
                  isActive
                    ? "border-[#1B6B44] bg-emerald-50 text-[#1B6B44] ring-2 ring-[#1B6B44]/20"
                    : "border-slate-200/80 bg-white text-slate-700 shadow-xs group-hover:border-emerald-300 group-hover:bg-emerald-50/50"
                }`}
              >
                <CategoryIcon
                  iconKey={cat.iconKey}
                  className={`h-6 w-6 ${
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
