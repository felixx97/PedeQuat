/**
 * =============================================================================
 * GET /api/admin/approve-by-token — Aprovação Direta pelo Link do E-mail
 * =============================================================================
 * Quando o administrador clica em "Aprovar Comércio" ou "Recusar" no e-mail
 * enviado para ADMIN_APPROVAL_EMAIL, esta rota:
 * 1. Verifica a assinatura criptográfica HMAC-SHA256 do token e a validade.
 * 2. Aplica a aprovação ou recusa da loja no servidor.
 * 3. Redireciona para `/admin?decision=...` com confirmação visual.
 */

import { NextResponse } from "next/server";
import { verifyApprovalActionToken } from "@/lib/auth/session";
import { storesRepo } from "@/lib/repositories";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const token = searchParams.get("token");

  const payload = verifyApprovalActionToken(token);
  if (!payload) {
    return new NextResponse(
      `<!doctype html><html lang="pt-BR"><body style="font-family:sans-serif;padding:40px;background:#F9FAF8;color:#1E293B;text-align:center;">
        <h1 style="color:#DC2626;">Link inválido ou expirado</h1>
        <p>Este link de aprovação não é válido ou já expirou. Acesse o painel administrativo do PedeQuat para revisar a solicitação.</p>
        <a href="/admin" style="display:inline-block;margin-top:16px;padding:12px 20px;background:#1B6B44;color:#fff;border-radius:10px;text-decoration:none;font-weight:bold;">Abrir Painel Admin</a>
      </body></html>`,
      { status: 400, headers: { "Content-Type": "text/html; charset=utf-8" } }
    );
  }

  // Verifica se a loja ainda está pendente (evita sobrescrever se o admin já decidiu no painel ou em outro e-mail)
  const existing = await storesRepo.findById(payload.storeId);
  if (!existing) {
    return NextResponse.redirect(new URL("/admin", request.url));
  }

  if (existing.status !== "PENDING") {
    const statusLabel =
      existing.status === "APPROVED"
        ? "já foi aprovada e está ativa"
        : existing.status === "DISABLED"
        ? "está atualmente desativada"
        : "já foi recusada anteriormente";
    return new NextResponse(
      `<!doctype html><html lang="pt-BR"><body style="font-family:sans-serif;padding:40px;background:#F9FAF8;color:#1E293B;text-align:center;">
        <div style="max-width:480px;margin:0 auto;background:#fff;border:1px solid #E2E8F0;border-radius:16px;padding:28px;">
          <h1 style="color:#1B6B44;margin-top:0;">Solicitação já analisada</h1>
          <p style="line-height:1.5;">A loja <strong>${existing.name}</strong> ${statusLabel}. Nenhuma alteração duplicada foi aplicada.</p>
          <a href="/admin" style="display:inline-block;margin-top:16px;padding:12px 20px;background:#1B6B44;color:#fff;border-radius:10px;text-decoration:none;font-weight:bold;">Ir para o Painel Admin</a>
        </div>
      </body></html>`,
      { status: 200, headers: { "Content-Type": "text/html; charset=utf-8" } }
    );
  }

  const nextStatus = payload.action === "APPROVE" ? "APPROVED" : "REJECTED";
  const updated = await storesRepo.setApprovalStatus(payload.storeId, nextStatus);

  if (!updated) {
    return NextResponse.redirect(new URL("/admin", request.url));
  }

  const title =
    nextStatus === "APPROVED"
      ? `Comércio aprovado: ${updated.name}`
      : `Solicitação recusada: ${updated.name}`;
  const description =
    nextStatus === "APPROVED"
      ? "A loja já está visível para os moradores de Quatipuru e o comerciante já pode acessar o painel /lojista."
      : "A solicitação foi marcada como recusada e a loja permanece oculta.";

  return new NextResponse(
    `<!doctype html><html lang="pt-BR"><body style="font-family:sans-serif;padding:40px;background:#F9FAF8;color:#1E293B;text-align:center;">
      <div style="max-width:480px;margin:0 auto;background:#fff;border:1px solid #E2E8F0;border-radius:16px;padding:28px;">
        <h1 style="color:${nextStatus === "APPROVED" ? "#1B6B44" : "#DC2626"};margin-top:0;">${title}</h1>
        <p style="line-height:1.5;">${description}</p>
        <a href="/admin" style="display:inline-block;margin-top:16px;padding:12px 20px;background:#1B6B44;color:#fff;border-radius:10px;text-decoration:none;font-weight:bold;">Ir para o Painel Admin</a>
      </div>
    </body></html>`,
    { status: 200, headers: { "Content-Type": "text/html; charset=utf-8" } }
  );
}
