/**
 * =============================================================================
 * src/app/pedidos/[codigo]/page.tsx — Página de Acompanhamento do Pedido
 * =============================================================================
 */

import type { Metadata } from "next";
import Link from "next/link";
import { AppShell } from "@/components/layout/AppShell";
import { OrderTrackingClient } from "@/components/orders/OrderTrackingClient";
import { ordersRepo, storesRepo } from "@/lib/repositories";

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ codigo: string }>;
}): Promise<Metadata> {
  const { codigo } = await params;
  return {
    title: `Pedido #${codigo.replace(/^#/, "")}`,
  };
}

export default async function OrderTrackingPage({
  params,
  searchParams,
}: {
  params: Promise<{ codigo: string }>;
  searchParams: Promise<{ novo?: string }>;
}) {
  const { codigo } = await params;
  const { novo } = await searchParams;
  const order = await ordersRepo.findByCode(decodeURIComponent(codigo));

  if (!order) {
    return (
      <AppShell>
        <div className="mx-auto max-w-md px-4 py-14 text-center">
          <h1 className="font-display text-xl font-extrabold text-[#1E293B]">
            Pedido não encontrado
          </h1>
          <p className="mt-2 text-sm text-slate-500">
            Verifique se o código digitado está correto (ex.: 1084).
          </p>
          <Link
            href="/pedidos"
            className="mt-5 inline-flex min-h-11 items-center rounded-xl bg-[#1B6B44] px-5 font-display text-sm font-bold text-white"
          >
            Voltar para Meus Pedidos
          </Link>
        </div>
      </AppShell>
    );
  }

  const store = await storesRepo.findById(order.storeId);

  return (
    <AppShell>
      <OrderTrackingClient
        initialOrder={order}
        isJustCreated={novo === "1"}
        storePixKey={store?.pixKey}
      />
    </AppShell>
  );
}
