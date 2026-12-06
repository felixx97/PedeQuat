/**
 * =============================================================================
 * src/lib/repositories/db-store.ts — Armazenamento Local Temporário (Servidor)
 * =============================================================================
 * Enquanto não conectamos o banco MySQL da Hostinger, este módulo persiste os
 * dados em `.local-data/store.json` (pasta bloqueada no .gitignore, que roda
 * apenas no servidor Node.js e nunca é exposta ao navegador).
 *
 * Quando você criar o banco MySQL na Hostinger:
 * → Nenhum componente visual ou rota precisa mudar! Basta substituir as funções
 *   de `src/lib/repositories/index.ts` pelas consultas Prisma/MySQL usando o
 *   modelo que já deixamos pronto em `database/schema.mysql.prisma`.
 */

import fs from "fs";
import path from "path";
import type { LocalDatabaseSnapshot } from "@/types/domain";
import { buildCatalogFromProducts, createInitialSeed } from "@/data/seed";

const DATA_DIR = path.join(process.cwd(), ".local-data");
const DATA_FILE = path.join(DATA_DIR, "store.json");
const MEDIA_DIR = path.join(DATA_DIR, "media");

/** Garante que a pasta `.local-data` exista e tenha um estado inicial válido. */
function ensureInitialized(): LocalDatabaseSnapshot {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }

  if (!fs.existsSync(DATA_FILE)) {
    const seed = createInitialSeed();
    fs.writeFileSync(DATA_FILE, JSON.stringify(seed, null, 2), "utf8");
    return seed;
  }

  try {
    const raw = fs.readFileSync(DATA_FILE, "utf8");
    const parsed = JSON.parse(raw) as LocalDatabaseSnapshot;
    if (!Array.isArray(parsed.catalogProducts)) {
      parsed.catalogProducts = buildCatalogFromProducts(parsed.products ?? []);
      fs.writeFileSync(DATA_FILE, JSON.stringify(parsed, null, 2), "utf8");
    }
    return parsed;
  } catch {
    // Se o arquivo local for corrompido durante um teste, recriamos o seed limpo
    const seed = createInitialSeed();
    fs.writeFileSync(DATA_FILE, JSON.stringify(seed, null, 2), "utf8");
    return seed;
  }
}

/** Salva um asset de mídia comprimido localmente quando rodando sem MySQL. */
export function writeLocalMediaAsset(
  id: string,
  mimeType: string,
  buffer: Buffer
): void {
  if (!fs.existsSync(MEDIA_DIR)) {
    fs.mkdirSync(MEDIA_DIR, { recursive: true });
  }
  const metaPath = path.join(MEDIA_DIR, `${id}.json`);
  const binPath = path.join(MEDIA_DIR, `${id}.bin`);
  fs.writeFileSync(
    metaPath,
    JSON.stringify({ id, mimeType, sizeBytes: buffer.length }),
    "utf8"
  );
  fs.writeFileSync(binPath, buffer);
}

/** Lê um asset de mídia salvo localmente quando rodando sem MySQL. */
export function readLocalMediaAsset(
  id: string
): { mimeType: string; buffer: Buffer } | null {
  const safeId = id.replace(/[^a-zA-Z0-9_-]/g, "");
  const metaPath = path.join(MEDIA_DIR, `${safeId}.json`);
  const binPath = path.join(MEDIA_DIR, `${safeId}.bin`);
  if (!fs.existsSync(metaPath) || !fs.existsSync(binPath)) return null;
  try {
    const meta = JSON.parse(fs.readFileSync(metaPath, "utf8")) as {
      mimeType: string;
    };
    const buffer = fs.readFileSync(binPath);
    return { mimeType: meta.mimeType || "image/webp", buffer };
  } catch {
    return null;
  }
}

/** Lê o snapshot atual do servidor. */
export function readDatabase(): LocalDatabaseSnapshot {
  return ensureInitialized();
}

/**
 * Executa uma alteração segura e grava imediatamente no disco local.
 * Retorna o resultado produzido pela função `updater`.
 */
export function mutateDatabase<T>(
  updater: (db: LocalDatabaseSnapshot) => T
): T {
  const db = ensureInitialized();
  const result = updater(db);
  fs.writeFileSync(DATA_FILE, JSON.stringify(db, null, 2), "utf8");
  return result;
}
