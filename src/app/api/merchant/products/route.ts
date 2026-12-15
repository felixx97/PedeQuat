/**
 * =============================================================================
 * GET & POST /api/merchant/products — Catálogo e Cadastro Rápido (RF09)
 * =============================================================================
 */

import { NextResponse } from "next/server";
import { requireApprovedMerchant } from "@/lib/auth/guards";
import { productFormSchema } from "@/lib/validation/schemas";
import { productsRepo, storesRepo } from "@/lib/repositories";

export async function GET() {
  const auth = await requireApprovedMerchant();
  if (!auth.ok) return auth.response;

  const [products, categories] = await Promise.all([
    productsRepo.listByStoreForMerchant(auth.store.id),
    storesRepo.listCategories(auth.store.id),
  ]);
  return NextResponse.json({ products, categories });
}

export async function POST(request: Request) {
  const auth = await requireApprovedMerchant();
  if (!auth.ok) return auth.response;

  const body = await request.json().catch(() => null);
  const parsed = productFormSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Revise os dados do produto." },
      { status: 400 }
    );
  }

  const data = parsed.data;
  const promo =
    data.promoPriceCents &&
    data.promoPriceCents > 0 &&
    data.promoPriceCents < data.priceCents
      ? data.promoPriceCents
      : undefined;

  const product = await productsRepo.create(auth.store.id, {
    ean: data.ean || undefined,
    name: data.name,
    brandOrigin: data.brandOrigin,
    storeCategoryId: data.storeCategoryId,
    description: data.description || "",
    imageUrl: data.imageUrl,
    unitType: data.unitType,
    unitLabel: data.unitLabel,
    priceCents: data.priceCents,
    promoPriceCents: promo,
    stock: data.stock,
    lowStockAlert: data.lowStockAlert,
    isCommunitySeal: data.isCommunitySeal,
    communityProducer: data.isCommunitySeal
      ? data.communityProducer || undefined
      : undefined,
    highlightBadge: data.isCommunitySeal ? "Colhido no Bairro" : undefined,
    isFeatured: data.isFeatured ?? false,
    isActive: data.isActive,
  });

  return NextResponse.json({ product }, { status: 201 });
}
