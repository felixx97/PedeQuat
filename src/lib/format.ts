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
} from "@/types/domain";

/** Converte centavos (ex.: 2640) para moeda brasileira ("R$ 26,40"). */
export function formatBRL(cents: number): string {
  return new Intl.NumberFormat("pt-BR", {
    style: "currency",
    currency: "BRL",
  }).format(cents / 100);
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
    label: "Lanchonetes & Marmitas",
    shortLabel: "Lanches",
    description: "Marmitas, salgados, açaí batido na hora e lanches",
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
