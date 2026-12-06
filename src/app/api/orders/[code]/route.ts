/**
 * =============================================================================
 * GET /api/orders/[code] — Acompanhamento em Tempo Real do Pedido (RF08)
 * =============================================================================
 */

import { NextResponse } from "next/server";
import { ordersRepo } from "@/lib/repositories";

export async function GET(
  _request: Request,
  context: { params: Promise<{ code: string }> }
) {
  const { code } = await context.params;
  const order = await ordersRepo.findByCode(decodeURIComponent(code));
  if (!order) {
    return NextResponse.json(
      { error: "Pedido não encontrado." },
      { status: 404 }
    );
  }
  return NextResponse.json({ order });
}
