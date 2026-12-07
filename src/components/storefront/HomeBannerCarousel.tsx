"use client";

/**
 * =============================================================================
 * src/components/storefront/HomeBannerCarousel.tsx — Carrossel Deslizável da Home
 * =============================================================================
 * Mantém exatamente o visual compacto e proporcional do protótipo original,
 * com deslize nativo com o dedo (scroll snap horizontal, sem setas extras):
 * - Card 1: Loja principal em destaque (usando cor da marca, logo e capa)
 * - Card 2: Convite "Cadastre sua loja" do mesmo tamanho, levando a /seja-parceiro
 */

import React from "react";
import Link from "next/link";
import { ArrowRight, Clock, Flame, Sparkles } from "lucide-react";
import type { Store } from "@/types/domain";
import { formatBRL, getStoreLogoUrl } from "@/lib/format";

export function HomeBannerCarousel({
  featuredStore,
}: {
  featuredStore?: Store;
}) {
  const brandColor = featuredStore?.brandColor || "#1B6B44";
  const storeLogo = featuredStore ? getStoreLogoUrl(featuredStore) : "";

  return (
    <div className="no-scrollbar flex snap-x snap-mandatory scroll-px-4 gap-3 overflow-x-auto px-4 pb-1 md:grid md:grid-cols-2 md:overflow-visible md:px-0">
      {/* CARD 1 — Loja em Destaque (respiro alinhado com Categorias + logo ao lado do nome) */}
      {featuredStore && (
        <Link
          href={`/loja/${featuredStore.slug}`}
          className="relative flex h-[152px] w-[85%] shrink-0 snap-start flex-col justify-between overflow-hidden rounded-2xl p-4 text-white shadow-sm transition hover:scale-[1.01] md:w-auto"
          style={{
            backgroundColor: brandColor,
            backgroundImage: featuredStore.bannerUrl
              ? `linear-gradient(120deg, ${brandColor}e8 0%, ${brandColor}b8 60%, rgba(15,23,42,0.72) 100%), url(${featuredStore.bannerUrl})`
              : `linear-gradient(125deg, ${brandColor} 0%, #145335 100%)`,
            backgroundSize: "cover",
            backgroundPosition: "center",
          }}
        >
          <span className="pointer-events-none absolute -bottom-6 -right-6 h-28 w-28 rounded-full bg-white/10 blur-xl" />

          <div className="relative flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1 rounded-full bg-white/20 px-2.5 py-0.5 font-display text-[10px] font-extrabold uppercase tracking-wider">
              <Flame className="h-3 w-3 text-[#F59E0B]" />
              Ofertas do Bairro
            </span>
            <span className="inline-flex items-center gap-1 rounded-lg bg-black/25 px-2 py-0.5 text-[11px] font-semibold">
              <Clock className="h-3 w-3" />
              {featuredStore.estimatedTimeMin}–{featuredStore.estimatedTimeMax}{" "}
              min
            </span>
          </div>

          <div className="relative my-1.5 flex items-center gap-3">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={storeLogo}
              alt={featuredStore.name}
              className="h-11 w-11 shrink-0 rounded-xl border border-white/80 bg-white object-cover shadow-xs"
            />
            <div className="min-w-0">
              <h2 className="truncate font-display text-lg font-extrabold leading-tight">
                {featuredStore.name}
              </h2>
              <p className="mt-0.5 line-clamp-1 text-xs text-white/90">
                {featuredStore.featuredPromoTitle || featuredStore.shortTagline}
              </p>
            </div>
          </div>

          <div className="relative flex items-center justify-between gap-2">
            <span className="rounded-full bg-[#F59E0B] px-2.5 py-0.5 font-display text-[11px] font-extrabold text-slate-900">
              {featuredStore.featuredPromoBadge ||
                (featuredStore.deliveryFeeCents === 0
                  ? "Frete Grátis"
                  : `Entrega ${formatBRL(featuredStore.deliveryFeeCents)}`)}
            </span>
            <span className="inline-flex items-center gap-1 font-display text-xs font-bold">
              Pedir
              <ArrowRight className="h-3.5 w-3.5" />
            </span>
          </div>
        </Link>
      )}

      {/* CARD 2 — Banner "Cadastre sua loja" com exatamente a mesma altura e largura */}
      <Link
        href="/seja-parceiro"
        className="relative flex h-[152px] w-[85%] shrink-0 snap-start flex-col justify-between overflow-hidden rounded-2xl bg-gradient-to-r from-[#D97706] to-[#B45309] p-4 text-white shadow-sm transition hover:scale-[1.01] md:w-auto"
      >
        <span className="pointer-events-none absolute -bottom-6 -right-6 h-28 w-28 rounded-full bg-white/15 blur-xl" />

        <div className="relative flex items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1 rounded-full bg-white/20 px-2.5 py-0.5 font-display text-[10px] font-extrabold uppercase tracking-wider">
            <Sparkles className="h-3 w-3 text-amber-200" />
            Para Comércios Locais
          </span>
          <span className="rounded-lg bg-black/20 px-2 py-0.5 text-[11px] font-semibold">
            Sua marca aqui
          </span>
        </div>

        <div className="relative my-1.5">
          <h2 className="truncate font-display text-lg font-extrabold leading-tight">
            Cadastre sua loja
          </h2>
          <p className="mt-0.5 line-clamp-1 text-xs text-white/90">
            Coloque sua logo, cores da empresa e receba pedidos online
          </p>
        </div>

        <div className="relative flex items-center justify-between gap-2">
          <span className="rounded-full bg-white px-2.5 py-0.5 font-display text-[11px] font-extrabold text-[#B45309]">
            Sem taxas abusivas
          </span>
          <span className="inline-flex items-center gap-1 font-display text-xs font-bold">
            Solicitar
            <ArrowRight className="h-3.5 w-3.5" />
          </span>
        </div>
      </Link>
    </div>
  );
}
