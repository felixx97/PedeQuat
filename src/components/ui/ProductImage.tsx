"use client";

/**
 * =============================================================================
 * src/components/ui/ProductImage.tsx — Imagem Segura com Fallback Automático
 * =============================================================================
 * Em cidades pequenas com internet móvel instável (RNF02), se uma foto externa
 * demorar ou falhar, este componente troca automaticamente pela ilustração
 * leve local `/brand/product-fallback.svg`, mantendo a vitrine sempre bonita.
 */

import React, { useState } from "react";

interface ProductImageProps {
  src?: string;
  alt: string;
  className?: string;
}

export function ProductImage({ src, alt, className = "" }: ProductImageProps) {
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  const resolvedSrc =
    !src || failedSrc === src ? "/brand/product-fallback.svg" : src;

  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={resolvedSrc}
      alt={alt}
      loading="lazy"
      decoding="async"
      onError={() => {
        if (src && failedSrc !== src) {
          setFailedSrc(src);
        }
      }}
      className={className}
    />
  );
}
