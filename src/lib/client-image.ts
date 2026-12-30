/**
 * =============================================================================
 * src/lib/client-image.ts — Compressão de Imagens no Navegador (WebP / JPEG)
 * =============================================================================
 * Utilitário único compartilhado por todo o front-end (perfil do cliente,
 * cadastro de produtos, logo/banner da loja e painel administrativo),
 * eliminando duplicação de código e mantendo uploads ultra-leves para redes
 * móveis 3G/4G (RNF02).
 */

export async function compressClientImage(
  file: File,
  maxDim = 720,
  maxBytes = 550 * 1024
): Promise<Blob> {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, maxDim / Math.max(bitmap.width, bitmap.height));
  const width = Math.max(1, Math.round(bitmap.width * scale));
  const height = Math.max(1, Math.round(bitmap.height * scale));

  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) {
    bitmap.close();
    throw new Error("Não foi possível preparar o canvas da imagem.");
  }
  ctx.drawImage(bitmap, 0, 0, width, height);
  bitmap.close();

  const encode = (type: string, quality: number) =>
    new Promise<Blob | null>((resolve) =>
      canvas.toBlob((blob) => resolve(blob), type, quality)
    );

  const webp = await encode("image/webp", 0.82);
  if (webp && webp.type === "image/webp" && webp.size <= maxBytes) {
    return webp;
  }
  const jpeg = await encode("image/jpeg", 0.84);
  if (jpeg) return jpeg;
  throw new Error("Não foi possível comprimir a imagem.");
}
