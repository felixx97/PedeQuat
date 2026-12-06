/**
 * =============================================================================
 * PATCH & DELETE /api/merchant/products/[id] — Edição e Exclusão de Produto
 * =============================================================================
 */

import { NextResponse } from "next/server";
import { z } from "zod";
import { requireApprovedMerchant } from "@/lib/auth/guards";
import { productsRepo } from "@/lib/repositories";

const quickPatchSchema = z.object({
  ean: z.string().trim().optional(),
  name: z.string().trim().min(2).optional(),
  brandOrigin: z.string().trim().optional(),
  storeCategoryId: z.string().optional(),
  description: z.string().trim().optional(),
  imageUrl: z.string().trim().optional(),
  unitType: z.enum(["UNIT", "KG", "PACKAGE"]).optional(),
  unitLabel: z.string().trim().optional(),
  priceCents: z.number().int().min(1).optional(),
  promoPriceCents: z.number().int().min(0).nullable().optional(),
  stock: z.number().int().min(0).optional(),
  lowStockAlert: z.number().int().min(0).optional(),
  isCommunitySeal: z.boolean().optional(),
  communityProducer: z.string().trim().optional(),
  isActive: z.boolean().optional(),
  isFeatured: z.boolean().optional(),
});

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireApprovedMerchant();
  if (!auth.ok) return auth.response;

  const { id } = await context.params;
  const body = await request.json().catch(() => null);
  const parsed = quickPatchSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Dados inválidos." }, { status: 400 });
  }

  const patch = {
    ...parsed.data,
    promoPriceCents:
      parsed.data.promoPriceCents === null || parsed.data.promoPriceCents === 0
        ? undefined
        : parsed.data.promoPriceCents,
  };

  const updated = await productsRepo.update(auth.store.id, id, patch);
  if (!updated) {
    return NextResponse.json({ error: "Produto não encontrado." }, { status: 404 });
  }
  return NextResponse.json({ product: updated });
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireApprovedMerchant();
  if (!auth.ok) return auth.response;

  const { id } = await context.params;
  const removed = await productsRepo.remove(auth.store.id, id);
  if (!removed) {
    return NextResponse.json({ error: "Produto não encontrado." }, { status: 404 });
  }
  return NextResponse.json({ ok: true });
}
