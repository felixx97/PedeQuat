/**
 * =============================================================================
 * POST /api/profile/avatar — Upload de Foto de Perfil do Cliente (MySQL)
 * =============================================================================
 * Permite que qualquer usuário autenticado envie sua foto de perfil (do celular
 * ou PC), comprimida no navegador e salva na tabela `media_assets` do MySQL.
 */

import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth/guards";
import { mediaRepo, storesRepo, usersRepo } from "@/lib/repositories";

const ALLOWED_TYPES = new Set(["image/webp", "image/jpeg", "image/png"]);
const MAX_BYTES = 450 * 1024; // 450 KB

export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json(
      { error: "Faça login para enviar sua foto de perfil." },
      { status: 401 }
    );
  }

  const formData = await request.formData().catch(() => null);
  const file = formData?.get("file");

  if (!(file instanceof File)) {
    return NextResponse.json(
      { error: "Nenhuma imagem enviada." },
      { status: 400 }
    );
  }

  if (!ALLOWED_TYPES.has(file.type)) {
    return NextResponse.json(
      { error: "Formato inválido. Envie JPG, PNG ou WebP." },
      { status: 400 }
    );
  }

  if (file.size <= 0 || file.size > MAX_BYTES) {
    return NextResponse.json(
      { error: "Imagem muito grande (limite de 450 KB após compressão)." },
      { status: 400 }
    );
  }

  const buffer = Buffer.from(await file.arrayBuffer());
  const saved = await mediaRepo.save({
    mimeType: file.type,
    buffer,
  });

  const updatedUser = await usersRepo.updateProfile(user.id, {
    avatarUrl: saved.url,
  });

  // Se o usuário for um lojista, sincroniza a foto também como logo da loja
  // para refletir automaticamente nos banners, buscas e perfil da loja!
  if (user.role === "MERCHANT") {
    const ownedStore = await storesRepo.findByOwnerId(user.id);
    if (ownedStore) {
      await storesRepo.updateSettings(ownedStore.id, { logoUrl: saved.url });
    }
  }

  return NextResponse.json(
    { url: saved.url, sizeBytes: saved.sizeBytes, user: updatedUser },
    { status: 201 }
  );
}
