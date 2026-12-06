/**
 * =============================================================================
 * POST /api/merchant/upload-image — Upload Seguro de Foto Comprimida (MySQL)
 * =============================================================================
 * Recebe a imagem já otimizada no navegador (WebP/JPEG/PNG até 600KB), valida
 * o tipo MIME real e grava na tabela `media_assets` do MySQL (ou pasta local
 * em dev). Retorna `/api/media/<id>` para uso imediato e compartilhamento no
 * Catálogo Mestre Comunitário sem perder fotos em reimplantações da Hostinger.
 */

import { NextResponse } from "next/server";
import { requireApprovedMerchant } from "@/lib/auth/guards";
import { mediaRepo } from "@/lib/repositories";

const ALLOWED_TYPES = new Set(["image/webp", "image/jpeg", "image/png"]);
const MAX_BYTES = 600 * 1024; // 600 KB (imagens vêm comprimidas em ~50-120KB)

export async function POST(request: Request) {
  const auth = await requireApprovedMerchant();
  if (!auth.ok) return auth.response;

  const formData = await request.formData().catch(() => null);
  const file = formData?.get("file");

  if (!(file instanceof File)) {
    return NextResponse.json(
      { error: "Nenhuma imagem recebida." },
      { status: 400 }
    );
  }

  if (!ALLOWED_TYPES.has(file.type)) {
    return NextResponse.json(
      { error: "Formato não suportado. Envie JPG, PNG ou WebP." },
      { status: 400 }
    );
  }

  if (file.size <= 0 || file.size > MAX_BYTES) {
    return NextResponse.json(
      { error: "Imagem muito grande (limite de 600 KB após compressão)." },
      { status: 400 }
    );
  }

  const arrayBuffer = await file.arrayBuffer();
  const buffer = Buffer.from(arrayBuffer);

  const saved = await mediaRepo.save({
    mimeType: file.type,
    buffer,
    uploadedByStoreId: auth.store.id,
  });

  return NextResponse.json(saved, { status: 201 });
}
