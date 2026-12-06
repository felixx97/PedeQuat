/**
 * =============================================================================
 * src/app/pedidos/page.tsx — Página Meus Pedidos
 * =============================================================================
 */

import type { Metadata } from "next";
import { AppShell } from "@/components/layout/AppShell";
import { OrdersListClient } from "@/components/orders/OrdersListClient";

export const metadata: Metadata = {
  title: "Meus Pedidos",
  description: "Acompanhe o andamento dos seus pedidos nos comércios de Quatipuru.",
};

export default function OrdersPage() {
  return (
    <AppShell>
      <OrdersListClient />
    </AppShell>
  );
}
