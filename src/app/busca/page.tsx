/**
 * =============================================================================
 * src/app/busca/page.tsx — Página de Busca Rápida (Figura 4 / RF03)
 * =============================================================================
 */

import type { Metadata } from "next";
import { AppShell } from "@/components/layout/AppShell";
import { SearchClient } from "@/components/storefront/SearchClient";
import { productsRepo, storesRepo } from "@/lib/repositories";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Buscar Produtos e Lojas em Quatipuru",
  description:
    "Encontre rapidamente produtos de mercadinho, padaria, farmácia, açougue e comércios de Quatipuru - PA.",
};

export default async function SearchPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string }>;
}) {
  const { q = "" } = await searchParams;
  const [stores, products] = await Promise.all([
    storesRepo.listApproved(),
    productsRepo.listPublic(),
  ]);

  return (
    <AppShell>
      <SearchClient
        initialQuery={q}
        initialStores={stores}
        initialProducts={products}
      />
    </AppShell>
  );
}
