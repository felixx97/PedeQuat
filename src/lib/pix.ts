/**
 * =============================================================================
 * src/lib/pix.ts — Gerador Oficial de Pix Copia e Cola (BR Code / EMVCo BCB)
 * =============================================================================
 * Implementa a especificação oficial do Banco Central do Brasil para QR Code
 * Estático do Pix (EMV QRCPS-MPM), em TypeScript puro e sem taxas de gateway.
 *
 * Por que este módulo existe?
 * - Permite que qualquer loja cadastrada no PedeQuat receba 100% do valor
 *   diretamente na sua chave Pix (CPF, CNPJ, e-mail, celular ou chave aleatória).
 * - O código gerado já embute:
 *   1. A chave Pix normalizada da loja (Tag 26 / GUI `br.gov.bcb.pix`)
 *   2. O valor exato da compra em reais (Tag 54, ex.: `42.90`)
 *   3. O nome do comércio e a cidade (`QUATIPURU`)
 *   4. O identificador do pedido (`txid`, ex.: `PEDEQUAT1088`) na Tag 62
 *   5. O checksum obrigatório CRC16-CCITT (Tag 63, polinômio 0x1021)
 *
 * Compatível com todos os bancos brasileiros (Nubank, Itaú, Bradesco, BB,
 * Caixa, Inter, Mercado Pago, PicPay, Santander, PagBank, etc.).
 */

/**
 * Valida dígitos verificadores de CPF (módulo 11) para diferenciar
 * automaticamente um CPF (11 dígitos) de um celular brasileiro (11 dígitos).
 */
function isValidCpfDigits(digits: string): boolean {
  if (!/^\d{11}$/.test(digits)) return false;
  if (/^(\d)\1{10}$/.test(digits)) return false;

  let sum = 0;
  for (let i = 0; i < 9; i++) {
    sum += Number(digits[i]) * (10 - i);
  }
  let check1 = (sum * 10) % 11;
  if (check1 === 10) check1 = 0;
  if (check1 !== Number(digits[9])) return false;

  sum = 0;
  for (let i = 0; i < 10; i++) {
    sum += Number(digits[i]) * (11 - i);
  }
  let check2 = (sum * 10) % 11;
  if (check2 === 10) check2 = 0;
  return check2 === Number(digits[10]);
}

/**
 * Normaliza a chave Pix cadastrada pelo lojista para o formato exato exigido
 * pelo DICT do Banco Central:
 * - E-mail: minúsculas sem espaços
 * - Chave aleatória (UUID): minúsculas sem espaços
 * - Telefone: formato internacional E.164 (`+5591987654321`)
 * - CPF / CNPJ: somente dígitos (11 ou 14)
 */
export function normalizePixKey(rawKey: string): string {
  const trimmed = rawKey.trim();
  if (!trimmed) return "";

  // E-mail
  if (trimmed.includes("@")) {
    return trimmed.toLowerCase();
  }

  // Chave aleatória (UUID v4)
  if (
    /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
      trimmed
    )
  ) {
    return trimmed.toLowerCase();
  }

  // Telefone já com sinal de + (E.164)
  if (trimmed.startsWith("+")) {
    return `+${trimmed.replace(/\D/g, "")}`;
  }

  const digits = trimmed.replace(/\D/g, "");

  // Se o texto original tem parênteses `(91) 9...`, é certamente telefone
  if (/[()]/.test(trimmed)) {
    if (digits.length === 10 || digits.length === 11) {
      return `+55${digits}`;
    }
    if (digits.startsWith("55") && (digits.length === 12 || digits.length === 13)) {
      return `+${digits}`;
    }
  }

  // CNPJ (14 dígitos)
  if (digits.length === 14) {
    return digits;
  }

  // Telefone com DDI 55 (12 ou 13 dígitos)
  if (digits.startsWith("55") && (digits.length === 12 || digits.length === 13)) {
    return `+${digits}`;
  }

  // 11 dígitos: pode ser CPF ou celular com DDD
  if (digits.length === 11) {
    // Se tem pontos (000.000.000-00) ou passa na validação de CPF, trata como CPF
    if (trimmed.includes(".") || isValidCpfDigits(digits)) {
      return digits;
    }
    // Caso contrário, se o 3º dígito for 9 (celular BR), formata como +55
    if (digits[2] === "9") {
      return `+55${digits}`;
    }
    return digits;
  }

  // Telefone fixo com DDD (10 dígitos)
  if (digits.length === 10) {
    return `+55${digits}`;
  }

  return trimmed;
}

/**
 * Remove acentos e caracteres especiais fora do padrão ASCII do EMVCo,
 * mantendo o texto legível em qualquer aplicativo bancário.
 */
function sanitizeEmvText(text: string, maxLength: number): string {
  const clean = text
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^A-Za-z0-9 \-./]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .toUpperCase();

  return (clean || "PEDEQUAT").slice(0, maxLength);
}

/**
 * Sanitiza o TxID (identificador de referência do pedido no Pix Estático):
 * aceita apenas letras e números, de 1 a 25 caracteres, ou `***`.
 */
function sanitizeTxid(txid?: string): string {
  if (!txid) return "***";
  const clean = txid.replace(/[^A-Za-z0-9]/g, "").toUpperCase().slice(0, 25);
  return clean || "***";
}

/**
 * Monta um campo EMV no formato TLV (Tag + Length em 2 dígitos + Value).
 */
function tlv(tag: string, value: string): string {
  const length = String(value.length).padStart(2, "0");
  return `${tag}${length}${value}`;
}

/**
 * Calcula o checksum CRC16-CCITT (polinômio 0x1021, valor inicial 0xFFFF)
 * exigido pelo Banco Central no final de todo BR Code Pix (Tag 63).
 */
export function computeCrc16Ccitt(payload: string): string {
  let crc = 0xffff;
  for (let i = 0; i < payload.length; i++) {
    crc ^= payload.charCodeAt(i) << 8;
    for (let bit = 0; bit < 8; bit++) {
      if ((crc & 0x8000) !== 0) {
        crc = ((crc << 1) ^ 0x1021) & 0xffff;
      } else {
        crc = (crc << 1) & 0xffff;
      }
    }
  }
  return crc.toString(16).toUpperCase().padStart(4, "0");
}

export interface BuildPixPayloadInput {
  /** Chave Pix do lojista (CPF, CNPJ, e-mail, celular ou chave aleatória). */
  pixKey: string;
  /** Nome da loja recebedora (será normalizado para até 25 caracteres ASCII). */
  merchantName: string;
  /** Cidade do comércio (padrão: Quatipuru). */
  merchantCity?: string;
  /** Valor exato da compra em centavos (ex.: 4290 → "42.90"). */
  amountCents?: number;
  /** Código do pedido para conciliação no extrato (ex.: "PEDEQUAT1088"). */
  txid?: string;
  /** Descrição curta opcional (aparece em alguns bancos). */
  description?: string;
}

/**
 * Gera a string completa do **Pix Copia e Cola (BR Code EMV)** pronta para
 * ser convertida em QR Code ou copiada diretamente no app do banco.
 *
 * Retorna `null` caso a loja ainda não tenha uma chave Pix preenchida.
 */
export function buildPixPayload(input: BuildPixPayloadInput): string | null {
  const key = normalizePixKey(input.pixKey);
  if (!key) return null;

  const merchantName = sanitizeEmvText(input.merchantName, 25);
  const merchantCity = sanitizeEmvText(input.merchantCity || "Quatipuru", 15);
  const txid = sanitizeTxid(input.txid);

  // Tag 26 — Merchant Account Information (Pix)
  const guiField = tlv("00", "br.gov.bcb.pix");
  const keyField = tlv("01", key);
  const descField = input.description
    ? tlv("02", sanitizeEmvText(input.description, 35))
    : "";
  const merchantAccountInfo = tlv("26", `${guiField}${keyField}${descField}`);

  // Tag 54 — Valor exato da transação (somente se > 0)
  const amountField =
    input.amountCents && input.amountCents > 0
      ? tlv("54", (input.amountCents / 100).toFixed(2))
      : "";

  // Tag 62 — Additional Data Field (TxID)
  const additionalData = tlv("62", tlv("05", txid));

  const payloadWithoutCrc = [
    tlv("00", "01"), // Payload Format Indicator
    merchantAccountInfo,
    tlv("52", "0000"), // Merchant Category Code
    tlv("53", "986"), // Moeda: Real Brasileiro (ISO 4217)
    amountField,
    tlv("58", "BR"), // País
    tlv("59", merchantName),
    tlv("60", merchantCity),
    additionalData,
    "6304", // Início da Tag 63 (CRC16 com tamanho 04)
  ].join("");

  const crc = computeCrc16Ccitt(payloadWithoutCrc);
  return `${payloadWithoutCrc}${crc}`;
}
