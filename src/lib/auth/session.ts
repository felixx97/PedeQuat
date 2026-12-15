/**
 * =============================================================================
 * src/lib/auth/session.ts — Autenticação e Tokens Seguros (100% SERVER-SIDE)
 * =============================================================================
 * Este módulo roda EXCLUSIVAMENTE no servidor Node.js (nunca vai para o cliente).
 *
 * O que ele faz:
 * 1. Assina e valida cookies de sessão HttpOnly usando HMAC-SHA256 com AUTH_SECRET.
 *    → Como o cookie é HttpOnly, scripts maliciosos (XSS) no navegador NÃO conseguem lê-lo.
 * 2. Faz hash e verificação segura de senhas usando bcryptjs.
 * 3. Gera e valida tokens temporários assinados para os links de aprovação de
 *    comerciantes enviados por e-mail ao administrador (ADMIN_APPROVAL_EMAIL).
 */

import crypto from "crypto";
import bcrypt from "bcryptjs";
import { cookies } from "next/headers";
import type { UserRole } from "@/types/domain";

export const SESSION_COOKIE_NAME = "pedequat_session";
const SESSION_DURATION_SECONDS = 60 * 60 * 24 * 7; // 7 dias

export interface SessionPayload {
  userId: string;
  email: string;
  role: UserRole;
  exp: number; // Timestamp UNIX (em segundos) de expiração
}

/** Lê a chave secreta das variáveis de ambiente do servidor. */
function getAuthSecret(): string {
  const secret = process.env.AUTH_SECRET;
  if (!secret || secret.length < 16) {
    // Em produção, nunca deve rodar sem AUTH_SECRET configurado!
    if (process.env.NODE_ENV === "production") {
      throw new Error(
        "AUTH_SECRET não configurado no servidor. Defina esta variável no painel da Hostinger."
      );
    }
    return "pedequat-local-dev-fallback-secret-change-me";
  }
  return secret;
}

/**
 * Retorna TODOS os e-mails de administradores configurados em
 * `ADMIN_APPROVAL_EMAIL` (aceita múltiplos e-mails separados por vírgula ou
 * ponto e vírgula, ex.: "admin@pedequat.com.br,abrahammfelixx@gmail.com").
 */
export function getAdminApprovalEmails(): string[] {
  const raw = process.env.ADMIN_APPROVAL_EMAIL || "admin@pedequat.com.br";
  const parsed = raw
    .split(/[;,]/)
    .map((item) => item.trim().toLowerCase())
    .filter(Boolean);
  return Array.from(new Set(parsed.length > 0 ? parsed : ["admin@pedequat.com.br"]));
}

/** Retorna o e-mail principal do administrador (primeiro da lista). */
export function getAdminApprovalEmail(): string {
  return getAdminApprovalEmails()[0];
}

/** Assina uma string Base64URL com HMAC-SHA256 usando a chave secreta do servidor. */
function signData(data: string): string {
  return crypto
    .createHmac("sha256", getAuthSecret())
    .update(data)
    .digest("base64url");
}

/** Comparação em tempo constante para evitar ataques de timing. */
function safeEqual(a: string, b: string): boolean {
  const bufA = Buffer.from(a);
  const bufB = Buffer.from(b);
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

/** Cria um token de sessão assinado no formato `<payloadBase64>.<assinatura>`. */
export function createSessionToken(payload: Omit<SessionPayload, "exp">): string {
  const fullPayload: SessionPayload = {
    ...payload,
    exp: Math.floor(Date.now() / 1000) + SESSION_DURATION_SECONDS,
  };
  const encoded = Buffer.from(JSON.stringify(fullPayload)).toString("base64url");
  const signature = signData(encoded);
  return `${encoded}.${signature}`;
}

/** Valida assinatura e validade de um token de sessão. Retorna `null` se inválido. */
export function verifySessionToken(token?: string | null): SessionPayload | null {
  if (!token) return null;
  const parts = token.split(".");
  if (parts.length !== 2) return null;

  const [encoded, signature] = parts;
  const expected = signData(encoded);
  if (!safeEqual(signature, expected)) return null;

  try {
    const parsed = JSON.parse(
      Buffer.from(encoded, "base64url").toString("utf8")
    ) as SessionPayload;
    if (!parsed.exp || parsed.exp < Math.floor(Date.now() / 1000)) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

/** Grava o cookie HttpOnly de sessão na resposta do servidor. */
export async function setSessionCookie(
  payload: Omit<SessionPayload, "exp">
): Promise<void> {
  const token = createSessionToken(payload);
  const cookieStore = await cookies();
  cookieStore.set(SESSION_COOKIE_NAME, token, {
    httpOnly: true, // Invisível para JavaScript no navegador
    sameSite: "lax", // Proteção contra ataques CSRF
    secure: process.env.NODE_ENV === "production", // HTTPS obrigatório em produção
    path: "/",
    maxAge: SESSION_DURATION_SECONDS,
  });
}

/** Remove o cookie de sessão ao sair da conta. */
export async function clearSessionCookie(): Promise<void> {
  const cookieStore = await cookies();
  cookieStore.set(SESSION_COOKIE_NAME, "", {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 0,
  });
}

/** Lê a sessão autenticada da requisição atual (Server Components e API Routes). */
export async function getServerSession(): Promise<SessionPayload | null> {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  return verifySessionToken(token);
}

/** Gera hash seguro de senha (custo 10) para nunca salvar senha em texto puro. */
export async function hashPassword(plainPassword: string): Promise<string> {
  return bcrypt.hash(plainPassword, 10);
}

/** Compara senha digitada no login com o hash salvo no servidor. */
export async function verifyPassword(
  plainPassword: string,
  passwordHash: string
): Promise<boolean> {
  return bcrypt.compare(plainPassword, passwordHash);
}

/**
 * =============================================================================
 * Tokens Assinados de Aprovação por E-mail (fluxo de aceite de comerciantes)
 * =============================================================================
 * Quando um novo comerciante solicita cadastro em `/seja-parceiro`, geramos
 * links assinados com validade de 7 dias contendo o ID da loja e a ação
 * (`APPROVE` ou `REJECT`). Assim, somente quem recebeu o e-mail enviado para
 * `ADMIN_APPROVAL_EMAIL` (ou está logado no `/admin`) consegue aprovar a loja.
 */
interface ApprovalTokenPayload {
  storeId: string;
  action: "APPROVE" | "REJECT";
  adminEmail: string;
  exp: number;
}

export function createApprovalActionToken(
  storeId: string,
  action: "APPROVE" | "REJECT"
): string {
  const payload: ApprovalTokenPayload = {
    storeId,
    action,
    adminEmail: getAdminApprovalEmail(),
    exp: Math.floor(Date.now() / 1000) + 60 * 60 * 24 * 7, // 7 dias
  };
  const encoded = Buffer.from(JSON.stringify(payload)).toString("base64url");
  const sig = signData(`approval:${encoded}`);
  return `${encoded}.${sig}`;
}

export function verifyApprovalActionToken(
  token?: string | null
): ApprovalTokenPayload | null {
  if (!token) return null;
  const parts = token.split(".");
  if (parts.length !== 2) return null;

  const [encoded, sig] = parts;
  const expected = signData(`approval:${encoded}`);
  if (!safeEqual(sig, expected)) return null;

  try {
    const parsed = JSON.parse(
      Buffer.from(encoded, "base64url").toString("utf8")
    ) as ApprovalTokenPayload;

    if (!parsed.exp || parsed.exp < Math.floor(Date.now() / 1000)) {
      return null;
    }
    // Confere se o token ainda pertence ao e-mail admin configurado no servidor
    if (parsed.adminEmail !== getAdminApprovalEmail()) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}
