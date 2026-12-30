"use client";

/**
 * =============================================================================
 * src/components/storefront/StoreDetailClient.tsx — Vitrine da Loja (2 Modos)
 * =============================================================================
 * Implementa dois padrões visuais inspirados nos grandes apps de delivery:
 *
 * 1) MODO MERCADO (`layoutMode === "MARKET"` — Mercados, Mercearias, Farmácias):
 *    - Cabeçalho limpo e claro com nome à esquerda, logo circular à direita,
 *      status real de horário, avaliação, taxa de entrega e aviso 24h.
 *    - Cupons clicáveis (copia o código em 1 toque).
 *    - Barra de pesquisa rápida dentro da loja.
 *    - Bloco "Peça novamente" com últimos pedidos do cliente nesta loja.
 *    - Atalhos circulares de categorias (Ofertas do dia, Bebidas, Biscoitos...).
 *    - Prateleiras horizontais por categoria com "Ver mais" (abre grade completa)
 *      e cards limpos com botão circular "+" no canto da foto.
 *
 * 2) MODO LANCHONETE / RESTAURANTE (`layoutMode === "FOOD"` — Lanches, Pizzas):
 *    - Banner de capa amplo com botões flutuantes (Voltar, WhatsApp, Busca).
 *    - Cartão branco flutuante com logo circular centralizada sobreposta.
 *    - Cupons clicáveis + bloco "Peça novamente" (estilo card compacto com
 *      miniatura dupla e botão "Adicionar à sacola").
 *    - Grade visual de "Destaques" no topo (3 colunas no mobile, 4 no desktop).
 *    - Abas horizontais fixas + cardápio em lista vertical por categoria com
 *      título, descrição, preço/desconto à esquerda e foto quadrada à direita.
 */

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  BadgeCheck,
  Check,
  ChevronRight,
  Clock,
  Info,
  MapPin,
  MessageCircle,
  Minus,
  Percent,
  Plus,
  RotateCcw,
  Scale,
  Search,
  Sparkles,
  Star,
  Ticket,
  Truck,
  X,
} from "lucide-react";
import type {
  Coupon,
  Order,
  Product,
  Store,
  StoreSectionCategory,
} from "@/types/domain";
import {
  KG_STEP_GRAMS,
  calcDiscountPercent,
  evaluateStoreOpenStatus,
  formatBRL,
  formatWeightGrams,
  getCategoryMeta,
  getEffectivePriceCents,
  getStoreLogoUrl,
  normalizePhoneDigits,
  resolveStoreLayoutMode,
} from "@/lib/format";
import { useCart } from "@/context/CartContext";
import {
  filterAndRankProductsByTitle,
  getMarketCategoryPriority,
  getPreviousVisitedRoute,
  popVisitedRoute,
  restoreWindowScroll,
  saveTabLastPath,
} from "@/lib/nav-state";
import { ProductImage } from "@/components/ui/ProductImage";
import {
  ProductCard,
  animateFlyToCart,
} from "@/components/storefront/ProductCard";
import { ProductDetailModal } from "@/components/storefront/ProductDetailModal";

const CIRCLE_TINTS = [
  "bg-rose-50",
  "bg-amber-50",
  "bg-emerald-50",
  "bg-sky-50",
  "bg-purple-50",
  "bg-orange-50",
];

interface ShelfSection {
  id: string;
  title: string;
  products: Product[];
  previewImage?: string;
  isOffers?: boolean;
}

/* -------------------------------------------------------------------------- */
/* Cartão Compacto de Prateleira (Modo Mercado / Farmácia)                    */
/* -------------------------------------------------------------------------- */

function MarketShelfProductCard({
  product,
  store,
  brandColor,
  onOpenDetail,
}: {
  product: Product;
  store: { id: string; name: string; slug: string };
  brandColor: string;
  onOpenDetail: (product: Product) => void;
}) {
  const { getQuantity, getWeightGrams, addItem, decrementItem } = useCart();
  const imgRef = useRef<HTMLButtonElement | null>(null);

  const isKg = product.unitType === "KG";
  const qty = getQuantity(product.id);
  const cartWeightGrams = getWeightGrams(product.id);
  const maxGrams = Math.min(
    50_000,
    Math.max(KG_STEP_GRAMS, product.stock * 1000)
  );
  const effectivePrice = getEffectivePriceCents(product);
  const discount = calcDiscountPercent(
    product.priceCents,
    product.promoPriceCents
  );
  const outOfStock = product.stock <= 0;

  const handleQuickAdd = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (outOfStock) return;
    if (isKg && qty === 0) {
      onOpenDetail(product);
      return;
    }
    if (isKg && cartWeightGrams + KG_STEP_GRAMS > maxGrams) return;
    animateFlyToCart(imgRef.current, product.imageUrl);
    addItem(store, {
      productId: product.id,
      name: product.name,
      unitLabel: product.unitLabel.split("•")[0].trim(),
      imageUrl: product.imageUrl,
      unitPriceCents: effectivePrice,
      unitType: product.unitType,
      weightGrams: isKg ? Math.min(500, maxGrams) : undefined,
    });
  };

  return (
    <article className="w-[144px] shrink-0 snap-start sm:w-[168px]">
      {/* Caixa cinza suave da foto + botão flutuante "+" (estilo iFood Mercado) */}
      <div className="relative aspect-square w-full overflow-hidden rounded-2xl bg-[#F4F5F7]">
        <button
          ref={imgRef}
          type="button"
          onClick={() => onOpenDetail(product)}
          className="flex h-full w-full items-center justify-center p-2.5 transition duration-200 hover:scale-[1.03]"
        >
          <ProductImage
            src={product.imageUrl}
            alt={product.name}
            className="h-full w-full object-contain"
          />
        </button>

        {isKg && !outOfStock && (
          <span className="pointer-events-none absolute left-2 top-2 inline-flex items-center gap-0.5 rounded-full bg-white/95 px-2 py-0.5 font-display text-[9px] font-extrabold text-slate-700 shadow-2xs">
            <Scale className="h-2.5 w-2.5" />
            Peso
          </span>
        )}

        {outOfStock ? (
          <div className="pointer-events-none absolute inset-0 flex items-center justify-center bg-slate-900/45">
            <span className="rounded-full bg-white px-2.5 py-0.5 font-display text-[10px] font-extrabold text-slate-800">
              Esgotado
            </span>
          </div>
        ) : qty === 0 ? (
          <button
            type="button"
            onClick={handleQuickAdd}
            aria-label={`Adicionar ${product.name}`}
            style={{ color: brandColor }}
            className="absolute bottom-2 right-2 flex h-9 w-9 items-center justify-center rounded-full border border-slate-200/80 bg-white shadow-md transition hover:scale-105 active:scale-90"
          >
            <Plus className="h-5 w-5 stroke-[2.5]" />
          </button>
        ) : (
          <div className="absolute bottom-2 right-2 flex h-8 items-center gap-1 rounded-full border border-slate-200 bg-white px-1 shadow-md">
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                decrementItem(product.id);
              }}
              aria-label={`Diminuir ${product.name}`}
              style={{ color: brandColor }}
              className="flex h-6 w-6 items-center justify-center rounded-full hover:bg-slate-100"
            >
              <Minus className="h-3.5 w-3.5 stroke-[2.5]" />
            </button>
            <span className="min-w-4 text-center font-display text-[11px] font-extrabold text-slate-900">
              {isKg ? formatWeightGrams(cartWeightGrams || 500) : qty}
            </span>
            <button
              type="button"
              onClick={handleQuickAdd}
              aria-label={`Aumentar ${product.name}`}
              style={{ backgroundColor: brandColor }}
              className="flex h-6 w-6 items-center justify-center rounded-full text-white"
            >
              <Plus className="h-3.5 w-3.5 stroke-[2.5]" />
            </button>
          </div>
        )}
      </div>

      {/* Preço, desconto e nome do produto */}
      <button
        type="button"
        onClick={() => onOpenDetail(product)}
        className="mt-2 block w-full text-left"
      >
        <div className="flex flex-wrap items-baseline gap-1">
          <span
            className="font-display text-sm font-extrabold sm:text-[15px]"
            style={{ color: discount ? "#15803D" : "#1E293B" }}
          >
            {formatBRL(effectivePrice)}
          </span>
          {isKg ? (
            <span className="text-[11px] font-semibold text-slate-500">/kg</span>
          ) : (
            <span className="truncate text-[11px] text-slate-400">
              / {product.unitLabel.split("•")[0].trim()}
            </span>
          )}
        </div>

        {discount && (
          <div className="mt-0.5 flex items-center gap-1.5">
            <span className="text-[11px] text-slate-400 line-through">
              {formatBRL(product.priceCents)}
            </span>
            <span className="rounded-full bg-emerald-600 px-1.5 py-0.5 font-display text-[10px] font-extrabold leading-none text-white">
              -{discount}%
            </span>
          </div>
        )}

        <h3 className="mt-1 line-clamp-2 text-xs font-semibold leading-snug text-slate-800 sm:text-[13px]">
          {product.name}
        </h3>
        {product.brandOrigin && (
          <p className="mt-0.5 truncate text-[11px] text-slate-400">
            {product.brandOrigin}
          </p>
        )}
      </button>
    </article>
  );
}

/* -------------------------------------------------------------------------- */
/* Cartão de Destaque (Modo Lanchonete / Pizzaria — Grade 3 colunas)          */
/* -------------------------------------------------------------------------- */

function FoodHighlightCard({
  product,
  store,
  brandColor,
  onOpenDetail,
  isMostOrdered = false,
}: {
  product: Product;
  store: { id: string; name: string; slug: string };
  brandColor: string;
  onOpenDetail: (product: Product) => void;
  isMostOrdered?: boolean;
}) {
  const { getQuantity, addItem } = useCart();
  const imgRef = useRef<HTMLButtonElement | null>(null);
  const qty = getQuantity(product.id);
  const effectivePrice = getEffectivePriceCents(product);
  const discount = calcDiscountPercent(
    product.priceCents,
    product.promoPriceCents
  );
  const outOfStock = product.stock <= 0;

  return (
    <article className="flex flex-col">
      <div className="relative aspect-square w-full overflow-hidden rounded-2xl bg-slate-100">
        <button
          ref={imgRef}
          type="button"
          onClick={() => onOpenDetail(product)}
          className="block h-full w-full"
        >
          <ProductImage
            src={product.imageUrl}
            alt={product.name}
            className="h-full w-full object-cover transition duration-300 hover:scale-105"
          />
        </button>

        {(isMostOrdered || product.highlightBadge) && (
          <span className="pointer-events-none absolute left-1.5 top-1.5 rounded-full bg-slate-900/80 px-2 py-0.5 text-[10px] font-bold text-white backdrop-blur-xs">
            {product.highlightBadge || "Mais pedido"}
          </span>
        )}

        {!outOfStock && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              if (product.unitType === "KG") {
                onOpenDetail(product);
                return;
              }
              animateFlyToCart(imgRef.current, product.imageUrl);
              addItem(store, {
                productId: product.id,
                name: product.name,
                unitLabel: product.unitLabel.split("•")[0].trim(),
                imageUrl: product.imageUrl,
                unitPriceCents: effectivePrice,
                unitType: product.unitType,
              });
            }}
            aria-label={`Adicionar ${product.name}`}
            style={{
              backgroundColor: qty > 0 ? brandColor : "#FFFFFF",
              color: qty > 0 ? "#FFFFFF" : brandColor,
            }}
            className="absolute bottom-1.5 right-1.5 flex h-8 min-w-8 items-center justify-center rounded-full border border-slate-200/80 px-1.5 font-display text-xs font-extrabold shadow-md transition active:scale-90"
          >
            {qty > 0 ? qty : <Plus className="h-4 w-4 stroke-[2.5]" />}
          </button>
        )}
      </div>

      <button
        type="button"
        onClick={() => onOpenDetail(product)}
        className="mt-2 block text-left"
      >
        <p className="font-display text-sm font-extrabold text-slate-900">
          {formatBRL(effectivePrice)}
        </p>
        {discount && (
          <div className="mt-0.5 flex flex-wrap items-center gap-1">
            <span className="text-[11px] text-slate-400 line-through">
              {formatBRL(product.priceCents)}
            </span>
            <span className="rounded-full bg-emerald-600 px-1.5 py-0.5 font-display text-[9px] font-extrabold text-white">
              -{discount}%
            </span>
          </div>
        )}
        <h3 className="mt-1 line-clamp-2 text-xs font-semibold leading-snug text-slate-800">
          {product.name}
        </h3>
      </button>
    </article>
  );
}

/* -------------------------------------------------------------------------- */
/* Linha de Cardápio (Modo Lanchonete / Pizzaria — Lista Vertical)            */
/* -------------------------------------------------------------------------- */

function FoodMenuRow({
  product,
  store,
  brandColor,
  onOpenDetail,
}: {
  product: Product;
  store: { id: string; name: string; slug: string };
  brandColor: string;
  onOpenDetail: (product: Product) => void;
}) {
  const { getQuantity, getWeightGrams, addItem, decrementItem } = useCart();
  const imgRef = useRef<HTMLButtonElement | null>(null);
  const isKg = product.unitType === "KG";
  const qty = getQuantity(product.id);
  const cartWeightGrams = getWeightGrams(product.id);
  const maxGrams = Math.min(
    50_000,
    Math.max(KG_STEP_GRAMS, product.stock * 1000)
  );
  const effectivePrice = getEffectivePriceCents(product);
  const discount = calcDiscountPercent(
    product.priceCents,
    product.promoPriceCents
  );
  const outOfStock = product.stock <= 0;

  const handleQuickAdd = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (outOfStock) return;
    if (isKg && qty === 0) {
      onOpenDetail(product);
      return;
    }
    if (isKg && cartWeightGrams + KG_STEP_GRAMS > maxGrams) return;
    animateFlyToCart(imgRef.current, product.imageUrl);
    addItem(store, {
      productId: product.id,
      name: product.name,
      unitLabel: product.unitLabel.split("•")[0].trim(),
      imageUrl: product.imageUrl,
      unitPriceCents: effectivePrice,
      unitType: product.unitType,
      weightGrams: isKg ? Math.min(500, maxGrams) : undefined,
    });
  };

  return (
    <article className="flex items-start justify-between gap-3.5 py-4 transition hover:bg-slate-50/60">
      <button
        type="button"
        onClick={() => onOpenDetail(product)}
        className="min-w-0 flex-1 text-left"
      >
        <h3 className="font-display text-[15px] font-extrabold leading-snug text-slate-900">
          {product.name}
        </h3>
        {(product.description || product.brandOrigin) && (
          <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-slate-500">
            {product.description || `${product.unitLabel} • ${product.brandOrigin}`}
          </p>
        )}
        <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
          <span className="font-display text-sm font-extrabold text-slate-900">
            {formatBRL(effectivePrice)}
            {isKg && (
              <span className="text-[11px] font-semibold text-slate-500">
                /kg
              </span>
            )}
          </span>
          {discount && (
            <>
              <span className="text-xs text-slate-400 line-through">
                {formatBRL(product.priceCents)}
              </span>
              <span className="rounded-full bg-emerald-600 px-2 py-0.5 font-display text-[10px] font-extrabold text-white">
                -{discount}%
              </span>
            </>
          )}
        </div>
      </button>

      <div className="relative h-24 w-24 shrink-0 overflow-hidden rounded-2xl bg-slate-100 sm:h-28 sm:w-28">
        <button
          ref={imgRef}
          type="button"
          onClick={() => onOpenDetail(product)}
          className="block h-full w-full"
        >
          <ProductImage
            src={product.imageUrl}
            alt={product.name}
            className="h-full w-full object-cover"
          />
        </button>

        {outOfStock ? (
          <div className="pointer-events-none absolute inset-0 flex items-center justify-center bg-slate-900/50">
            <span className="rounded-full bg-white px-2 py-0.5 text-[10px] font-extrabold text-slate-800">
              Esgotado
            </span>
          </div>
        ) : qty === 0 ? (
          <button
            type="button"
            onClick={handleQuickAdd}
            aria-label={`Adicionar ${product.name}`}
            style={{ color: brandColor }}
            className="absolute bottom-1.5 right-1.5 flex h-8 w-8 items-center justify-center rounded-full border border-slate-200 bg-white shadow-md transition active:scale-90"
          >
            <Plus className="h-4 w-4 stroke-[2.5]" />
          </button>
        ) : (
          <div className="absolute bottom-1.5 right-1.5 flex h-7 items-center gap-0.5 rounded-full border border-slate-200 bg-white px-1 shadow-md">
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                decrementItem(product.id);
              }}
              style={{ color: brandColor }}
              className="flex h-5 w-5 items-center justify-center rounded-full"
            >
              <Minus className="h-3 w-3 stroke-[2.5]" />
            </button>
            <span className="min-w-4 text-center font-display text-[11px] font-extrabold text-slate-900">
              {isKg ? formatWeightGrams(cartWeightGrams || 500) : qty}
            </span>
            <button
              type="button"
              onClick={handleQuickAdd}
              style={{ backgroundColor: brandColor }}
              className="flex h-5 w-5 items-center justify-center rounded-full text-white"
            >
              <Plus className="h-3 w-3 stroke-[2.5]" />
            </button>
          </div>
        )}
      </div>
    </article>
  );
}

/* -------------------------------------------------------------------------- */
/* Componente Principal da Vitrine da Loja                                    */
/* -------------------------------------------------------------------------- */

export function StoreDetailClient({
  store,
  categories,
  products,
  coupons = [],
  initialPreviousOrders = [],
}: {
  store: Store;
  categories: StoreSectionCategory[];
  products: Product[];
  coupons?: Coupon[];
  initialPreviousOrders?: Order[];
}) {
  const router = useRouter();
  const { addItem, recentOrderCodes } = useCart();
  const brandColor = store.brandColor || "#1B6B44";
  const layoutMode = resolveStoreLayoutMode(store);
  const openStatus = evaluateStoreOpenStatus(store);
  const catMeta = getCategoryMeta(store.category);
  const scheduleNote =
    store.deliveryScheduleNote ||
    "Faça seu pedido 24h • Entregas realizadas em horário comercial";

  const storeViewKey = `pedequat_store_view_v1:${store.slug}`;
  const storePath = `/loja/${store.slug}`;

  const [query, setQuery] = useState("");
  const [expandedShelfId, setExpandedShelfId] = useState<string | null>(null);
  const [activeTabId, setActiveTabId] = useState<string>("");
  const [detailProduct, setDetailProduct] = useState<Product | null>(null);
  const [infoOpen, setInfoOpen] = useState(false);
  const [copiedCoupon, setCopiedCoupon] = useState<string | null>(null);
  const [reorderToast, setReorderToast] = useState<string | null>(null);
  const [previousOrders, setPreviousOrders] = useState<Order[]>(
    initialPreviousOrders
  );
  const [mounted, setMounted] = useState(false);

  const searchInputRef = useRef<HTMLInputElement | null>(null);
  const savedMainScrollYRef = useRef<number>(0);
  const savedPreSearchScrollYRef = useRef<number>(0);
  const searchHistoryPushedRef = useRef<boolean>(false);
  const viewStateRef = useRef<{
    activeTabId: string;
    expandedShelfId: string | null;
  }>({ activeTabId: "", expandedShelfId: null });
  const overlayRef = useRef<{
    detailOpen: boolean;
    infoOpen: boolean;
    hasQuery: boolean;
    expandedShelfId: string | null;
  }>({
    detailOpen: false,
    infoOpen: false,
    hasQuery: false,
    expandedShelfId: null,
  });

  useEffect(() => {
    viewStateRef.current = { activeTabId, expandedShelfId };
    overlayRef.current = {
      detailOpen: Boolean(detailProduct),
      infoOpen,
      hasQuery: query.trim().length > 0,
      expandedShelfId,
    };
  }, [activeTabId, expandedShelfId, detailProduct, infoOpen, query]);

  const persistStoreView = useCallback(
    (scrollOverride?: number) => {
      if (typeof window === "undefined") return;
      try {
        const y = Math.max(0, Math.round(scrollOverride ?? window.scrollY));
        const isExpanded = Boolean(viewStateRef.current.expandedShelfId);
        const payload = {
          mainScrollY: isExpanded ? savedMainScrollYRef.current : y,
          expandedScrollY: isExpanded ? y : 0,
          activeTabId: viewStateRef.current.activeTabId,
          expandedShelfId: viewStateRef.current.expandedShelfId,
        };
        sessionStorage.setItem(storeViewKey, JSON.stringify(payload));
      } catch {
        // Ignora
      }
    },
    [storeViewKey]
  );

  // Restaura aba, categoria expandida e posição exata do scroll ao voltar para a loja
  useEffect(() => {
    setMounted(true);
    let cancelRestore = () => {};
    try {
      const raw = sessionStorage.getItem(storeViewKey);
      if (raw) {
        const saved = JSON.parse(raw) as {
          mainScrollY?: number;
          expandedScrollY?: number;
          activeTabId?: string;
          expandedShelfId?: string | null;
        };
        if (typeof saved.mainScrollY === "number") {
          savedMainScrollYRef.current = Math.max(0, saved.mainScrollY);
        }
        if (saved.activeTabId) {
          setActiveTabId(saved.activeTabId);
        }
        if (saved.expandedShelfId) {
          setExpandedShelfId(saved.expandedShelfId);
          cancelRestore = restoreWindowScroll(
            Math.max(0, Number(saved.expandedScrollY) || 0)
          );
        } else if (saved.mainScrollY && saved.mainScrollY > 0) {
          cancelRestore = restoreWindowScroll(saved.mainScrollY);
        }
      }
    } catch {
      // Ignora
    }

    let scrollTimer: number | null = null;
    const onScroll = () => {
      if (scrollTimer !== null) return;
      scrollTimer = window.setTimeout(() => {
        scrollTimer = null;
        persistStoreView();
      }, 120);
    };
    window.addEventListener("scroll", onScroll, { passive: true });

    return () => {
      cancelRestore();
      window.removeEventListener("scroll", onScroll);
      if (scrollTimer !== null) window.clearTimeout(scrollTimer);
      persistStoreView();
    };
  }, [storeViewKey, persistStoreView]);

  // Controle de camadas internas + botão físico Voltar do celular (popstate)
  const openProductDetail = useCallback((product: Product) => {
    setDetailProduct(product);
    if (typeof window !== "undefined") {
      window.history.pushState({ pedequatStoreLayer: "product" }, "");
    }
  }, []);

  const closeProductDetail = useCallback(() => {
    setDetailProduct(null);
  }, []);

  const openExpandedShelf = useCallback(
    (shelfId: string) => {
      if (typeof window !== "undefined") {
        savedMainScrollYRef.current = window.scrollY;
        window.history.pushState(
          { pedequatStoreLayer: "shelf", shelfId },
          ""
        );
      }
      setExpandedShelfId(shelfId);
      setActiveTabId(shelfId);
      requestAnimationFrame(() => {
        window.scrollTo({ top: 0, behavior: "instant" as ScrollBehavior });
      });
    },
    []
  );

  const closeExpandedShelf = useCallback(() => {
    setExpandedShelfId(null);
    const targetY = savedMainScrollYRef.current;
    requestAnimationFrame(() => {
      restoreWindowScroll(targetY);
    });
  }, []);

  const handleSearchChange = useCallback((value: string) => {
    setQuery((prev) => {
      const hadQuery = prev.trim().length > 0;
      const hasNow = value.trim().length > 0;
      if (!hadQuery && hasNow && typeof window !== "undefined") {
        savedPreSearchScrollYRef.current = window.scrollY;
        if (!searchHistoryPushedRef.current) {
          window.history.pushState({ pedequatStoreLayer: "search" }, "");
          searchHistoryPushedRef.current = true;
        }
      } else if (hadQuery && !hasNow) {
        searchHistoryPushedRef.current = false;
      }
      return value;
    });
  }, []);

  const clearSearch = useCallback(() => {
    setQuery("");
    searchHistoryPushedRef.current = false;
    const targetY = savedPreSearchScrollYRef.current;
    requestAnimationFrame(() => {
      restoreWindowScroll(targetY);
    });
  }, []);

  // Intercepta o botão Voltar físico/gesto do celular para voltar passo a passo
  useEffect(() => {
    const onPopState = () => {
      const current = overlayRef.current;
      if (current.detailOpen) {
        setDetailProduct(null);
        return;
      }
      if (current.infoOpen) {
        setInfoOpen(false);
        return;
      }
      if (current.hasQuery) {
        clearSearch();
        return;
      }
      if (current.expandedShelfId) {
        closeExpandedShelf();
        return;
      }
    };

    window.addEventListener("popstate", onPopState);
    return () => window.removeEventListener("popstate", onPopState);
  }, [clearSearch, closeExpandedShelf]);

  /** Ação inteligente do botão "←" no topo da loja: segue o fluxo exato de camadas. */
  const handleTopBack = useCallback(() => {
    if (detailProduct) {
      setDetailProduct(null);
      return;
    }
    if (infoOpen) {
      setInfoOpen(false);
      return;
    }
    if (query.trim().length > 0) {
      clearSearch();
      return;
    }
    if (expandedShelfId) {
      closeExpandedShelf();
      return;
    }

    // Saindo da loja: limpa o atalho de retorno automático da aba Início se for para a Home
    persistStoreView();
    const prev = getPreviousVisitedRoute(storePath);
    popVisitedRoute(storePath);
    if (!prev || prev === "/") {
      saveTabLastPath("explore", "/");
      router.push("/", { scroll: false });
      return;
    }
    router.push(prev, { scroll: false });
  }, [
    detailProduct,
    infoOpen,
    query,
    expandedShelfId,
    clearSearch,
    closeExpandedShelf,
    persistStoreView,
    storePath,
    router,
  ]);

  // Mescla pedidos anteriores salvos no navegador (clientes sem login) com os da conta
  useEffect(() => {
    if (recentOrderCodes.length === 0) return;
    let cancelled = false;
    fetch(
      `/api/orders?codes=${encodeURIComponent(recentOrderCodes.join(","))}`,
      { cache: "no-store" }
    )
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (cancelled || !data?.orders) return;
        const fromGuest = (data.orders as Order[]).filter(
          (o) => o.storeId === store.id && o.status !== "CANCELLED"
        );
        if (fromGuest.length === 0) return;
        setPreviousOrders((prev) => {
          const map = new Map<string, Order>();
          for (const order of [...prev, ...fromGuest]) {
            map.set(order.id, order);
          }
          return Array.from(map.values())
            .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
            .slice(0, 6);
        });
      })
      .catch(() => {
        // Silencioso em rede móvel instável
      });
    return () => {
      cancelled = true;
    };
  }, [recentOrderCodes, store.id]);

  // Mapa rápido de produtos ativos por ID para suportar "Peça novamente"
  const productsById = useMemo(() => {
    const map = new Map<string, Product>();
    for (const p of products) map.set(p.id, p);
    return map;
  }, [products]);

  // Somente produtos REALMENTE em promoção/oferta (`promoPriceCents < priceCents`)
  const realPromoProducts = useMemo(() => {
    return products
      .filter(
        (p) =>
          p.stock > 0 &&
          typeof p.promoPriceCents === "number" &&
          p.promoPriceCents > 0 &&
          p.promoPriceCents < p.priceCents
      )
      .sort((a, b) => {
        const discA = calcDiscountPercent(a.priceCents, a.promoPriceCents) ?? 0;
        const discB = calcDiscountPercent(b.priceCents, b.promoPriceCents) ?? 0;
        return discB - discA;
      });
  }, [products]);

  // Destaques usados exclusivamente no modo Lanchonete/Restaurante (`FOOD`)
  const foodHighlightProducts = useMemo(() => {
    const featured = products.filter(
      (p) =>
        p.stock > 0 &&
        (p.isFeatured ||
          (typeof p.promoPriceCents === "number" &&
            p.promoPriceCents > 0 &&
            p.promoPriceCents < p.priceCents))
    );
    if (featured.length > 0) return featured;
    return products.filter((p) => p.stock > 0).slice(0, 6);
  }, [products]);

  // Monta prateleiras / seções organizadas na ordem natural da loja
  const shelves = useMemo<ShelfSection[]>(() => {
    const list: ShelfSection[] = [];

    // Em Modo Mercado: "Ofertas do dia" aparece SOMENTE quando há promoções reais
    if (layoutMode === "MARKET" && realPromoProducts.length > 0) {
      list.push({
        id: "ofertas",
        title: "Ofertas do dia",
        products: realPromoProducts,
        previewImage: realPromoProducts[0]?.imageUrl,
        isOffers: true,
      });
    }

    // Em Modo Mercado ordena: Mercearia -> Laticínios e Refrigerados -> Biscoitos -> demais -> Produtos Gerais por último
    const orderedCategories =
      layoutMode === "MARKET"
        ? [...categories].sort((a, b) => {
            const prioA = getMarketCategoryPriority(a.name);
            const prioB = getMarketCategoryPriority(b.name);
            if (prioA !== prioB) return prioA - prioB;
            return a.sortOrder - b.sortOrder;
          })
        : categories;

    const usedIds = new Set<string>();
    for (const cat of orderedCategories) {
      const catProducts = products.filter((p) => p.storeCategoryId === cat.id);
      if (catProducts.length > 0) {
        for (const p of catProducts) usedIds.add(p.id);
        list.push({
          id: cat.id,
          title: cat.name,
          products: catProducts,
          previewImage: catProducts[0]?.imageUrl,
        });
      }
    }

    const leftovers = products.filter((p) => !usedIds.has(p.id));
    if (leftovers.length > 0) {
      list.push({
        id: "outros",
        title: "Mais produtos",
        products: leftovers,
        previewImage: leftovers[0]?.imageUrl,
      });
    }

    return list;
  }, [layoutMode, realPromoProducts, categories, products]);

  // Define aba ativa inicial válida
  useEffect(() => {
    if (shelves.length > 0 && !shelves.some((s) => s.id === activeTabId)) {
      setActiveTabId(shelves[0].id);
    }
  }, [shelves, activeTabId]);

  // Resultados de busca interna: pesquisa ESTRITAMENTE no título (`p.name`), sem puxar pela descrição
  const searchResults = useMemo(() => {
    if (!query.trim()) return [];
    return filterAndRankProductsByTitle(products, query);
  }, [products, query]);

  const expandedShelf = useMemo(
    () => shelves.find((s) => s.id === expandedShelfId) ?? null,
    [shelves, expandedShelfId]
  );

  const handleCopyCoupon = (code: string) => {
    if (typeof navigator !== "undefined" && navigator.clipboard) {
      navigator.clipboard.writeText(code).catch(() => {});
    }
    setCopiedCoupon(code);
    setTimeout(() => setCopiedCoupon(null), 2400);
  };

  /** Adiciona todos os itens disponíveis de um pedido anterior direto na sacola. */
  const handleReorder = (order: Order) => {
    let addedCount = 0;
    let unavailableCount = 0;

    for (const item of order.items) {
      const liveProduct = productsById.get(item.productId);
      if (!liveProduct || !liveProduct.isActive || liveProduct.stock <= 0) {
        unavailableCount += 1;
        continue;
      }

      const effectivePrice = getEffectivePriceCents(liveProduct);
      const count = liveProduct.unitType === "KG" ? 1 : Math.max(1, item.quantity);

      for (let i = 0; i < count; i++) {
        addItem(
          { id: store.id, name: store.name, slug: store.slug },
          {
            productId: liveProduct.id,
            name: liveProduct.name,
            unitLabel: liveProduct.unitLabel.split("•")[0].trim(),
            imageUrl: liveProduct.imageUrl,
            unitPriceCents: effectivePrice,
            unitType: liveProduct.unitType,
            weightGrams: liveProduct.unitType === "KG" ? 500 : undefined,
          }
        );
      }
      addedCount += 1;
    }

    if (addedCount > 0) {
      window.dispatchEvent(new Event("pedequat:cart-bump"));
      setReorderToast(
        unavailableCount > 0
          ? `${addedCount} item(ns) do pedido ${order.code} adicionados (${unavailableCount} sem estoque).`
          : `Itens do pedido ${order.code} adicionados à sacola!`
      );
    } else {
      setReorderToast(
        `Os itens do pedido ${order.code} estão temporariamente sem estoque.`
      );
    }
    setTimeout(() => setReorderToast(null), 3500);
  };

  const scrollToSection = (sectionId: string) => {
    setActiveTabId(sectionId);
    setExpandedShelfId(null);
    requestAnimationFrame(() => {
      const el = document.getElementById(`shelf-${sectionId}`);
      if (el) {
        const y = el.getBoundingClientRect().top + window.scrollY - 120;
        window.scrollTo({ top: Math.max(0, y), behavior: "smooth" });
      }
    });
  };

  const storeRef = { id: store.id, name: store.name, slug: store.slug };

  /* ------------------------------------------------------------------------ */
  /* Blocos Compartilhados (Cupons, "Peça novamente" e Modal de Informações)  */
  /* ------------------------------------------------------------------------ */

  const couponsStrip = coupons.length > 0 && (
    <section className="no-scrollbar flex gap-2.5 overflow-x-auto px-4 py-1 md:px-0">
      {coupons.map((coupon) => {
        const isCopied = copiedCoupon === coupon.code;
        return (
          <button
            key={coupon.id}
            type="button"
            onClick={() => handleCopyCoupon(coupon.code)}
            className="flex min-w-[178px] shrink-0 items-center gap-2.5 rounded-2xl border border-slate-200/90 bg-white px-3 py-2.5 text-left shadow-2xs transition hover:border-emerald-300 active:scale-[0.98]"
          >
            <span
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl"
              style={{
                backgroundColor: `${brandColor}16`,
                color: brandColor,
              }}
            >
              {isCopied ? (
                <Check className="h-4 w-4" />
              ) : (
                <Ticket className="h-4 w-4" />
              )}
            </span>
            <div className="min-w-0">
              <p className="text-[10px] font-bold uppercase tracking-wide text-slate-400">
                {isCopied ? "Copiado!" : `Cupom ${coupon.code}`}
              </p>
              <p className="font-display text-sm font-extrabold text-slate-900">
                {coupon.discountPercent}% OFF
              </p>
              <p className="truncate text-[10px] text-slate-500">
                {coupon.minOrderCents > 0
                  ? `Mínimo ${formatBRL(coupon.minOrderCents)}`
                  : "Sem mínimo"}
              </p>
            </div>
          </button>
        );
      })}
    </section>
  );

  const reorderSection = previousOrders.length > 0 && !query.trim() && !expandedShelf && (
    <section className="space-y-2.5">
      <div className="flex items-center justify-between px-4 md:px-0">
        <h2 className="flex items-center gap-1.5 font-display text-base font-extrabold text-slate-900 md:text-lg">
          <RotateCcw className="h-4 w-4" style={{ color: brandColor }} />
          Peça novamente
        </h2>
        <span className="text-[11px] font-semibold text-slate-400">
          Seus últimos pedidos aqui
        </span>
      </div>

      <div className="no-scrollbar flex snap-x snap-mandatory gap-3 overflow-x-auto px-4 pb-1 md:px-0">
        {previousOrders.map((order) => {
          const thumbs = order.items
            .map((i) => i.imageUrl)
            .filter(Boolean)
            .slice(0, 2);

          return (
            <div
              key={order.id}
              className="flex w-[285px] shrink-0 snap-start items-center gap-3 rounded-2xl border border-slate-200/80 bg-white p-3 shadow-2xs sm:w-[310px]"
            >
              {/* Miniatura única ou dividida (2 fotos) igual referência Larika's */}
              <div className="flex h-20 w-20 shrink-0 overflow-hidden rounded-xl border border-slate-100 bg-[#F4F5F7]">
                {thumbs.length >= 2 ? (
                  <div className="grid h-full w-full grid-cols-2 gap-0.5 bg-white">
                    <ProductImage
                      src={thumbs[0]}
                      alt={order.items[0]?.productName ?? "Item"}
                      className="h-full w-full object-cover"
                    />
                    <ProductImage
                      src={thumbs[1]}
                      alt={order.items[1]?.productName ?? "Item"}
                      className="h-full w-full object-cover"
                    />
                  </div>
                ) : (
                  <ProductImage
                    src={thumbs[0] || "/brand/product-fallback.svg"}
                    alt={order.items[0]?.productName ?? "Pedido anterior"}
                    className="h-full w-full object-cover"
                  />
                )}
              </div>

              <div className="min-w-0 flex-1">
                <div className="space-y-0.5">
                  {order.items.slice(0, 2).map((item) => (
                    <p
                      key={item.id}
                      className="flex items-center gap-1.5 truncate text-xs text-slate-700"
                    >
                      <span className="inline-flex h-4 min-w-4 shrink-0 items-center justify-center rounded bg-slate-100 px-1 font-mono text-[10px] font-bold text-slate-600">
                        {item.quantity}
                      </span>
                      <span className="truncate font-medium">
                        {item.productName}
                      </span>
                    </p>
                  ))}
                  {order.items.length > 2 && (
                    <p className="text-[10px] font-semibold text-slate-400">
                      + {order.items.length - 2} item(ns)
                    </p>
                  )}
                </div>

                <p className="mt-1.5 font-display text-sm font-extrabold text-slate-900">
                  {formatBRL(order.totalCents)}
                </p>

                <button
                  type="button"
                  onClick={() => handleReorder(order)}
                  style={{ color: brandColor }}
                  className="mt-1 inline-flex items-center gap-1 font-display text-xs font-extrabold hover:underline"
                >
                  Adicionar à sacola
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );

  const storeInfoModal =
    infoOpen && mounted
      ? createPortal(
          <div
            className="animate-fade-in fixed inset-0 z-[999] flex items-end justify-center bg-slate-900/60 p-0 backdrop-blur-[2px] sm:items-center sm:p-4"
            role="dialog"
            aria-modal="true"
            onClick={() => setInfoOpen(false)}
          >
            <div
              className="animate-sheet-up max-h-[85dvh] w-full max-w-md overflow-y-auto rounded-t-3xl bg-white p-5 shadow-2xl sm:rounded-3xl"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-start justify-between gap-3 border-b border-slate-100 pb-4">
                <div className="flex items-center gap-3">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={getStoreLogoUrl(store)}
                    alt={store.name}
                    className="h-12 w-12 rounded-full border border-slate-200 bg-white object-cover"
                  />
                  <div>
                    <h3 className="flex items-center gap-1.5 font-display text-base font-extrabold text-slate-900">
                      {store.name}
                      <BadgeCheck
                        className="h-4 w-4 shrink-0"
                        style={{ color: brandColor }}
                      />
                    </h3>
                    <p className="text-xs text-slate-500">{catMeta.label}</p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setInfoOpen(false)}
                  className="flex h-8 w-8 items-center justify-center rounded-full bg-slate-100 text-slate-600"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <div className="mt-4 space-y-3.5 text-xs text-slate-600">
                <p className="leading-relaxed text-slate-700">
                  {store.description}
                </p>

                <div className="space-y-2.5 rounded-2xl border border-slate-100 bg-slate-50/70 p-3.5">
                  <div className="flex items-start gap-2.5">
                    <Clock
                      className="mt-0.5 h-4 w-4 shrink-0"
                      style={{ color: brandColor }}
                    />
                    <div>
                      <p className="font-display font-bold text-slate-900">
                        {openStatus.fullLabel}
                      </p>
                      <p className="text-slate-500">
                        Horário: {store.openingHours}
                      </p>
                      <p className="mt-0.5 text-[11px] font-semibold text-slate-600">
                        {scheduleNote}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-start gap-2.5">
                    <Truck
                      className="mt-0.5 h-4 w-4 shrink-0"
                      style={{ color: brandColor }}
                    />
                    <div>
                      <p className="font-display font-bold text-slate-900">
                        {store.deliveryFeeCents === 0
                          ? "Entrega Grátis"
                          : `Taxa de entrega: ${formatBRL(store.deliveryFeeCents)}`}
                      </p>
                      <p className="text-slate-500">
                        Tempo estimado: {store.estimatedTimeMin}–
                        {store.estimatedTimeMax} min
                        {store.acceptsPickup
                          ? " • Aceita retirada no balcão"
                          : ""}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-start gap-2.5">
                    <MapPin
                      className="mt-0.5 h-4 w-4 shrink-0"
                      style={{ color: brandColor }}
                    />
                    <div>
                      <p className="font-display font-bold text-slate-900">
                        {store.neighborhood} • Quatipuru - PA
                      </p>
                      <p className="text-slate-500">{store.address}</p>
                    </div>
                  </div>
                </div>

                <div className="rounded-xl border border-emerald-100 bg-emerald-50/50 p-3 text-[11px] text-emerald-900">
                  <strong>Formas de pagamento aceitas:</strong> Pix direto (QR
                  Code e Copia e Cola), Cartão na entrega e Dinheiro com troco.
                </div>

                <a
                  href={`https://wa.me/${normalizePhoneDigits(store.whatsapp)}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  style={{ backgroundColor: brandColor }}
                  className="flex min-h-11 w-full items-center justify-center gap-2 rounded-xl font-display text-xs font-extrabold text-white shadow-xs hover:opacity-95"
                >
                  <MessageCircle className="h-4 w-4" />
                  Falar com a loja no WhatsApp
                </a>
              </div>
            </div>
          </div>,
          document.body
        )
      : null;

  return (
    <div className="pb-6">
      {/* Aviso flutuante de "Peça novamente" */}
      {reorderToast && (
        <div className="fixed left-1/2 top-20 z-50 w-[92%] max-w-md -translate-x-1/2 rounded-2xl bg-slate-900 px-4 py-3 text-center font-display text-xs font-bold text-white shadow-xl">
          {reorderToast}
        </div>
      )}

      {/* ==================================================================== */}
      {/* CABEÇALHO — MODO MERCADO (estilo Carrefour Hiper)                    */}
      {/* ==================================================================== */}
      {layoutMode === "MARKET" ? (
        <header className="border-b border-slate-100 bg-white pb-4 pt-3 md:mt-5 md:rounded-3xl md:border md:px-6 md:pt-5 md:shadow-2xs">
          <div className="space-y-3.5 px-4 md:px-0">
            {/* Barra superior: Voltar inteligente + WhatsApp + Info */}
            <div className="flex items-center justify-between">
              <button
                type="button"
                onClick={handleTopBack}
                aria-label="Voltar"
                className="flex h-10 w-10 items-center justify-center rounded-full bg-slate-100 text-slate-800 transition hover:bg-slate-200 active:scale-95"
              >
                <ArrowLeft className="h-5 w-5" />
              </button>

              <div className="flex items-center gap-2">
                <a
                  href={`https://wa.me/${normalizePhoneDigits(store.whatsapp)}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex h-10 items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-3.5 font-display text-xs font-bold text-[#1B6B44] hover:bg-emerald-100"
                >
                  <MessageCircle className="h-4 w-4" />
                  WhatsApp
                </a>
                <button
                  type="button"
                  onClick={() => setInfoOpen(true)}
                  aria-label="Informações da loja"
                  className="flex h-10 w-10 items-center justify-center rounded-full bg-slate-100 text-slate-700 hover:bg-slate-200"
                >
                  <Info className="h-4 w-4" />
                </button>
              </div>
            </div>

            {/* Título à esquerda + Logo circular à direita */}
            <div className="flex items-start justify-between gap-3">
              <button
                type="button"
                onClick={() => setInfoOpen(true)}
                className="min-w-0 flex-1 text-left"
              >
                <h1 className="flex items-center gap-1.5 font-display text-xl font-extrabold leading-tight text-slate-900 sm:text-2xl">
                  <span className="line-clamp-2">{store.name}</span>
                  <BadgeCheck
                    className="h-5 w-5 shrink-0"
                    style={{ color: brandColor }}
                  />
                </h1>
                <p className="mt-1 flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-xs text-slate-500">
                  <span
                    className={`font-bold ${
                      openStatus.isOpenNow
                        ? "text-emerald-700"
                        : "text-rose-600"
                    }`}
                  >
                    {openStatus.fullLabel}
                  </span>
                  <span>•</span>
                  <span>{store.neighborhood}</span>
                </p>
              </button>

              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={getStoreLogoUrl(store)}
                alt={store.name}
                className="h-14 w-14 shrink-0 rounded-full border border-slate-200 bg-white object-cover shadow-xs sm:h-16 sm:w-16"
              />
            </div>

            {/* Avaliação + Entrega em linha limpa */}
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setInfoOpen(true)}
                className="inline-flex items-center gap-1 rounded-full border border-slate-200 bg-white px-3 py-1 text-xs font-bold text-slate-800 shadow-2xs"
              >
                <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" />
                {store.rating.toFixed(1)}
                <span className="font-normal text-slate-400">
                  ({store.reviewCount})
                </span>
              </button>

              <button
                type="button"
                onClick={() => setInfoOpen(true)}
                className="flex min-w-0 flex-1 items-center justify-between gap-2 rounded-2xl border border-slate-200/90 bg-[#F9FAF8] px-3.5 py-2 text-left text-xs transition hover:border-slate-300"
              >
                <div className="min-w-0">
                  <p className="font-display font-extrabold text-slate-800">
                    {store.estimatedTimeMin}–{store.estimatedTimeMax} min •{" "}
                    <span
                      style={{
                        color:
                          store.deliveryFeeCents === 0 ? "#15803D" : undefined,
                      }}
                    >
                      {store.deliveryFeeCents === 0
                        ? "Entrega Grátis"
                        : formatBRL(store.deliveryFeeCents)}
                    </span>
                  </p>
                  <p className="truncate text-[11px] text-slate-500">
                    {scheduleNote}
                  </p>
                </div>
                <ChevronRight className="h-4 w-4 shrink-0 text-slate-400" />
              </button>
            </div>
          </div>

          {coupons.length > 0 && <div className="mt-3">{couponsStrip}</div>}

          {/* Campo de busca estilo pílula (sem botão X duplicado nativo) */}
          <div className="mt-3.5 px-4 md:px-0">
            <div className="relative">
              <Search className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                ref={searchInputRef}
                type="text"
                inputMode="search"
                enterKeyHint="search"
                value={query}
                onChange={(e) => handleSearchChange(e.target.value)}
                placeholder={`Buscar produto em ${store.name}...`}
                className="h-11 w-full rounded-full border border-slate-200/80 bg-[#F3F4F6] pl-11 pr-10 text-sm text-slate-900 outline-none transition focus:border-slate-400 focus:bg-white"
              />
              {query && (
                <button
                  type="button"
                  onClick={clearSearch}
                  aria-label="Limpar busca"
                  className="absolute right-3 top-1/2 -translate-y-1/2 rounded-full p-1 text-slate-400 hover:bg-slate-200"
                >
                  <X className="h-4 w-4" />
                </button>
              )}
            </div>
          </div>
        </header>
      ) : (
        /* ================================================================== */
        /* CABEÇALHO — MODO LANCHONETE / PIZZARIA (estilo Rossetti / Larika)  */
        /* ================================================================== */
        <header className="md:mt-5">
          {/* Capa hero full-width com botões flutuantes */}
          <div
            className="relative h-40 w-full overflow-hidden sm:h-52 md:rounded-t-3xl"
            style={{
              backgroundColor: brandColor,
              backgroundImage: store.bannerUrl
                ? `linear-gradient(180deg, rgba(15,23,42,0.35) 0%, rgba(15,23,42,0.15) 55%, rgba(15,23,42,0.45) 100%), url(${store.bannerUrl})`
                : `linear-gradient(135deg, ${brandColor} 0%, #0F172A 130%)`,
              backgroundSize: "cover",
              backgroundPosition: "center",
            }}
          >
            <div className="flex items-center justify-between px-4 pt-4">
              <button
                type="button"
                onClick={handleTopBack}
                aria-label="Voltar"
                className="flex h-10 w-10 items-center justify-center rounded-full bg-slate-950/60 text-white backdrop-blur-xs transition hover:bg-slate-950/80 active:scale-95"
              >
                <ArrowLeft className="h-5 w-5" />
              </button>

              <div className="flex items-center gap-2">
                <a
                  href={`https://wa.me/${normalizePhoneDigits(store.whatsapp)}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label="WhatsApp da loja"
                  className="flex h-10 w-10 items-center justify-center rounded-full bg-slate-950/60 text-white backdrop-blur-xs transition hover:bg-slate-950/80"
                >
                  <MessageCircle className="h-5 w-5" />
                </a>
                <button
                  type="button"
                  onClick={() => searchInputRef.current?.focus()}
                  aria-label="Buscar no cardápio"
                  className="flex h-10 w-10 items-center justify-center rounded-full bg-slate-950/60 text-white backdrop-blur-xs transition hover:bg-slate-950/80"
                >
                  <Search className="h-5 w-5" />
                </button>
              </div>
            </div>
          </div>

          {/* Cartão branco flutuante com logo circular centralizada sobreposta */}
          <div className="relative z-10 mx-4 -mt-9 rounded-3xl border border-slate-200/80 bg-white px-4 pb-4 pt-11 shadow-sm md:mx-0 md:rounded-t-none md:rounded-b-3xl md:px-6">
            {/* Logo circular centralizada no topo do card */}
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={getStoreLogoUrl(store)}
              alt={store.name}
              className="absolute -top-9 left-1/2 h-[72px] w-[72px] -translate-x-1/2 rounded-full border-4 border-white bg-white object-cover shadow-md"
            />

            <button
              type="button"
              onClick={() => setInfoOpen(true)}
              className="flex w-full items-center justify-between gap-2 text-left"
            >
              <div className="min-w-0">
                <h1 className="flex items-center gap-1.5 font-display text-xl font-extrabold text-slate-900 sm:text-2xl">
                  <BadgeCheck
                    className="h-5 w-5 shrink-0"
                    style={{ color: brandColor }}
                  />
                  <span className="truncate">{store.name}</span>
                </h1>
                <p className="mt-0.5 text-xs text-slate-500">
                  {store.neighborhood} • {catMeta.shortLabel} •{" "}
                  <span
                    className={`font-bold ${
                      openStatus.isOpenNow
                        ? "text-emerald-700"
                        : "text-rose-600"
                    }`}
                  >
                    {openStatus.fullLabel}
                  </span>
                </p>
              </div>
              <ChevronRight className="h-5 w-5 shrink-0 text-slate-400" />
            </button>

            <div className="mt-3 flex items-center justify-between border-t border-slate-100 pt-3 text-xs">
              <button
                type="button"
                onClick={() => setInfoOpen(true)}
                className="inline-flex items-center gap-1.5 font-bold text-slate-800"
              >
                <Star className="h-4 w-4 fill-amber-400 text-amber-400" />
                <span>{store.rating.toFixed(1)}</span>
                <span className="font-normal text-slate-500">
                  ({store.reviewCount} avaliações)
                </span>
              </button>
              <span className="text-[11px] font-semibold text-slate-500">
                {store.openingHours}
              </span>
            </div>

            <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3 text-xs">
              <div className="flex items-center gap-1.5 font-semibold text-slate-700">
                <span className="font-bold text-slate-900">Padrão</span>
                <span>•</span>
                <span>
                  {store.estimatedTimeMin}–{store.estimatedTimeMax} min
                </span>
                <span>•</span>
                <span
                  className="font-extrabold"
                  style={{
                    color: store.deliveryFeeCents === 0 ? "#15803D" : undefined,
                  }}
                >
                  {store.deliveryFeeCents === 0
                    ? "Grátis"
                    : formatBRL(store.deliveryFeeCents)}
                </span>
              </div>
              {store.acceptsPickup && (
                <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[10px] font-bold text-slate-600">
                  Retirada disponível
                </span>
              )}
            </div>
          </div>

          {coupons.length > 0 && <div className="mt-3.5">{couponsStrip}</div>}
        </header>
      )}

      {/* ==================================================================== */}
      {/* CORPO PRINCIPAL DA VITRINE                                           */}
      {/* ==================================================================== */}
      <div className="mt-5 space-y-6">
        {/* Bloco "Peça novamente" (aparece em ambos os modos se cliente já pediu) */}
        {reorderSection}

        {/* RESULTADO DE BUSCA INTERNA */}
        {query.trim().length > 0 ? (
          <section className="space-y-3 px-4 md:px-0">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-base font-extrabold text-slate-900">
                Resultados para &quot;{query.trim()}&quot; ({searchResults.length})
              </h2>
              <button
                type="button"
                onClick={clearSearch}
                className="font-display text-xs font-bold text-slate-500 hover:text-slate-900"
              >
                Limpar
              </button>
            </div>

            {searchResults.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center text-sm text-slate-500">
                Nenhum item encontrado em {store.name} para &quot;{query.trim()}&quot;.
              </div>
            ) : layoutMode === "FOOD" ? (
              <div className="divide-y divide-slate-100 rounded-2xl border border-slate-100 bg-white px-4">
                {searchResults.map((p) => (
                  <FoodMenuRow
                    key={p.id}
                    product={p}
                    store={storeRef}
                    brandColor={brandColor}
                    onOpenDetail={openProductDetail}
                  />
                ))}
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-3 md:grid-cols-4 md:gap-4">
                {searchResults.map((p) => (
                  <ProductCard
                    key={p.id}
                    product={p}
                    brandColor={brandColor}
                    store={storeRef}
                  />
                ))}
              </div>
            )}
          </section>
        ) : layoutMode === "MARKET" ? (
          /* ================================================================ */
          /* CONTEÚDO MODO MERCADO: Bolinhas + Abas + Prateleiras / Ver mais  */
          /* ================================================================ */
          <>
            {expandedShelf ? (
              /* VISÃO EXPANDIDA DE UMA CATEGORIA ("Ver mais") */
              <section className="space-y-4 px-4 md:px-0">
                <div className="flex items-center justify-between gap-2 rounded-2xl border border-slate-200 bg-white px-4 py-3 shadow-2xs">
                  <button
                    type="button"
                    onClick={closeExpandedShelf}
                    className="inline-flex items-center gap-1.5 font-display text-xs font-extrabold text-slate-700 hover:text-slate-950"
                  >
                    <ArrowLeft className="h-4 w-4" />
                    Voltar às seções
                  </button>
                  <div className="text-right">
                    <h2 className="font-display text-sm font-extrabold text-slate-900">
                      {expandedShelf.title}
                    </h2>
                    <p className="text-[11px] text-slate-500">
                      {expandedShelf.products.length} item(ns)
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3 md:grid-cols-4 md:gap-4">
                  {expandedShelf.products.map((product) => (
                    <ProductCard
                      key={product.id}
                      product={product}
                      brandColor={brandColor}
                      store={storeRef}
                    />
                  ))}
                </div>
              </section>
            ) : (
              <>
                {/* Atalhos circulares de categorias (estilo Carrefour iFood) */}
                {shelves.length > 1 && (
                  <section className="no-scrollbar flex snap-x gap-3.5 overflow-x-auto px-4 pb-1 md:px-0">
                    {shelves.map((shelf, idx) => (
                      <button
                        key={shelf.id}
                        type="button"
                        onClick={() => scrollToSection(shelf.id)}
                        className="group flex w-[76px] shrink-0 snap-start flex-col items-center gap-1.5 text-center"
                      >
                        <div
                          className={`relative flex h-16 w-16 items-center justify-center overflow-hidden rounded-full border-2 p-1.5 transition group-hover:scale-105 ${
                            activeTabId === shelf.id
                              ? "border-slate-900 shadow-xs"
                              : "border-transparent"
                          } ${CIRCLE_TINTS[idx % CIRCLE_TINTS.length]}`}
                        >
                          {shelf.previewImage ? (
                            <ProductImage
                              src={shelf.previewImage}
                              alt={shelf.title}
                              className="h-full w-full rounded-full object-contain"
                            />
                          ) : (
                            <Sparkles
                              className="h-6 w-6"
                              style={{ color: brandColor }}
                            />
                          )}
                          {shelf.isOffers && (
                            <span className="absolute -right-0.5 -top-0.5 flex h-5 w-5 items-center justify-center rounded-full bg-amber-400 text-slate-900 shadow">
                              <Percent className="h-3 w-3 stroke-[3]" />
                            </span>
                          )}
                        </div>
                        <span className="line-clamp-2 font-display text-[11px] font-bold leading-tight text-slate-700 group-hover:text-slate-950">
                          {shelf.title}
                        </span>
                      </button>
                    ))}
                  </section>
                )}

                {/* Barra horizontal fixa de abas de categoria */}
                {shelves.length > 1 && (
                  <nav className="sticky top-[60px] z-20 border-b border-slate-200/80 bg-white/95 backdrop-blur-md md:top-[64px] md:rounded-xl md:border">
                    <div className="no-scrollbar flex gap-5 overflow-x-auto px-4">
                      {shelves.map((shelf) => {
                        const active = activeTabId === shelf.id;
                        return (
                          <button
                            key={shelf.id}
                            type="button"
                            onClick={() => scrollToSection(shelf.id)}
                            className={`relative shrink-0 py-3 font-display text-xs font-extrabold transition sm:text-sm ${
                              active
                                ? "text-slate-900"
                                : "text-slate-500 hover:text-slate-800"
                            }`}
                          >
                            {shelf.title}
                            {active && (
                              <span
                                className="absolute bottom-0 left-0 right-0 h-0.5 rounded-full"
                                style={{ backgroundColor: brandColor }}
                              />
                            )}
                          </button>
                        );
                      })}
                    </div>
                  </nav>
                )}

                {/* Prateleiras horizontais por categoria + "Ver mais" */}
                {shelves.length === 0 ? (
                  <div className="mx-4 rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center text-sm text-slate-500 md:mx-0">
                    Esta loja ainda está cadastrando os produtos da vitrine.
                  </div>
                ) : (
                  <div className="space-y-7">
                    {shelves.map((shelf) => (
                      <section
                        key={shelf.id}
                        id={`shelf-${shelf.id}`}
                        className="space-y-3"
                      >
                        <div className="flex items-center justify-between px-4 md:px-0">
                          <h2 className="font-display text-base font-extrabold text-slate-900 md:text-lg">
                            {shelf.title}
                          </h2>
                          <button
                            type="button"
                            onClick={() => openExpandedShelf(shelf.id)}
                            style={{ color: brandColor }}
                            className="inline-flex items-center gap-0.5 font-display text-xs font-extrabold hover:underline"
                          >
                            Ver mais
                            <ChevronRight className="h-3.5 w-3.5" />
                          </button>
                        </div>

                        <div className="no-scrollbar flex snap-x snap-mandatory scroll-px-4 gap-3 overflow-x-auto px-4 pb-1 md:px-0">
                          {shelf.products.slice(0, 12).map((product) => (
                            <MarketShelfProductCard
                              key={`${shelf.id}-${product.id}`}
                              product={product}
                              store={storeRef}
                              brandColor={brandColor}
                              onOpenDetail={openProductDetail}
                            />
                          ))}

                          {shelf.products.length > 12 && (
                            <button
                              type="button"
                              onClick={() => openExpandedShelf(shelf.id)}
                              className="flex w-[124px] shrink-0 flex-col items-center justify-center gap-2 rounded-2xl border border-dashed border-slate-300 bg-white p-4 text-center transition hover:border-emerald-300 hover:bg-emerald-50/40"
                            >
                              <span
                                className="flex h-10 w-10 items-center justify-center rounded-full"
                                style={{
                                  backgroundColor: `${brandColor}16`,
                                  color: brandColor,
                                }}
                              >
                                <ChevronRight className="h-5 w-5" />
                              </span>
                              <span className="font-display text-xs font-extrabold text-slate-800">
                                Ver todos ({shelf.products.length})
                              </span>
                            </button>
                          )}
                        </div>
                      </section>
                    ))}
                  </div>
                )}
              </>
            )}
          </>
        ) : (
          /* ================================================================ */
          /* CONTEÚDO MODO LANCHONETE / PIZZARIA: Destaques + Cardápio Lista  */
          /* ================================================================ */
          <>
            {/* Grade visual de Destaques no topo (3 cols mobile / 4-5 desktop) */}
            {foodHighlightProducts.length > 0 && (
              <section className="space-y-3 px-4 md:px-0">
                <h2 className="font-display text-base font-extrabold text-slate-900 md:text-lg">
                  Destaques
                </h2>
                <div className="grid grid-cols-3 gap-2.5 sm:grid-cols-4 md:gap-4 lg:grid-cols-5">
                  {foodHighlightProducts.slice(0, 6).map((product, idx) => (
                    <FoodHighlightCard
                      key={product.id}
                      product={product}
                      store={storeRef}
                      brandColor={brandColor}
                      onOpenDetail={openProductDetail}
                      isMostOrdered={idx === 0}
                    />
                  ))}
                </div>
              </section>
            )}

            {/* Barra sticky de busca + abas horizontais do cardápio */}
            <div className="sticky top-[60px] z-20 space-y-2 border-y border-slate-200/80 bg-white/95 px-4 pt-2.5 backdrop-blur-md md:top-[64px] md:rounded-2xl md:border">
              <div className="relative">
                <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  ref={searchInputRef}
                  type="text"
                  inputMode="search"
                  enterKeyHint="search"
                  value={query}
                  onChange={(e) => handleSearchChange(e.target.value)}
                  placeholder={`Buscar em ${store.name}...`}
                  className="h-10 w-full rounded-full bg-[#F3F4F6] pl-10 pr-9 text-xs text-slate-900 outline-none focus:bg-white focus:ring-2 focus:ring-slate-300 sm:text-sm"
                />
                {query && (
                  <button
                    type="button"
                    onClick={clearSearch}
                    aria-label="Limpar busca"
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-full p-1 text-slate-400"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>

              {shelves.length > 0 && (
                <div className="no-scrollbar flex gap-5 overflow-x-auto">
                  {shelves.map((shelf) => {
                    const active = activeTabId === shelf.id;
                    return (
                      <button
                        key={shelf.id}
                        type="button"
                        onClick={() => scrollToSection(shelf.id)}
                        className={`relative shrink-0 pb-2.5 pt-1 font-display text-xs font-extrabold transition sm:text-sm ${
                          active
                            ? "text-slate-900"
                            : "text-slate-500 hover:text-slate-800"
                        }`}
                      >
                        {shelf.title}
                        {active && (
                          <span
                            className="absolute bottom-0 left-0 right-0 h-0.5 rounded-full"
                            style={{ backgroundColor: brandColor }}
                          />
                        )}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Cardápio em lista vertical por categoria */}
            {shelves.length === 0 ? (
              <div className="mx-4 rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center text-sm text-slate-500 md:mx-0">
                Esta loja ainda está montando o cardápio.
              </div>
            ) : (
              <div className="space-y-6 px-4 md:px-0">
                {shelves.map((shelf) => (
                  <section
                    key={shelf.id}
                    id={`shelf-${shelf.id}`}
                    className="rounded-2xl border border-slate-100 bg-white px-4 pt-4 shadow-2xs"
                  >
                    <h2 className="font-display text-base font-extrabold text-slate-900 md:text-lg">
                      {shelf.title}
                    </h2>
                    <div className="divide-y divide-slate-100">
                      {shelf.products.map((product) => (
                        <FoodMenuRow
                          key={product.id}
                          product={product}
                          store={storeRef}
                          brandColor={brandColor}
                          onOpenDetail={openProductDetail}
                        />
                      ))}
                    </div>
                  </section>
                ))}
              </div>
            )}
          </>
        )}
      </div>

      {/* Modal de detalhes do produto compartilhado */}
      {detailProduct && (
        <ProductDetailModal
          product={detailProduct}
          store={storeRef}
          open={Boolean(detailProduct)}
          onClose={closeProductDetail}
          brandColor={brandColor}
        />
      )}

      {/* Modal de informações completas da loja */}
      {storeInfoModal}
    </div>
  );
}
