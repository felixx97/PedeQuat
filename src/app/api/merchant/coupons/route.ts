/**
 * =============================================================================
 * GET, POST & PATCH /api/merchant/coupons — Promoções e Cupons da Vila
 * =============================================================================
 */

import { NextResponse } from "next/server";
import { z } from "zod";
import { requireApprovedMerchant } from "@/lib/auth/guards";
import { couponSchema } from "@/lib/validation/schemas";
import { couponsRepo } from "@/lib/repositories";

export async function GET() {
  const auth = await requireApprovedMerchant();
  if (!auth.ok) return auth.response;
  return NextResponse.json({ coupons: await couponsRepo.listByStore(auth.store.id) });
}

export async function POST(request: Request) {
  const auth = await requireApprovedMerchant();
  if (!auth.ok) return auth.response;

  const body = await request.json().catch(() => null);
  const parsed = couponSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Dados do cupom inválidos." },
      { status: 400 }
    );
  }

  const coupon = await couponsRepo.create(auth.store.id, parsed.data);
  return NextResponse.json({ coupon }, { status: 201 });
}

export async function PATCH(request: Request) {
  const auth = await requireApprovedMerchant();
  if (!auth.ok) return auth.response;

  const body = await request.json().catch(() => null);
  const parsed = z.object({ couponId: z.string().min(1) }).safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Cupom inválido." }, { status: 400 });
  }

  const updated = await couponsRepo.toggleActive(auth.store.id, parsed.data.couponId);
  return NextResponse.json({ coupon: updated });
}
