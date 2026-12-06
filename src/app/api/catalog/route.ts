/**
 * =============================================================================
 * GET /api/catalog — Busca Rápida Pública de Lojas e Produtos (RF03)
 * =============================================================================
 * Retorna apenas lojas APROVADAS e seus produtos ativos.
 */

import { NextResponse } from "next/server";
import { productsRepo, storesRepo } from "@/lib/repositories";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const q = searchParams.get("q") ?? "";
  const category = searchParams.get("category") ?? "tudo";
  const onlyOpen = searchParams.get("open") === "1";

  const [stores, products] = await Promise.all([
    storesRepo.listApproved({
      query: q,
      category: category === "lojas" ? "tudo" : category,
      onlyOpen,
    }),
    productsRepo.listPublic({
      query: q,
      categorySlug: category === "lojas" ? "tudo" : category,
    }),
  ]);

  return NextResponse.json({ stores, products });
}
