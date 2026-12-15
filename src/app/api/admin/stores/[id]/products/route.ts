/**
 * =============================================================================
 * POST, PATCH & DELETE /api/admin/stores/[id]/products — Gestão de Produtos pelo Admin
 * =============================================================================
 */

import { NextResponse } from "next/server";
import { z } from "zod";
import { requireAdmin } from "@/lib/auth/guards";
import { productFormSchema } from "@/lib/validation/schemas";
import { productsRepo, storesRepo } from "@/lib/repositories";

const patchProductSchema = z.object({
  productId: z.string().min(1),
  name: z.string().trim().min(2).optional(),
  brandOrigin: z.string().trim().optional(),
  storeCategoryId: z.string().optional(),
  description: z.string().trim().optional(),
  imageUrl: z.string().trim().optional(),
  unitLabel: z.string().trim().optional(),
  priceCents: z.number().int().min(1).optional(),
  promoPriceCents: z.number().int().min(0).nullable().optional(),
  stock: z.number().int().min(0).optional(),
  isActive: z.boolean().optional(),
  isFeatured: z.boolean().optional(),
});

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAdmin();
  if (!auth.ok) return auth.response;

  const { id: storeId } = await context.params;
  const store = await storesRepo.findById(storeId);
  if (!store) {
    return NextResponse.json({ error: "Loja não encontrada." }, { status: 404 });
  }

  const body = await request.json().catch(() => null);
  const parsed = productFormSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Dados do produto inválidos." },
      { status: 400 }
    );
  }

  const d = parsed.data;
  const promo =
    d.promoPriceCents && d.promoPriceCents > 0 && d.promoPriceCents < d.priceCents
      ? d.promoPriceCents
      : undefined;

  const product = await productsRepo.create(storeId, {
    ean: d.ean || undefined,
    name: d.name,
    brandOrigin: d.brandOrigin,
    storeCategoryId: d.storeCategoryId,
    description: d.description || "",
    imageUrl: d.imageUrl,
    unitType: d.unitType,
    unitLabel: d.unitLabel,
    priceCents: d.priceCents,
    promoPriceCents: promo,
    stock: d.stock,
    lowStockAlert: d.lowStockAlert,
    isCommunitySeal: d.isCommunitySeal,
    communityProducer: d.isCommunitySeal ? d.communityProducer || undefined : undefined,
    highlightBadge: d.isCommunitySeal ? "Colhido no Bairro" : undefined,
    isFeatured: d.isFeatured ?? false,
    isActive: d.isActive,
  });

  return NextResponse.json({ product }, { status: 201 });
}

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAdmin();
  if (!auth.ok) return auth.response;

  const { id: storeId } = await context.params;
  const body = await request.json().catch(() => null);
  const parsed = patchProductSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Atualização inválida." }, { status: 400 });
  }

  const { productId, promoPriceCents, ...rest } = parsed.data;
  const updated = await productsRepo.update(storeId, productId, {
    ...rest,
    ...(promoPriceCents !== undefined
      ? {
          promoPriceCents:
            promoPriceCents === null || promoPriceCents === 0
              ? undefined
              : promoPriceCents,
        }
      : {}),
  });

  if (!updated) {
    return NextResponse.json({ error: "Produto não encontrado." }, { status: 404 });
  }
  return NextResponse.json({ product: updated });
}

export async function DELETE(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAdmin();
  if (!auth.ok) return auth.response;

  const { id: storeId } = await context.params;
  const { searchParams } = new URL(request.url);
  const productId = searchParams.get("productId");
  if (!productId) {
    return NextResponse.json({ error: "productId obrigatório." }, { status: 400 });
  }

  const removed = await productsRepo.remove(storeId, productId);
  if (!removed) {
    return NextResponse.json({ error: "Produto não encontrado." }, { status: 404 });
  }
  return NextResponse.json({ ok: true });
}
