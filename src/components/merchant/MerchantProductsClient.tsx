"use client";

/**
 * =============================================================================
 * src/components/merchant/MerchantProductsClient.tsx — Catálogo & Estoque
 * =============================================================================
 */

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  Edit3,
  Eye,
  EyeOff,
  Minus,
  Plus,
  Search,
  Star,
  Trash2,
} from "lucide-react";
import type { Product } from "@/types/domain";
import { formatBRL, getEffectivePriceCents } from "@/lib/format";
import { ProductImage } from "@/components/ui/ProductImage";

type CatalogFilter = "all" | "featured" | "alerts" | "hidden";

const CATALOG_STATE_KEY = "pedequat_merchant_catalog_state_v1";

interface SavedCatalogState {
  scrollY: number;
  query: string;
  filter: CatalogFilter;
  shouldRestore: boolean;
}

export function MerchantProductsClient({
  initialProducts,
}: {
  initialProducts: Product[];
}) {
  const [products, setProducts] = useState<Product[]>(initialProducts);
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<CatalogFilter>("all");
  const pendingScrollYRef = useRef<number | null>(null);
  const stateRef = useRef<{ query: string; filter: CatalogFilter }>({
    query: "",
    filter: "all",
  });

  useEffect(() => {
    stateRef.current = { query, filter };
  }, [query, filter]);

  /** Grava posição atual de scroll, busca e aba antes de sair para criar/editar um item. */
  const persistCatalogState = useCallback((shouldRestore = true) => {
    try {
      const payload: SavedCatalogState = {
        scrollY: typeof window !== "undefined" ? window.scrollY : 0,
        query: stateRef.current.query,
        filter: stateRef.current.filter,
        shouldRestore,
      };
      sessionStorage.setItem(CATALOG_STATE_KEY, JSON.stringify(payload));
    } catch {
      // Ignora em modo anônimo sem sessionStorage
    }
  }, []);

  // Restaura busca, filtro e posição exata do scroll ao voltar de /novo ou /[id]/editar
  useEffect(() => {
    try {
      const raw = sessionStorage.getItem(CATALOG_STATE_KEY);
      if (raw) {
        const saved = JSON.parse(raw) as SavedCatalogState;
        if (saved.shouldRestore) {
          if (typeof saved.query === "string") setQuery(saved.query);
          if (saved.filter) setFilter(saved.filter);
          pendingScrollYRef.current = Math.max(0, Number(saved.scrollY) || 0);
          sessionStorage.setItem(
            CATALOG_STATE_KEY,
            JSON.stringify({ ...saved, shouldRestore: false })
          );
        }
      }
    } catch {
      // Ignora
    }

    // Salva a posição caso o lojista navegue usando gestos/botões do navegador
    return () => {
      persistCatalogState(true);
    };
  }, [persistCatalogState]);

  // Aplica o scroll salvo somente após o React renderizar a lista com os filtros restaurados
  useEffect(() => {
    const targetY = pendingScrollYRef.current;
    if (targetY === null) return;
    pendingScrollYRef.current = null;

    const applyScroll = () => {
      window.scrollTo({ top: targetY, behavior: "instant" as ScrollBehavior });
    };
    const raf1 = requestAnimationFrame(() => {
      applyScroll();
      requestAnimationFrame(applyScroll);
    });
    const timer = window.setTimeout(applyScroll, 80);
    return () => {
      cancelAnimationFrame(raf1);
      window.clearTimeout(timer);
    };
  }, [query, filter]);

  // 1) Filtra a lista do catálogo por aba (Todos, Destaques, Alertas de estoque, Ocultos) + busca por nome/EAN
  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return products.filter((p) => {
      if (filter === "featured" && !p.isFeatured) return false;
      if (filter === "alerts" && p.stock > p.lowStockAlert) return false;
      if (filter === "hidden" && p.isActive) return false;
      if (!q) return true;
      return (
        p.name.toLowerCase().includes(q) ||
        p.categoryName.toLowerCase().includes(q) ||
        (p.ean && p.ean.includes(q))
      );
    });
  }, [products, query, filter]);

  const featuredCount = products.filter((p) => p.isFeatured && p.stock > 0 && p.isActive).length;
  const alertCount = products.filter((p) => p.stock <= p.lowStockAlert).length;

  /**
   * 2) Atualização rápida (1 toque) via PATCH: usada nos botões de + / - estoque,
   *    na estrela de "Destaque da semana" e no olhinho de ocultar/exibir produto.
   */
  const quickPatch = async (id: string, patch: Partial<Product>) => {
    const res = await fetch(`/api/merchant/products/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(patch),
    });
    if (res.ok) {
      const data = await res.json();
      setProducts((prev) =>
        prev.map((p) => (p.id === id ? data.product : p))
      );
    }
  };

  /** 3) Remove definitivamente um produto do catálogo da loja após confirmação. */
  const handleDelete = async (id: string, name: string) => {
    if (!confirm(`Remover "${name}" do catálogo da loja?`)) return;
    const res = await fetch(`/api/merchant/products/${id}`, {
      method: "DELETE",
    });
    if (res.ok) {
      setProducts((prev) => prev.filter((p) => p.id !== id));
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-extrabold text-[#1E293B]">
            Catálogo &amp; Estoque
          </h1>
          <p className="text-xs text-slate-500">
            Ajuste estoque, oculte itens que acabaram no balcão ou edite preços.
          </p>
        </div>
        <Link
          href="/lojista/produtos/novo"
          onClick={() => persistCatalogState(true)}
          className="inline-flex min-h-11 items-center gap-1.5 rounded-xl bg-[#1B6B44] px-4 font-display text-xs font-extrabold text-white hover:bg-[#145335]"
        >
          <Plus className="h-4 w-4" />
          Novo Produto
        </Link>
      </div>

      {/* Busca + Filtros */}
      <div className="flex flex-col gap-3 sm:flex-row">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Buscar produto ou código EAN..."
            className="h-11 w-full rounded-xl border border-slate-200 bg-white pl-10 pr-4 text-sm outline-none focus:border-[#1B6B44]"
          />
        </div>
        <div className="no-scrollbar flex gap-2 overflow-x-auto pb-0.5">
          {[
            { id: "all", label: `Todos (${products.length})` },
            { id: "featured", label: `Destaques (${featuredCount})` },
            { id: "alerts", label: `Alertas (${alertCount})` },
            { id: "hidden", label: "Ocultos" },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() =>
                setFilter(
                  tab.id as "all" | "featured" | "alerts" | "hidden"
                )
              }
              className={`h-11 shrink-0 rounded-xl px-3.5 font-display text-xs font-bold ${
                filter === tab.id
                  ? "bg-[#1B6B44] text-white"
                  : "border border-slate-200 bg-white text-slate-700"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      <div className="space-y-3">
        {filtered.map((p) => {
          const isLow = p.stock <= p.lowStockAlert;
          const isOut = p.stock === 0;
          return (
            <article
              key={p.id}
              className="flex flex-col justify-between gap-3 rounded-2xl border border-slate-200/80 bg-white p-3.5 shadow-xs sm:flex-row sm:items-center"
            >
              <div className="flex min-w-0 items-center gap-3">
                <ProductImage
                  src={p.imageUrl}
                  alt={p.name}
                  className="h-16 w-16 shrink-0 rounded-xl object-cover"
                />
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <h2 className="truncate font-display text-sm font-extrabold text-[#1E293B]">
                      {p.name}
                    </h2>
                    {p.isFeatured && !isOut && p.isActive && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-extrabold text-amber-800">
                        <Star className="h-2.5 w-2.5 fill-amber-500 text-amber-500" />
                        Destaque
                      </span>
                    )}
                    {isOut ? (
                      <span className="inline-flex items-center gap-1 rounded-full bg-rose-100 px-2 py-0.5 text-[10px] font-extrabold text-rose-700">
                        <AlertTriangle className="h-3 w-3" />
                        Sem estoque
                      </span>
                    ) : isLow ? (
                      <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-extrabold text-amber-800">
                        Estoque baixo
                      </span>
                    ) : null}
                  </div>
                  <p className="text-xs text-slate-500">
                    {p.categoryName} • {p.unitLabel}
                  </p>
                  <p className="mt-1 font-display text-sm font-extrabold text-[#1B6B44]">
                    {formatBRL(getEffectivePriceCents(p))}
                    {p.unitType === "KG" ? "/kg" : ""}
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-2.5 sm:border-t-0 sm:pt-0">
                {/* Ajuste rápido de estoque */}
                <div className="flex items-center gap-1.5 rounded-xl border border-slate-200 bg-[#F9FAF8] px-1.5 py-1">
                  <button
                    type="button"
                    onClick={() =>
                      quickPatch(p.id, { stock: Math.max(0, p.stock - 1) })
                    }
                    className="flex h-7 w-7 items-center justify-center rounded-lg bg-white text-slate-700 shadow-2xs"
                  >
                    <Minus className="h-3.5 w-3.5" />
                  </button>
                  <span className="min-w-8 text-center font-mono text-xs font-extrabold">
                    {p.stock}
                  </span>
                  <button
                    type="button"
                    onClick={() => quickPatch(p.id, { stock: p.stock + 1 })}
                    className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#1B6B44] text-white"
                  >
                    <Plus className="h-3.5 w-3.5" />
                  </button>
                </div>

                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() =>
                      quickPatch(p.id, { isFeatured: !p.isFeatured })
                    }
                    title={
                      p.isFeatured
                        ? "Remover dos Destaques da semana"
                        : "Colocar nos Destaques da semana"
                    }
                    className={`flex h-9 w-9 items-center justify-center rounded-xl border transition ${
                      p.isFeatured
                        ? "border-amber-300 bg-amber-50 text-amber-600"
                        : "border-slate-200 bg-white text-slate-400 hover:text-amber-500"
                    }`}
                  >
                    <Star
                      className={`h-4 w-4 ${p.isFeatured ? "fill-amber-500" : ""}`}
                    />
                  </button>
                  <button
                    type="button"
                    onClick={() => quickPatch(p.id, { isActive: !p.isActive })}
                    title={p.isActive ? "Ocultar da vitrine" : "Mostrar na vitrine"}
                    className={`flex h-9 w-9 items-center justify-center rounded-xl border ${
                      p.isActive
                        ? "border-emerald-200 bg-emerald-50 text-[#1B6B44]"
                        : "border-slate-200 bg-slate-100 text-slate-500"
                    }`}
                  >
                    {p.isActive ? (
                      <Eye className="h-4 w-4" />
                    ) : (
                      <EyeOff className="h-4 w-4" />
                    )}
                  </button>
                  <Link
                    href={`/lojista/produtos/${p.id}/editar`}
                    onClick={() => persistCatalogState(true)}
                    className="flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
                  >
                    <Edit3 className="h-4 w-4" />
                  </Link>
                  <button
                    type="button"
                    onClick={() => handleDelete(p.id, p.name)}
                    className="flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 bg-white text-rose-600 hover:bg-rose-50"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
            </article>
          );
        })}
      </div>
    </div>
  );
}
