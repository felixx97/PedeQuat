/**
 * =============================================================================
 * GET & POST /api/orders — Criação e Listagem de Pedidos do Consumidor
 * =============================================================================
 * - POST: valida o pedido com Zod e delega ao `ordersRepo.createOrder`, que
 *   RECALCULA todos os preços, descontos e frete EXCLUSIVAMENTE no servidor.
 * - GET: lista os pedidos do consumidor logado e/ou códigos salvos no aparelho
 *   (permitindo acompanhar pedidos mesmo sem criar conta — RNF01).
 */

import { NextResponse } from "next/server";
import { createOrderSchema } from "@/lib/validation/schemas";
import { checkRateLimit, getClientIp } from "@/lib/security/rate-limit";
import { getCurrentUser } from "@/lib/auth/guards";
import { ordersRepo } from "@/lib/repositories";

export async function GET(request: Request) {
  const user = await getCurrentUser();
  const { searchParams } = new URL(request.url);
  const codesParam = searchParams.get("codes") ?? "";
  const codes = codesParam
    .split(",")
    .map((c) => c.trim())
    .filter(Boolean)
    .slice(0, 30);

  const orders = await ordersRepo.listByCustomer(user?.id, codes);
  return NextResponse.json({ orders });
}

export async function POST(request: Request) {
  const ip = getClientIp(request);
  const limit = checkRateLimit(`order:${ip}`, 15, 60_000);
  if (!limit.allowed) {
    return NextResponse.json(
      { error: "Muitos pedidos enviados em sequência. Aguarde um instante." },
      { status: 429 }
    );
  }

  const body = await request.json().catch(() => null);
  const parsed = createOrderSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Revise os dados do pedido." },
      { status: 400 }
    );
  }

  if (
    parsed.data.fulfillmentType === "DELIVERY" &&
    (!parsed.data.deliveryAddress || parsed.data.deliveryAddress.length < 4)
  ) {
    return NextResponse.json(
      { error: "Informe o endereço completo para a entrega em domicílio." },
      { status: 400 }
    );
  }

  const user = await getCurrentUser();
  const result = await ordersRepo.createOrder({
    ...parsed.data,
    customerId: user?.id,
  });

  if (result.error || !result.order) {
    return NextResponse.json(
      { error: result.error ?? "Não foi possível concluir o pedido." },
      { status: 400 }
    );
  }

  return NextResponse.json({ order: result.order }, { status: 201 });
}
