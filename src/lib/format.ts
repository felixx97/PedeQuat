/**
 * =============================================================================
 * src/lib/format.ts — Funções Utilitárias de Formatação, Categorias e WhatsApp
 * =============================================================================
 * Contém apenas funções puras de formatação visual (dinheiro, status, links de
 * WhatsApp e catálogo de categorias) que podem ser usadas tanto no servidor
 * quanto no navegador — sem nenhuma informação sensível.
 */

import type {
  FulfillmentType,
  Order,
  OrderStatus,
  PaymentMethod,
  StoreCategorySlug,
  StorefrontLayoutMode,
} from "@/types/domain";

/** Converte centavos (ex.: 2640) para moeda brasileira ("R$ 26,40"). */
export function formatBRL(cents: number): string {
  return new Intl.NumberFormat("pt-BR", {
    style: "currency",
    currency: "BRL",
  }).format(cents / 100);
}

/**
 * Máscara automática de moeda brasileira (estilo caixa/banco) para inputs:
 * - Digita "8" -> "0,08"
 * - Digita "890" -> "8,90"
 * - Digita "125000" -> "1.250,00"
 * Evita que o lojista precise digitar vírgula ou ponto manualmente.
 */
export function formatCurrencyMask(raw: string, allowEmpty = false): string {
  const digits = raw.replace(/\D/g, "");
  if (!digits) return allowEmpty ? "" : "0,00";
  const cents = Math.min(Number(digits), 99_999_999);
  if (allowEmpty && cents === 0) return "";
  return (cents / 100).toLocaleString("pt-BR", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

/**
 * Converte um valor formatado pela máscara brasileira ("1.250,00" ou "8,90")
 * diretamente para centavos inteiros (125000 ou 890), sem erro de ponto flutuante.
 */
export function parseCurrencyMaskToCents(masked: string): number {
  const digits = masked.replace(/\D/g, "");
  if (!digits) return 0;
  return Math.min(Number(digits), 99_999_999);
}

/** Converte centavos numéricos (ex.: 890) para a máscara inicial do input ("8,90"). */
export function centsToCurrencyMask(
  cents?: number | null,
  allowEmpty = false
): string {
  if (!cents || cents <= 0) return allowEmpty ? "" : "0,00";
  return (cents / 100).toLocaleString("pt-BR", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

/** Passo padrão de fração para produtos vendidos por peso (250g = 0,25 kg). */
export const KG_STEP_GRAMS = 250;

/** Opções rápidas de peso exibidas ao cliente em produtos vendidos por Kg. */
export const KG_QUICK_WEIGHTS = [250, 500, 750, 1000, 1500, 2000] as const;

/**
 * Formata gramas em rótulo humano brasileiro:
 * - 250 -> "250g"
 * - 500 -> "500g"
 * - 1000 -> "1kg"
 * - 1500 -> "1,5kg"
 * - 1250 -> "1,25kg"
 */
export function formatWeightGrams(grams: number): string {
  const safe = Math.max(KG_STEP_GRAMS, Math.round(grams));
  if (safe < 1000) return `${safe}g`;
  const kg = safe / 1000;
  const formatted = Number.isInteger(kg)
    ? String(kg)
    : kg.toFixed(2).replace(/0$/, "").replace(".", ",");
  return `${formatted}kg`;
}

/** Calcula o valor em centavos para um peso em gramas a partir do preço por 1 kg. */
export function calcWeightedPriceCents(
  pricePerKgCents: number,
  weightGrams: number
): number {
  return Math.round((pricePerKgCents * weightGrams) / 1000);
}

/** Calcula o percentual de desconto entre preço normal e preço promocional. */
export function calcDiscountPercent(
  priceCents: number,
  promoPriceCents?: number
): number | null {
  if (!promoPriceCents || promoPriceCents >= priceCents || priceCents <= 0) {
    return null;
  }
  return Math.round(((priceCents - promoPriceCents) / priceCents) * 100);
}

/** Retorna o preço efetivo (promocional se existir, senão o preço normal). */
export function getEffectivePriceCents(product: {
  priceCents: number;
  promoPriceCents?: number;
}): number {
  if (
    product.promoPriceCents &&
    product.promoPriceCents > 0 &&
    product.promoPriceCents < product.priceCents
  ) {
    return product.promoPriceCents;
  }
  return product.priceCents;
}

/** Metadados oficiais das categorias de comércio de cidades pequenas (RF02). */
export const STORE_CATEGORIES: Array<{
  slug: StoreCategorySlug;
  label: string;
  shortLabel: string;
  description: string;
  iconKey:
    | "store"
    | "croissant"
    | "leaf"
    | "beef"
    | "pill"
    | "utensils"
    | "hammer"
    | "shopping-bag";
  accentBg: string;
  accentText: string;
}> = [
  {
    slug: "mercados",
    label: "Mercados & Mercearias",
    shortLabel: "Mercados",
    description: "Alimentos básicos, frios, bebidas e compras do dia a dia",
    iconKey: "store",
    accentBg: "bg-emerald-50",
    accentText: "text-[#1B6B44]",
  },
  {
    slug: "padarias",
    label: "Padarias & Confeitarias",
    shortLabel: "Padarias",
    description: "Pão francês quentinho, bolos caseiros e café da manhã",
    iconKey: "croissant",
    accentBg: "bg-amber-50",
    accentText: "text-amber-700",
  },
  {
    slug: "hortifruti",
    label: "Hortifrúti & Feira",
    shortLabel: "Hortifrúti",
    description: "Frutas, verduras e produtos da agricultura familiar local",
    iconKey: "leaf",
    accentBg: "bg-green-50",
    accentText: "text-green-700",
  },
  {
    slug: "acougue",
    label: "Açougue & Peixaria",
    shortLabel: "Açougue",
    description: "Carnes frescas, peixes regionais e cortes para churrasco",
    iconKey: "beef",
    accentBg: "bg-rose-50",
    accentText: "text-rose-700",
  },
  {
    slug: "farmacias",
    label: "Farmácias",
    shortLabel: "Farmácias",
    description: "Medicamentos, higiene pessoal e cuidados diários",
    iconKey: "pill",
    accentBg: "bg-sky-50",
    accentText: "text-sky-700",
  },
  {
    slug: "lanchonetes",
    label: "Lanchonetes, Pizzarias & Restaurantes",
    shortLabel: "Lanches",
    description: "Hambúrgueres, pizzas, marmitas, salgados e açaí na hora",
    iconKey: "utensils",
    accentBg: "bg-orange-50",
    accentText: "text-orange-700",
  },
  {
    slug: "construcao",
    label: "Materiais de Construção",
    shortLabel: "Construção",
    description: "Ferramentas, hidráulica, elétrica e pequenos reparos",
    iconKey: "hammer",
    accentBg: "bg-slate-100",
    accentText: "text-slate-700",
  },
  {
    slug: "variedades",
    label: "Variedades & Utilidades",
    shortLabel: "Variedades",
    description: "Presentes, papelaria, utilidades domésticas e artesanato",
    iconKey: "shopping-bag",
    accentBg: "bg-purple-50",
    accentText: "text-purple-700",
  },
];

export function getCategoryMeta(slug: string) {
  return (
    STORE_CATEGORIES.find((c) => c.slug === slug) ?? {
      slug: "mercados" as StoreCategorySlug,
      label: "Comércio Local",
      shortLabel: "Comércio",
      description: "Lojas e produtores da comunidade",
      iconKey: "store" as const,
      accentBg: "bg-emerald-50",
      accentText: "text-[#1B6B44]",
    }
  );
}

/**
 * Define o modelo de vitrine padrão conforme o segmento do comércio, caso o
 * lojista ou administrador não tenha escolhido manualmente um layout específico.
 */
export function getDefaultLayoutModeForCategory(
  category: StoreCategorySlug
): StorefrontLayoutMode {
  return category === "lanchonetes" ? "FOOD" : "MARKET";
}

/** Resolve o layout final da vitrine da loja ("MARKET" ou "FOOD"). */
export function resolveStoreLayoutMode(store: {
  category: StoreCategorySlug;
  layoutMode?: StorefrontLayoutMode;
}): StorefrontLayoutMode {
  if (store.layoutMode === "FOOD" || store.layoutMode === "MARKET") {
    return store.layoutMode;
  }
  return getDefaultLayoutModeForCategory(store.category);
}

/**
 * Retorna a logo da loja: se o lojista/admin já enviou uma imagem própria,
 * usa ela; senão, usa o emblema padrão pré-salvo conforme o segmento da loja.
 */
export function getStoreLogoUrl(store: {
  logoUrl?: string;
  category: StoreCategorySlug;
}): string {
  if (store.logoUrl?.trim()) return store.logoUrl.trim();
  const validSlugs: StoreCategorySlug[] = [
    "mercados",
    "padarias",
    "hortifruti",
    "acougue",
    "farmacias",
    "lanchonetes",
    "construcao",
    "variedades",
  ];
  const slug = validSlugs.includes(store.category) ? store.category : "mercados";
  return `/brand/segments/${slug}.svg`;
}

/**
 * =============================================================================
 * Motor de Horário Real de Funcionamento (Fuso de Quatipuru - PA: America/Belem)
 * =============================================================================
 * Interpreta o texto de horário da loja (ex.: "07:00 às 20:00", "18h às 02h" ou
 * "24 horas") e compara com o relógio real de Quatipuru (UTC-3), garantindo que
 * nenhuma loja apareça como "Aberta" de madrugada fora do seu expediente.
 */
export function parseOpeningHours(openingHours?: string): {
  is24h: boolean;
  openTime: string;
  closeTime: string;
  openMinutes: number;
  closeMinutes: number;
} | null {
  if (!openingHours) return null;
  const raw = openingHours.trim().toLowerCase();
  if (/24\s*h|24\s*horas/.test(raw)) {
    return {
      is24h: true,
      openTime: "00:00",
      closeTime: "23:59",
      openMinutes: 0,
      closeMinutes: 24 * 60,
    };
  }

  // Aceita formatos: "07:00 às 20:00", "07:00 - 20:00", "7h às 20h", "07h30 a 21h30"
  const match = raw.match(
    /(\d{1,2})(?:[:h](\d{2}))?\s*(?:às|as|a|-|–|ate|até)\s*(\d{1,2})(?:[:h](\d{2}))?/
  );
  if (!match) return null;

  const openH = Math.min(23, Math.max(0, Number(match[1])));
  const openM = Math.min(59, Math.max(0, Number(match[2] ?? "0")));
  const closeH = Math.min(23, Math.max(0, Number(match[3])));
  const closeM = Math.min(59, Math.max(0, Number(match[4] ?? "0")));

  const pad = (n: number) => String(n).padStart(2, "0");
  return {
    is24h: false,
    openTime: `${pad(openH)}:${pad(openM)}`,
    closeTime: `${pad(closeH)}:${pad(closeM)}`,
    openMinutes: openH * 60 + openM,
    closeMinutes: closeH * 60 + closeM,
  };
}

/** Formata horários estruturados para o padrão salvo no banco ("07:00 às 20:00" ou "24 horas"). */
export function formatOpeningHoursRange(
  openTime: string,
  closeTime: string,
  is24h = false
): string {
  if (is24h) return "24 horas";
  return `${openTime || "07:00"} às ${closeTime || "20:00"}`;
}

/** Retorna os minutos atuais no relógio de Quatipuru - PA (America/Belem, UTC-3). */
function getCurrentMinutesInQuatipuru(now = new Date()): number {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: "America/Belem",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).formatToParts(now);
  const hour = Number(parts.find((p) => p.type === "hour")?.value ?? "0");
  const minute = Number(parts.find((p) => p.type === "minute")?.value ?? "0");
  return (hour % 24) * 60 + minute;
}

/**
 * Avalia se a loja está realmente aberta agora, combinando:
 * 1) Chave manual do lojista (`store.isOpen`)
 * 2) Horário de funcionamento configurado (`store.openingHours`) no fuso de Quatipuru.
 */
export function evaluateStoreOpenStatus(
  store: { isOpen: boolean; openingHours: string },
  now = new Date()
): {
  isOpenNow: boolean;
  reason: "OPEN" | "CLOSED_BY_HOURS" | "CLOSED_MANUALLY";
  shortLabel: string;
  fullLabel: string;
  opensAt?: string;
} {
  if (!store.isOpen) {
    return {
      isOpenNow: false,
      reason: "CLOSED_MANUALLY",
      shortLabel: "Fechado",
      fullLabel: "Fechado no momento",
    };
  }

  const parsed = parseOpeningHours(store.openingHours);
  if (!parsed || parsed.is24h) {
    return {
      isOpenNow: true,
      reason: "OPEN",
      shortLabel: parsed?.is24h ? "Aberto 24h" : "Aberto",
      fullLabel: "Aberto para pedidos",
    };
  }

  const currentMinutes = getCurrentMinutesInQuatipuru(now);
  const isWithin =
    parsed.openMinutes <= parsed.closeMinutes
      ? currentMinutes >= parsed.openMinutes &&
        currentMinutes < parsed.closeMinutes
      : // Horário que cruza a meia-noite (ex.: lanchonete 18:00 às 02:00)
        currentMinutes >= parsed.openMinutes ||
        currentMinutes < parsed.closeMinutes;

  if (!isWithin) {
    return {
      isOpenNow: false,
      reason: "CLOSED_BY_HOURS",
      shortLabel: `Fechado • Abre ${parsed.openTime}`,
      fullLabel: `Fechado • Abre às ${parsed.openTime}`,
      opensAt: parsed.openTime,
    };
  }

  return {
    isOpenNow: true,
    reason: "OPEN",
    shortLabel: "Aberto",
    fullLabel: "Aberto para pedidos",
  };
}

/** Rótulos humanos para o status do pedido (RF08 — linguagem simples). */
export const ORDER_STATUS_META: Record<
  OrderStatus,
  {
    label: string;
    stepNumber: number;
    description: string;
    badgeClass: string;
  }
> = {
  RECEIVED: {
    label: "Pedido Recebido",
    stepNumber: 1,
    description: "Aguardando conferência no balcão da loja.",
    badgeClass: "bg-amber-100 text-amber-800",
  },
  PREPARING: {
    label: "Em Separação",
    stepNumber: 2,
    description: "O comerciante está separando seus itens na loja.",
    badgeClass: "bg-emerald-100 text-[#1B6B44]",
  },
  OUT_FOR_DELIVERY: {
    label: "Saiu para Entrega",
    stepNumber: 3,
    description: "Seu pedido já está a caminho com o entregador da vila.",
    badgeClass: "bg-sky-100 text-sky-800",
  },
  READY_FOR_PICKUP: {
    label: "Pronto para Retirada",
    stepNumber: 3,
    description: "Sua sacola está separada e identificada no balcão.",
    badgeClass: "bg-sky-100 text-sky-800",
  },
  DELIVERED: {
    label: "Pedido Entregue",
    stepNumber: 4,
    description: "Pedido concluído e conferido com sucesso.",
    badgeClass: "bg-slate-100 text-slate-700",
  },
  CANCELLED: {
    label: "Cancelado",
    stepNumber: 0,
    description: "Este pedido foi cancelado.",
    badgeClass: "bg-rose-100 text-rose-700",
  },
};

export function formatPaymentMethod(method: PaymentMethod): string {
  switch (method) {
    case "PIX":
      return "Pix direto para o lojista";
    case "CARD":
      return "Cartão (maquininha na entrega)";
    case "CASH":
      return "Dinheiro na entrega";
  }
}

export function formatFulfillmentType(type: FulfillmentType): string {
  return type === "DELIVERY" ? "Entrega em domicílio" : "Retirar no balcão";
}

/** Formata data/hora de forma amigável para o fuso do Brasil (ex.: "14:15"). */
export function formatTimeBR(isoDate?: string): string {
  if (!isoDate) return "";
  try {
    return new Intl.DateTimeFormat("pt-BR", {
      hour: "2-digit",
      minute: "2-digit",
    }).format(new Date(isoDate));
  } catch {
    return "";
  }
}

export function formatDateTimeBR(isoDate?: string): string {
  if (!isoDate) return "";
  try {
    return new Intl.DateTimeFormat("pt-BR", {
      day: "2-digit",
      month: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
    }).format(new Date(isoDate));
  } catch {
    return "";
  }
}

/** Remove caracteres não numéricos de telefones e gera link wa.me seguro. */
export function normalizePhoneDigits(phone: string): string {
  const digits = phone.replace(/\D/g, "");
  if (digits.startsWith("55") && digits.length >= 12) return digits;
  return `55${digits}`;
}

/**
 * Monta o resumo estruturado do pedido para abrir no WhatsApp do lojista
 * (Figura 2 do TCC: substitui áudios longos e perguntas soltas por um cartão organizado).
 */
export function buildOrderWhatsAppUrl(order: Order): string {
  const phone = normalizePhoneDigits(order.storeWhatsapp);
  const itemsText = order.items
    .map(
      (item) =>
        `• ${item.quantity}x ${item.productName} (${item.unitLabel}) — ${formatBRL(
          item.unitPriceCents * item.quantity
        )}`
    )
    .join("\n");

  const changeLine =
    order.paymentMethod === "CASH" && order.changeForCents
      ? `\nTroco para: ${formatBRL(order.changeForCents)} (levar ${formatBRL(
          Math.max(0, order.changeForCents - order.totalCents)
        )})`
      : "";

  const deliveryLine =
    order.fulfillmentType === "DELIVERY"
      ? `Entrega: ${order.deliveryAddress ?? ""}${
          order.deliveryNeighborhood ? ` — ${order.deliveryNeighborhood}` : ""
        }${order.deliveryReference ? ` (${order.deliveryReference})` : ""}`
      : "Modalidade: Retirada no balcão da loja";

  const message = [
    `*Novo Pedido PedeQuat ${order.code}*`,
    `Loja: ${order.storeName}`,
    `Cliente: ${order.customerName} (${order.customerPhone})`,
    "",
    "*Itens:*",
    itemsText,
    "",
    deliveryLine,
    `Pagamento: ${formatPaymentMethod(order.paymentMethod)}${changeLine}`,
    `*Total: ${formatBRL(order.totalCents)}*`,
  ].join("\n");

  return `https://wa.me/${phone}?text=${encodeURIComponent(message)}`;
}

/**
 * Monta link de atualização de status para o lojista avisar o cliente no WhatsApp
 * com 1 toque a partir do painel (Apêndice A do TCC).
 */
export function buildCustomerStatusWhatsAppUrl(order: Order): string {
  const phone = normalizePhoneDigits(order.customerPhone);
  const statusInfo = ORDER_STATUS_META[order.status];
  const message = `Olá, ${order.customerName}! Atualização do seu pedido ${order.code} em *${order.storeName}*: *${statusInfo.label}*. ${statusInfo.description}`;
  return `https://wa.me/${phone}?text=${encodeURIComponent(message)}`;
}

/** Transforma texto livre em slug limpo para URL amigável de SEO (ex.: "Mercadinho do Abraão" -> "mercadinho-do-abraao"). */
export function slugify(text: string): string {
  return text
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60);
}
