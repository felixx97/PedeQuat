/**
 * =============================================================================
 * src/lib/auth/guards.ts — Guardas de Autorização no Servidor (RBAC)
 * =============================================================================
 * Centraliza a verificação de quem está chamando cada rota de API ou página
 * protegida:
 * - `requireSession()`: exige usuário logado (qualquer papel).
 * - `requireApprovedMerchant()`: exige papel MERCHANT + loja com status APPROVED.
 * - `requireAdmin()`: exige papel ADMIN com o e-mail configurado no servidor.
 */

import { NextResponse } from "next/server";
import { getAdminApprovalEmail, getServerSession } from "@/lib/auth/session";
import { storesRepo, toPublicUser, usersRepo } from "@/lib/repositories";
import type { PublicUser, Store } from "@/types/domain";

export async function getCurrentUser(): Promise<PublicUser | null> {
  const session = await getServerSession();
  if (!session) return null;
  const user = await usersRepo.findById(session.userId);
  if (!user) return null;
  return toPublicUser(user);
}

export async function requireApprovedMerchant(): Promise<
  | { ok: true; user: PublicUser; store: Store }
  | { ok: false; response: NextResponse }
> {
  const session = await getServerSession();
  if (!session) {
    return {
      ok: false,
      response: NextResponse.json(
        { error: "Faça login para acessar o painel do comerciante." },
        { status: 401 }
      ),
    };
  }

  const user = await usersRepo.findById(session.userId);
  if (!user || user.role !== "MERCHANT") {
    return {
      ok: false,
      response: NextResponse.json(
        { error: "Acesso restrito a contas de comerciantes." },
        { status: 403 }
      ),
    };
  }

  const store = await storesRepo.findByOwnerId(user.id);
  if (!store) {
    return {
      ok: false,
      response: NextResponse.json(
        { error: "Nenhum comércio vinculado a esta conta." },
        { status: 404 }
      ),
    };
  }

  if (store.status !== "APPROVED") {
    return {
      ok: false,
      response: NextResponse.json(
        {
          error:
            store.status === "PENDING"
              ? "Seu comércio ainda está aguardando aprovação da administração do PedeQuat."
              : "Sua solicitação de comércio não foi aprovada.",
          storeStatus: store.status,
        },
        { status: 403 }
      ),
    };
  }

  return { ok: true, user: await toPublicUser(user), store };
}

export async function requireAdmin(): Promise<
  | { ok: true; user: PublicUser }
  | { ok: false; response: NextResponse }
> {
  const session = await getServerSession();
  if (!session) {
    return {
      ok: false,
      response: NextResponse.json(
        { error: "Autenticação obrigatória." },
        { status: 401 }
      ),
    };
  }

  const user = await usersRepo.findById(session.userId);
  const allowedAdminEmail = getAdminApprovalEmail();

  if (
    !user ||
    user.role !== "ADMIN" ||
    user.email.trim().toLowerCase() !== allowedAdminEmail
  ) {
    return {
      ok: false,
      response: NextResponse.json(
        { error: "Acesso restrito ao administrador autorizado do PedeQuat." },
        { status: 403 }
      ),
    };
  }

  return { ok: true, user: await toPublicUser(user) };
}
