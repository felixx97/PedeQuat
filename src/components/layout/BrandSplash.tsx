"use client";

/**
 * =============================================================================
 * src/components/layout/BrandSplash.tsx — Tela de Abertura da Marca (Splash)
 * =============================================================================
 * Exibe a logo do PedeQuat com animação suave estilo app nativo (iFood/Tinder)
 * na primeira abertura da sessão do navegador, saindo automaticamente após ~1s
 * sem atrasar a navegação entre páginas.
 */

import React, { useEffect, useState } from "react";

const SPLASH_KEY = "pedequat_splash_seen_v1";

export function BrandSplash() {
  const [phase, setPhase] = useState<"hidden" | "visible" | "fading">("hidden");

  useEffect(() => {
    try {
      if (sessionStorage.getItem(SPLASH_KEY)) return;
      sessionStorage.setItem(SPLASH_KEY, "1");
    } catch {
      // Continua mesmo se sessionStorage estiver bloqueado
    }

    setPhase("visible");

    const fadeTimer = setTimeout(() => {
      setPhase("fading");
    }, 950);

    const hideTimer = setTimeout(() => {
      setPhase("hidden");
    }, 1350);

    return () => {
      clearTimeout(fadeTimer);
      clearTimeout(hideTimer);
    };
  }, []);

  if (phase === "hidden") return null;

  return (
    <div
      aria-hidden="true"
      className={`fixed inset-0 z-[100] flex flex-col items-center justify-center bg-white transition-opacity duration-400 ${
        phase === "fading" ? "pointer-events-none opacity-0" : "opacity-100"
      }`}
    >
      <div className="animate-splash-pop flex flex-col items-center px-8 text-center">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src="/brand/logo-pedequat.jpg"
          alt="PedeQuat"
          className="h-24 w-auto rounded-2xl object-contain sm:h-28"
        />
        <p className="mt-3 font-display text-xs font-extrabold uppercase tracking-[0.2em] text-[#1B6B44]">
          Quatipuru • PA
        </p>
        <div className="mt-5 h-1 w-28 overflow-hidden rounded-full bg-emerald-100">
          <div className="animate-splash-bar h-full rounded-full bg-[#1B6B44]" />
        </div>
      </div>
    </div>
  );
}
