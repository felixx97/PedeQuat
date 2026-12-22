"use client";

/**
 * =============================================================================
 * src/components/storefront/HomeBannerCarousel.tsx — Carrossel Animado da Home
 * =============================================================================
 * Inspirado na fluidez de apps como iFood, mantendo o visual compacto (152px) e
 * o gesto nativo de deslizar com o dedo (sem setas extras):
 * - Rotação automática suave no mobile a cada 5,5s (pausa ao tocar/arrastar)
 * - Brilho sutil passando pelo banner (`animate-banner-shimmer`)
 * - Mensagens promocionais alternando dinamicamente dentro do card da loja
 *   (ex.: oferta principal, entrega/frete e horário de atendimento)
 * - Indicadores minimalistas em barra abaixo dos banners no mobile
 */

import React, { useEffect, useMemo, useRef, useState } from "react";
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
  const [tickerIdx, setTickerIdx] = useState(0);

  const brandColor = featuredStore?.brandColor || "#1B6B44";
  const storeLogo = featuredStore ? getStoreLogoUrl(featuredStore) : "";
  const totalSlides = featuredStore ? 2 : 1;

  // Frases que alternam suavemente dentro do banner da loja (estilo iFood)
  const storeHighlights = useMemo(() => {
    if (!featuredStore) return [];
    const items = [
      featuredStore.featuredPromoTitle || featuredStore.shortTagline,
      featuredStore.deliveryScheduleNote ||
        `Atendimento ${featuredStore.openingHours} • Peça direto pelo celular`,
      featuredStore.deliveryFeeCents === 0
        ? "Frete Grátis para a vizinhança • Separação rápida no balcão"
        : `Entrega rápida (${featuredStore.estimatedTimeMin}–${featuredStore.estimatedTimeMax} min) • ${formatBRL(
            featuredStore.deliveryFeeCents
          )}`,
    ].filter(Boolean);
    return Array.from(new Set(items));
  }, [featuredStore]);

  // Alterna a frase promocional interna a cada 3,5 segundos
  useEffect(() => {
    if (storeHighlights.length <= 1) return;
    const id = setInterval(() => {
      setTickerIdx((prev) => (prev + 1) % storeHighlights.length);
    }, 3500);
    return () => clearInterval(id);
  }, [storeHighlights.length]);

  // Auto-rotação suave dos banners no mobile a cada 5,5 segundos (pausa se o usuário interagir)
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
        {/* CARD 1 — Loja em Destaque com brilho animado e frases rotativas */}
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
            {/* Feixe de brilho diagonal sutil estilo iFood */}
            <span
              aria-hidden="true"
              className="animate-banner-shimmer pointer-events-none absolute inset-y-0 left-0 w-24 bg-gradient-to-r from-transparent via-white/15 to-transparent"
            />
            <span className="pointer-events-none absolute -bottom-6 -right-6 h-28 w-28 rounded-full bg-white/10 blur-xl" />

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
                className="h-12 w-12 shrink-0 rounded-xl border border-white/80 bg-white object-cover shadow-sm transition-transform duration-300 group-hover:scale-105"
              />
              <div className="min-w-0 flex-1">
                <h2 className="truncate font-display text-lg font-extrabold leading-tight">
                  {featuredStore.name}
                </h2>
                <p
                  key={tickerIdx}
                  className="animate-banner-text mt-0.5 line-clamp-1 text-xs text-white/95"
                >
                  {storeHighlights[tickerIdx] ?? featuredStore.shortTagline}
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
              <span className="inline-flex items-center gap-1 font-display text-xs font-bold transition-transform group-hover:translate-x-0.5">
                Pedir agora
                <ArrowRight className="h-3.5 w-3.5" />
              </span>
            </div>
          </Link>
        )}

        {/* CARD 2 — Banner "Cadastre sua loja" com a mesma altura e brilho animado */}
        <Link
          href="/seja-parceiro"
          className="group relative flex h-[152px] w-[86%] shrink-0 snap-start flex-col justify-between overflow-hidden rounded-2xl bg-gradient-to-r from-[#D97706] to-[#B45309] p-4 text-white shadow-sm transition hover:scale-[1.01] md:w-auto"
        >
          <span
            aria-hidden="true"
            className="animate-banner-shimmer pointer-events-none absolute inset-y-0 left-0 w-24 bg-gradient-to-r from-transparent via-white/15 to-transparent"
            style={{ animationDelay: "1.4s" }}
          />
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
            <p className="mt-0.5 line-clamp-1 text-xs text-white/95">
              Coloque sua logo, cores da empresa e receba pedidos online
            </p>
          </div>

          <div className="relative flex items-center justify-between gap-2">
            <span className="rounded-full bg-white px-2.5 py-0.5 font-display text-[11px] font-extrabold text-[#B45309]">
              Sem taxas abusivas
            </span>
            <span className="inline-flex items-center gap-1 font-display text-xs font-bold transition-transform group-hover:translate-x-0.5">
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
