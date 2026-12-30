"use client";

/**
 * =============================================================================
 * src/components/storefront/ProductDetailModal.tsx — Popup de Produto (Portal)
 * =============================================================================
 * Componente compartilhado entre todos os estilos de card do app (Home, Busca,
 * Vitrine de Mercado e Cardápio de Lanchonete). Garante suporte completo a:
 * - Foto ampliável ao toque
 * - Seletor visual de peso para itens por Kg (250g, 500g, 750g, 1kg, +250g)
 * - Selo comunitário e estoque em tempo real
 * - Renderização via `createPortal` no `document.body` (`z-[999]`)
 */

import React, { useEffect, useState } from "react";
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

export function ProductDetailModal({
  product,
  store,
  open,
  onClose,
  brandColor,
}: {
  product: Product;
  store: { id: string; name: string; slug: string };
  open: boolean;
  onClose: () => void;
  brandColor?: string;
}) {
  const accent = brandColor || "#1B6B44";
  const { getQuantity, getWeightGrams, addItem, setWeightItem } = useCart();

  const isKg = product.unitType === "KG";
  const qty = getQuantity(product.id);
  const cartWeightGrams = getWeightGrams(product.id);
  const maxGrams = Math.min(
    50_000,
    Math.max(KG_STEP_GRAMS, product.stock * 1000)
  );

  const [imageExpanded, setImageExpanded] = useState(false);
  const [selectedGrams, setSelectedGrams] = useState(500);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    if (!open) {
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
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", onKey);
    };
  }, [open, isKg, cartWeightGrams, maxGrams, onClose]);

  if (!open || !mounted) return null;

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

  const handleConfirmModalAdd = () => {
    if (outOfStock) return;
    window.dispatchEvent(new Event("pedequat:cart-bump"));
    if (isKg) {
      setWeightItem(store, basePayload, selectedGrams);
    } else {
      addItem(store, basePayload);
    }
    onClose();
  };

  const modalDisplayPriceCents = isKg
    ? calcWeightedPriceCents(effectivePrice, selectedGrams)
    : effectivePrice;

  return createPortal(
    <div
      className="animate-fade-in fixed inset-0 z-[999] flex items-end justify-center bg-slate-900/60 p-0 backdrop-blur-[2px] sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      onClick={onClose}
    >
      <div
        className="animate-sheet-up flex max-h-[88dvh] w-full max-w-md flex-col overflow-hidden rounded-t-3xl bg-white shadow-2xl sm:rounded-3xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Cabeçalho fixo discreto */}
        <div className="relative flex shrink-0 items-center justify-center border-b border-slate-100 bg-white px-4 py-2.5">
          <div className="h-1.5 w-11 rounded-full bg-slate-200 sm:hidden" />
          <p className="hidden font-display text-xs font-extrabold uppercase tracking-wider text-slate-400 sm:block">
            Detalhes do Produto
          </p>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar detalhes"
            className="absolute right-3 top-1/2 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-full bg-slate-100 text-slate-700 transition hover:bg-slate-200"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Conteúdo rolável */}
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
                onClick={onClose}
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

            {/* Seletor de peso para produtos por Kg */}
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

                <div className="mt-2.5 grid grid-cols-3 gap-1.5">
                  {KG_QUICK_WEIGHTS.filter((g) => g <= maxGrams).map((grams) => {
                    const active = selectedGrams === grams;
                    return (
                      <button
                        key={grams}
                        type="button"
                        onClick={() => setSelectedGrams(grams)}
                        style={
                          active
                            ? { backgroundColor: accent, borderColor: accent }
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
                            calcWeightedPriceCents(effectivePrice, grams)
                          )}
                        </span>
                      </button>
                    );
                  })}
                </div>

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

        {/* Rodapé fixo */}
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
  );
}
