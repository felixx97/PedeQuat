/**
 * =============================================================================
 * GET & PATCH /api/admin/stores — Aprovação Exclusiva do Administrador
 * =============================================================================
 * Somente o administrador autenticado (cujo e-mail bate com ADMIN_APPROVAL_EMAIL
 * no servidor) pode listar todas as solicitações e aprovar/recusar comércios.
 */

import { NextResponse } from "next/server";
import { z } from "zod";
import { requireAdmin } from "@/lib/auth/guards";
import { citiesRepo, emailsRepo, storesRepo } from "@/lib/repositories";

const decisionSchema = z.object({
  storeId: z.string().min(1),
  status: z.enum(["APPROVED", "REJECTED", "DISABLED"]),
  rejectionReason: z.string().trim().max(240).optional(),
});

export async function GET() {
  const auth = await requireAdmin();
  if (!auth.ok) return auth.response;

  const [stores, cities, emailLogs] = await Promise.all([
    storesRepo.listAllForAdmin(),
    citiesRepo.listAll(),
    emailsRepo.listAll(),
  ]);

  return NextResponse.json({
    stores,
    cities,
    emailLogs,
  });
}

export async function PATCH(request: Request) {
  const auth = await requireAdmin();
  if (!auth.ok) return auth.response;

  const body = await request.json().catch(() => null);
  const parsed = decisionSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Decisão inválida." }, { status: 400 });
  }

  const updated = await storesRepo.setApprovalStatus(
    parsed.data.storeId,
    parsed.data.status,
    parsed.data.rejectionReason
  );

  if (!updated) {
    return NextResponse.json({ error: "Loja não encontrada." }, { status: 404 });
  }

  return NextResponse.json({ store: updated });
}
