/**
 * =============================================================================
 * POST /api/auth/register — Cadastro Livre para Moradores / Clientes
 * =============================================================================
 * Qualquer consumidor pode se cadastrar livremente (papel fixo: CUSTOMER).
 * Comerciantes NÃO passam por esta rota — eles obrigatoriamente passam pelo
 * fluxo `/seja-parceiro` que exige aprovação do administrador.
 */

import { NextResponse } from "next/server";
import { customerRegisterSchema } from "@/lib/validation/schemas";
import { checkRateLimit, getClientIp } from "@/lib/security/rate-limit";
import { hashPassword, setSessionCookie } from "@/lib/auth/session";
import { toPublicUser, usersRepo } from "@/lib/repositories";

export async function POST(request: Request) {
  const ip = getClientIp(request);
  const limit = checkRateLimit(`register:${ip}`, 10, 60_000);
  if (!limit.allowed) {
    return NextResponse.json(
      { error: "Muitas tentativas de cadastro. Aguarde um minuto." },
      { status: 429 }
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Dados inválidos." }, { status: 400 });
  }

  const parsed = customerRegisterSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Preencha todos os campos." },
      { status: 400 }
    );
  }

  const existing = await usersRepo.findByEmail(parsed.data.email);
  if (existing) {
    return NextResponse.json(
      { error: "Já existe uma conta cadastrada com este e-mail." },
      { status: 409 }
    );
  }

  const passwordHash = await hashPassword(parsed.data.password);
  const user = await usersRepo.create({
    name: parsed.data.name,
    email: parsed.data.email,
    phone: parsed.data.phone,
    passwordHash,
    role: "CUSTOMER", // Papel travado no servidor: cliente nunca vira admin/lojista aqui
    defaultAddress: parsed.data.defaultAddress,
    neighborhood: parsed.data.neighborhood,
  });

  await setSessionCookie({
    userId: user.id,
    email: user.email,
    role: user.role,
  });

  return NextResponse.json({ user: await toPublicUser(user) }, { status: 201 });
}
