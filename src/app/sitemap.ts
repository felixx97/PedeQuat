/**
 * =============================================================================
 * src/app/sitemap.ts — Sitemap Dinâmico para SEO (Google Search Console)
 * =============================================================================
 * Gera automaticamente `/sitemap.xml` listando a Home, todas as categorias de
 * bairro e todas as lojas APROVADAS em Quatipuru (nunca lista lojas pendentes
 * nem rotas privadas).
 */

import type { MetadataRoute } from "next";
import { STORE_CATEGORIES } from "@/lib/format";
import { storesRepo } from "@/lib/repositories";

export const dynamic = "force-dynamic";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const baseUrl =
    process.env.NEXT_PUBLIC_APP_URL?.replace(/\/$/, "") ||
    "https://pedequat.com.br";

  const staticRoutes: MetadataRoute.Sitemap = [
    { url: `${baseUrl}/`, changeFrequency: "daily", priority: 1.0 },
    { url: `${baseUrl}/lojas`, changeFrequency: "daily", priority: 0.9 },
    { url: `${baseUrl}/busca`, changeFrequency: "daily", priority: 0.8 },
    {
      url: `${baseUrl}/seja-parceiro`,
      changeFrequency: "monthly",
      priority: 0.7,
    },
  ];

  const categoryRoutes: MetadataRoute.Sitemap = STORE_CATEGORIES.map((cat) => ({
    url: `${baseUrl}/categorias/${cat.slug}`,
    changeFrequency: "weekly",
    priority: 0.8,
  }));

  let storeRoutes: MetadataRoute.Sitemap = [];
  try {
    const stores = await storesRepo.listApproved();
    storeRoutes = stores.map((store) => ({
      url: `${baseUrl}/loja/${store.slug}`,
      lastModified: new Date(store.approvedAt ?? store.createdAt),
      changeFrequency: "daily",
      priority: 0.9,
    }));
  } catch {
    storeRoutes = [];
  }

  return [...staticRoutes, ...categoryRoutes, ...storeRoutes];
}
