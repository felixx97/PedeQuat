/**
 * =============================================================================
 * GET /api/media/[id] — Entrega Otimizada de Fotos Salvas no Banco
 * =============================================================================
 * Serve imagens enviadas pelos lojistas com cabeçalho de cache imutável de 1 ano
 * para carregar instantaneamente em redes móveis 3G/4G (RNF02).
 */

import { NextResponse } from "next/server";
import { mediaRepo } from "@/lib/repositories";

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const asset = await mediaRepo.getById(id);

  if (!asset) {
    return NextResponse.json({ error: "Imagem não encontrada." }, { status: 404 });
  }

  return new NextResponse(new Uint8Array(asset.buffer), {
    status: 200,
    headers: {
      "Content-Type": asset.mimeType,
      "Content-Length": String(asset.buffer.length),
      "Cache-Control": "public, max-age=31536000, immutable",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
