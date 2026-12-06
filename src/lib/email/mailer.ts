/**
 * =============================================================================
 * src/lib/email/mailer.ts — Envio de E-mails de Aprovação (Pronto p/ Hostinger)
 * =============================================================================
 * Responsável por avisar o administrador (`ADMIN_APPROVAL_EMAIL` no `.env.local`)
 * sempre que um novo comerciante solicitar cadastro em `/seja-parceiro`.
 *
 * Como funciona:
 * 1. Se `SMTP_HOST`, `SMTP_USER` e `SMTP_PASS` estiverem preenchidos (ex.: SMTP
 *    da Hostinger), envia o e-mail real via `nodemailer`.
 * 2. Enquanto estiver em desenvolvimento sem SMTP configurado, salva a prévia
 *    completa do e-mail (incluindo os links assinados de Aprovar/Recusar) no
 *    log do servidor para você visualizar e testar direto dentro do `/admin`.
 */

import nodemailer from "nodemailer";
import type { EmailNotificationLog, Store, UserRecord } from "@/types/domain";
import {
  createApprovalActionToken,
  getAdminApprovalEmail,
} from "@/lib/auth/session";

export async function sendMerchantApprovalEmail(params: {
  store: Store;
  owner: UserRecord;
}): Promise<EmailNotificationLog> {
  const adminEmail = getAdminApprovalEmail();
  const baseUrl =
    process.env.NEXT_PUBLIC_APP_URL?.replace(/\/$/, "") ||
    "http://localhost:3000";

  // Links criptograficamente assinados (HMAC-SHA256) válidos por 7 dias
  const approveToken = createApprovalActionToken(params.store.id, "APPROVE");
  const rejectToken = createApprovalActionToken(params.store.id, "REJECT");

  const approveUrl = `${baseUrl}/api/admin/approve-by-token?token=${encodeURIComponent(
    approveToken
  )}`;
  const rejectUrl = `${baseUrl}/api/admin/approve-by-token?token=${encodeURIComponent(
    rejectToken
  )}`;

  const subject = `[PedeQuat] Aprovação pendente: ${params.store.name}`;
  const textBody = [
    "Olá, Administrador do PedeQuat!",
    "",
    "Um novo comerciante solicitou entrada na plataforma e aguarda seu aceite:",
    `• Loja: ${params.store.name}`,
    `• Categoria: ${params.store.category}`,
    `• Responsável: ${params.owner.name} (${params.owner.email})`,
    `• WhatsApp: ${params.store.whatsapp}`,
    `• Endereço: ${params.store.address} — ${params.store.neighborhood}`,
    `• Chave Pix: ${params.store.pixKey}`,
    "",
    `Aprovar loja agora: ${approveUrl}`,
    `Recusar solicitação: ${rejectUrl}`,
    `Ou gerenciar no painel: ${baseUrl}/admin`,
  ].join("\n");

  const htmlBody = `
    <div style="font-family: Arial, sans-serif; max-width: 560px; margin: 0 auto; color: #1E293B; background: #F9FAF8; padding: 24px; border-radius: 16px;">
      <h2 style="color: #1B6B44; margin-top: 0;">Nova solicitação de comércio — PedeQuat</h2>
      <p>Um comerciante solicitou cadastro e aguarda sua aprovação para entrar no ar:</p>
      <div style="background: #FFFFFF; border: 1px solid #E2E8F0; border-radius: 12px; padding: 16px; margin: 16px 0;">
        <p style="margin: 4px 0;"><strong>Loja:</strong> ${params.store.name}</p>
        <p style="margin: 4px 0;"><strong>Responsável:</strong> ${params.owner.name} (${params.owner.email})</p>
        <p style="margin: 4px 0;"><strong>WhatsApp:</strong> ${params.store.whatsapp}</p>
        <p style="margin: 4px 0;"><strong>Endereço:</strong> ${params.store.address} — ${params.store.neighborhood}</p>
        <p style="margin: 4px 0;"><strong>Chave Pix:</strong> ${params.store.pixKey}</p>
      </div>
      <div style="margin: 20px 0;">
        <a href="${approveUrl}" style="display:inline-block; background:#1B6B44; color:#FFFFFF; padding:12px 20px; border-radius:10px; text-decoration:none; font-weight:bold; margin-right:8px;">Aprovar Comércio</a>
        <a href="${rejectUrl}" style="display:inline-block; background:#DC2626; color:#FFFFFF; padding:12px 20px; border-radius:10px; text-decoration:none; font-weight:bold;">Recusar</a>
      </div>
      <p style="font-size: 12px; color: #64748B;">Você também pode revisar todas as solicitações em <a href="${baseUrl}/admin">${baseUrl}/admin</a>.</p>
    </div>
  `;

  let deliveryMode: "SMTP" | "LOCAL_PREVIEW" = "LOCAL_PREVIEW";

  // Só tenta enviar via SMTP real se as credenciais da Hostinger estiverem no .env
  if (process.env.SMTP_HOST && process.env.SMTP_USER && process.env.SMTP_PASS) {
    try {
      const transporter = nodemailer.createTransport({
        host: process.env.SMTP_HOST,
        port: Number(process.env.SMTP_PORT || 465),
        secure: Number(process.env.SMTP_PORT || 465) === 465,
        auth: {
          user: process.env.SMTP_USER,
          pass: process.env.SMTP_PASS,
        },
      });

      await transporter.sendMail({
        from: process.env.SMTP_FROM || process.env.SMTP_USER,
        to: adminEmail,
        subject,
        text: textBody,
        html: htmlBody,
      });
      deliveryMode = "SMTP";
    } catch (err) {
      console.error("[PedeQuat Mailer] Falha ao enviar via SMTP, salvando prévia local:", err);
      deliveryMode = "LOCAL_PREVIEW";
    }
  } else {
    console.info(
      `[PedeQuat Mailer] Prévia de e-mail gerada para ${adminEmail} (SMTP ainda não configurado).`
    );
  }

  return {
    id: `mail-${Date.now()}`,
    to: adminEmail,
    subject,
    storeId: params.store.id,
    storeName: params.store.name,
    approveUrl,
    rejectUrl,
    textBody,
    deliveryMode,
    sentAt: new Date().toISOString(),
  };
}
