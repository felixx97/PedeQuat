/**
 * =============================================================================
 * GET, POST & DELETE /api/merchant/categories — Seções Internas da Loja (RF02)
 * =============================================================================
 */

import { NextResponse } from "next/server";
import { z } from "zod";
import { requireApprovedMerchant } from "@/lib/auth/guards";
import { storesRepo } from "@/lib/repositories";

export async function GET() {
  const auth = await requireApprovedMerchant();
  if (!auth.ok) return auth.response;

  const categories = await storesRepo.listCategories(auth.store.id);
  return NextResponse.json({ categories });
}

export async function POST(request: Request) {
  const auth = await requireApprovedMerchant();
  if (!auth.ok) return auth.response;

  const body = await request.json().catch(() => null);
  const parsed = z
    .object({ name: z.string().trim().min(2, "Digite o nome da categoria.").max(48) })
    .safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Nome inválido." },
      { status: 400 }
    );
  }

  const category = await storesRepo.createCategory(auth.store.id, parsed.data.name);
  return NextResponse.json({ category }, { status: 201 });
}

export async function DELETE(request: Request) {
  const auth = await requireApprovedMerchant();
  if (!auth.ok) return auth.response;

  const { searchParams } = new URL(request.url);
  const id = searchParams.get("id");
  if (!id) {
    return NextResponse.json({ error: "ID da categoria ausente." }, { status: 400 });
  }
  await storesRepo.deleteCategory(auth.store.id, id);
  return NextResponse.json({ ok: true });
}
