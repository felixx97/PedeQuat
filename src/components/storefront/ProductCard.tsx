"use client";

/**
 * =============================================================================
 * src/components/storefront/ProductCard.tsx — Cartão de Produto em Grade (RF01)
 * =============================================================================
 * Implementa fielmente os cartões do protótipo no Figma (Figuras 3 e 4):
 * - Foto nítida com selo de destaque ("Fresquinho", "-12%", "Quentinho")
 * - Nome claro, unidade/origem local, preço antigo riscado e preço em destaque
 * - Botões rápidos `+` e `- qty +` direto na vitrine sem precisar abrir outra tela
 * - Toque na foto/título abre um modal leve com descrição completa e selo comunitário
 */

import React, { useState } from "react";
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

  const qty = getQuantity(product.id);
  const effectivePrice = getEffectivePriceCents(product);
  const discount = calcDiscountPercent(
    product.priceCents,
    product.promoPriceCents
  );
  const badgeText =
    product.highlightBadge ?? (discount ? `-${discount}%` : undefined);
  const outOfStock = product.stock <= 0;

  const handleAdd = () => {
    if (outOfStock) return;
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
      <article className="flex flex-col justify-between overflow-hidden rounded-2xl border border-slate-100 bg-white p-2.5 shadow-[0_1px_3px_rgba(15,23,42,0.05)] transition hover:border-emerald-200">
        <div>
          {/* Foto clicável para ver detalhes */}
          <button
            type="button"
            onClick={() => setOpenDetail(true)}
            className="group relative block aspect-[4/3] w-full overflow-hidden rounded-xl bg-slate-50 text-left"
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

        {/* Rodapé do card: Preço legível (RNF03) + Controle direto (+ / -) */}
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
              onClick={handleAdd}
              aria-label={`Adicionar ${product.name} à sacola`}
              style={!outOfStock ? { backgroundColor: accent } : undefined}
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-white shadow-sm transition hover:opacity-90 active:scale-95 disabled:cursor-not-allowed disabled:bg-slate-200 disabled:text-slate-400"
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
                onClick={handleAdd}
                aria-label={`Adicionar mais uma unidade de ${product.name}`}
                style={{ backgroundColor: accent }}
                className="flex h-8 w-8 items-center justify-center rounded-full text-white hover:opacity-90"
              >
                <Plus className="h-4 w-4 stroke-[2.5]" />
              </button>
            </div>
          )}
        </div>
      </article>

      {/* Modal de Detalhe do Produto */}
      {openDetail && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-slate-900/55 p-0 sm:items-center sm:p-4"
          role="dialog"
          aria-modal="true"
          onClick={() => setOpenDetail(false)}
        >
          <div
            className="w-full max-w-md overflow-hidden rounded-t-3xl bg-white shadow-2xl sm:rounded-3xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="relative aspect-[16/10] w-full bg-slate-100">
              <ProductImage
                src={product.imageUrl}
                alt={product.name}
                className="h-full w-full object-cover"
              />
              <button
                type="button"
                onClick={() => setOpenDetail(false)}
                aria-label="Fechar detalhes"
                className="absolute right-3 top-3 flex h-10 w-10 items-center justify-center rounded-full bg-white/95 text-slate-700 shadow"
              >
                <X className="h-5 w-5" />
              </button>
              {product.isCommunitySeal && (
                <span className="absolute bottom-3 left-3 inline-flex items-center gap-1.5 rounded-full bg-[#1B6B44] px-3 py-1 font-display text-xs font-bold text-white shadow">
                  <Leaf className="h-3.5 w-3.5" />
                  Colhido / Produzido no Bairro
                </span>
              )}
            </div>

            <div className="p-5">
              <Link
                href={`/loja/${store.slug}`}
                onClick={() => setOpenDetail(false)}
                className="inline-flex items-center gap-1.5 text-xs font-bold text-[#1B6B44] hover:underline"
              >
                <StoreIcon className="h-3.5 w-3.5" />
                {store.name}
              </Link>
              <h3 className="mt-1 font-display text-xl font-extrabold text-[#1E293B]">
                {product.name}
              </h3>
              <p className="text-sm text-slate-500">{product.unitLabel}</p>

              {product.description && (
                <p className="mt-3 text-sm leading-relaxed text-slate-600">
                  {product.description}
                </p>
              )}

              {product.isCommunitySeal && product.communityProducer && (
                <div className="mt-3 rounded-xl border border-emerald-200 bg-emerald-50/70 p-3 text-xs text-emerald-900">
                  <strong>Origem comunitária:</strong> {product.communityProducer}
                </div>
              )}

              <div className="mt-5 flex items-center justify-between gap-4 border-t border-slate-100 pt-4">
                <div>
                  {product.promoPriceCents &&
                    product.promoPriceCents < product.priceCents && (
                      <p className="text-xs text-slate-400 line-through">
                        {formatBRL(product.priceCents)}
                      </p>
                    )}
                  <p className="font-display text-2xl font-extrabold text-[#1B6B44]">
                    {formatBRL(effectivePrice)}
                  </p>
                </div>

                <button
                  type="button"
                  disabled={outOfStock}
                  onClick={() => {
                    handleAdd();
                    setOpenDetail(false);
                  }}
                  style={!outOfStock ? { backgroundColor: accent } : undefined}
                  className="min-h-12 flex-1 rounded-xl px-5 font-display text-sm font-bold text-white shadow-sm hover:opacity-90 disabled:bg-slate-200 disabled:text-slate-500"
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
        </div>
      )}
    </>
  );
}
