/**
 * =============================================================================
 * GET, POST & PATCH /api/merchant/couriers — Gestão de Entregadores do Bairro
 * =============================================================================
 */

import { NextResponse } from "next/server";
import { z } from "zod";
import { requireApprovedMerchant } from "@/lib/auth/guards";
import { courierSchema } from "@/lib/validation/schemas";
import { couriersRepo } from "@/lib/repositories";

export async function GET() {
  const auth = await requireApprovedMerchant();
  if (!auth.ok) return auth.response;
  return NextResponse.json({ couriers: await couriersRepo.listByStore(auth.store.id) });
}

export async function POST(request: Request) {
  const auth = await requireApprovedMerchant();
  if (!auth.ok) return auth.response;

  const body = await request.json().catch(() => null);
  const parsed = courierSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Dados do entregador inválidos." },
      { status: 400 }
    );
  }

  const courier = await couriersRepo.create(auth.store.id, parsed.data);
  return NextResponse.json({ courier }, { status: 201 });
}

export async function PATCH(request: Request) {
  const auth = await requireApprovedMerchant();
  if (!auth.ok) return auth.response;

  const body = await request.json().catch(() => null);
  const parsed = z.object({ courierId: z.string().min(1) }).safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Entregador inválido." }, { status: 400 });
  }

  const updated = await couriersRepo.toggleActive(auth.store.id, parsed.data.courierId);
  return NextResponse.json({ courier: updated });
}
