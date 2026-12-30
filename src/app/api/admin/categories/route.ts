/**
 * =============================================================================
 * GET & PATCH /api/admin/categories — Controle de Categorias na Tela Inicial
 * =============================================================================
 * Exclusivo para o Administrador (`requireAdmin()`):
 * Permite ativar ou ocultar cada categoria na vitrine da tela inicial e na
 * busca, conforme os comércios disponíveis na cidade (ex.: deixar apenas
 * "Mercados" enquanto ainda não há farmácias ou padarias cadastradas).
 */

import { NextResponse } from "next/server";
import { z } from "zod";
import { requireAdmin } from "@/lib/auth/guards";
import { platformSettingsRepo } from "@/lib/repositories";

const updateVisibleCategoriesSchema = z.object({
  visibleCategories: z.array(
    z.enum([
      "mercados",
      "padarias",
      "hortifruti",
      "acougue",
      "farmacias",
      "lanchonetes",
      "construcao",
      "variedades",
    ])
  ),
});

export async function GET() {
  const auth = await requireAdmin();
  if (!auth.ok) return auth.response;

  const visibleCategories =
    await platformSettingsRepo.getVisibleHomeCategories();
  return NextResponse.json({ visibleCategories });
}

export async function PATCH(request: Request) {
  const auth = await requireAdmin();
  if (!auth.ok) return auth.response;

  const body = await request.json().catch(() => null);
  const parsed = updateVisibleCategoriesSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Lista de categorias inválida." },
      { status: 400 }
    );
  }

  const visibleCategories = await platformSettingsRepo.setVisibleHomeCategories(
    parsed.data.visibleCategories
  );
  return NextResponse.json({ visibleCategories });
}
