/**
 * =============================================================================
 * GET /api/merchant/catalog-search — Busca no Catálogo Mestre Comunitário
 * =============================================================================
 * Permite que um lojista digite parte do nome, marca ou EAN de um produto já
 * cadastrado por outro comércio e reaproveite foto, descrição, unidade e faixa
 * de preço de referência com 1 clique, ajustando apenas seu preço ou variação.
 */

import { NextResponse } from "next/server";
import { requireApprovedMerchant } from "@/lib/auth/guards";
import { catalogRepo } from "@/lib/repositories";

export async function GET(request: Request) {
  const auth = await requireApprovedMerchant();
  if (!auth.ok) return auth.response;

  const { searchParams } = new URL(request.url);
  const q = (searchParams.get("q") ?? "").trim();
  if (q.length < 2) {
    return NextResponse.json({ items: [] });
  }

  const items = await catalogRepo.search(q, 8);
  return NextResponse.json({ items });
}
