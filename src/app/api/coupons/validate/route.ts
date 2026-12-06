/**
 * =============================================================================
 * POST /api/coupons/validate — Valida Cupom de Desconto no Servidor
 * =============================================================================
 */

import { NextResponse } from "next/server";
import { z } from "zod";
import { couponsRepo } from "@/lib/repositories";

const schema = z.object({
  storeId: z.string().min(1),
  code: z.string().trim().min(2),
  subtotalCents: z.number().int().min(0),
});

export async function POST(request: Request) {
  const body = await request.json().catch(() => null);
  const parsed = schema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Informe um código de cupom." }, { status: 400 });
  }

  const code = parsed.data.code.toUpperCase();
  const coupons = await couponsRepo.listByStore(parsed.data.storeId);
  const match = coupons.find((c) => c.code === code && c.isActive);

  if (!match) {
    return NextResponse.json(
      { error: "Cupom não encontrado ou inativo para esta loja." },
      { status: 404 }
    );
  }

  if (parsed.data.subtotalCents < match.minOrderCents) {
    return NextResponse.json(
      {
        error: `Este cupom exige pedido mínimo de R$ ${(
          match.minOrderCents / 100
        ).toFixed(2).replace(".", ",")}.`,
      },
      { status: 400 }
    );
  }

  const discountCents = Math.round(
    (parsed.data.subtotalCents * match.discountPercent) / 100
  );

  return NextResponse.json({
    coupon: match,
    discountCents,
  });
}
