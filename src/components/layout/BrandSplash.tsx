"use client";

/**
 * =============================================================================
 * src/components/layout/BrandSplash.tsx — Tela de Abertura da Marca (Splash)
 * =============================================================================
 * Exibe exclusivamente a logo completa do PedeQuat com animação suave na
 * primeira abertura da sessão (celular e web) e sai automaticamente em ~1s.
 */

import React, { useEffect, useState } from "react";

const SPLASH_KEY = "pedequat_splash_seen_v2";

export function BrandSplash() {
  const [phase, setPhase] = useState<"hidden" | "visible" | "fading">("hidden");

  useEffect(() => {
    try {
      if (sessionStorage.getItem(SPLASH_KEY)) return;
      sessionStorage.setItem(SPLASH_KEY, "1");
    } catch {
      // Segue mesmo sem sessionStorage
    }

    setPhase("visible");

    const fadeTimer = setTimeout(() => setPhase("fading"), 900);
    const hideTimer = setTimeout(() => setPhase("hidden"), 1300);

    return () => {
      clearTimeout(fadeTimer);
      clearTimeout(hideTimer);
    };
  }, []);

  if (phase === "hidden") return null;

  return (
    <div
      aria-hidden="true"
      className={`fixed inset-0 z-[100] flex items-center justify-center bg-white transition-opacity duration-400 ${
        phase === "fading" ? "pointer-events-none opacity-0" : "opacity-100"
      }`}
    >
      <div className="animate-splash-pop flex flex-col items-center px-8">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src="/brand/logo-pedequat.jpg?v=4"
          alt="PedeQuat"
          className="h-24 w-auto max-w-[260px] object-contain sm:h-28 sm:max-w-[320px]"
        />
        <div className="mt-6 h-1 w-28 overflow-hidden rounded-full bg-emerald-100">
          <div className="animate-splash-bar h-full rounded-full bg-[#1B6B44]" />
        </div>
      </div>
    </div>
  );
}
