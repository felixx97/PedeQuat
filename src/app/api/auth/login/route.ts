/**
 * =============================================================================
 * POST /api/auth/login — Autenticação Segura (Cookie HttpOnly no Servidor)
 * =============================================================================
 */

import { NextResponse } from "next/server";
import { loginSchema } from "@/lib/validation/schemas";
import { checkRateLimit, getClientIp } from "@/lib/security/rate-limit";
import { setSessionCookie, verifyPassword } from "@/lib/auth/session";
import { toPublicUser, usersRepo } from "@/lib/repositories";

export async function POST(request: Request) {
  const ip = getClientIp(request);
  const limit = checkRateLimit(`login:${ip}`, 15, 60_000);
  if (!limit.allowed) {
    return NextResponse.json(
      {
        error: `Muitas tentativas de login. Tente novamente em ${limit.retryAfterSeconds}s.`,
      },
      { status: 429 }
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Corpo da requisição inválido." }, { status: 400 });
  }

  const parsed = loginSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Dados inválidos." },
      { status: 400 }
    );
  }

  const user = await usersRepo.findByEmail(parsed.data.email);
  if (!user) {
    return NextResponse.json(
      { error: "E-mail ou senha incorretos." },
      { status: 401 }
    );
  }

  const passwordValid = await verifyPassword(
    parsed.data.password,
    user.passwordHash
  );
  if (!passwordValid) {
    return NextResponse.json(
      { error: "E-mail ou senha incorretos." },
      { status: 401 }
    );
  }

  await setSessionCookie({
    userId: user.id,
    email: user.email,
    role: user.role,
  });

  const publicUser = await toPublicUser(user);

  // Define o destino pós-login conforme o papel e aprovação do usuário
  let redirectTo = "/";
  if (publicUser.role === "ADMIN") {
    redirectTo = "/admin";
  } else if (publicUser.role === "MERCHANT") {
    redirectTo =
      publicUser.storeStatus === "APPROVED"
        ? "/lojista"
        : "/lojista/aguardando-aprovacao";
  }

  return NextResponse.json({ user: publicUser, redirectTo });
}
