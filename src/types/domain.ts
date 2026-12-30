/**
 * =============================================================================
 * src/types/domain.ts — Modelos de Dados (Tipos TypeScript) do PedeQuat
 * =============================================================================
 * Este arquivo centraliza todos os formatos de dados usados tanto no servidor
 * quanto na interface. Ele segue exatamente os requisitos do TCC (RF01–RF09)
 * e foi modelado para espelhar 1:1 o futuro banco MySQL da Hostinger.
 *
 * Por que preços são armazenados em CENTAVOS (ex.: R$ 7,40 = 740)?
 * Em sistemas financeiros/e-commerce, números decimais em JavaScript podem
 * gerar erros de arredondamento (ex.: 0.1 + 0.2 = 0.30000000000000004).
 * Usar inteiros em centavos evita qualquer erro de conta no troco ou subtotal.
 */

export type UserRole = "CUSTOMER" | "MERCHANT" | "ADMIN";

export type StoreApprovalStatus = "PENDING" | "APPROVED" | "REJECTED" | "DISABLED";

export type StoreCategorySlug =
  | "mercados"
  | "padarias"
  | "hortifruti"
  | "acougue"
  | "farmacias"
  | "lanchonetes"
  | "construcao"
  | "variedades";

/**
 * Modelo visual da vitrine pública da loja:
 * - "MARKET": Prateleiras horizontais por categoria com "Ver mais", atalhos
 *   circulares e botão rápido "+" (ideal para Mercados, Mercearias, Farmácias).
 * - "FOOD": Capa em destaque, grade de Destaques e cardápio em lista com foto
 *   lateral (ideal para Lanchonetes, Pizzarias, Hamburguerias e Restaurantes).
 */
export type StorefrontLayoutMode = "MARKET" | "FOOD";

export type ProductUnitType = "UNIT" | "KG" | "PACKAGE";

export type FulfillmentType = "DELIVERY" | "PICKUP";

export type PaymentMethod = "PIX" | "CARD" | "CASH";

export type OrderStatus =
  | "RECEIVED"
  | "PREPARING"
  | "OUT_FOR_DELIVERY"
  | "READY_FOR_PICKUP"
  | "DELIVERED"
  | "CANCELLED";

export interface City {
  id: string;
  name: string;
  state: string;
  slug: string;
  populationEstimate: number;
  isActive: boolean;
}

/**
 * Usuário armazenado no servidor.
 * ATENÇÃO DE SEGURANÇA: `passwordHash` NUNCA é enviado ao front-end.
 * Para o front-end usamos sempre `PublicUser`.
 */
export interface UserRecord {
  id: string;
  name: string;
  email: string;
  phone: string;
  passwordHash: string;
  role: UserRole;
  avatarUrl?: string;
  defaultAddress?: string;
  neighborhood?: string;
  addressReference?: string;
  deliveryNotes?: string;
  createdAt: string;
}

export interface PublicUser {
  id: string;
  name: string;
  email: string;
  phone: string;
  role: UserRole;
  avatarUrl?: string;
  defaultAddress?: string;
  neighborhood?: string;
  addressReference?: string;
  deliveryNotes?: string;
  /** ID da loja caso o usuário seja um comerciante */
  storeId?: string;
  /** Status de aprovação da loja caso o usuário seja um comerciante */
  storeStatus?: StoreApprovalStatus;
}

export interface Store {
  id: string;
  ownerId: string;
  cityId: string;
  name: string;
  slug: string;
  category: StoreCategorySlug;
  description: string;
  shortTagline: string;
  address: string;
  neighborhood: string;
  distanceLabel: string;
  whatsapp: string;
  pixKey: string;
  isOpen: boolean;
  openingHours: string;
  deliveryFeeCents: number;
  estimatedTimeMin: number;
  estimatedTimeMax: number;
  acceptsDelivery: boolean;
  acceptsPickup: boolean;
  rating: number;
  reviewCount: number;
  status: StoreApprovalStatus;
  rejectionReason?: string;
  /** Oferta em destaque no carrossel "Ofertas do Bairro" da tela inicial */
  featuredPromoTitle?: string;
  featuredPromoBadge?: string;
  bannerTone: "forest" | "amber" | "slate";
  /** Identidade visual personalizada da loja (logo, capa, cor, modelo de vitrine e aviso de entrega 24h) */
  logoUrl?: string;
  bannerUrl?: string;
  brandColor?: string;
  layoutMode?: StorefrontLayoutMode;
  deliveryScheduleNote?: string;
  createdAt: string;
  approvedAt?: string;
}

export interface StoreSectionCategory {
  id: string;
  storeId: string;
  name: string;
  slug: string;
  sortOrder: number;
}

export interface Product {
  id: string;
  storeId: string;
  storeCategoryId: string;
  categoryName: string;
  ean?: string;
  name: string;
  brandOrigin: string;
  description: string;
  imageUrl: string;
  unitType: ProductUnitType;
  unitLabel: string;
  priceCents: number;
  promoPriceCents?: number;
  stock: number;
  lowStockAlert: number;
  /** Selo comunitário: destaca itens da agricultura familiar / produção do bairro */
  isCommunitySeal: boolean;
  communityProducer?: string;
  highlightBadge?: string;
  isFeatured: boolean;
  isActive: boolean;
  createdAt: string;
}

export interface Courier {
  id: string;
  storeId: string;
  name: string;
  phone: string;
  vehicle: "BIKE" | "MOTO";
  completedCount: number;
  rating: number;
  isActive: boolean;
}

export interface OrderItem {
  id: string;
  productId: string;
  productName: string;
  unitLabel: string;
  imageUrl: string;
  quantity: number;
  unitPriceCents: number;
  /** Usado pelo lojista no checklist de separação física no balcão (RF07) */
  checked: boolean;
}

export interface Order {
  id: string;
  code: string; // Ex.: "#1084"
  storeId: string;
  storeName: string;
  storeWhatsapp: string;
  storePixKey: string;
  customerId?: string;
  courierId?: string;
  courierName?: string;
  courierPhone?: string;
  courierVehicle?: "BIKE" | "MOTO";
  courierRating?: number;
  courierCompletedCount?: number;
  customerName: string;
  customerPhone: string;
  customerEmail?: string;
  fulfillmentType: FulfillmentType;
  deliveryAddress?: string;
  deliveryNeighborhood?: string;
  deliveryReference?: string;
  paymentMethod: PaymentMethod;
  /** Valor da nota informada pelo cliente quando paga em dinheiro (ex.: R$ 50,00 = 5000) */
  changeForCents?: number;
  subtotalCents: number;
  deliveryFeeCents: number;
  discountCents: number;
  couponCode?: string;
  totalCents: number;
  status: OrderStatus;
  items: OrderItem[];
  createdAt: string;
  /** Preenchido quando o pagamento Pix é confirmado pela loja (ou futuro webhook bancário). */
  paymentConfirmedAt?: string;
  preparingAt?: string;
  dispatchedAt?: string;
  deliveredAt?: string;
}

export interface Coupon {
  id: string;
  storeId: string;
  code: string;
  description: string;
  discountPercent: number;
  minOrderCents: number;
  isActive: boolean;
}

/**
 * Registro de e-mail enviado (ou prévia salva localmente quando o SMTP
 * da Hostinger ainda não está configurado).
 */
export interface EmailNotificationLog {
  id: string;
  to: string;
  subject: string;
  storeId?: string;
  storeName?: string;
  approveUrl?: string;
  rejectUrl?: string;
  textBody: string;
  deliveryMode: "SMTP" | "LOCAL_PREVIEW";
  sentAt: string;
}

/**
 * Catálogo Mestre Comunitário (compartilhado entre todos os lojistas).
 * Sempre que um comércio cadastra um produto (com foto, descrição ou EAN),
 * os metadados são guardados aqui para acelerar o cadastro de outros lojistas
 * com variações ou preços próprios, reutilizando a mesma imagem otimizada.
 */
export interface CatalogProduct {
  id: string;
  ean?: string;
  normalizedName: string;
  name: string;
  brandOrigin: string;
  description: string;
  imageUrl: string;
  unitType: ProductUnitType;
  unitLabel: string;
  lastPriceCents: number;
  minPriceCents: number;
  maxPriceCents: number;
  usageCount: number;
  createdAt: string;
  updatedAt: string;
}

/**
 * Imagem otimizada (WebP/JPEG comprimida no envio) salva no banco MySQL
 * (ou pasta local em dev) para não se perder em reimplantações da Hostinger
 * e ser reutilizada por múltiplos lojistas via `/api/media/[id]`.
 */
export interface MediaAsset {
  id: string;
  mimeType: string;
  dataBase64: string;
  sizeBytes: number;
  uploadedByStoreId?: string;
  createdAt: string;
}

/** Estrutura completa persistida em `.local-data/store.json` no servidor */
export interface LocalDatabaseSnapshot {
  cities: City[];
  users: UserRecord[];
  stores: Store[];
  storeCategories: StoreSectionCategory[];
  catalogProducts: CatalogProduct[];
  products: Product[];
  couriers: Courier[];
  orders: Order[];
  coupons: Coupon[];
  emailLogs: EmailNotificationLog[];
  nextOrderNumber: number;
  /** Categorias habilitadas pelo administrador para exibição na tela inicial */
  visibleHomeCategories?: StoreCategorySlug[];
}
