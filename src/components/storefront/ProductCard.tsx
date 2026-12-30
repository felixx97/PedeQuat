"use client";

/**
 * =============================================================================
 * src/components/storefront/ProductCard.tsx — Cartão de Produto + Fly-to-Cart
 * =============================================================================
 * Usado na Home, Busca, Categorias e grade expandida. Reutiliza o componente
 * `ProductDetailModal` para detalhes ampliados e seletor de peso (Kg).
 */

import React, { useRef, useState } from "react";
import Link from "next/link";
import { Minus, Plus, Scale, Store as StoreIcon } from "lucide-react";
import type { Product } from "@/types/domain";
import {
  KG_STEP_GRAMS,
  calcDiscountPercent,
  formatBRL,
  formatWeightGrams,
  getEffectivePriceCents,
} from "@/lib/format";
import { useCart } from "@/context/CartContext";
import { ProductImage } from "@/components/ui/ProductImage";
import { ProductDetailModal } from "@/components/storefront/ProductDetailModal";

/**
 * Dispara uma animação leve de 60fps fazendo uma miniatura do produto voar
 * da posição do card até a sacola flutuante / topo desktop.
 */
export function animateFlyToCart(
  sourceEl: HTMLElement | null,
  imageUrl: string
) {
  if (typeof window === "undefined" || !sourceEl) return;

  const srcRect = sourceEl.getBoundingClientRect();
  const isDesktop = window.innerWidth >= 768;
  const targetEl = document.querySelector<HTMLElement>(
    isDesktop ? '[data-cart-target="desktop"]' : '[data-cart-target="mobile"]'
  );

  const targetX = targetEl
    ? targetEl.getBoundingClientRect().left +
      targetEl.getBoundingClientRect().width / 2
    : isDesktop
    ? window.innerWidth - 140
    : window.innerWidth / 2;
  const targetY = targetEl
    ? targetEl.getBoundingClientRect().top +
      targetEl.getBoundingClientRect().height / 2
    : isDesktop
    ? 36
    : window.innerHeight - 96;

  const startX = srcRect.left + srcRect.width / 2 - 26;
  const startY = srcRect.top + srcRect.height / 2 - 26;

  const ghost = document.createElement("img");
  ghost.src = imageUrl || "/brand/product-fallback.svg";
  ghost.alt = "";
  ghost.setAttribute("aria-hidden", "true");
  Object.assign(ghost.style, {
    position: "fixed",
    left: `${startX}px`,
    top: `${startY}px`,
    width: "52px",
    height: "52px",
    objectFit: "cover",
    borderRadius: "14px",
    border: "2px solid #1B6B44",
    boxShadow: "0 10px 24px rgba(15,23,42,0.22)",
    background: "#FFFFFF",
    pointerEvents: "none",
    zIndex: "9999",
    transform: "translate3d(0, 0, 0) scale(1)",
    opacity: "1",
    transition:
      "transform 540ms cubic-bezier(0.22, 1, 0.36, 1), opacity 540ms ease-in",
  });

  document.body.appendChild(ghost);

  requestAnimationFrame(() => {
    requestAnimationFrame(() => {
      const dx = targetX - (startX + 26);
      const dy = targetY - (startY + 26);
      ghost.style.transform = `translate3d(${dx}px, ${dy}px, 0) scale(0.28)`;
      ghost.style.opacity = "0.15";
    });
  });

  setTimeout(() => {
    ghost.remove();
    window.dispatchEvent(new Event("pedequat:cart-bump"));
  }, 550);
}

interface ProductCardProps {
  product: Product;
  store: { id: string; name: string; slug: string };
  showStoreLink?: boolean;
  brandColor?: string;
}

export function ProductCard({
  product,
  store,
  showStoreLink = false,
  brandColor,
}: ProductCardProps) {
  const accent = brandColor || "#1B6B44";
  const { getQuantity, getWeightGrams, addItem, decrementItem } = useCart();

  const isKg = product.unitType === "KG";
  const qty = getQuantity(product.id);
  const cartWeightGrams = getWeightGrams(product.id);
  const maxGrams = Math.min(
    50_000,
    Math.max(KG_STEP_GRAMS, product.stock * 1000)
  );

  const [openDetail, setOpenDetail] = useState(false);
  const imageWrapRef = useRef<HTMLButtonElement | null>(null);

  const effectivePrice = getEffectivePriceCents(product);
  const discount = calcDiscountPercent(
    product.priceCents,
    product.promoPriceCents
  );
  const badgeText =
    product.highlightBadge ?? (discount ? `-${discount}%` : undefined);
  const outOfStock = product.stock <= 0;

  const basePayload = {
    productId: product.id,
    name: product.name,
    unitLabel: product.unitLabel.split("•")[0].trim(),
    imageUrl: product.imageUrl,
    unitPriceCents: effectivePrice,
    unitType: product.unitType,
  };

  const handleQuickAdd = (triggerFly = true) => {
    if (outOfStock) return;
    if (isKg && qty === 0) {
      setOpenDetail(true);
      return;
    }
    if (isKg && cartWeightGrams + KG_STEP_GRAMS > maxGrams) return;

    if (triggerFly) {
      animateFlyToCart(imageWrapRef.current, product.imageUrl);
    } else {
      window.dispatchEvent(new Event("pedequat:cart-bump"));
    }
    addItem(store, {
      ...basePayload,
      weightGrams: isKg ? Math.min(500, maxGrams) : undefined,
    });
  };

  return (
    <>
      <article className="flex flex-col justify-between overflow-hidden rounded-2xl border border-slate-100 bg-white p-2.5 shadow-[0_1px_3px_rgba(15,23,42,0.05)] transition hover:border-emerald-200 hover:shadow-sm">
        <div>
          <button
            ref={imageWrapRef}
            type="button"
            onClick={() => setOpenDetail(true)}
            className="group relative block aspect-[4/3] w-full overflow-hidden rounded-xl bg-[#F9FAF8] text-left"
          >
            <ProductImage
              src={product.imageUrl}
              alt={product.name}
              className="h-full w-full object-contain p-1 transition duration-300 group-hover:scale-105"
            />
            {badgeText && (
              <span
                className={`absolute left-2 top-2 rounded-full px-2 py-0.5 font-display text-[10px] font-extrabold shadow-sm ${
                  badgeText.startsWith("-") || badgeText === "Quentinho"
                    ? "bg-[#F59E0B] text-white"
                    : "bg-[#1B6B44] text-white"
                }`}
              >
                {badgeText}
              </span>
            )}
            {isKg && !outOfStock && (
              <span className="absolute bottom-1.5 right-1.5 inline-flex items-center gap-0.5 rounded-full bg-white/95 px-2 py-0.5 font-display text-[9px] font-extrabold text-[#1B6B44] shadow-2xs">
                <Scale className="h-2.5 w-2.5" />
                Por peso
              </span>
            )}
            {outOfStock && (
              <div className="absolute inset-0 flex items-center justify-center bg-slate-900/50">
                <span className="rounded-full bg-white px-2.5 py-1 font-display text-xs font-bold text-slate-800">
                  Indisponível
                </span>
              </div>
            )}
          </button>

          <button
            type="button"
            onClick={() => setOpenDetail(true)}
            className="mt-2.5 block w-full text-left"
          >
            <h3 className="line-clamp-2 font-display text-sm font-bold leading-snug text-[#1E293B]">
              {product.name}
            </h3>
            <p className="mt-0.5 line-clamp-1 text-[11px] text-slate-500">
              {product.unitLabel}
            </p>
          </button>

          {showStoreLink && (
            <Link
              href={`/loja/${store.slug}`}
              className="mt-1 inline-flex items-center gap-1 text-[11px] font-semibold text-[#1B6B44] hover:underline"
            >
              <StoreIcon className="h-3 w-3" />
              <span className="line-clamp-1">{store.name}</span>
            </Link>
          )}
        </div>

        <div className="mt-3 flex items-end justify-between gap-1">
          <div>
            {product.promoPriceCents &&
              product.promoPriceCents < product.priceCents && (
                <p className="text-[11px] text-slate-400 line-through">
                  {formatBRL(product.priceCents)}
                </p>
              )}
            <p className="font-display text-base font-extrabold text-[#1E293B]">
              {formatBRL(effectivePrice)}
              {isKg && (
                <span className="text-[11px] font-bold text-slate-500">
                  /kg
                </span>
              )}
            </p>
          </div>

          {qty === 0 ? (
            <button
              type="button"
              disabled={outOfStock}
              onClick={() => handleQuickAdd(true)}
              aria-label={
                isKg
                  ? `Escolher peso de ${product.name}`
                  : `Adicionar ${product.name} à sacola`
              }
              style={!outOfStock ? { backgroundColor: accent } : undefined}
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-white shadow-sm transition hover:opacity-90 active:scale-90 disabled:cursor-not-allowed disabled:bg-slate-200 disabled:text-slate-400"
            >
              <Plus className="h-5 w-5 stroke-[2.5]" />
            </button>
          ) : (
            <div className="flex h-10 items-center gap-1 rounded-full border border-slate-200 bg-slate-50 px-1">
              <button
                type="button"
                onClick={() => decrementItem(product.id)}
                aria-label={`Remover uma porção de ${product.name}`}
                style={{ color: accent }}
                className="flex h-8 w-8 items-center justify-center rounded-full hover:bg-slate-200/60"
              >
                <Minus className="h-4 w-4 stroke-[2.5]" />
              </button>
              <span className="min-w-4 px-0.5 text-center font-display text-xs font-extrabold text-[#1E293B]">
                {isKg ? formatWeightGrams(cartWeightGrams || 500) : qty}
              </span>
              <button
                type="button"
                onClick={() => handleQuickAdd(true)}
                aria-label={`Adicionar mais de ${product.name}`}
                style={{ backgroundColor: accent }}
                className="flex h-8 w-8 items-center justify-center rounded-full text-white hover:opacity-90 active:scale-90"
              >
                <Plus className="h-4 w-4 stroke-[2.5]" />
              </button>
            </div>
          )}
        </div>
      </article>

      <ProductDetailModal
        product={product}
        store={store}
        open={openDetail}
        onClose={() => setOpenDetail(false)}
        brandColor={brandColor}
      />
    </>
  );
}
