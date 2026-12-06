/**
 * =============================================================================
 * src/middleware.ts — Primeira Camada de Proteção de Rotas Privadas
 * =============================================================================
 * Executa no servidor ANTES da página carregar:
 * - Impede acesso direto sem cookie de sessão em `/lojista/**` e `/admin/**`.
 * - A validação completa da assinatura criptográfica e do papel (MERCHANT
 *   aprovado ou ADMIN) acontece em seguida nos layouts de servidor e nas APIs.
 */

import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

const SESSION_COOKIE_NAME = "pedequat_session";

export function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const hasSessionCookie = Boolean(
    request.cookies.get(SESSION_COOKIE_NAME)?.value
  );

  // Protege áreas administrativas contra visitantes sem sessão
  if (
    (pathname.startsWith("/lojista") || pathname.startsWith("/admin")) &&
    !hasSessionCookie
  ) {
    const loginUrl = new URL("/entrar", request.url);
    loginUrl.searchParams.set("next", pathname);
    return NextResponse.redirect(loginUrl);
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/lojista/:path*", "/admin/:path*"],
};
