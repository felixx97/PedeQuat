/**
 * =============================================================================
 * src/app/robots.ts — Regras de Indexação para Buscadores (Google, Bing etc.)
 * =============================================================================
 * Permite indexar as lojas, categorias e vitrine pública, mas bloqueia áreas
 * administrativas, painel do lojista, sacola e rotas de API.
 */

import type { MetadataRoute } from "next";

export default function robots(): MetadataRoute.Robots {
  const baseUrl =
    process.env.NEXT_PUBLIC_APP_URL?.replace(/\/$/, "") ||
    "https://pedequat.com.br";

  return {
    rules: {
      userAgent: "*",
      allow: ["/", "/lojas", "/loja/", "/categorias/", "/busca"],
      disallow: ["/admin", "/lojista", "/api", "/sacola", "/perfil", "/seja-parceiro"],
    },
    sitemap: `${baseUrl}/sitemap.xml`,
  };
}
