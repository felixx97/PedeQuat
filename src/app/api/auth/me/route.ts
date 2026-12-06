/**
 * =============================================================================
 * GET & PATCH /api/auth/me — Consulta e Atualiza o Perfil do Usuário Logado
 * =============================================================================
 */

import { NextResponse } from "next/server";
import { z } from "zod";
import { getCurrentUser } from "@/lib/auth/guards";
import { usersRepo } from "@/lib/repositories";

const updateProfileSchema = z.object({
  name: z.string().trim().min(2).optional(),
  phone: z.string().trim().min(8).optional(),
  avatarUrl: z.string().trim().max(500).optional(),
  defaultAddress: z.string().trim().max(200).optional(),
  neighborhood: z.string().trim().max(100).optional(),
  addressReference: z.string().trim().max(200).optional(),
  deliveryNotes: z.string().trim().max(240).optional(),
});

export async function GET() {
  const user = await getCurrentUser();
  return NextResponse.json({ user });
}

export async function PATCH(request: Request) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Faça login para editar seu perfil." }, { status: 401 });
  }

  const body = await request.json().catch(() => null);
  const parsed = updateProfileSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Dados inválidos." }, { status: 400 });
  }

  const updated = await usersRepo.updateProfile(user.id, parsed.data);
  return NextResponse.json({ user: updated });
}
