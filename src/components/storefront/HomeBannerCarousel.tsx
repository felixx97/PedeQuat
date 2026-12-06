"use client";

/**
 * =============================================================================
 * src/components/storefront/HomeBannerCarousel.tsx — Banners Interativos da Home
 * =============================================================================
 * Exibe na tela inicial:
 * 1. Banner interativo da loja principal em destaque (usando logo, capa e cor
 *    da marca configurados pelo lojista em /lojista/configuracoes).
 * 2. Banner interativo de convite ("Cadastre sua loja no PedeQuat") levando
 *    para /seja-parceiro.
 */

import React, { useEffect, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  Clock,
  Flame,
  Sparkles,
  Store as StoreIcon,
} from "lucide-react";
import type { Store } from "@/types/domain";
import { formatBRL } from "@/lib/format";

export function HomeBannerCarousel({
  featuredStore,
}: {
  featuredStore?: Store;
}) {
  const [activeIndex, setActiveIndex] = useState(0);
  const [paused, setPaused] = useState(false);

  const totalSlides = featuredStore ? 2 : 1;

  useEffect(() => {
    if (paused || totalSlides <= 1) return;
    const timer = setInterval(() => {
      setActiveIndex((prev) => (prev + 1) % totalSlides);
    }, 6500);
    return () => clearInterval(timer);
  }, [paused, totalSlides]);

  const brandColor = featuredStore?.brandColor || "#1B6B44";

  return (
    <div
      className="space-y-3"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onTouchStart={() => setPaused(true)}
    >
      <div className="relative overflow-hidden rounded-3xl px-4 md:px-0">
        <div
          className="flex transition-transform duration-500 ease-out"
          style={{ transform: `translateX(-${activeIndex * 100}%)` }}
        >
          {/* SLIDE 1 — Loja em Destaque com Logo, Capa e Cor Dinâmica */}
          {featuredStore && (
            <div className="w-full shrink-0">
              <Link
                href={`/loja/${featuredStore.slug}`}
                className="group relative flex min-h-[178px] flex-col justify-between overflow-hidden rounded-3xl p-5 text-white shadow-md transition hover:shadow-lg md:min-h-[205px] md:p-6"
                style={{
                  backgroundColor: brandColor,
                  backgroundImage: featuredStore.bannerUrl
                    ? `linear-gradient(115deg, ${brandColor}eb 0%, ${brandColor}bb 55%, rgba(15,23,42,0.72) 100%), url(${featuredStore.bannerUrl})`
                    : `linear-gradient(125deg, ${brandColor} 0%, #0F172A 120%)`,
                  backgroundSize: "cover",
                  backgroundPosition: "center",
                }}
              >
                <span className="pointer-events-none absolute -bottom-10 -right-10 h-40 w-40 rounded-full bg-white/15 blur-2xl transition duration-500 group-hover:scale-125" />

                <div className="relative flex flex-wrap items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1 rounded-full bg-white/20 px-3 py-1 font-display text-[11px] font-extrabold uppercase tracking-wider backdrop-blur-xs">
                    <Flame className="h-3.5 w-3.5 text-[#F59E0B]" />
                    Ofertas do Bairro
                  </span>
                  <span className="inline-flex items-center gap-1 rounded-full bg-black/30 px-2.5 py-1 text-[11px] font-bold backdrop-blur-xs">
                    <Clock className="h-3 w-3" />
                    {featuredStore.estimatedTimeMin}–
                    {featuredStore.estimatedTimeMax} min
                  </span>
                </div>

                <div className="relative my-3 flex items-center gap-3.5">
                  {featuredStore.logoUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={featuredStore.logoUrl}
                      alt={featuredStore.name}
                      className="h-14 w-14 shrink-0 rounded-2xl border-2 border-white/90 bg-white object-cover shadow-md md:h-16 md:w-16"
                    />
                  ) : (
                    <span
                      className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl border-2 border-white/80 bg-white font-display text-lg font-extrabold shadow-md md:h-16 md:w-16"
                      style={{ color: brandColor }}
                    >
                      {featuredStore.name.slice(0, 2).toUpperCase()}
                    </span>
                  )}
                  <div className="min-w-0">
                    <h2 className="truncate font-display text-xl font-extrabold leading-tight md:text-2xl">
                      {featuredStore.name}
                    </h2>
                    <p className="mt-0.5 line-clamp-1 text-xs text-white/90 md:text-sm">
                      {featuredStore.featuredPromoTitle ||
                        featuredStore.shortTagline}
                    </p>
                    <p className="mt-1 line-clamp-1 text-[11px] font-semibold text-white/80">
                      {featuredStore.deliveryScheduleNote ||
                        "Peça 24h • Entregas em horário comercial"}
                    </p>
                  </div>
                </div>

                <div className="relative flex items-center justify-between gap-2">
                  <span className="rounded-full bg-[#F59E0B] px-3 py-1 font-display text-xs font-extrabold text-slate-900 shadow-xs">
                    {featuredStore.featuredPromoBadge ||
                      (featuredStore.deliveryFeeCents === 0
                        ? "Frete Grátis"
                        : `Entrega ${formatBRL(featuredStore.deliveryFeeCents)}`)}
                  </span>
                  <span className="inline-flex items-center gap-1.5 rounded-xl bg-white/20 px-3.5 py-1.5 font-display text-xs font-extrabold backdrop-blur-xs transition group-hover:bg-white group-hover:text-slate-900">
                    Abrir loja
                    <ArrowRight className="h-3.5 w-3.5" />
                  </span>
                </div>
              </Link>
            </div>
          )}

          {/* SLIDE 2 — Banner Interativo "Cadastre sua loja" */}
          <div className="w-full shrink-0">
            <Link
              href="/seja-parceiro"
              className="group relative flex min-h-[178px] flex-col justify-between overflow-hidden rounded-3xl bg-gradient-to-br from-[#0F172A] via-[#1E293B] to-[#1B6B44] p-5 text-white shadow-md transition hover:shadow-lg md:min-h-[205px] md:p-6"
            >
              <span className="pointer-events-none absolute -right-8 -top-8 h-40 w-40 rounded-full bg-[#F59E0B]/20 blur-2xl transition duration-500 group-hover:scale-125" />

              <div className="relative flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 font-display text-[11px] font-extrabold uppercase tracking-wider text-amber-300">
                  <Sparkles className="h-3.5 w-3.5" />
                  Espaço para Comércios Locais
                </span>
                <span className="hidden rounded-full bg-emerald-500/20 px-2.5 py-1 text-[11px] font-bold text-emerald-200 sm:inline-block">
                  Personalize com sua marca
                </span>
              </div>

              <div className="relative my-3 flex items-center gap-3.5">
                <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-white/15 text-[#F59E0B] backdrop-blur-xs md:h-16 md:w-16">
                  <StoreIcon className="h-7 w-7" />
                </span>
                <div className="min-w-0">
                  <h2 className="font-display text-xl font-extrabold leading-tight md:text-2xl">
                    Cadastre sua loja no PedeQuat
                  </h2>
                  <p className="mt-1 line-clamp-2 text-xs text-slate-200 md:text-sm">
                    Mercadinho, padaria, lanchonete ou farmácia: tenha perfil
                    com sua logo, suas cores e pedidos organizados sem taxas
                    abusivas.
                  </p>
                </div>
              </div>

              <div className="relative flex items-center justify-between gap-2">
                <span className="rounded-full bg-white/15 px-3 py-1 font-display text-xs font-bold text-emerald-200">
                  Sujeito à aprovação
                </span>
                <span className="inline-flex items-center gap-1.5 rounded-xl bg-[#F59E0B] px-4 py-1.5 font-display text-xs font-extrabold text-slate-900 shadow-xs transition group-hover:bg-amber-400">
                  Solicitar cadastro
                  <ArrowRight className="h-3.5 w-3.5" />
                </span>
              </div>
            </Link>
          </div>
        </div>
      </div>

      {/* Controles interativos (setas + indicadores clicáveis) */}
      {totalSlides > 1 && (
        <div className="flex items-center justify-between px-4 md:px-0">
          <div className="flex items-center gap-2">
            {Array.from({ length: totalSlides }).map((_, idx) => (
              <button
                key={idx}
                type="button"
                aria-label={
                  idx === 0 ? "Ver loja em destaque" : "Ver banner cadastre sua loja"
                }
                onClick={() => setActiveIndex(idx)}
                className={`h-2 rounded-full transition-all ${
                  activeIndex === idx
                    ? "w-7 bg-[#1B6B44]"
                    : "w-2 bg-slate-300 hover:bg-slate-400"
                }`}
              />
            ))}
            <span className="ml-1 text-[11px] font-semibold text-slate-400">
              {activeIndex === 0
                ? featuredStore?.name
                : "Cadastre sua loja"}
            </span>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              aria-label="Banner anterior"
              onClick={() =>
                setActiveIndex((prev) => (prev - 1 + totalSlides) % totalSlides)
              }
              className="flex h-8 w-8 items-center justify-center rounded-full border border-slate-200 bg-white text-slate-600 hover:border-emerald-300 hover:text-[#1B6B44]"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <button
              type="button"
              aria-label="Próximo banner"
              onClick={() =>
                setActiveIndex((prev) => (prev + 1) % totalSlides)
              }
              className="flex h-8 w-8 items-center justify-center rounded-full border border-slate-200 bg-white text-slate-600 hover:border-emerald-300 hover:text-[#1B6B44]"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
