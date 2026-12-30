/**
 * =============================================================================
 * GET, PATCH & DELETE /api/admin/stores/[id] — Controle Total de Loja pelo Admin
 * =============================================================================
 * Exclusivo para o Administrador (`requireAdmin()`):
 * - GET: retorna todos os dados da loja (configurações, produtos, categorias,
 *   pedidos, entregadores, cupons e proprietário).
 * - PATCH: edita qualquer informação da loja (incluindo logo, banner, cor,
 *   categoria, horários, aviso 24h, promoções de banner e status).
 * - DELETE: apaga completamente a loja e todos os registros vinculados.
 */

import { NextResponse } from "next/server";
import { z } from "zod";
import { requireAdmin } from "@/lib/auth/guards";
import {
  couponsRepo,
  couriersRepo,
  ordersRepo,
  productsRepo,
  storesRepo,
  toPublicUser,
  usersRepo,
} from "@/lib/repositories";

const adminStorePatchSchema = z.object({
  name: z.string().trim().min(2).optional(),
  category: z
    .enum([
      "mercados",
      "padarias",
      "hortifruti",
      "acougue",
      "farmacias",
      "lanchonetes",
      "construcao",
      "variedades",
    ])
    .optional(),
  layoutMode: z.enum(["MARKET", "FOOD"]).optional(),
  description: z.string().trim().optional(),
  shortTagline: z.string().trim().optional(),
  address: z.string().trim().optional(),
  neighborhood: z.string().trim().optional(),
  whatsapp: z.string().trim().optional(),
  pixKey: z.string().trim().optional(),
  openingHours: z.string().trim().optional(),
  deliveryFeeCents: z.number().int().min(0).max(100_000).optional(),
  estimatedTimeMin: z.number().int().min(5).max(180).optional(),
  estimatedTimeMax: z.number().int().min(5).max(240).optional(),
  acceptsDelivery: z.boolean().optional(),
  acceptsPickup: z.boolean().optional(),
  isOpen: z.boolean().optional(),
  status: z.enum(["PENDING", "APPROVED", "REJECTED", "DISABLED"]).optional(),
  featuredPromoTitle: z.string().trim().max(200).optional().or(z.literal("")),
  featuredPromoBadge: z.string().trim().max(80).optional().or(z.literal("")),
  logoUrl: z.string().trim().max(500).optional().or(z.literal("")),
  bannerUrl: z.string().trim().max(500).optional().or(z.literal("")),
  brandColor: z
    .string()
    .trim()
    .regex(/^#[0-9A-Fa-f]{6}$/)
    .optional()
    .or(z.literal("")),
  deliveryScheduleNote: z.string().trim().max(240).optional().or(z.literal("")),
});

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAdmin();
  if (!auth.ok) return auth.response;

  const { id } = await context.params;
  const store = await storesRepo.findById(id);
  if (!store) {
    return NextResponse.json({ error: "Loja não encontrada." }, { status: 404 });
  }

  const [ownerRecord, products, categories, orders, couriers, coupons] =
    await Promise.all([
      usersRepo.findById(store.ownerId),
      productsRepo.listByStoreForMerchant(store.id),
      storesRepo.listCategories(store.id),
      ordersRepo.listByStore(store.id),
      couriersRepo.listByStore(store.id),
      couponsRepo.listByStore(store.id),
    ]);

  return NextResponse.json({
    store,
    owner: ownerRecord ? await toPublicUser(ownerRecord) : null,
    products,
    categories,
    orders,
    couriers,
    coupons,
  });
}

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAdmin();
  if (!auth.ok) return auth.response;

  const { id } = await context.params;
  const body = await request.json().catch(() => null);
  const parsed = adminStorePatchSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Dados inválidos." },
      { status: 400 }
    );
  }

  const { status, ...settingsPatch } = parsed.data;
  let updated = await storesRepo.updateSettings(id, settingsPatch);
  if (!updated) {
    return NextResponse.json({ error: "Loja não encontrada." }, { status: 404 });
  }

  if (
    status &&
    (status === "APPROVED" || status === "REJECTED" || status === "DISABLED")
  ) {
    updated = (await storesRepo.setApprovalStatus(id, status)) ?? updated;
  }

  return NextResponse.json({ store: updated });
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAdmin();
  if (!auth.ok) return auth.response;

  const { id } = await context.params;
  const deleted = await storesRepo.deleteCascade(id);
  if (!deleted) {
    return NextResponse.json({ error: "Loja não encontrada." }, { status: 404 });
  }

  return NextResponse.json({ ok: true });
}
