/**
 * =============================================================================
 * src/app/sacola/page.tsx — Página da Sacola e Checkout (Figura 5)
 * =============================================================================
 */

import type { Metadata } from "next";
import { AppShell } from "@/components/layout/AppShell";
import { CheckoutClient } from "@/components/checkout/CheckoutClient";
import { storesRepo } from "@/lib/repositories";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Sacola e Checkout",
  description: "Revise seus itens, escolha entrega ou retirada e finalize seu pedido no PedeQuat.",
};

export default async function CartCheckoutPage() {
  const stores = await storesRepo.listApproved();
  return (
    <AppShell hideFloatingCart>
      <CheckoutClient stores={stores} />
    </AppShell>
  );
}
