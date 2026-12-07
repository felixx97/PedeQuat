/**
 * =============================================================================
 * POST /api/admin/stores/[id]/manage — Gestão de Pedidos, Categorias, Cupons e Entregadores
 * =============================================================================
 */

import { NextResponse } from "next/server";
import { z } from "zod";
import { requireAdmin } from "@/lib/auth/guards";
import {
  couponsRepo,
  couriersRepo,
  ordersRepo,
  storesRepo,
} from "@/lib/repositories";

const actionSchema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("CREATE_CATEGORY"),
    name: z.string().trim().min(2).max(48),
  }),
  z.object({
    action: z.literal("DELETE_CATEGORY"),
    categoryId: z.string().min(1),
  }),
  z.object({
    action: z.literal("UPDATE_ORDER"),
    orderId: z.string().min(1),
    status: z
      .enum([
        "RECEIVED",
        "PREPARING",
        "OUT_FOR_DELIVERY",
        "READY_FOR_PICKUP",
        "DELIVERED",
        "CANCELLED",
      ])
      .optional(),
    toggleItemId: z.string().optional(),
  }),
  z.object({
    action: z.literal("TOGGLE_COUPON"),
    couponId: z.string().min(1),
  }),
  z.object({
    action: z.literal("TOGGLE_COURIER"),
    courierId: z.string().min(1),
  }),
]);

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAdmin();
  if (!auth.ok) return auth.response;

  const { id: storeId } = await context.params;
  const body = await request.json().catch(() => null);
  const parsed = actionSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Ação inválida." }, { status: 400 });
  }

  const data = parsed.data;
  if (data.action === "CREATE_CATEGORY") {
    const category = await storesRepo.createCategory(storeId, data.name);
    return NextResponse.json({ category }, { status: 201 });
  }
  if (data.action === "DELETE_CATEGORY") {
    await storesRepo.deleteCategory(storeId, data.categoryId);
    return NextResponse.json({ ok: true });
  }
  if (data.action === "UPDATE_ORDER") {
    const order = await ordersRepo.updateByMerchant(storeId, data.orderId, {
      status: data.status,
      toggleItemId: data.toggleItemId,
    });
    return NextResponse.json({ order });
  }
  if (data.action === "TOGGLE_COUPON") {
    const coupon = await couponsRepo.toggleActive(storeId, data.couponId);
    return NextResponse.json({ coupon });
  }
  if (data.action === "TOGGLE_COURIER") {
    const courier = await couriersRepo.toggleActive(storeId, data.courierId);
    return NextResponse.json({ courier });
  }

  return NextResponse.json({ error: "Ação desconhecida." }, { status: 400 });
}
