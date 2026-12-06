"use client";

/**
 * =============================================================================
 * src/components/storefront/HomeCategories.tsx — Categorias no Bairro (RF02)
 * =============================================================================
 * Exibe as 4 categorias mais buscadas na tela inicial (como na Figura 3 do TCC)
 * e permite expandir "Ver todas" com 1 toque para ver Farmácias, Lanches,
 * Materiais de Construção e Variedades.
 */

import React, { useState } from "react";
import Link from "next/link";
import { ChevronDown, ChevronUp, LayoutGrid } from "lucide-react";
import { STORE_CATEGORIES } from "@/lib/format";
import { CategoryIcon } from "@/components/ui/CategoryIcon";

export function HomeCategories({ activeSlug }: { activeSlug?: string }) {
  const [expanded, setExpanded] = useState(false);
  const visible = expanded ? STORE_CATEGORIES : STORE_CATEGORIES.slice(0, 4);

  return (
    <section className="px-4 md:px-0">
      <div className="mb-3 flex items-center justify-between">
        <h2 className="font-display text-base font-extrabold text-[#1E293B] md:text-lg">
          Categorias no Bairro
        </h2>
        <button
          type="button"
          onClick={() => setExpanded((v) => !v)}
          className="inline-flex items-center gap-1 font-display text-xs font-bold text-[#1B6B44] hover:underline"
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

      <div className="grid grid-cols-4 gap-2.5 sm:grid-cols-4 md:grid-cols-8">
        {(expanded ? STORE_CATEGORIES : visible).map((cat) => {
          const isActive = activeSlug === cat.slug;
          return (
            <Link
              key={cat.slug}
              href={`/categorias/${cat.slug}`}
              className="group flex flex-col items-center gap-1.5 text-center"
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
