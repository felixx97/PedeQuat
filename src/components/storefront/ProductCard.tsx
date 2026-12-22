"use client";

/**
 * =============================================================================
 * src/components/storefront/ProductCard.tsx — Cartão de Produto + Popup Portal
 * =============================================================================
 * - Suporte completo a produtos por Unidade/Pacote E produtos por Peso (Kg):
 *   nos itens `KG`, exibe preço por quilo (`/kg`) e um seletor visual de peso
 *   (250g, 500g, 750g, 1kg, 1,5kg, 2kg e botão +250g ilimitado) com cálculo
 *   imediato do valor exato.
 * - Animação de "voar até a sacola" ao adicionar.
 * - Popup montado via `createPortal` direto no `document.body` (`z-[999]`),
 *   com imagem inteira ampliável ao toque e barra fixa de ação embaixo.
 */

import React, { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import {
  Leaf,
  Maximize2,
  Minimize2,
  Minus,
  Plus,
  Scale,
  Store as StoreIcon,
  X,
} from "lucide-react";
import type { Product } from "@/types/domain";
import {
  KG_QUICK_WEIGHTS,
  KG_STEP_GRAMS,
  calcDiscountPercent,
  calcWeightedPriceCents,
  formatBRL,
  formatWeightGrams,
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
  const {
    getQuantity,
    getWeightGrams,
    addItem,
    setWeightItem,
    decrementItem,
  } = useCart();

  const isKg = product.unitType === "KG";
  const qty = getQuantity(product.id);
  const cartWeightGrams = getWeightGrams(product.id);
  const maxGrams = Math.min(50_000, Math.max(KG_STEP_GRAMS, product.stock * 1000));

  const [openDetail, setOpenDetail] = useState(false);
  const [imageExpanded, setImageExpanded] = useState(false);
  const [selectedGrams, setSelectedGrams] = useState(500);
  const [mounted, setMounted] = useState(false);
  const imageWrapRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    setMounted(true);
  }, []);

  // Sincroniza o seletor de peso com o que já estiver na sacola ao abrir o modal
  useEffect(() => {
    if (!openDetail) {
      setImageExpanded(false);
      return;
    }
    if (isKg) {
      setSelectedGrams(
        cartWeightGrams >= KG_STEP_GRAMS
          ? cartWeightGrams
          : Math.min(500, maxGrams)
      );
    }
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpenDetail(false);
    };
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", onKey);
    };
  }, [openDetail, isKg, cartWeightGrams, maxGrams]);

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
    // Em produtos por peso (Kg) ainda fora da sacola, abre o seletor visual de peso!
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

  const handleConfirmModalAdd = () => {
    if (outOfStock) return;
    window.dispatchEvent(new Event("pedequat:cart-bump"));
    if (isKg) {
      setWeightItem(store, basePayload, selectedGrams);
    } else {
      addItem(store, basePayload);
    }
    setOpenDetail(false);
  };

  const modalDisplayPriceCents = isKg
    ? calcWeightedPriceCents(effectivePrice, selectedGrams)
    : effectivePrice;

  // Modal renderizado via Portal no `document.body` para ficar SEMPRE acima do dock e header
  const detailModal =
    openDetail && mounted
      ? createPortal(
          <div
            className="animate-fade-in fixed inset-0 z-[999] flex items-end justify-center bg-slate-900/60 backdrop-blur-[2px] p-0 sm:items-center sm:p-4"
            role="dialog"
            aria-modal="true"
            onClick={() => setOpenDetail(false)}
          >
            <div
              className="animate-sheet-up flex max-h-[88dvh] w-full max-w-md flex-col overflow-hidden rounded-t-3xl bg-white shadow-2xl sm:rounded-3xl"
              onClick={(e) => e.stopPropagation()}
            >
              {/* Cabeçalho fixo discreto com alça visual e botão X */}
              <div className="relative flex shrink-0 items-center justify-center border-b border-slate-100 bg-white px-4 py-2.5">
                <div className="h-1.5 w-11 rounded-full bg-slate-200 sm:hidden" />
                <p className="hidden font-display text-xs font-extrabold uppercase tracking-wider text-slate-400 sm:block">
                  Detalhes do Produto
                </p>
                <button
                  type="button"
                  onClick={() => setOpenDetail(false)}
                  aria-label="Fechar detalhes"
                  className="absolute right-3 top-1/2 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-full bg-slate-100 text-slate-700 transition hover:bg-slate-200"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              {/* Conteúdo rolável: imagem equilibrada (toque para expandir!) + todos os detalhes visíveis */}
              <div className="flex-1 overflow-y-auto overscroll-contain">
                <button
                  type="button"
                  onClick={() => setImageExpanded((v) => !v)}
                  className={`group relative flex w-full items-center justify-center bg-[#F9FAF8] px-5 transition-all duration-300 ${
                    imageExpanded ? "h-[54vh] py-4" : "h-44 py-3 sm:h-52"
                  }`}
                >
                  <ProductImage
                    src={product.imageUrl}
                    alt={product.name}
                    className="h-full w-full rounded-xl object-contain transition-transform duration-300"
                  />
                  {badgeText && (
                    <span
                      className={`absolute left-3.5 top-3 rounded-full px-2.5 py-0.5 font-display text-[11px] font-extrabold shadow-sm ${
                        badgeText.startsWith("-") || badgeText === "Quentinho"
                          ? "bg-[#F59E0B] text-white"
                          : "bg-[#1B6B44] text-white"
                      }`}
                    >
                      {badgeText}
                    </span>
                  )}
                  <span className="absolute bottom-2.5 right-3 inline-flex items-center gap-1 rounded-full bg-white/90 px-2.5 py-1 text-[10px] font-bold text-slate-600 shadow-xs">
                    {imageExpanded ? (
                      <>
                        <Minimize2 className="h-3 w-3" />
                        Reduzir
                      </>
                    ) : (
                      <>
                        <Maximize2 className="h-3 w-3" />
                        Ampliar foto
                      </>
                    )}
                  </span>
                  {product.isCommunitySeal && (
                    <span className="absolute bottom-2.5 left-3.5 inline-flex items-center gap-1 rounded-full bg-[#1B6B44] px-2.5 py-0.5 font-display text-[10px] font-bold text-white shadow">
                      <Leaf className="h-3 w-3" />
                      Produção do Bairro
                    </span>
                  )}
                </button>

                <div className="space-y-3 px-5 py-4">
                  <div className="flex flex-wrap items-center gap-2">
                    <Link
                      href={`/loja/${store.slug}`}
                      onClick={() => setOpenDetail(false)}
                      className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-3 py-1 text-xs font-bold text-[#1B6B44] hover:bg-emerald-100"
                    >
                      <StoreIcon className="h-3.5 w-3.5" />
                      {store.name}
                    </Link>
                    {isKg && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2.5 py-1 text-[11px] font-extrabold text-amber-800">
                        <Scale className="h-3 w-3" />
                        {formatBRL(effectivePrice)}/kg
                      </span>
                    )}
                  </div>

                  <div>
                    <h3 className="font-display text-lg font-extrabold leading-snug text-[#1E293B]">
                      {product.name}
                    </h3>
                    <p className="mt-0.5 text-xs font-semibold text-slate-500">
                      {product.unitLabel}
                      {product.brandOrigin ? ` • ${product.brandOrigin}` : ""}
                    </p>
                  </div>

                  {/* SELETOR INTERATIVO DE PESO (somente para produtos vendidos por Kg) */}
                  {isKg && !outOfStock && (
                    <div className="rounded-2xl border border-emerald-200 bg-emerald-50/50 p-3.5">
                      <div className="flex items-center justify-between gap-2">
                        <p className="flex items-center gap-1.5 font-display text-xs font-extrabold text-[#1E293B]">
                          <Scale className="h-3.5 w-3.5 text-[#1B6B44]" />
                          Escolha o peso desejado
                        </p>
                        <span className="font-mono text-xs font-extrabold text-[#1B6B44]">
                          {formatWeightGrams(selectedGrams)}
                        </span>
                      </div>

                      {/* Atalhos rápidos: 250g, 500g, 750g, 1kg, 1,5kg, 2kg */}
                      <div className="mt-2.5 grid grid-cols-3 gap-1.5">
                        {KG_QUICK_WEIGHTS.filter((g) => g <= maxGrams).map(
                          (grams) => {
                            const active = selectedGrams === grams;
                            return (
                              <button
                                key={grams}
                                type="button"
                                onClick={() => setSelectedGrams(grams)}
                                style={
                                  active
                                    ? {
                                        backgroundColor: accent,
                                        borderColor: accent,
                                      }
                                    : undefined
                                }
                                className={`flex flex-col items-center rounded-xl border px-2 py-1.5 text-center transition ${
                                  active
                                    ? "text-white shadow-xs"
                                    : "border-slate-200 bg-white text-[#1E293B] hover:border-emerald-300"
                                }`}
                              >
                                <span className="font-display text-xs font-extrabold">
                                  {formatWeightGrams(grams)}
                                </span>
                                <span
                                  className={`font-mono text-[10px] font-bold ${
                                    active ? "text-white/90" : "text-slate-500"
                                  }`}
                                >
                                  {formatBRL(
                                    calcWeightedPriceCents(
                                      effectivePrice,
                                      grams
                                    )
                                  )}
                                </span>
                              </button>
                            );
                          }
                        )}
                      </div>

                      {/* Controle fino (-250g / +250g) para pedir 2,5kg, 3kg, 5kg ou mais */}
                      <div className="mt-2.5 flex items-center justify-between rounded-xl border border-slate-200 bg-white px-2.5 py-1.5">
                        <span className="text-[11px] font-bold text-slate-600">
                          Outro peso (de 250g em 250g):
                        </span>
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            disabled={selectedGrams <= KG_STEP_GRAMS}
                            onClick={() =>
                              setSelectedGrams((g) =>
                                Math.max(KG_STEP_GRAMS, g - KG_STEP_GRAMS)
                              )
                            }
                            className="flex h-7 w-7 items-center justify-center rounded-lg border border-slate-200 bg-slate-50 text-slate-700 disabled:opacity-40"
                          >
                            <Minus className="h-3.5 w-3.5" />
                          </button>
                          <span className="min-w-12 text-center font-mono text-xs font-extrabold text-[#1E293B]">
                            {formatWeightGrams(selectedGrams)}
                          </span>
                          <button
                            type="button"
                            disabled={selectedGrams + KG_STEP_GRAMS > maxGrams}
                            onClick={() =>
                              setSelectedGrams((g) =>
                                Math.min(maxGrams, g + KG_STEP_GRAMS)
                              )
                            }
                            style={{ backgroundColor: accent }}
                            className="flex h-7 w-7 items-center justify-center rounded-lg text-white disabled:opacity-40"
                          >
                            <Plus className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>
                    </div>
                  )}

                  {product.description && (
                    <p className="rounded-xl border border-slate-100 bg-[#F9FAF8] p-3 text-xs leading-relaxed text-slate-600">
                      {product.description}
                    </p>
                  )}

                  {product.isCommunitySeal && product.communityProducer && (
                    <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-2.5 text-xs text-emerald-900">
                      <strong>Origem comunitária:</strong>{" "}
                      {product.communityProducer}
                    </div>
                  )}

                  <p className="text-[11px] font-medium text-slate-400">
                    {outOfStock
                      ? "Produto temporariamente esgotado nesta loja."
                      : isKg
                      ? `${product.stock} kg disponíveis em estoque.`
                      : `${product.stock} unidade(s) disponível(is) em estoque.`}
                  </p>
                </div>
              </div>

              {/* Rodapé fixo do popup: sempre 100% visível acima da área segura */}
              <div className="pb-safe flex shrink-0 items-center justify-between gap-4 border-t border-slate-100 bg-white px-5 pt-3">
                <div>
                  {isKg ? (
                    <p className="text-[11px] font-bold text-slate-500">
                      Total ({formatWeightGrams(selectedGrams)})
                    </p>
                  ) : (
                    product.promoPriceCents &&
                    product.promoPriceCents < product.priceCents && (
                      <p className="text-xs text-slate-400 line-through">
                        {formatBRL(product.priceCents)}
                      </p>
                    )
                  )}
                  <p
                    className="font-display text-2xl font-extrabold"
                    style={{ color: accent }}
                  >
                    {formatBRL(modalDisplayPriceCents)}
                  </p>
                </div>

                <button
                  type="button"
                  disabled={outOfStock}
                  onClick={handleConfirmModalAdd}
                  style={!outOfStock ? { backgroundColor: accent } : undefined}
                  className="min-h-12 flex-1 rounded-xl px-5 font-display text-sm font-extrabold text-white shadow-sm transition hover:opacity-95 active:scale-[0.98] disabled:bg-slate-200 disabled:text-slate-500"
                >
                  {outOfStock
                    ? "Sem estoque"
                    : isKg
                    ? qty > 0
                      ? `Atualizar (${formatWeightGrams(selectedGrams)})`
                      : `Adicionar ${formatWeightGrams(selectedGrams)}`
                    : qty > 0
                    ? `Adicionar mais (${qty} na sacola)`
                    : "Adicionar à sacola"}
                </button>
              </div>
            </div>
          </div>,
          document.body
        )
      : null;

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

      {detailModal}
    </>
  );
}
