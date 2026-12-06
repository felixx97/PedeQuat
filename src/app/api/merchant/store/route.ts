/**
 * =============================================================================
 * GET & PATCH /api/merchant/store — Dados, Horários e Toggle Aberta/Fechada
 * =============================================================================
 */

import { NextResponse } from "next/server";
import { z } from "zod";
import { requireApprovedMerchant } from "@/lib/auth/guards";
import { storeSettingsSchema } from "@/lib/validation/schemas";
import { storesRepo } from "@/lib/repositories";

const partialStoreSchema = storeSettingsSchema.partial();

export async function GET() {
  const auth = await requireApprovedMerchant();
  if (!auth.ok) return auth.response;
  return NextResponse.json({ store: auth.store });
}

export async function PATCH(request: Request) {
  const auth = await requireApprovedMerchant();
  if (!auth.ok) return auth.response;

  const body = await request.json().catch(() => null);
  const parsed = partialStoreSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Configurações inválidas." },
      { status: 400 }
    );
  }

  const updated = await storesRepo.updateSettings(auth.store.id, parsed.data);
  return NextResponse.json({ store: updated });
}
