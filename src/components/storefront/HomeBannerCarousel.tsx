"use client";

/**
 * =============================================================================
 * src/components/storefront/HomeBannerCarousel.tsx — Carrossel Animado da Home
 * =============================================================================
 * Anima os próprios elementos, selos e frases promocionais dentro do banner
 * (estilo iFood, sem efeito artificial de luz passando), mantendo:
 * - Altura compacta (152px) e alinhamento perfeito com as Categorias abaixo
 * - Deslize nativo com o dedo + rotação automática suave no mobile
 * - Cenas internas animadas no banner da loja (selo superior, subtítulo e
 *   etiqueta inferior alternando com transição suave a cada 3,8s)
 */

import React, { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { ArrowRight, Clock, Flame, Sparkles, Tag, Truck } from "lucide-react";
import type { Store } from "@/types/domain";
import { formatBRL, getStoreLogoUrl } from "@/lib/format";

interface BannerScene {
  topTag: string;
  topIcon: "flame" | "truck" | "tag";
  headline: string;
  subtitle: string;
  bottomBadge: string;
  ctaLabel: string;
}

export function HomeBannerCarousel({
  featuredStore,
}: {
  featuredStore?: Store;
}) {
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const pausedUntilRef = useRef(0);

  const [activeSlide, setActiveSlide] = useState(0);
  const [sceneIdx, setSceneIdx] = useState(0);

  const brandColor = featuredStore?.brandColor || "#1B6B44";
  const storeLogo = featuredStore ? getStoreLogoUrl(featuredStore) : "";
  const totalSlides = featuredStore ? 2 : 1;

  // Cenas promocionais que alternam elementos e palavras dentro do banner da loja
  const storeScenes = useMemo<BannerScene[]>(() => {
    if (!featuredStore) return [];
    const freeDelivery = featuredStore.deliveryFeeCents === 0;
    return [
      {
        topTag: "Ofertas do Bairro",
        topIcon: "flame",
        headline: featuredStore.name,
        subtitle: featuredStore.featuredPromoTitle || featuredStore.shortTagline,
        bottomBadge:
          featuredStore.featuredPromoBadge ||
          (freeDelivery
            ? "Frete Grátis"
            : `Entrega ${formatBRL(featuredStore.deliveryFeeCents)}`),
        ctaLabel: "Pedir agora",
      },
      {
        topTag: "Entrega Rápida",
        topIcon: "truck",
        headline: featuredStore.name,
        subtitle:
          featuredStore.deliveryScheduleNote ||
          `Atendimento ${featuredStore.openingHours} • Separação no balcão`,
        bottomBadge: freeDelivery
          ? "Entrega Grátis na Vila"
          : `${featuredStore.estimatedTimeMin}–${featuredStore.estimatedTimeMax} min`,
        ctaLabel: "Ver ofertas",
      },
      {
        topTag: "Pix, Cartão ou Dinheiro",
        topIcon: "tag",
        headline: featuredStore.name,
        subtitle:
          "Compre direto pelo celular com QR Code Pix e acompanhe ao vivo",
        bottomBadge: "Peça sem baixar app",
        ctaLabel: "Abrir loja",
      },
    ];
  }, [featuredStore]);

  // Alterna a cena (selo + texto + etiqueta) dentro do banner a cada 3,8s
  useEffect(() => {
    if (storeScenes.length <= 1) return;
    const id = setInterval(() => {
      setSceneIdx((prev) => (prev + 1) % storeScenes.length);
    }, 3800);
    return () => clearInterval(id);
  }, [storeScenes.length]);

  // Auto-rotação suave dos banners no mobile a cada 6,5 segundos (pausa se tocar/arrastar)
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
    }, 6500);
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

  const currentScene = storeScenes[sceneIdx] ?? storeScenes[0];

  const renderTopIcon = (kind: BannerScene["topIcon"]) => {
    if (kind === "truck") return <Truck className="h-3 w-3 text-[#F59E0B]" />;
    if (kind === "tag") return <Tag className="h-3 w-3 text-[#F59E0B]" />;
    return <Flame className="h-3 w-3 text-[#F59E0B]" />;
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
        {/* CARD 1 — Loja em Destaque com animação real de selos e textos internos */}
        {featuredStore && currentScene && (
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
              <span
                key={`tag-${sceneIdx}`}
                className="animate-banner-pill inline-flex items-center gap-1 rounded-full bg-white/20 px-2.5 py-0.5 font-display text-[10px] font-extrabold uppercase tracking-wider backdrop-blur-xs"
              >
                {renderTopIcon(currentScene.topIcon)}
                {currentScene.topTag}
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
                  {currentScene.headline}
                </h2>
                <p
                  key={`sub-${sceneIdx}`}
                  className="animate-banner-text mt-0.5 line-clamp-1 text-xs text-white/95"
                >
                  {currentScene.subtitle}
                </p>
              </div>
            </div>

            <div className="relative flex items-center justify-between gap-2">
              <span
                key={`badge-${sceneIdx}`}
                className="animate-banner-pill rounded-full bg-[#F59E0B] px-2.5 py-0.5 font-display text-[11px] font-extrabold text-slate-900 shadow-2xs"
              >
                {currentScene.bottomBadge}
              </span>
              <span
                key={`cta-${sceneIdx}`}
                className="animate-banner-text inline-flex items-center gap-1 font-display text-xs font-bold transition-transform group-hover:translate-x-0.5"
              >
                {currentScene.ctaLabel}
                <ArrowRight className="h-3.5 w-3.5" />
              </span>
            </div>
          </Link>
        )}

        {/* CARD 2 — Banner "Cadastre sua loja" com a mesma altura limpa */}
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
