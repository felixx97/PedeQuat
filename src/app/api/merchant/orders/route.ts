/**
 * =============================================================================
 * GET & PATCH /api/merchant/orders — Fila e Checklist de Separação (RF07)
 * =============================================================================
 * Protegida por `requireApprovedMerchant()`: somente o lojista dono da loja
 * (já aprovado pelo administrador) pode ver e alterar os pedidos do seu comércio.
 */

import { NextResponse } from "next/server";
import { z } from "zod";
import { requireApprovedMerchant } from "@/lib/auth/guards";
import { couriersRepo, ordersRepo } from "@/lib/repositories";

const patchOrderSchema = z.object({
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
  courierId: z.string().optional(),
  toggleItemId: z.string().optional(),
  confirmPix: z.boolean().optional(),
});

export async function GET() {
  const auth = await requireApprovedMerchant();
  if (!auth.ok) return auth.response;

  const [orders, couriers] = await Promise.all([
    ordersRepo.listByStore(auth.store.id),
    couriersRepo.listByStore(auth.store.id),
  ]);
  return NextResponse.json({ orders, couriers, store: auth.store });
}

export async function PATCH(request: Request) {
  const auth = await requireApprovedMerchant();
  if (!auth.ok) return auth.response;

  const body = await request.json().catch(() => null);
  const parsed = patchOrderSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Atualização inválida." }, { status: 400 });
  }

  const updated = await ordersRepo.updateByMerchant(
    auth.store.id,
    parsed.data.orderId,
    {
      status: parsed.data.status,
      courierId: parsed.data.courierId,
      toggleItemId: parsed.data.toggleItemId,
      confirmPix: parsed.data.confirmPix,
    }
  );

  if (!updated) {
    return NextResponse.json({ error: "Pedido não encontrado." }, { status: 404 });
  }

  return NextResponse.json({ order: updated });
}
