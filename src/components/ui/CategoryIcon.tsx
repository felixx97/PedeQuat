/**
 * =============================================================================
 * src/components/ui/CategoryIcon.tsx — Ícones das Categorias do Bairro (RF02)
 * =============================================================================
 */

import React from "react";
import {
  Beef,
  Croissant,
  Hammer,
  Leaf,
  Pill,
  ShoppingBag,
  Store,
  Utensils,
} from "lucide-react";

export function CategoryIcon({
  iconKey,
  className = "h-5 w-5",
}: {
  iconKey:
    | "store"
    | "croissant"
    | "leaf"
    | "beef"
    | "pill"
    | "utensils"
    | "hammer"
    | "shopping-bag";
  className?: string;
}) {
  switch (iconKey) {
    case "store":
      return <Store className={className} />;
    case "croissant":
      return <Croissant className={className} />;
    case "leaf":
      return <Leaf className={className} />;
    case "beef":
      return <Beef className={className} />;
    case "pill":
      return <Pill className={className} />;
    case "utensils":
      return <Utensils className={className} />;
    case "hammer":
      return <Hammer className={className} />;
    case "shopping-bag":
      return <ShoppingBag className={className} />;
  }
}
