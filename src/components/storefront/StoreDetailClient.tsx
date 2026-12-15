"use client";

/**
 * =============================================================================
 * src/components/storefront/StoreDetailClient.tsx — Vitrine Interna da Loja (RF02)
 * =============================================================================
 * Permite ao morador filtrar os produtos da loja por abas internas (Hortifrúti,
 * Padaria, Mercearia, Frios, Bebidas...) e buscar dentro do catálogo da loja.
 */

import React, { useMemo, useState } from "react";
import { Search } from "lucide-react";
import type { Product, Store, StoreSectionCategory } from "@/types/domain";
import { ProductCard } from "@/components/storefront/ProductCard";

export function StoreDetailClient({
  store,
  categories,
  products,
}: {
  store: Store;
  categories: StoreSectionCategory[];
  products: Product[];
}) {
  // Estado da aba selecionada e do termo digitado na busca interna da loja
  const [selectedCategory, setSelectedCategory] = useState("todas");
  const [query, setQuery] = useState("");
  // Cor principal definida pelo lojista nas configurações (ou verde padrão do PedeQuat)
  const brandColor = store.brandColor || "#1B6B44";

  // Filtra o catálogo da loja pela seção escolhida + texto digitado pelo morador
  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return products.filter((p) => {
      if (selectedCategory !== "todas" && p.storeCategoryId !== selectedCategory) {
        return false;
      }
      if (!q) return true;
      return (
        p.name.toLowerCase().includes(q) ||
        p.brandOrigin.toLowerCase().includes(q) ||
        p.categoryName.toLowerCase().includes(q)
      );
    });
  }, [products, selectedCategory, query]);

  return (
    <div className="space-y-4">
      {/* Busca interna + abas de categorias da loja (RF02) */}
      <div className="space-y-3">
        <div className="relative">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={`Buscar em ${store.name}...`}
            className="h-11 w-full rounded-xl border border-slate-200 bg-white pl-10 pr-4 text-sm text-[#1E293B] outline-none focus:border-slate-400"
          />
        </div>

        <div className="no-scrollbar flex gap-2 overflow-x-auto pb-1">
          <button
            type="button"
            onClick={() => setSelectedCategory("todas")}
            style={
              selectedCategory === "todas"
                ? { backgroundColor: brandColor, color: "#FFFFFF" }
                : undefined
            }
            className={`min-h-9 shrink-0 rounded-full px-4 font-display text-xs font-bold transition ${
              selectedCategory === "todas"
                ? "shadow-xs"
                : "border border-slate-200 bg-white text-slate-700 hover:border-slate-300"
            }`}
          >
            Todos ({products.length})
          </button>
          {categories.map((cat) => (
            <button
              key={cat.id}
              type="button"
              onClick={() => setSelectedCategory(cat.id)}
              style={
                selectedCategory === cat.id
                  ? { backgroundColor: brandColor, color: "#FFFFFF" }
                  : undefined
              }
              className={`min-h-9 shrink-0 rounded-full px-4 font-display text-xs font-bold transition ${
                selectedCategory === cat.id
                  ? "shadow-xs"
                  : "border border-slate-200 bg-white text-slate-700 hover:border-slate-300"
              }`}
            >
              {cat.name}
            </button>
          ))}
        </div>
      </div>

      {/* Grade de produtos da loja */}
      {filtered.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center text-sm text-slate-500">
          Nenhum produto encontrado nesta seção.
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-3 md:grid-cols-4 md:gap-4">
          {filtered.map((product) => (
            <ProductCard
              key={product.id}
              product={product}
              brandColor={brandColor}
              store={{ id: store.id, name: store.name, slug: store.slug }}
            />
          ))}
        </div>
      )}
    </div>
  );
}
