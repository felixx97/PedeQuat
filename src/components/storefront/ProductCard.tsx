"use client";

/**
 * =============================================================================
 * src/components/storefront/ProductCard.tsx — Cartão de Produto + Popup Fluido
 * =============================================================================
 * - Foto nítida com selo de destaque ("Fresquinho", "-12%", "Quentinho")
 * - Botões rápidos `+` e `- qty +` com animação de "voar até a sacola"
 * - Ao tocar no produto, abre um bottom-sheet animado (`animate-sheet-up`)
 *   rolável para cima com a imagem inteira (`object-contain`, sem cortar!)
 *   e barra fixa inferior para adicionar à sacola.
 */

import React, { useRef, useState } from "react";
import Link from "next/link";
import { Leaf, Minus, Plus, Store as StoreIcon, X } from "lucide-react";
import type { Product } from "@/types/domain";
import {
  calcDiscountPercent,
  formatBRL,
  getEffectivePriceCents,
} from "@/lib/format";
import { useCart } from "@/context/CartContext";
import { ProductImage } from "@/components/ui/ProductImage";

/**
 * Dispara uma animação leve de 60fps (transform + opacity) fazendo uma miniatura
 * do produto voar da posição do card até a sacola flutuante / topo desktop.
 */
function animateFlyToCart(sourceEl: HTMLElement | null, imageUrl: string) {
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

  // Força o browser a pintar o frame inicial antes de aplicar o deslocamento final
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
  const { getQuantity, addItem, decrementItem } = useCart();
  const [openDetail, setOpenDetail] = useState(false);
  const imageWrapRef = useRef<HTMLButtonElement | null>(null);

  const qty = getQuantity(product.id);
  const effectivePrice = getEffectivePriceCents(product);
  const discount = calcDiscountPercent(
    product.priceCents,
    product.promoPriceCents
  );
  const badgeText =
    product.highlightBadge ?? (discount ? `-${discount}%` : undefined);
  const outOfStock = product.stock <= 0;

  const handleAdd = (triggerFly = true) => {
    if (outOfStock) return;
    if (triggerFly) {
      animateFlyToCart(imageWrapRef.current, product.imageUrl);
    } else {
      window.dispatchEvent(new Event("pedequat:cart-bump"));
    }
    addItem(store, {
      productId: product.id,
      name: product.name,
      unitLabel: product.unitLabel.split("•")[0].trim(),
      imageUrl: product.imageUrl,
      unitPriceCents: effectivePrice,
    });
  };

  return (
    <>
      <article className="flex flex-col justify-between overflow-hidden rounded-2xl border border-slate-100 bg-white p-2.5 shadow-[0_1px_3px_rgba(15,23,42,0.05)] transition hover:border-emerald-200 hover:shadow-sm">
        <div>
          {/* Foto clicável para abrir o popup com detalhes completos */}
          <button
            ref={imageWrapRef}
            type="button"
            onClick={() => setOpenDetail(true)}
            className="group relative block aspect-[4/3] w-full overflow-hidden rounded-xl bg-[#F9FAF8] text-left"
          >
            <ProductImage
              src={product.imageUrl}
              alt={product.name}
              className="h-full w-full object-cover transition duration-300 group-hover:scale-105"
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
            {outOfStock && (
              <div className="absolute inset-0 flex items-center justify-center bg-slate-900/50">
                <span className="rounded-full bg-white px-2.5 py-1 font-display text-xs font-bold text-slate-800">
                  Indisponível
                </span>
              </div>
            )}
          </button>

          {/* Nome e origem local */}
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

        {/* Rodapé do card: Preço legível + Controle direto (+ / -) */}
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
            </p>
          </div>

          {qty === 0 ? (
            <button
              type="button"
              disabled={outOfStock}
              onClick={() => handleAdd(true)}
              aria-label={`Adicionar ${product.name} à sacola`}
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
                aria-label={`Remover uma unidade de ${product.name}`}
                style={{ color: accent }}
                className="flex h-8 w-8 items-center justify-center rounded-full hover:bg-slate-200/60"
              >
                <Minus className="h-4 w-4 stroke-[2.5]" />
              </button>
              <span className="min-w-4 text-center font-display text-sm font-extrabold text-[#1E293B]">
                {qty}
              </span>
              <button
                type="button"
                onClick={() => handleAdd(true)}
                aria-label={`Adicionar mais uma unidade de ${product.name}`}
                style={{ backgroundColor: accent }}
                className="flex h-8 w-8 items-center justify-center rounded-full text-white hover:opacity-90 active:scale-90"
              >
                <Plus className="h-4 w-4 stroke-[2.5]" />
              </button>
            </div>
          )}
        </div>
      </article>

      {/* Popup / Bottom-Sheet Animado de Detalhe do Produto (imagem inteira sem cortes + rolagem suave) */}
      {openDetail && (
        <div
          className="animate-fade-in fixed inset-0 z-[70] flex items-end justify-center bg-slate-900/60 backdrop-blur-[2px] p-0 sm:items-center sm:p-4"
          role="dialog"
          aria-modal="true"
          onClick={() => setOpenDetail(false)}
        >
          <div
            className="animate-sheet-up flex max-h-[90dvh] w-full max-w-md flex-col overflow-hidden rounded-t-3xl bg-white shadow-2xl sm:rounded-3xl"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Alça visual + cabeçalho fixo discreto */}
            <div className="relative flex shrink-0 items-center justify-center border-b border-slate-100 bg-white px-4 py-2.5">
              <div className="h-1.5 w-11 rounded-full bg-slate-200 sm:hidden" />
              <p className="hidden font-display text-xs font-extrabold uppercase tracking-wider text-slate-400 sm:block">
                Detalhes do Produto
              </p>
              <button
                type="button"
                onClick={() => setOpenDetail(false)}
                aria-label="Fechar detalhes"
                className="absolute right-3 top-1/2 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full bg-slate-100 text-slate-700 transition hover:bg-slate-200"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Área rolável completa: imagem inteira sem cortar + informações */}
            <div className="flex-1 overflow-y-auto overscroll-contain">
              <div className="relative flex min-h-[220px] w-full items-center justify-center bg-[#F9FAF8] p-5">
                <ProductImage
                  src={product.imageUrl}
                  alt={product.name}
                  className="max-h-[42vh] w-full rounded-2xl object-contain"
                />
                {badgeText && (
                  <span
                    className={`absolute left-4 top-4 rounded-full px-3 py-1 font-display text-xs font-extrabold shadow-sm ${
                      badgeText.startsWith("-") || badgeText === "Quentinho"
                        ? "bg-[#F59E0B] text-white"
                        : "bg-[#1B6B44] text-white"
                    }`}
                  >
                    {badgeText}
                  </span>
                )}
                {product.isCommunitySeal && (
                  <span className="absolute bottom-3 left-4 inline-flex items-center gap-1.5 rounded-full bg-[#1B6B44] px-3 py-1 font-display text-xs font-bold text-white shadow">
                    <Leaf className="h-3.5 w-3.5" />
                    Produção do Bairro
                  </span>
                )}
              </div>

              <div className="space-y-3 p-5">
                <Link
                  href={`/loja/${store.slug}`}
                  onClick={() => setOpenDetail(false)}
                  className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-3 py-1 text-xs font-bold text-[#1B6B44] hover:bg-emerald-100"
                >
                  <StoreIcon className="h-3.5 w-3.5" />
                  {store.name}
                </Link>

                <div>
                  <h3 className="font-display text-xl font-extrabold leading-tight text-[#1E293B]">
                    {product.name}
                  </h3>
                  <p className="mt-1 text-sm text-slate-500">
                    {product.unitLabel}
                    {product.brandOrigin ? ` • ${product.brandOrigin}` : ""}
                  </p>
                </div>

                {product.description && (
                  <p className="rounded-2xl border border-slate-100 bg-[#F9FAF8] p-3.5 text-sm leading-relaxed text-slate-600">
                    {product.description}
                  </p>
                )}

                {product.isCommunitySeal && product.communityProducer && (
                  <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-3 text-xs text-emerald-900">
                    <strong>Origem comunitária:</strong>{" "}
                    {product.communityProducer}
                  </div>
                )}

                <p className="text-xs text-slate-400">
                  {outOfStock
                    ? "Produto temporariamente esgotado nesta loja."
                    : `${product.stock} unidade(s) disponível(is) em estoque.`}
                </p>
              </div>
            </div>

            {/* Rodapé fixo do popup: preço + botão adicionar */}
            <div className="pb-safe flex shrink-0 items-center justify-between gap-4 border-t border-slate-100 bg-white px-5 pt-3.5">
              <div>
                {product.promoPriceCents &&
                  product.promoPriceCents < product.priceCents && (
                    <p className="text-xs text-slate-400 line-through">
                      {formatBRL(product.priceCents)}
                    </p>
                  )}
                <p
                  className="font-display text-2xl font-extrabold"
                  style={{ color: accent }}
                >
                  {formatBRL(effectivePrice)}
                </p>
              </div>

              <button
                type="button"
                disabled={outOfStock}
                onClick={() => {
                  handleAdd(false);
                  setOpenDetail(false);
                }}
                style={!outOfStock ? { backgroundColor: accent } : undefined}
                className="min-h-12 flex-1 rounded-xl px-5 font-display text-sm font-extrabold text-white shadow-sm transition hover:opacity-95 active:scale-[0.98] disabled:bg-slate-200 disabled:text-slate-500"
              >
                {outOfStock
                  ? "Sem estoque"
                  : qty > 0
                  ? `Adicionar mais (${qty} na sacola)`
                  : "Adicionar à sacola"}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
