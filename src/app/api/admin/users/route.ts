/**
 * =============================================================================
 * GET & DELETE /api/admin/users — Gestão Global de Usuários pelo Administrador
 * =============================================================================
 */

import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/auth/guards";
import { usersRepo } from "@/lib/repositories";

export async function GET() {
  const auth = await requireAdmin();
  if (!auth.ok) return auth.response;

  const users = await usersRepo.listAllPublic();
  return NextResponse.json({ users });
}

export async function DELETE(request: Request) {
  const auth = await requireAdmin();
  if (!auth.ok) return auth.response;

  const { searchParams } = new URL(request.url);
  const userId = searchParams.get("userId");
  if (!userId) {
    return NextResponse.json({ error: "userId obrigatório." }, { status: 400 });
  }
  if (userId === auth.user.id) {
    return NextResponse.json(
      { error: "Você não pode apagar sua própria conta de administrador." },
      { status: 400 }
    );
  }

  const deleted = await usersRepo.deleteUser(userId);
  if (!deleted) {
    return NextResponse.json(
      { error: "Usuário não encontrado ou protegido." },
      { status: 404 }
    );
  }
  return NextResponse.json({ ok: true });
}
