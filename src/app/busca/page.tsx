/**
 * =============================================================================
 * src/app/busca/page.tsx — Página de Busca Rápida (Figura 4 / RF03)
 * =============================================================================
 */

import type { Metadata } from "next";
import { AppShell } from "@/components/layout/AppShell";
import { SearchClient } from "@/components/storefront/SearchClient";
import {
  platformSettingsRepo,
  productsRepo,
  storesRepo,
} from "@/lib/repositories";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Buscar Produtos e Lojas em Quatipuru",
  description:
    "Encontre rapidamente produtos de mercadinho, padaria, farmácia, açougue e comércios de Quatipuru - PA.",
};

export default async function SearchPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; foco?: string }>;
}) {
  const { q = "", foco } = await searchParams;
  const [stores, products, visibleCategories] = await Promise.all([
    storesRepo.listApproved(),
    productsRepo.listPublic(),
    platformSettingsRepo.getVisibleHomeCategories(),
  ]);

  return (
    <AppShell>
      <SearchClient
        initialQuery={q}
        autoFocusInput={foco === "1" || !q.trim()}
        visibleCategories={visibleCategories}
        initialStores={stores}
        initialProducts={products}
      />
    </AppShell>
  );
}
