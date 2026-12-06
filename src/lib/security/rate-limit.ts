/**
 * =============================================================================
 * src/lib/security/rate-limit.ts — Proteção Básica contra Abuso / Força Bruta
 * =============================================================================
 * Limita quantas vezes um mesmo IP pode chamar rotas sensíveis (login, cadastro,
 * envio de solicitação de loja ou criação de pedido) dentro de uma janela de
 * tempo. Roda 100% no servidor.
 */

interface Bucket {
  count: number;
  resetAt: number;
}

const buckets = new Map<string, Bucket>();

export interface RateLimitResult {
  allowed: boolean;
  remaining: number;
  retryAfterSeconds: number;
}

/**
 * Verifica se uma chave (ex.: `login:127.0.0.1`) ainda pode fazer requisições.
 * @param key Identificador da ação + IP do solicitante
 * @param maxRequests Quantidade máxima permitida na janela
 * @param windowMs Duração da janela em milissegundos (padrão: 1 minuto)
 */
export function checkRateLimit(
  key: string,
  maxRequests = 20,
  windowMs = 60_000
): RateLimitResult {
  const now = Date.now();
  const current = buckets.get(key);

  if (!current || current.resetAt <= now) {
    buckets.set(key, { count: 1, resetAt: now + windowMs });
    return {
      allowed: true,
      remaining: maxRequests - 1,
      retryAfterSeconds: Math.ceil(windowMs / 1000),
    };
  }

  if (current.count >= maxRequests) {
    return {
      allowed: false,
      remaining: 0,
      retryAfterSeconds: Math.max(1, Math.ceil((current.resetAt - now) / 1000)),
    };
  }

  current.count += 1;
  buckets.set(key, current);
  return {
    allowed: true,
    remaining: Math.max(0, maxRequests - current.count),
    retryAfterSeconds: Math.ceil((current.resetAt - now) / 1000),
  };
}

/** Extrai um identificador de IP seguro a partir dos cabeçalhos HTTP. */
export function getClientIp(request: Request): string {
  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) {
    return forwarded.split(",")[0].trim();
  }
  return request.headers.get("x-real-ip") ?? "local";
}
