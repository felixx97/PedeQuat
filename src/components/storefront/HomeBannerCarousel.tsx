"use client";

/**
 * =============================================================================
 * src/components/storefront/HomeBannerCarousel.tsx — Carrossel da Home
 * =============================================================================
 * Visual limpo, estável e proporcional (152px de altura):
 * - Deslize nativo com o dedo (scroll snap horizontal) + rotação automática
 *   suave entre os banners no mobile (pausa automaticamente ao tocar/arrastar).
 * - Conteúdo fixo e legível dentro de cada card (sem elementos piscando).
 * - Indicadores discretos em barra abaixo dos banners no mobile.
 */

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { ArrowRight, Clock, Flame, Sparkles } from "lucide-react";
import type { Store } from "@/types/domain";
import { formatBRL, getStoreLogoUrl } from "@/lib/format";

export function HomeBannerCarousel({
  featuredStore,
}: {
  featuredStore?: Store;
}) {
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const pausedUntilRef = useRef(0);
  const [activeSlide, setActiveSlide] = useState(0);

  const brandColor = featuredStore?.brandColor || "#1B6B44";
  const storeLogo = featuredStore ? getStoreLogoUrl(featuredStore) : "";
  const totalSlides = featuredStore ? 2 : 1;

  // Auto-rotação suave dos banners no mobile a cada 5,5s (pausa se o usuário interagir)
  useEffect(() => {
    if (totalSlides <= 1) return;
    const id = setInterval(() => {
      if (Date.now() < pausedUntilRef.current) return;
      const el = scrollRef.current;
      if (!el || window.innerWidth >= 768) return;

      const next = (activeSlide + 1) % totalSlides;
      const targetLeft = next === 0 ? 0 : el.scrollWidth - el.clientWidth;
      el.scrollTo({ left: targetLeft, behavior: "smooth" });
      setActiveSlide(next);
    }, 5500);
    return () => clearInterval(id);
  }, [activeSlide, totalSlides]);

  const handleManualScroll = () => {
    const el = scrollRef.current;
    if (!el || totalSlides <= 1) return;
    const mid = (el.scrollWidth - el.clientWidth) / 2;
    setActiveSlide(el.scrollLeft > mid ? 1 : 0);
  };

  const pauseAutoRotate = () => {
    pausedUntilRef.current = Date.now() + 9000;
  };

  return (
    <div className="space-y-2">
      <div
        ref={scrollRef}
        onScroll={handleManualScroll}
        onTouchStart={pauseAutoRotate}
        onPointerDown={pauseAutoRotate}
        className="no-scrollbar flex snap-x snap-mandatory scroll-px-4 gap-3 overflow-x-auto px-4 pb-1 md:grid md:grid-cols-2 md:overflow-visible md:px-0"
      >
        {/* CARD 1 — Loja em Destaque (conteúdo limpo e estável) */}
        {featuredStore && (
          <Link
            href={`/loja/${featuredStore.slug}`}
            className="group relative flex h-[152px] w-[86%] shrink-0 snap-start flex-col justify-between overflow-hidden rounded-2xl p-4 text-white shadow-sm transition hover:scale-[1.01] md:w-auto"
            style={{
              backgroundColor: brandColor,
              backgroundImage: featuredStore.bannerUrl
                ? `linear-gradient(120deg, ${brandColor}e8 0%, ${brandColor}b8 60%, rgba(15,23,42,0.72) 100%), url(${featuredStore.bannerUrl})`
                : `linear-gradient(125deg, ${brandColor} 0%, #145335 100%)`,
              backgroundSize: "cover",
              backgroundPosition: "center",
            }}
          >
            <div className="relative flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1 rounded-full bg-white/20 px-2.5 py-0.5 font-display text-[10px] font-extrabold uppercase tracking-wider backdrop-blur-xs">
                <Flame className="h-3 w-3 text-[#F59E0B]" />
                Ofertas do Bairro
              </span>
              <span className="inline-flex items-center gap-1 rounded-lg bg-black/25 px-2 py-0.5 text-[11px] font-semibold backdrop-blur-xs">
                <Clock className="h-3 w-3" />
                {featuredStore.estimatedTimeMin}–
                {featuredStore.estimatedTimeMax} min
              </span>
            </div>

            <div className="relative my-1.5 flex items-center gap-3">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={storeLogo}
                alt={featuredStore.name}
                className="h-12 w-12 shrink-0 rounded-xl border border-white/80 bg-white object-cover shadow-sm"
              />
              <div className="min-w-0 flex-1">
                <h2 className="truncate font-display text-lg font-extrabold leading-tight">
                  {featuredStore.name}
                </h2>
                <p className="mt-0.5 line-clamp-1 text-xs text-white/95">
                  {featuredStore.featuredPromoTitle || featuredStore.shortTagline}
                </p>
              </div>
            </div>

            <div className="relative flex items-center justify-between gap-2">
              <span className="rounded-full bg-[#F59E0B] px-2.5 py-0.5 font-display text-[11px] font-extrabold text-slate-900 shadow-2xs">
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

        {/* CARD 2 — Banner "Cadastre sua loja" */}
        <Link
          href="/seja-parceiro"
          className="group relative flex h-[152px] w-[86%] shrink-0 snap-start flex-col justify-between overflow-hidden rounded-2xl bg-gradient-to-r from-[#D97706] to-[#B45309] p-4 text-white shadow-sm transition hover:scale-[1.01] md:w-auto"
        >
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
            <p className="mt-0.5 line-clamp-1 text-xs text-white/95">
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

      {/* Indicadores discretos de progresso no mobile */}
      {totalSlides > 1 && (
        <div
          aria-hidden="true"
          className="flex items-center justify-center gap-1.5 md:hidden"
        >
          {Array.from({ length: totalSlides }).map((_, idx) => (
            <span
              key={idx}
              className={`h-1.5 rounded-full transition-all duration-300 ${
                activeSlide === idx
                  ? "w-6 bg-[#1B6B44]"
                  : "w-1.5 bg-slate-300"
              }`}
            />
          ))}
        </div>
      )}
    </div>
  );
}
