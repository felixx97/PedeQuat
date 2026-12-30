/**
 * =============================================================================
 * POST /api/merchant-applications — Solicitação de Cadastro de Novo Comerciante
 * =============================================================================
 * Fluxo seguro exigido pela regra de negócio do PedeQuat:
 * 1. Cria a conta do comerciante + loja com status inicial `PENDING`.
 * 2. A loja NÃO entra no ar e NÃO acessa `/lojista` até ser aceita.
 * 3. Dispara notificação para o e-mail do administrador (`ADMIN_APPROVAL_EMAIL`
 *    configurado no servidor) contendo links assinados de Aprovar/Recusar.
 */

import { NextResponse } from "next/server";
import { merchantApplicationSchema } from "@/lib/validation/schemas";
import { checkRateLimit, getClientIp } from "@/lib/security/rate-limit";
import { hashPassword, setSessionCookie } from "@/lib/auth/session";
import {
  emailsRepo,
  storesRepo,
  toPublicUser,
  usersRepo,
} from "@/lib/repositories";
import { sendMerchantApprovalEmail } from "@/lib/email/mailer";

export async function POST(request: Request) {
  const ip = getClientIp(request);
  const limit = checkRateLimit(`merchant-apply:${ip}`, 6, 60_000);
  if (!limit.allowed) {
    return NextResponse.json(
      { error: "Muitas solicitações seguidas. Aguarde um minuto." },
      { status: 429 }
    );
  }

  const body = await request.json().catch(() => null);
  const parsed = merchantApplicationSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Revise os dados informados." },
      { status: 400 }
    );
  }

  if (!parsed.data.acceptsDelivery && !parsed.data.acceptsPickup) {
    return NextResponse.json(
      { error: "Ative pelo menos Entrega em domicílio ou Retirada no balcão." },
      { status: 400 }
    );
  }

  if (await usersRepo.findByEmail(parsed.data.ownerEmail)) {
    return NextResponse.json(
      { error: "Este e-mail já possui cadastro no PedeQuat." },
      { status: 409 }
    );
  }

  const passwordHash = await hashPassword(parsed.data.password);
  const owner = await usersRepo.create({
    name: parsed.data.ownerName,
    email: parsed.data.ownerEmail,
    phone: parsed.data.ownerPhone,
    passwordHash,
    role: "MERCHANT",
    defaultAddress: parsed.data.address,
    neighborhood: parsed.data.neighborhood,
  });

  const store = await storesRepo.createPendingStore({
    ownerId: owner.id,
    name: parsed.data.storeName,
    category: parsed.data.category,
    layoutMode: parsed.data.layoutMode,
    description: parsed.data.description,
    address: parsed.data.address,
    neighborhood: parsed.data.neighborhood,
    whatsapp: parsed.data.whatsapp,
    pixKey: parsed.data.pixKey,
    openingHours: parsed.data.openingHours,
    acceptsDelivery: parsed.data.acceptsDelivery,
    acceptsPickup: parsed.data.acceptsPickup,
    deliveryFeeCents: parsed.data.deliveryFeeCents,
  });

  // Envia o aviso de aprovação para o administrador (ou salva prévia local em dev)
  const emailLog = await sendMerchantApprovalEmail({ store, owner });
  await emailsRepo.add(emailLog);

  // Autentica o comerciante para que ele consiga acompanhar a tela de "Aguardando Aprovação"
  await setSessionCookie({
    userId: owner.id,
    email: owner.email,
    role: owner.role,
  });

  return NextResponse.json(
    {
      user: await toPublicUser(owner),
      store: { id: store.id, name: store.name, status: store.status },
      message:
        "Solicitação enviada com sucesso! A administração do PedeQuat recebeu seu pedido de entrada e fará a validação.",
    },
    { status: 201 }
  );
}
