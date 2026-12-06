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
  const [imgSrc, setImgSrc] = useState(src || "/brand/product-fallback.svg");

  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={imgSrc}
      alt={alt}
      loading="lazy"
      decoding="async"
      onError={() => {
        if (imgSrc !== "/brand/product-fallback.svg") {
          setImgSrc("/brand/product-fallback.svg");
        }
      }}
      className={className}
    />
  );
}
