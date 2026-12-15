"use client";

/**
 * =============================================================================
 * src/components/storefront/SearchClient.tsx — Tela de Busca Rápida (Figma 19:2)
 * =============================================================================
 * Implementa o requisito RF03:
 * - Busca instantânea pelo começo do nome do item ou loja
 * - Filtros horizontais clicáveis (Tudo, Lojas parceiras, Hortifrúti, Mercados...)
 * - Bloco "Buscas Recentes" salvo no dispositivo com remoção individual e "Limpar"
 * - Grade de categorias + seção "Mais Buscados na Vila"
 */

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  ChevronRight,
  Clock,
  Search,
  SlidersHorizontal,
  Star,
  Store as StoreIcon,
  X,
} from "lucide-react";
import type { Product, Store, StoreCategorySlug } from "@/types/domain";
import {
  STORE_CATEGORIES,
  evaluateStoreOpenStatus,
  getStoreLogoUrl,
} from "@/lib/format";
import { CategoryIcon } from "@/components/ui/CategoryIcon";
import { ProductCard } from "@/components/storefront/ProductCard";

type PublicProduct = Product & {
  storeName: string;
  storeSlug: string;
  storeCategory: StoreCategorySlug;
};

const DEFAULT_RECENT = [
  "Pão francês quentinho",
  "Café 3 Corações",
  "Banana prata",
  "Queijo mussarela fatiado",
  "Mercadinho do Abraão",
];

const RECENT_KEY = "pedequat_recent_searches_v1";

const QUICK_FILTERS = [
  { id: "tudo", label: "Tudo" },
  { id: "lojas", label: "Lojas parceiras" },
  { id: "hortifruti", label: "Hortifrúti" },
  { id: "mercados", label: "Mercados" },
  { id: "padarias", label: "Padarias" },
  { id: "farmacias", label: "Farmácias" },
  { id: "lanchonetes", label: "Lanches" },
  { id: "construcao", label: "Construção" },
];

export function SearchClient({
  initialQuery,
  initialStores,
  initialProducts,
}: {
  initialQuery: string;
  initialStores: Store[];
  initialProducts: PublicProduct[];
}) {
  const [query, setQuery] = useState(initialQuery);
  const [activeFilter, setActiveFilter] = useState("tudo");
  const [onlyOpen, setOnlyOpen] = useState(false);
  const [recent, setRecent] = useState<string[]>(DEFAULT_RECENT);

  // 1) Recupera o histórico de buscas recentes salvo localmente no celular do morador
  useEffect(() => {
    try {
      const saved = localStorage.getItem(RECENT_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) setRecent(parsed);
      }
    } catch {
      // Ignora em modo anônimo sem acesso ao localStorage
    }
  }, []);

  /** Salva um termo pesquisado no topo do histórico local (máximo de 6 itens). */
  const saveRecent = (term: string) => {
    const clean = term.trim();
    if (clean.length < 2) return;
    setRecent((prev) => {
      const next = [clean, ...prev.filter((item) => item !== clean)].slice(0, 6);
      try {
        localStorage.setItem(RECENT_KEY, JSON.stringify(next));
      } catch {
        // Ignora
      }
      return next;
    });
  };

  /** Remove um único item do histórico de buscas recentes. */
  const removeRecent = (term: string) => {
    setRecent((prev) => {
      const next = prev.filter((item) => item !== term);
      try {
        localStorage.setItem(RECENT_KEY, JSON.stringify(next));
      } catch {
        // Ignora
      }
      return next;
    });
  };

  /** Limpa completamente a lista de buscas recentes. */
  const clearRecent = () => {
    setRecent([]);
    try {
      localStorage.setItem(RECENT_KEY, JSON.stringify([]));
    } catch {
      // Ignora
    }
  };

  // 2) Filtra lojas no navegador sobre o catálogo já vindo do SSR (resposta instantânea mesmo em 3G)
  //    Quando "onlyOpen" está ativo, usa o motor real de horário de Quatipuru (`evaluateStoreOpenStatus`).
  const filteredStores = useMemo(() => {
    const q = query.trim().toLowerCase();
    return initialStores.filter((store) => {
      if (onlyOpen && !evaluateStoreOpenStatus(store).isOpenNow) return false;
      if (
        activeFilter !== "tudo" &&
        activeFilter !== "lojas" &&
        store.category !== activeFilter
      ) {
        return false;
      }
      if (!q) return true;
      return (
        store.name.toLowerCase().includes(q) ||
        store.description.toLowerCase().includes(q) ||
        store.shortTagline.toLowerCase().includes(q) ||
        store.neighborhood.toLowerCase().includes(q)
      );
    });
  }, [initialStores, query, activeFilter, onlyOpen]);

  // 3) Filtra produtos pelo nome, marca/origem, categoria ou nome da loja
  const filteredProducts = useMemo(() => {
    if (activeFilter === "lojas") return [];
    const q = query.trim().toLowerCase();
    return initialProducts.filter((p) => {
      if (
        activeFilter !== "tudo" &&
        p.storeCategory !== activeFilter &&
        !p.categoryName.toLowerCase().includes(activeFilter)
      ) {
        return false;
      }
      if (!q) return true;
      return (
        p.name.toLowerCase().includes(q) ||
        p.brandOrigin.toLowerCase().includes(q) ||
        p.categoryName.toLowerCase().includes(q) ||
        p.storeName.toLowerCase().includes(q)
      );
    });
  }, [initialProducts, query, activeFilter]);

  const hasTypedQuery = query.trim().length > 0;

  return (
    <div className="space-y-5 px-4 pt-4 md:px-0 md:pt-6">
      {/* Campo principal de busca + botão de filtro "Abertas agora" */}
      <div className="space-y-3">
        <div className="relative flex items-center">
          <Search className="pointer-events-none absolute left-4 h-4 w-4 text-slate-400" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") saveRecent(query);
            }}
            placeholder="Buscar produtos, hortifrúti ou lojas..."
            className="h-12 w-full rounded-2xl border border-slate-200 bg-white pl-11 pr-24 text-sm text-[#1E293B] shadow-xs outline-none focus:border-[#1B6B44]"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery("")}
              aria-label="Limpar busca"
              className="absolute right-12 flex h-8 w-8 items-center justify-center rounded-full text-slate-400 hover:bg-slate-100"
            >
              <X className="h-4 w-4" />
            </button>
          )}
          <button
            type="button"
            onClick={() => setOnlyOpen((v) => !v)}
            title="Filtrar apenas lojas abertas agora"
            className={`absolute right-2 flex h-9 w-9 items-center justify-center rounded-xl transition ${
              onlyOpen
                ? "bg-[#1B6B44] text-white"
                : "bg-emerald-50 text-[#1B6B44] hover:bg-emerald-100"
            }`}
          >
            <SlidersHorizontal className="h-4 w-4" />
          </button>
        </div>

        {/* Etiquetas horizontais de filtro rápido (Figura 4) */}
        <div className="no-scrollbar flex gap-2 overflow-x-auto pb-1">
          {QUICK_FILTERS.map((chip) => {
            const active = activeFilter === chip.id;
            return (
              <button
                key={chip.id}
                type="button"
                onClick={() => setActiveFilter(chip.id)}
                className={`min-h-9 shrink-0 rounded-full px-4 font-display text-xs font-bold transition ${
                  active
                    ? "bg-[#1B6B44] text-white shadow-xs"
                    : "border border-slate-200 bg-white text-slate-700 hover:border-emerald-300"
                }`}
              >
                {chip.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Buscas Recentes (quando não digitou ainda) */}
      {!hasTypedQuery && recent.length > 0 && (
        <section>
          <div className="mb-2.5 flex items-center justify-between">
            <h2 className="flex items-center gap-1.5 font-display text-sm font-extrabold text-[#1E293B]">
              <Clock className="h-4 w-4 text-[#1B6B44]" />
              Buscas Recentes
            </h2>
            <button
              type="button"
              onClick={clearRecent}
              className="text-xs font-bold text-slate-400 hover:text-slate-600"
            >
              Limpar
            </button>
          </div>
          <div className="flex flex-wrap gap-2">
            {recent.map((term) => (
              <div
                key={term}
                className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-white py-1.5 pl-3 pr-2 text-xs text-slate-700"
              >
                <button
                  type="button"
                  onClick={() => setQuery(term)}
                  className="flex items-center gap-1.5 font-medium hover:text-[#1B6B44]"
                >
                  <Clock className="h-3 w-3 text-slate-400" />
                  {term}
                </button>
                <button
                  type="button"
                  onClick={() => removeRecent(term)}
                  aria-label={`Remover ${term}`}
                  className="rounded-full p-0.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                >
                  <X className="h-3 w-3" />
                </button>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Categorias */}
      {!hasTypedQuery && (
        <section>
          <h2 className="mb-3 font-display text-sm font-extrabold text-[#1E293B]">
            Categorias
          </h2>
          <div className="grid grid-cols-4 gap-2.5 md:grid-cols-8">
            {STORE_CATEGORIES.map((cat) => (
              <button
                key={cat.slug}
                type="button"
                onClick={() => setActiveFilter(cat.slug)}
                className="flex flex-col items-center gap-1.5 text-center"
              >
                <span
                  className={`flex h-14 w-14 items-center justify-center rounded-2xl border transition ${
                    activeFilter === cat.slug
                      ? "border-[#1B6B44] bg-emerald-50 text-[#1B6B44]"
                      : "border-slate-200 bg-white"
                  }`}
                >
                  <CategoryIcon
                    iconKey={cat.iconKey}
                    className={`h-5 w-5 ${cat.accentText}`}
                  />
                </span>
                <span className="font-display text-[11px] font-bold text-slate-700">
                  {cat.shortLabel}
                </span>
              </button>
            ))}
          </div>
        </section>
      )}

      {/* Lojas encontradas */}
      {(activeFilter === "lojas" || hasTypedQuery) && filteredStores.length > 0 && (
        <section>
          <h2 className="mb-3 flex items-center gap-1.5 font-display text-base font-extrabold text-[#1E293B]">
            <StoreIcon className="h-4 w-4 text-[#1B6B44]" />
            Lojas encontradas ({filteredStores.length})
          </h2>
          <div className="grid gap-3 md:grid-cols-2">
            {filteredStores.map((store) => (
                <Link
                  key={store.id}
                  href={`/loja/${store.slug}`}
                  className="flex items-center justify-between gap-3 rounded-2xl border border-slate-100 bg-white p-3.5 shadow-xs hover:border-emerald-200"
                >
                  <div className="flex min-w-0 items-center gap-3">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={getStoreLogoUrl(store)}
                      alt={store.name}
                      className="h-11 w-11 shrink-0 rounded-xl border border-slate-200 bg-white object-cover"
                    />
                    <div className="min-w-0">
                      <p className="truncate font-display text-sm font-extrabold text-[#1E293B]">
                        {store.name}
                      </p>
                      <p className="truncate text-xs text-slate-500">
                        {store.neighborhood} • {store.estimatedTimeMin}–
                        {store.estimatedTimeMax} min
                      </p>
                      <p className="mt-0.5 inline-flex items-center gap-1 text-[11px] font-bold text-amber-600">
                        <Star className="h-3 w-3 fill-amber-400 text-amber-400" />
                        {store.rating.toFixed(1)}
                      </p>
                    </div>
                  </div>
                  <ChevronRight className="h-5 w-5 shrink-0 text-slate-400" />
                </Link>
            ))}
          </div>
        </section>
      )}

      {/* Produtos — Mais Buscados na Vila ou Resultados da Pesquisa */}
      {activeFilter !== "lojas" && (
        <section>
          <div className="mb-3 flex items-end justify-between">
            <div>
              <h2 className="font-display text-base font-extrabold text-[#1E293B]">
                {hasTypedQuery
                  ? `Resultados para "${query.trim()}" (${filteredProducts.length})`
                  : "Mais Buscados na Vila"}
              </h2>
              <p className="text-xs text-slate-500">
                Os itens essenciais preferidos dos vizinhos
              </p>
            </div>
          </div>

          {filteredProducts.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center">
              <p className="font-display text-base font-bold text-[#1E293B]">
                Nenhum produto encontrado
              </p>
              <p className="mt-1 text-sm text-slate-500">
                Tente digitar só o começo do nome (ex.: &quot;pão&quot;, &quot;tomate&quot;,
                &quot;café&quot; ou &quot;açaí&quot;).
              </p>
              <button
                type="button"
                onClick={() => {
                  setQuery("");
                  setActiveFilter("tudo");
                }}
                className="mt-4 min-h-11 rounded-xl bg-[#1B6B44] px-5 font-display text-sm font-bold text-white"
              >
                Limpar filtros
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-3 md:grid-cols-4 md:gap-4">
              {filteredProducts.map((item) => (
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
      )}
    </div>
  );
}
