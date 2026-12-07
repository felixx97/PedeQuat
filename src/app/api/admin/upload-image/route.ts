/**
 * =============================================================================
 * POST /api/admin/upload-image — Upload de Logo, Banner ou Foto pelo Admin
 * =============================================================================
 */

import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/auth/guards";
import { mediaRepo } from "@/lib/repositories";

const ALLOWED_TYPES = new Set(["image/webp", "image/jpeg", "image/png"]);
const MAX_BYTES = 600 * 1024;

export async function POST(request: Request) {
  const auth = await requireAdmin();
  if (!auth.ok) return auth.response;

  const formData = await request.formData().catch(() => null);
  const file = formData?.get("file");
  const storeId = formData?.get("storeId");

  if (!(file instanceof File)) {
    return NextResponse.json({ error: "Nenhuma imagem enviada." }, { status: 400 });
  }
  if (!ALLOWED_TYPES.has(file.type)) {
    return NextResponse.json(
      { error: "Formato inválido. Envie JPG, PNG ou WebP." },
      { status: 400 }
    );
  }
  if (file.size <= 0 || file.size > MAX_BYTES) {
    return NextResponse.json(
      { error: "Imagem excede 600 KB após compressão." },
      { status: 400 }
    );
  }

  const buffer = Buffer.from(await file.arrayBuffer());
  const saved = await mediaRepo.save({
    mimeType: file.type,
    buffer,
    uploadedByStoreId: typeof storeId === "string" ? storeId : undefined,
  });

  return NextResponse.json(saved, { status: 201 });
}
