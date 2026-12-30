/**
 * =============================================================================
 * src/lib/repositories/index.ts — Camada de Repositórios (MySQL + Fallback Local)
 * =============================================================================
 * TODA leitura e gravação de dados do PedeQuat passa por este arquivo.
 *
 * Como funciona:
 * - Quando `DATABASE_URL` está configurada (Hostinger MySQL), usa queries SQL
 *   parametrizadas (protegidas contra SQL Injection) via `mysql2/promise`,
 *   criando todas as tabelas automaticamente na primeira execução.
 * - Quando `DATABASE_URL` está vazia (ambiente local de desenvolvimento sem
 *   MySQL), usa automaticamente `.local-data/store.json`.
 * - Inclui `catalogRepo` (Catálogo Mestre Comunitário compartilhado entre
 *   lojistas) e `mediaRepo` (armazenamento de fotos comprimidas no banco).
 */

import crypto from "crypto";
import type { RowDataPacket } from "mysql2/promise";
import type {
  CatalogProduct,
  City,
  Coupon,
  Courier,
  EmailNotificationLog,
  Order,
  OrderItem,
  OrderStatus,
  Product,
  ProductUnitType,
  PublicUser,
  Store,
  StoreCategorySlug,
  StoreSectionCategory,
  StorefrontLayoutMode,
  UserRecord,
} from "@/types/domain";
import { normalizeCatalogName } from "@/data/seed";
import {
  STORE_CATEGORIES,
  calcWeightedPriceCents,
  evaluateStoreOpenStatus,
  formatBRL,
  formatWeightGrams,
  getDefaultLayoutModeForCategory,
  getEffectivePriceCents,
  slugify,
} from "@/lib/format";
import {
  mutateDatabase,
  readDatabase,
  readLocalMediaAsset,
  writeLocalMediaAsset,
} from "@/lib/repositories/db-store";
import { ensureMysqlReady, isMysqlEnabled } from "@/lib/repositories/mysql-store";

/* -------------------------------------------------------------------------- */
/* Mapeadores de linhas MySQL -> Tipos de Domínio                             */
/* -------------------------------------------------------------------------- */

function mapCity(r: RowDataPacket): City {
  return {
    id: String(r.id),
    name: String(r.name),
    state: String(r.state),
    slug: String(r.slug),
    populationEstimate: Number(r.population_estimate ?? 0),
    isActive: Boolean(r.is_active),
  };
}

function mapUser(r: RowDataPacket): UserRecord {
  return {
    id: String(r.id),
    name: String(r.name),
    email: String(r.email),
    phone: String(r.phone),
    passwordHash: String(r.password_hash),
    role: r.role as UserRecord["role"],
    avatarUrl: r.avatar_url ?? undefined,
    defaultAddress: r.default_address ?? undefined,
    neighborhood: r.neighborhood ?? undefined,
    addressReference: r.address_reference ?? undefined,
    deliveryNotes: r.delivery_notes ?? undefined,
    createdAt: String(r.created_at),
  };
}

function mapStore(r: RowDataPacket): Store {
  const resolvedLogo =
    (typeof r.logo_url === "string" && r.logo_url.trim()) ||
    (typeof r.owner_avatar_url === "string" && r.owner_avatar_url.trim()) ||
    undefined;

  return {
    id: String(r.id),
    ownerId: String(r.owner_id),
    cityId: String(r.city_id),
    name: String(r.name),
    slug: String(r.slug),
    category: r.category as StoreCategorySlug,
    description: String(r.description),
    shortTagline: String(r.short_tagline),
    address: String(r.address),
    neighborhood: String(r.neighborhood),
    distanceLabel: String(r.distance_label ?? "No bairro"),
    whatsapp: String(r.whatsapp),
    pixKey: String(r.pix_key),
    isOpen: Boolean(r.is_open),
    openingHours: String(r.opening_hours),
    deliveryFeeCents: Number(r.delivery_fee_cents ?? 0),
    estimatedTimeMin: Number(r.estimated_time_min ?? 20),
    estimatedTimeMax: Number(r.estimated_time_max ?? 35),
    acceptsDelivery: Boolean(r.accepts_delivery),
    acceptsPickup: Boolean(r.accepts_pickup),
    rating: Number(r.rating ?? 5.0),
    reviewCount: Number(r.review_count ?? 0),
    status: r.status as Store["status"],
    rejectionReason: r.rejection_reason ?? undefined,
    featuredPromoTitle: r.featured_promo_title ?? undefined,
    featuredPromoBadge: r.featured_promo_badge ?? undefined,
    bannerTone: (r.banner_tone as Store["bannerTone"]) ?? "forest",
    logoUrl: resolvedLogo,
    bannerUrl: r.banner_url ?? undefined,
    brandColor: r.brand_color ?? undefined,
    layoutMode:
      r.layout_mode === "FOOD" || r.layout_mode === "MARKET"
        ? (r.layout_mode as StorefrontLayoutMode)
        : undefined,
    deliveryScheduleNote: r.delivery_schedule_note ?? undefined,
    createdAt: String(r.created_at),
    approvedAt: r.approved_at ?? undefined,
  };
}

function mapCategory(r: RowDataPacket): StoreSectionCategory {
  return {
    id: String(r.id),
    storeId: String(r.store_id),
    name: String(r.name),
    slug: String(r.slug),
    sortOrder: Number(r.sort_order ?? 0),
  };
}

function mapCatalogProduct(r: RowDataPacket): CatalogProduct {
  return {
    id: String(r.id),
    ean: r.ean ?? undefined,
    normalizedName: String(r.normalized_name),
    name: String(r.name),
    brandOrigin: String(r.brand_origin),
    description: String(r.description ?? ""),
    imageUrl: String(r.image_url),
    unitType: r.unit_type as ProductUnitType,
    unitLabel: String(r.unit_label),
    lastPriceCents: Number(r.last_price_cents ?? 0),
    minPriceCents: Number(r.min_price_cents ?? 0),
    maxPriceCents: Number(r.max_price_cents ?? 0),
    usageCount: Number(r.usage_count ?? 1),
    createdAt: String(r.created_at),
    updatedAt: String(r.updated_at),
  };
}

function mapProduct(r: RowDataPacket): Product {
  return {
    id: String(r.id),
    storeId: String(r.store_id),
    storeCategoryId: String(r.store_category_id),
    categoryName: String(r.category_name),
    ean: r.ean ?? undefined,
    name: String(r.name),
    brandOrigin: String(r.brand_origin),
    description: String(r.description ?? ""),
    imageUrl: String(r.image_url),
    unitType: r.unit_type as ProductUnitType,
    unitLabel: String(r.unit_label),
    priceCents: Number(r.price_cents),
    promoPriceCents:
      r.promo_price_cents !== null && r.promo_price_cents !== undefined
        ? Number(r.promo_price_cents)
        : undefined,
    stock: Number(r.stock ?? 0),
    lowStockAlert: Number(r.low_stock_alert ?? 5),
    isCommunitySeal: Boolean(r.is_community_seal),
    communityProducer: r.community_producer ?? undefined,
    highlightBadge: r.highlight_badge ?? undefined,
    isFeatured: Boolean(r.is_featured),
    isActive: Boolean(r.is_active),
    createdAt: String(r.created_at),
  };
}

function mapCourier(r: RowDataPacket): Courier {
  return {
    id: String(r.id),
    storeId: String(r.store_id),
    name: String(r.name),
    phone: String(r.phone),
    vehicle: (r.vehicle as "BIKE" | "MOTO") ?? "BIKE",
    completedCount: Number(r.completed_count ?? 0),
    rating: Number(r.rating ?? 5.0),
    isActive: Boolean(r.is_active),
  };
}

function mapCoupon(r: RowDataPacket): Coupon {
  return {
    id: String(r.id),
    storeId: String(r.store_id),
    code: String(r.code),
    description: String(r.description),
    discountPercent: Number(r.discount_percent),
    minOrderCents: Number(r.min_order_cents ?? 0),
    isActive: Boolean(r.is_active),
  };
}

function mapOrderItem(r: RowDataPacket): OrderItem {
  return {
    id: String(r.id),
    productId: String(r.product_id),
    productName: String(r.product_name),
    unitLabel: String(r.unit_label),
    imageUrl: String(r.image_url),
    quantity: Number(r.quantity),
    unitPriceCents: Number(r.unit_price_cents),
    checked: Boolean(r.checked),
  };
}

function mapOrder(r: RowDataPacket, items: OrderItem[]): Order {
  return {
    id: String(r.id),
    code: String(r.code),
    storeId: String(r.store_id),
    storeName: String(r.store_name),
    storeWhatsapp: String(r.store_whatsapp),
    storePixKey: String(r.store_pix_key),
    customerId: r.customer_id ?? undefined,
    courierId: r.courier_id ?? undefined,
    courierName: r.courier_name ?? undefined,
    courierPhone: r.courier_phone ?? undefined,
    courierVehicle: (r.courier_vehicle as "BIKE" | "MOTO" | null) ?? undefined,
    courierRating:
      r.courier_rating !== null && r.courier_rating !== undefined
        ? Number(r.courier_rating)
        : undefined,
    courierCompletedCount:
      r.courier_completed_count !== null &&
      r.courier_completed_count !== undefined
        ? Number(r.courier_completed_count)
        : undefined,
    customerName: String(r.customer_name),
    customerPhone: String(r.customer_phone),
    customerEmail: r.customer_email ?? undefined,
    fulfillmentType: r.fulfillment_type as Order["fulfillmentType"],
    deliveryAddress: r.delivery_address ?? undefined,
    deliveryNeighborhood: r.delivery_neighborhood ?? undefined,
    deliveryReference: r.delivery_reference ?? undefined,
    paymentMethod: r.payment_method as Order["paymentMethod"],
    changeForCents:
      r.change_for_cents !== null && r.change_for_cents !== undefined
        ? Number(r.change_for_cents)
        : undefined,
    subtotalCents: Number(r.subtotal_cents),
    deliveryFeeCents: Number(r.delivery_fee_cents ?? 0),
    discountCents: Number(r.discount_cents ?? 0),
    couponCode: r.coupon_code ?? undefined,
    totalCents: Number(r.total_cents),
    status: r.status as OrderStatus,
    items,
    createdAt: String(r.created_at),
    paymentConfirmedAt: r.payment_confirmed_at ?? undefined,
    preparingAt: r.preparing_at ?? undefined,
    dispatchedAt: r.dispatched_at ?? undefined,
    deliveredAt: r.delivered_at ?? undefined,
  };
}

function mapEmailLog(r: RowDataPacket): EmailNotificationLog {
  return {
    id: String(r.id),
    to: String(r.recipient),
    subject: String(r.subject),
    storeId: r.store_id ?? undefined,
    storeName: r.store_name ?? undefined,
    approveUrl: r.approve_url ?? undefined,
    rejectUrl: r.reject_url ?? undefined,
    textBody: String(r.text_body),
    deliveryMode: r.delivery_mode as "SMTP" | "LOCAL_PREVIEW",
    sentAt: String(r.sent_at),
  };
}

async function attachOrderItems(
  orders: RowDataPacket[]
): Promise<Order[]> {
  if (orders.length === 0) return [];
  const pool = await ensureMysqlReady();
  const ids = orders.map((o) => String(o.id));
  const placeholders = ids.map(() => "?").join(",");
  const [itemRows] = await pool.query<RowDataPacket[]>(
    `SELECT * FROM order_items WHERE order_id IN (${placeholders})`,
    ids
  );
  const byOrder = new Map<string, OrderItem[]>();
  for (const row of itemRows) {
    const oid = String(row.order_id);
    const list = byOrder.get(oid) ?? [];
    list.push(mapOrderItem(row));
    byOrder.set(oid, list);
  }
  return orders.map((row) => mapOrder(row, byOrder.get(String(row.id)) ?? []));
}

/** Remove o hash de senha antes de retornar um usuário para fora do servidor. */
export async function toPublicUser(user: UserRecord): Promise<PublicUser> {
  const ownedStore = await storesRepo.findByOwnerId(user.id);
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    phone: user.phone,
    role: user.role,
    avatarUrl: user.avatarUrl,
    defaultAddress: user.defaultAddress,
    neighborhood: user.neighborhood,
    addressReference: user.addressReference,
    deliveryNotes: user.deliveryNotes,
    storeId: ownedStore?.id,
    storeStatus: ownedStore?.status,
  };
}

/* -------------------------------------------------------------------------- */
/* Cidades                                                                    */
/* -------------------------------------------------------------------------- */

export const citiesRepo = {
  async listAll(): Promise<City[]> {
    if (isMysqlEnabled()) {
      const pool = await ensureMysqlReady();
      const [rows] = await pool.query<RowDataPacket[]>("SELECT * FROM cities");
      return rows.map(mapCity);
    }
    return readDatabase().cities;
  },

  async getPrimary(): Promise<City> {
    const cities = await citiesRepo.listAll();
    return cities.find((c) => c.isActive) ?? cities[0];
  },
};

/* -------------------------------------------------------------------------- */
/* Usuários                                                                   */
/* -------------------------------------------------------------------------- */

export const usersRepo = {
  async findByEmail(email: string): Promise<UserRecord | undefined> {
    const normalized = email.trim().toLowerCase();
    if (isMysqlEnabled()) {
      const pool = await ensureMysqlReady();
      const [rows] = await pool.query<RowDataPacket[]>(
        "SELECT * FROM users WHERE LOWER(email) = ? LIMIT 1",
        [normalized]
      );
      return rows[0] ? mapUser(rows[0]) : undefined;
    }
    return readDatabase().users.find(
      (u) => u.email.trim().toLowerCase() === normalized
    );
  },

  async findById(id: string): Promise<UserRecord | undefined> {
    if (isMysqlEnabled()) {
      const pool = await ensureMysqlReady();
      const [rows] = await pool.query<RowDataPacket[]>(
        "SELECT * FROM users WHERE id = ? LIMIT 1",
        [id]
      );
      return rows[0] ? mapUser(rows[0]) : undefined;
    }
    return readDatabase().users.find((u) => u.id === id);
  },

  async create(user: Omit<UserRecord, "id" | "createdAt">): Promise<UserRecord> {
    const record: UserRecord = {
      ...user,
      email: user.email.trim().toLowerCase(),
      id: `user-${crypto.randomUUID().slice(0, 8)}`,
      createdAt: new Date().toISOString(),
    };

    if (isMysqlEnabled()) {
      const pool = await ensureMysqlReady();
      await pool.execute(
        `INSERT INTO users (id, name, email, phone, password_hash, role, default_address, neighborhood, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          record.id,
          record.name,
          record.email,
          record.phone,
          record.passwordHash,
          record.role,
          record.defaultAddress ?? null,
          record.neighborhood ?? null,
          record.createdAt,
        ]
      );
      return record;
    }

    return mutateDatabase((db) => {
      db.users.push(record);
      return record;
    });
  },

  async listAllPublic(): Promise<PublicUser[]> {
    if (isMysqlEnabled()) {
      const pool = await ensureMysqlReady();
      const [rows] = await pool.query<RowDataPacket[]>(
        `SELECT u.*, s.id AS owned_store_id, s.status AS owned_store_status
         FROM users u
         LEFT JOIN stores s ON s.owner_id = u.id
         ORDER BY u.created_at DESC`
      );
      return rows.map((r) => ({
        id: String(r.id),
        name: String(r.name),
        email: String(r.email),
        phone: String(r.phone),
        role: r.role as UserRecord["role"],
        avatarUrl: r.avatar_url ?? undefined,
        defaultAddress: r.default_address ?? undefined,
        neighborhood: r.neighborhood ?? undefined,
        addressReference: r.address_reference ?? undefined,
        deliveryNotes: r.delivery_notes ?? undefined,
        storeId: r.owned_store_id ? String(r.owned_store_id) : undefined,
        storeStatus: r.owned_store_status ?? undefined,
      }));
    }

    const db = readDatabase();
    return db.users
      .map((u) => {
        const ownedStore = db.stores.find((s) => s.ownerId === u.id);
        return {
          id: u.id,
          name: u.name,
          email: u.email,
          phone: u.phone,
          role: u.role,
          avatarUrl: u.avatarUrl,
          defaultAddress: u.defaultAddress,
          neighborhood: u.neighborhood,
          addressReference: u.addressReference,
          deliveryNotes: u.deliveryNotes,
          storeId: ownedStore?.id,
          storeStatus: ownedStore?.status,
        };
      })
      .sort((a, b) => a.name.localeCompare(b.name));
  },

  async deleteUser(userId: string): Promise<boolean> {
    if (isMysqlEnabled()) {
      const pool = await ensureMysqlReady();
      const [res] = await pool.execute(
        "DELETE FROM users WHERE id = ? AND role <> 'ADMIN'",
        [userId]
      );
      return Number((res as { affectedRows?: number }).affectedRows ?? 0) > 0;
    }

    return mutateDatabase((db) => {
      const before = db.users.length;
      db.users = db.users.filter(
        (u) => !(u.id === userId && u.role !== "ADMIN")
      );
      return db.users.length < before;
    });
  },

  async updateProfile(
    userId: string,
    patch: {
      name?: string;
      phone?: string;
      avatarUrl?: string;
      defaultAddress?: string;
      neighborhood?: string;
      addressReference?: string;
      deliveryNotes?: string;
    }
  ): Promise<PublicUser | null> {
    if (isMysqlEnabled()) {
      const existing = await usersRepo.findById(userId);
      if (!existing) return null;
      const updated: UserRecord = {
        ...existing,
        name: patch.name ? patch.name.trim() : existing.name,
        phone: patch.phone ? patch.phone.trim() : existing.phone,
        avatarUrl:
          patch.avatarUrl !== undefined
            ? patch.avatarUrl.trim() || undefined
            : existing.avatarUrl,
        defaultAddress:
          patch.defaultAddress !== undefined
            ? patch.defaultAddress.trim()
            : existing.defaultAddress,
        neighborhood:
          patch.neighborhood !== undefined
            ? patch.neighborhood.trim()
            : existing.neighborhood,
        addressReference:
          patch.addressReference !== undefined
            ? patch.addressReference.trim()
            : existing.addressReference,
        deliveryNotes:
          patch.deliveryNotes !== undefined
            ? patch.deliveryNotes.trim()
            : existing.deliveryNotes,
      };
      const pool = await ensureMysqlReady();
      await pool.execute(
        `UPDATE users SET name = ?, phone = ?, avatar_url = ?, default_address = ?, neighborhood = ?, address_reference = ?, delivery_notes = ? WHERE id = ?`,
        [
          updated.name,
          updated.phone,
          updated.avatarUrl ?? null,
          updated.defaultAddress ?? null,
          updated.neighborhood ?? null,
          updated.addressReference ?? null,
          updated.deliveryNotes ?? null,
          userId,
        ]
      );
      return toPublicUser(updated);
    }

    const updated = mutateDatabase((db) => {
      const user = db.users.find((u) => u.id === userId);
      if (!user) return null;
      if (patch.name) user.name = patch.name.trim();
      if (patch.phone) user.phone = patch.phone.trim();
      if (patch.avatarUrl !== undefined)
        user.avatarUrl = patch.avatarUrl.trim() || undefined;
      if (patch.defaultAddress !== undefined)
        user.defaultAddress = patch.defaultAddress.trim();
      if (patch.neighborhood !== undefined)
        user.neighborhood = patch.neighborhood.trim();
      if (patch.addressReference !== undefined)
        user.addressReference = patch.addressReference.trim();
      if (patch.deliveryNotes !== undefined)
        user.deliveryNotes = patch.deliveryNotes.trim();
      return user;
    });
    return updated ? toPublicUser(updated) : null;
  },
};

/* -------------------------------------------------------------------------- */
/* Lojas & Categorias Internas                                                */
/* -------------------------------------------------------------------------- */

export const storesRepo = {
  /** Lista apenas lojas APROVADAS pelo administrador (para a vitrine pública). */
  async listApproved(filters?: {
    category?: string;
    onlyOpen?: boolean;
    onlyFreeDelivery?: boolean;
    query?: string;
  }): Promise<Store[]> {
    let stores: Store[];
    if (isMysqlEnabled()) {
      const pool = await ensureMysqlReady();
      // Faz LEFT JOIN com users para herdar automaticamente a foto do perfil do lojista
      // caso a loja ainda não tenha enviado uma logo separada
      const [rows] = await pool.query<RowDataPacket[]>(
        `SELECT s.*, u.avatar_url AS owner_avatar_url
         FROM stores s
         LEFT JOIN users u ON u.id = s.owner_id
         WHERE s.status = 'APPROVED'`
      );
      stores = rows.map(mapStore);
    } else {
      const db = readDatabase();
      stores = db.stores
        .filter((s) => s.status === "APPROVED")
        .map((s) => {
          if (s.logoUrl) return s;
          const owner = db.users.find((u) => u.id === s.ownerId);
          return owner?.avatarUrl ? { ...s, logoUrl: owner.avatarUrl } : s;
        });
    }

    if (filters?.category && filters.category !== "tudo") {
      stores = stores.filter((s) => s.category === filters.category);
    }
    if (filters?.onlyOpen) {
      stores = stores.filter((s) => evaluateStoreOpenStatus(s).isOpenNow);
    }
    if (filters?.onlyFreeDelivery) {
      stores = stores.filter((s) => s.deliveryFeeCents === 0);
    }
    if (filters?.query?.trim()) {
      const q = filters.query.trim().toLowerCase();
      stores = stores.filter(
        (s) =>
          s.name.toLowerCase().includes(q) ||
          s.description.toLowerCase().includes(q) ||
          s.shortTagline.toLowerCase().includes(q) ||
          s.neighborhood.toLowerCase().includes(q)
      );
    }
    return stores;
  },

  /** Lista todas as lojas (incluindo PENDING, DISABLED e REJECTED) — uso exclusivo do `/admin`. */
  async listAllForAdmin(): Promise<
    Array<Store & { ownerName: string; ownerEmail: string }>
  > {
    if (isMysqlEnabled()) {
      const pool = await ensureMysqlReady();
      const [rows] = await pool.query<RowDataPacket[]>(
        `SELECT s.*, u.name AS owner_name, u.email AS owner_email, u.avatar_url AS owner_avatar_url
         FROM stores s
         LEFT JOIN users u ON u.id = s.owner_id
         ORDER BY s.created_at DESC`
      );
      return rows.map((r) => ({
        ...mapStore(r),
        ownerName: r.owner_name ? String(r.owner_name) : "Desconhecido",
        ownerEmail: r.owner_email ? String(r.owner_email) : "",
      }));
    }

    const db = readDatabase();
    return db.stores
      .map((store) => {
        const owner = db.users.find((u) => u.id === store.ownerId);
        return {
          ...store,
          logoUrl: store.logoUrl || owner?.avatarUrl,
          ownerName: owner?.name ?? "Desconhecido",
          ownerEmail: owner?.email ?? "",
        };
      })
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  },

  async findBySlug(slug: string): Promise<Store | undefined> {
    if (isMysqlEnabled()) {
      const pool = await ensureMysqlReady();
      const [rows] = await pool.query<RowDataPacket[]>(
        `SELECT s.*, u.avatar_url AS owner_avatar_url
         FROM stores s
         LEFT JOIN users u ON u.id = s.owner_id
         WHERE s.slug = ? LIMIT 1`,
        [slug]
      );
      return rows[0] ? mapStore(rows[0]) : undefined;
    }
    const db = readDatabase();
    const store = db.stores.find((s) => s.slug === slug);
    if (!store) return undefined;
    if (store.logoUrl) return store;
    const owner = db.users.find((u) => u.id === store.ownerId);
    return owner?.avatarUrl ? { ...store, logoUrl: owner.avatarUrl } : store;
  },

  async findById(id: string): Promise<Store | undefined> {
    if (isMysqlEnabled()) {
      const pool = await ensureMysqlReady();
      const [rows] = await pool.query<RowDataPacket[]>(
        `SELECT s.*, u.avatar_url AS owner_avatar_url
         FROM stores s
         LEFT JOIN users u ON u.id = s.owner_id
         WHERE s.id = ? LIMIT 1`,
        [id]
      );
      return rows[0] ? mapStore(rows[0]) : undefined;
    }
    const db = readDatabase();
    const store = db.stores.find((s) => s.id === id);
    if (!store) return undefined;
    if (store.logoUrl) return store;
    const owner = db.users.find((u) => u.id === store.ownerId);
    return owner?.avatarUrl ? { ...store, logoUrl: owner.avatarUrl } : store;
  },

  async findByOwnerId(ownerId: string): Promise<Store | undefined> {
    if (isMysqlEnabled()) {
      const pool = await ensureMysqlReady();
      const [rows] = await pool.query<RowDataPacket[]>(
        `SELECT s.*, u.avatar_url AS owner_avatar_url
         FROM stores s
         LEFT JOIN users u ON u.id = s.owner_id
         WHERE s.owner_id = ? LIMIT 1`,
        [ownerId]
      );
      return rows[0] ? mapStore(rows[0]) : undefined;
    }
    const db = readDatabase();
    const store = db.stores.find((s) => s.ownerId === ownerId);
    if (!store) return undefined;
    if (store.logoUrl) return store;
    const owner = db.users.find((u) => u.id === store.ownerId);
    return owner?.avatarUrl ? { ...store, logoUrl: owner.avatarUrl } : store;
  },

  async listCategories(storeId: string): Promise<StoreSectionCategory[]> {
    if (isMysqlEnabled()) {
      const pool = await ensureMysqlReady();
      const [rows] = await pool.query<RowDataPacket[]>(
        "SELECT * FROM store_section_categories WHERE store_id = ? ORDER BY sort_order ASC",
        [storeId]
      );
      return rows.map(mapCategory);
    }
    return readDatabase()
      .storeCategories.filter((c) => c.storeId === storeId)
      .sort((a, b) => a.sortOrder - b.sortOrder);
  },

  async createCategory(
    storeId: string,
    name: string
  ): Promise<StoreSectionCategory> {
    if (isMysqlEnabled()) {
      const existing = await storesRepo.listCategories(storeId);
      const item: StoreSectionCategory = {
        id: `cat-${crypto.randomUUID().slice(0, 8)}`,
        storeId,
        name: name.trim(),
        slug: slugify(name),
        sortOrder: existing.length + 1,
      };
      const pool = await ensureMysqlReady();
      await pool.execute(
        `INSERT INTO store_section_categories (id, store_id, name, slug, sort_order)
         VALUES (?, ?, ?, ?, ?)`,
        [item.id, item.storeId, item.name, item.slug, item.sortOrder]
      );
      return item;
    }

    return mutateDatabase((db) => {
      const existing = db.storeCategories.filter((c) => c.storeId === storeId);
      const item: StoreSectionCategory = {
        id: `cat-${crypto.randomUUID().slice(0, 8)}`,
        storeId,
        name: name.trim(),
        slug: slugify(name),
        sortOrder: existing.length + 1,
      };
      db.storeCategories.push(item);
      return item;
    });
  },

  async deleteCategory(storeId: string, categoryId: string): Promise<boolean> {
    if (isMysqlEnabled()) {
      const pool = await ensureMysqlReady();
      const [res] = await pool.execute(
        "DELETE FROM store_section_categories WHERE id = ? AND store_id = ?",
        [categoryId, storeId]
      );
      return Number((res as { affectedRows?: number }).affectedRows ?? 0) > 0;
    }

    return mutateDatabase((db) => {
      const before = db.storeCategories.length;
      db.storeCategories = db.storeCategories.filter(
        (c) => !(c.storeId === storeId && c.id === categoryId)
      );
      return db.storeCategories.length < before;
    });
  },

  /** Cria uma solicitação de loja com status inicial PENDING (aguardando aceite). */
  async createPendingStore(input: {
    ownerId: string;
    name: string;
    category: StoreCategorySlug;
    layoutMode?: StorefrontLayoutMode;
    description: string;
    address: string;
    neighborhood: string;
    whatsapp: string;
    pixKey: string;
    openingHours: string;
    acceptsDelivery: boolean;
    acceptsPickup: boolean;
    deliveryFeeCents: number;
  }): Promise<Store> {
    const baseSlug = slugify(input.name) || "loja-local";
    const slugExists = Boolean(await storesRepo.findBySlug(baseSlug));
    const uniqueSlug = slugExists
      ? `${baseSlug}-${crypto.randomUUID().slice(0, 4)}`
      : baseSlug;

    const resolvedLayoutMode =
      input.layoutMode ?? getDefaultLayoutModeForCategory(input.category);

    const store: Store = {
      id: `store-${crypto.randomUUID().slice(0, 8)}`,
      ownerId: input.ownerId,
      cityId: "city-quatipuru",
      name: input.name.trim(),
      slug: uniqueSlug,
      category: input.category,
      layoutMode: resolvedLayoutMode,
      description: input.description.trim(),
      shortTagline: `${input.neighborhood} • Comércio local`,
      address: input.address.trim(),
      neighborhood: input.neighborhood.trim(),
      distanceLabel: "No bairro",
      whatsapp: input.whatsapp.trim(),
      pixKey: input.pixKey.trim(),
      isOpen: false,
      openingHours: input.openingHours.trim(),
      deliveryFeeCents: input.deliveryFeeCents,
      estimatedTimeMin: 20,
      estimatedTimeMax: 35,
      acceptsDelivery: input.acceptsDelivery,
      acceptsPickup: input.acceptsPickup,
      rating: 5.0,
      reviewCount: 0,
      status: "PENDING",
      bannerTone: "forest",
      createdAt: new Date().toISOString(),
    };

    const defaultCats: StoreSectionCategory[] =
      resolvedLayoutMode === "FOOD"
        ? [
            {
              id: `cat-${crypto.randomUUID().slice(0, 8)}`,
              storeId: store.id,
              name: "Lanches & Pratos",
              slug: "lanches-e-pratos",
              sortOrder: 1,
            },
            {
              id: `cat-${crypto.randomUUID().slice(0, 8)}`,
              storeId: store.id,
              name: "Bebidas",
              slug: "bebidas",
              sortOrder: 2,
            },
          ]
        : [
            {
              id: `cat-${crypto.randomUUID().slice(0, 8)}`,
              storeId: store.id,
              name: "Destaques",
              slug: "destaques",
              sortOrder: 1,
            },
            {
              id: `cat-${crypto.randomUUID().slice(0, 8)}`,
              storeId: store.id,
              name: "Produtos Gerais",
              slug: "produtos-gerais",
              sortOrder: 2,
            },
          ];

    if (isMysqlEnabled()) {
      const pool = await ensureMysqlReady();
      await pool.execute(
        `INSERT INTO stores (
          id, owner_id, city_id, name, slug, category, description, short_tagline,
          address, neighborhood, distance_label, whatsapp, pix_key, is_open,
          opening_hours, delivery_fee_cents, estimated_time_min, estimated_time_max,
          accepts_delivery, accepts_pickup, rating, review_count, status,
          rejection_reason, featured_promo_title, featured_promo_badge,
          banner_tone, layout_mode, created_at, approved_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          store.id,
          store.ownerId,
          store.cityId,
          store.name,
          store.slug,
          store.category,
          store.description,
          store.shortTagline,
          store.address,
          store.neighborhood,
          store.distanceLabel,
          store.whatsapp,
          store.pixKey,
          0,
          store.openingHours,
          store.deliveryFeeCents,
          store.estimatedTimeMin,
          store.estimatedTimeMax,
          store.acceptsDelivery ? 1 : 0,
          store.acceptsPickup ? 1 : 0,
          store.rating,
          store.reviewCount,
          store.status,
          null,
          null,
          null,
          store.bannerTone,
          store.layoutMode ?? null,
          store.createdAt,
          null,
        ]
      );
      for (const cat of defaultCats) {
        await pool.execute(
          `INSERT INTO store_section_categories (id, store_id, name, slug, sort_order)
           VALUES (?, ?, ?, ?, ?)`,
          [cat.id, cat.storeId, cat.name, cat.slug, cat.sortOrder]
        );
      }
      return store;
    }

    return mutateDatabase((db) => {
      db.stores.push(store);
      db.storeCategories.push(...defaultCats);
      return store;
    });
  },

  async updateSettings(
    storeId: string,
    patch: Partial<Store>
  ): Promise<Store | null> {
    if (isMysqlEnabled()) {
      const existing = await storesRepo.findById(storeId);
      if (!existing) return null;
      const merged: Store = { ...existing, ...patch };
      const pool = await ensureMysqlReady();
      await pool.execute(
        `UPDATE stores SET
          name = ?, category = ?, description = ?, short_tagline = ?, address = ?,
          neighborhood = ?, whatsapp = ?, pix_key = ?, is_open = ?,
          opening_hours = ?, delivery_fee_cents = ?, estimated_time_min = ?,
          estimated_time_max = ?, accepts_delivery = ?, accepts_pickup = ?,
          featured_promo_title = ?, featured_promo_badge = ?,
          logo_url = ?, banner_url = ?, brand_color = ?, layout_mode = ?,
          delivery_schedule_note = ?
         WHERE id = ?`,
        [
          merged.name,
          merged.category,
          merged.description,
          merged.shortTagline,
          merged.address,
          merged.neighborhood,
          merged.whatsapp,
          merged.pixKey,
          merged.isOpen ? 1 : 0,
          merged.openingHours,
          merged.deliveryFeeCents,
          merged.estimatedTimeMin,
          merged.estimatedTimeMax,
          merged.acceptsDelivery ? 1 : 0,
          merged.acceptsPickup ? 1 : 0,
          merged.featuredPromoTitle || null,
          merged.featuredPromoBadge || null,
          merged.logoUrl || null,
          merged.bannerUrl || null,
          merged.brandColor || null,
          merged.layoutMode || null,
          merged.deliveryScheduleNote || null,
          storeId,
        ]
      );
      // Mantém a foto de perfil do dono sincronizada quando a logo da loja é alterada
      if (patch.logoUrl) {
        await pool.execute("UPDATE users SET avatar_url = ? WHERE id = ?", [
          patch.logoUrl,
          existing.ownerId,
        ]);
      }
      return merged;
    }

    return mutateDatabase((db) => {
      const store = db.stores.find((s) => s.id === storeId);
      if (!store) return null;
      Object.assign(store, patch);
      if (patch.logoUrl) {
        const owner = db.users.find((u) => u.id === store.ownerId);
        if (owner) owner.avatarUrl = patch.logoUrl;
      }
      return store;
    });
  },

  /** Ação exclusiva do Administrador: aprova, desativa ou recusa um comércio. */
  async setApprovalStatus(
    storeId: string,
    status: "APPROVED" | "REJECTED" | "DISABLED",
    rejectionReason?: string
  ): Promise<Store | null> {
    if (isMysqlEnabled()) {
      const existing = await storesRepo.findById(storeId);
      if (!existing) return null;
      const approvedAt =
        status === "APPROVED" ? new Date().toISOString() : existing.approvedAt;
      const isOpen = status === "APPROVED";
      const reason =
        status === "APPROVED"
          ? undefined
          : status === "DISABLED"
          ? rejectionReason?.trim() || "Loja temporariamente desativada pela administração."
          : rejectionReason?.trim() || "Solicitação recusada pela coordenação.";
      const pool = await ensureMysqlReady();
      await pool.execute(
        `UPDATE stores SET status = ?, approved_at = ?, is_open = ?, rejection_reason = ? WHERE id = ?`,
        [status, approvedAt ?? null, isOpen ? 1 : 0, reason ?? null, storeId]
      );
      return {
        ...existing,
        status,
        approvedAt,
        isOpen,
        rejectionReason: reason,
      };
    }

    return mutateDatabase((db) => {
      const store = db.stores.find((s) => s.id === storeId);
      if (!store) return null;
      store.status = status;
      if (status === "APPROVED") {
        store.approvedAt = new Date().toISOString();
        store.isOpen = true;
        store.rejectionReason = undefined;
      } else {
        store.isOpen = false;
        store.rejectionReason =
          status === "DISABLED"
            ? rejectionReason?.trim() ||
              "Loja temporariamente desativada pela administração."
            : rejectionReason?.trim() ||
              "Solicitação recusada pela coordenação.";
      }
      return store;
    });
  },

  /** Ação exclusiva do Administrador: apaga completamente uma loja e seus registros vinculados. */
  async deleteCascade(storeId: string): Promise<boolean> {
    if (isMysqlEnabled()) {
      const pool = await ensureMysqlReady();
      const conn = await pool.getConnection();
      try {
        await conn.beginTransaction();
        await conn.execute(
          `DELETE oi FROM order_items oi
           INNER JOIN orders o ON o.id = oi.order_id
           WHERE o.store_id = ?`,
          [storeId]
        );
        await conn.execute("DELETE FROM orders WHERE store_id = ?", [storeId]);
        await conn.execute("DELETE FROM products WHERE store_id = ?", [storeId]);
        await conn.execute(
          "DELETE FROM store_section_categories WHERE store_id = ?",
          [storeId]
        );
        await conn.execute("DELETE FROM couriers WHERE store_id = ?", [storeId]);
        await conn.execute("DELETE FROM coupons WHERE store_id = ?", [storeId]);
        await conn.execute("DELETE FROM email_logs WHERE store_id = ?", [
          storeId,
        ]);
        const [res] = await conn.execute("DELETE FROM stores WHERE id = ?", [
          storeId,
        ]);
        await conn.commit();
        return Number((res as { affectedRows?: number }).affectedRows ?? 0) > 0;
      } catch (err) {
        await conn.rollback();
        throw err;
      } finally {
        conn.release();
      }
    }

    return mutateDatabase((db) => {
      const before = db.stores.length;
      db.stores = db.stores.filter((s) => s.id !== storeId);
      db.products = db.products.filter((p) => p.storeId !== storeId);
      db.storeCategories = db.storeCategories.filter(
        (c) => c.storeId !== storeId
      );
      db.couriers = db.couriers.filter((c) => c.storeId !== storeId);
      db.coupons = db.coupons.filter((c) => c.storeId !== storeId);
      db.orders = db.orders.filter((o) => o.storeId !== storeId);
      db.emailLogs = db.emailLogs.filter((e) => e.storeId !== storeId);
      return db.stores.length < before;
    });
  },
};

/* -------------------------------------------------------------------------- */
/* Catálogo Mestre Comunitário (Compartilhado entre Lojistas)                 */
/* -------------------------------------------------------------------------- */

export const catalogRepo = {
  async findByEan(ean: string): Promise<CatalogProduct | undefined> {
    const clean = ean.replace(/\D/g, "");
    if (!clean) return undefined;

    if (isMysqlEnabled()) {
      const pool = await ensureMysqlReady();
      const [rows] = await pool.query<RowDataPacket[]>(
        "SELECT * FROM catalog_products WHERE ean = ? LIMIT 1",
        [clean]
      );
      return rows[0] ? mapCatalogProduct(rows[0]) : undefined;
    }

    return readDatabase().catalogProducts.find((c) => c.ean === clean);
  },

  async search(query: string, limit = 8): Promise<CatalogProduct[]> {
    const q = normalizeCatalogName(query);
    const digits = query.replace(/\D/g, "");
    if (!q && digits.length < 3) return [];

    if (isMysqlEnabled()) {
      const pool = await ensureMysqlReady();
      const likeName = `%${q}%`;
      const likeRaw = `%${query.trim().toLowerCase()}%`;
      const [rows] = await pool.query<RowDataPacket[]>(
        `SELECT * FROM catalog_products
         WHERE normalized_name LIKE ?
            OR LOWER(brand_origin) LIKE ?
            OR (? <> '' AND ean LIKE ?)
         ORDER BY usage_count DESC, updated_at DESC
         LIMIT ?`,
        [likeName, likeRaw, digits, `%${digits}%`, limit]
      );
      return rows.map(mapCatalogProduct);
    }

    return readDatabase()
      .catalogProducts.filter(
        (c) =>
          (q && c.normalizedName.includes(q)) ||
          c.brandOrigin.toLowerCase().includes(query.trim().toLowerCase()) ||
          (digits.length >= 3 && c.ean?.includes(digits))
      )
      .sort(
        (a, b) =>
          b.usageCount - a.usageCount || b.updatedAt.localeCompare(a.updatedAt)
      )
      .slice(0, limit);
  },

  /**
   * Salva ou enriquece um produto no Catálogo Mestre Comunitário sempre que um
   * lojista cria ou edita um item. Assim o próximo lojista já encontra foto,
   * nome, marca, descrição e faixa de preço automaticamente!
   */
  async upsertFromProduct(input: {
    ean?: string;
    name: string;
    brandOrigin: string;
    description: string;
    imageUrl: string;
    unitType: ProductUnitType;
    unitLabel: string;
    priceCents: number;
  }): Promise<CatalogProduct> {
    const cleanEan = input.ean?.replace(/\D/g, "") || undefined;
    const normalizedName = normalizeCatalogName(input.name);
    const now = new Date().toISOString();

    if (isMysqlEnabled()) {
      const pool = await ensureMysqlReady();
      let existing: CatalogProduct | undefined;

      if (cleanEan) {
        const [rows] = await pool.query<RowDataPacket[]>(
          "SELECT * FROM catalog_products WHERE ean = ? LIMIT 1",
          [cleanEan]
        );
        if (rows[0]) existing = mapCatalogProduct(rows[0]);
      }
      if (!existing && normalizedName) {
        const [rows] = await pool.query<RowDataPacket[]>(
          "SELECT * FROM catalog_products WHERE normalized_name = ? LIMIT 1",
          [normalizedName]
        );
        if (rows[0]) existing = mapCatalogProduct(rows[0]);
      }

      if (existing) {
        const bestImage =
          input.imageUrl && input.imageUrl !== "/brand/product-fallback.svg"
            ? input.imageUrl
            : existing.imageUrl;
        const bestDesc =
          input.description.trim().length > existing.description.length
            ? input.description.trim()
            : existing.description;
        const minPrice =
          existing.minPriceCents > 0
            ? Math.min(existing.minPriceCents, input.priceCents)
            : input.priceCents;
        const maxPrice = Math.max(existing.maxPriceCents, input.priceCents);
        const nextCount = existing.usageCount + 1;
        const mergedEan = existing.ean || cleanEan || null;

        await pool.execute(
          `UPDATE catalog_products SET
            ean = ?, brand_origin = ?, description = ?, image_url = ?,
            last_price_cents = ?, min_price_cents = ?, max_price_cents = ?,
            usage_count = ?, updated_at = ?
           WHERE id = ?`,
          [
            mergedEan,
            input.brandOrigin || existing.brandOrigin,
            bestDesc,
            bestImage,
            input.priceCents,
            minPrice,
            maxPrice,
            nextCount,
            now,
            existing.id,
          ]
        );

        return {
          ...existing,
          ean: mergedEan ?? undefined,
          brandOrigin: input.brandOrigin || existing.brandOrigin,
          description: bestDesc,
          imageUrl: bestImage,
          lastPriceCents: input.priceCents,
          minPriceCents: minPrice,
          maxPriceCents: maxPrice,
          usageCount: nextCount,
          updatedAt: now,
        };
      }

      const created: CatalogProduct = {
        id: `catprod-${crypto.randomUUID().slice(0, 8)}`,
        ean: cleanEan,
        normalizedName,
        name: input.name.trim(),
        brandOrigin: input.brandOrigin.trim(),
        description: input.description.trim(),
        imageUrl: input.imageUrl,
        unitType: input.unitType,
        unitLabel: input.unitLabel.trim(),
        lastPriceCents: input.priceCents,
        minPriceCents: input.priceCents,
        maxPriceCents: input.priceCents,
        usageCount: 1,
        createdAt: now,
        updatedAt: now,
      };

      await pool.execute(
        `INSERT INTO catalog_products (
          id, ean, normalized_name, name, brand_origin, description, image_url,
          unit_type, unit_label, last_price_cents, min_price_cents, max_price_cents,
          usage_count, created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          created.id,
          created.ean ?? null,
          created.normalizedName,
          created.name,
          created.brandOrigin,
          created.description,
          created.imageUrl,
          created.unitType,
          created.unitLabel,
          created.lastPriceCents,
          created.minPriceCents,
          created.maxPriceCents,
          created.usageCount,
          created.createdAt,
          created.updatedAt,
        ]
      );
      return created;
    }

    return mutateDatabase((db) => {
      const existing = db.catalogProducts.find(
        (c) =>
          (cleanEan && c.ean === cleanEan) ||
          (normalizedName && c.normalizedName === normalizedName)
      );
      if (existing) {
        existing.usageCount += 1;
        existing.lastPriceCents = input.priceCents;
        existing.minPriceCents =
          existing.minPriceCents > 0
            ? Math.min(existing.minPriceCents, input.priceCents)
            : input.priceCents;
        existing.maxPriceCents = Math.max(
          existing.maxPriceCents,
          input.priceCents
        );
        if (!existing.ean && cleanEan) existing.ean = cleanEan;
        if (
          input.imageUrl &&
          input.imageUrl !== "/brand/product-fallback.svg"
        ) {
          existing.imageUrl = input.imageUrl;
        }
        if (input.description.trim().length > existing.description.length) {
          existing.description = input.description.trim();
        }
        existing.updatedAt = now;
        return existing;
      }

      const created: CatalogProduct = {
        id: `catprod-${crypto.randomUUID().slice(0, 8)}`,
        ean: cleanEan,
        normalizedName,
        name: input.name.trim(),
        brandOrigin: input.brandOrigin.trim(),
        description: input.description.trim(),
        imageUrl: input.imageUrl,
        unitType: input.unitType,
        unitLabel: input.unitLabel.trim(),
        lastPriceCents: input.priceCents,
        minPriceCents: input.priceCents,
        maxPriceCents: input.priceCents,
        usageCount: 1,
        createdAt: now,
        updatedAt: now,
      };
      db.catalogProducts.unshift(created);
      return created;
    });
  },
};

/* -------------------------------------------------------------------------- */
/* Armazenamento de Fotos Comprimidas (Banco MySQL / Local)                   */
/* -------------------------------------------------------------------------- */

export const mediaRepo = {
  async save(input: {
    mimeType: string;
    buffer: Buffer;
    uploadedByStoreId?: string;
  }): Promise<{ id: string; url: string; sizeBytes: number }> {
    const id = `img-${crypto.randomUUID().replace(/-/g, "").slice(0, 16)}`;
    const now = new Date().toISOString();

    if (isMysqlEnabled()) {
      const pool = await ensureMysqlReady();
      await pool.execute(
        `INSERT INTO media_assets (id, mime_type, data, size_bytes, uploaded_by_store_id, created_at)
         VALUES (?, ?, ?, ?, ?, ?)`,
        [
          id,
          input.mimeType,
          input.buffer,
          input.buffer.length,
          input.uploadedByStoreId ?? null,
          now,
        ]
      );
    } else {
      writeLocalMediaAsset(id, input.mimeType, input.buffer);
    }

    return {
      id,
      url: `/api/media/${id}`,
      sizeBytes: input.buffer.length,
    };
  },

  async getById(
    id: string
  ): Promise<{ mimeType: string; buffer: Buffer } | null> {
    const safeId = id.replace(/[^a-zA-Z0-9_-]/g, "");
    if (!safeId) return null;

    if (isMysqlEnabled()) {
      const pool = await ensureMysqlReady();
      const [rows] = await pool.query<RowDataPacket[]>(
        "SELECT mime_type, data FROM media_assets WHERE id = ? LIMIT 1",
        [safeId]
      );
      if (!rows[0]) return null;
      const rawData = rows[0].data;
      const buffer = Buffer.isBuffer(rawData)
        ? rawData
        : Buffer.from(rawData as Uint8Array);
      return {
        mimeType: String(rows[0].mime_type || "image/webp"),
        buffer,
      };
    }

    return readLocalMediaAsset(safeId);
  },
};

/* -------------------------------------------------------------------------- */
/* Produtos das Lojas                                                         */
/* -------------------------------------------------------------------------- */

export const productsRepo = {
  /** Lista produtos ativos pertencentes apenas a lojas APROVADAS. */
  async listPublic(filters?: {
    storeId?: string;
    categorySlug?: string;
    sectionSlug?: string;
    query?: string;
    featuredOnly?: boolean;
  }): Promise<
    Array<
      Product & {
        storeName: string;
        storeSlug: string;
        storeCategory: StoreCategorySlug;
      }
    >
  > {
    if (isMysqlEnabled()) {
      const pool = await ensureMysqlReady();
      const [rows] = await pool.query<RowDataPacket[]>(
        `SELECT p.*, s.name AS store_name, s.slug AS store_slug, s.category AS store_category,
                c.slug AS section_slug
         FROM products p
         INNER JOIN stores s ON s.id = p.store_id AND s.status = 'APPROVED'
         LEFT JOIN store_section_categories c ON c.id = p.store_category_id
         WHERE p.is_active = 1
         ORDER BY p.created_at DESC`
      );

      let list = rows.map((r) => ({
        ...mapProduct(r),
        storeName: String(r.store_name),
        storeSlug: String(r.store_slug),
        storeCategory: r.store_category as StoreCategorySlug,
        _sectionSlug: r.section_slug ? String(r.section_slug) : "",
      }));

      if (filters?.storeId) {
        list = list.filter((p) => p.storeId === filters.storeId);
      }
      if (filters?.featuredOnly) {
        list = list.filter((p) => p.isFeatured);
      }
      if (filters?.categorySlug && filters.categorySlug !== "tudo") {
        list = list.filter(
          (p) =>
            p.storeCategory === filters.categorySlug ||
            slugify(p.categoryName).includes(filters.categorySlug!)
        );
      }
      if (filters?.sectionSlug) {
        list = list.filter((p) => p._sectionSlug === filters.sectionSlug);
      }
      if (filters?.query?.trim()) {
        const q = filters.query.trim().toLowerCase();
        list = list.filter(
          (p) =>
            p.name.toLowerCase().includes(q) ||
            p.brandOrigin.toLowerCase().includes(q) ||
            p.categoryName.toLowerCase().includes(q) ||
            (p.ean && p.ean.includes(q))
        );
      }

      return list.map(({ _sectionSlug: _unused, ...rest }) => {
        void _unused;
        return rest;
      });
    }

    const db = readDatabase();
    const approvedStores = new Map(
      db.stores.filter((s) => s.status === "APPROVED").map((s) => [s.id, s])
    );

    let list = db.products.filter(
      (p) => p.isActive && approvedStores.has(p.storeId)
    );

    if (filters?.storeId) {
      list = list.filter((p) => p.storeId === filters.storeId);
    }
    if (filters?.featuredOnly) {
      list = list.filter((p) => p.isFeatured);
    }
    if (filters?.categorySlug && filters.categorySlug !== "tudo") {
      list = list.filter((p) => {
        const store = approvedStores.get(p.storeId);
        return (
          store?.category === filters.categorySlug ||
          slugify(p.categoryName).includes(filters.categorySlug!)
        );
      });
    }
    if (filters?.sectionSlug) {
      list = list.filter((p) => {
        const cat = db.storeCategories.find((c) => c.id === p.storeCategoryId);
        return cat?.slug === filters.sectionSlug;
      });
    }
    if (filters?.query?.trim()) {
      const q = filters.query.trim().toLowerCase();
      list = list.filter(
        (p) =>
          p.name.toLowerCase().includes(q) ||
          p.brandOrigin.toLowerCase().includes(q) ||
          p.categoryName.toLowerCase().includes(q) ||
          (p.ean && p.ean.includes(q))
      );
    }

    return list.map((p) => {
      const store = approvedStores.get(p.storeId)!;
      return {
        ...p,
        storeName: store.name,
        storeSlug: store.slug,
        storeCategory: store.category,
      };
    });
  },

  async listByStoreForMerchant(storeId: string): Promise<Product[]> {
    if (isMysqlEnabled()) {
      const pool = await ensureMysqlReady();
      const [rows] = await pool.query<RowDataPacket[]>(
        "SELECT * FROM products WHERE store_id = ? ORDER BY created_at DESC",
        [storeId]
      );
      return rows.map(mapProduct);
    }
    return readDatabase()
      .products.filter((p) => p.storeId === storeId)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  },

  async findById(id: string): Promise<Product | undefined> {
    if (isMysqlEnabled()) {
      const pool = await ensureMysqlReady();
      const [rows] = await pool.query<RowDataPacket[]>(
        "SELECT * FROM products WHERE id = ? LIMIT 1",
        [id]
      );
      return rows[0] ? mapProduct(rows[0]) : undefined;
    }
    return readDatabase().products.find((p) => p.id === id);
  },

  async findByEan(ean: string): Promise<Product | undefined> {
    const clean = ean.replace(/\D/g, "");
    if (isMysqlEnabled()) {
      const pool = await ensureMysqlReady();
      const [rows] = await pool.query<RowDataPacket[]>(
        "SELECT * FROM products WHERE ean = ? LIMIT 1",
        [clean]
      );
      return rows[0] ? mapProduct(rows[0]) : undefined;
    }
    return readDatabase().products.find((p) => p.ean === clean);
  },

  async create(
    storeId: string,
    input: Omit<Product, "id" | "storeId" | "categoryName" | "createdAt">
  ): Promise<Product> {
    const categories = await storesRepo.listCategories(storeId);
    const cat = categories.find((c) => c.id === input.storeCategoryId);
    const product: Product = {
      ...input,
      id: `prod-${crypto.randomUUID().slice(0, 8)}`,
      storeId,
      categoryName: cat?.name ?? "Geral",
      createdAt: new Date().toISOString(),
    };

    if (isMysqlEnabled()) {
      const pool = await ensureMysqlReady();
      await pool.execute(
        `INSERT INTO products (
          id, store_id, store_category_id, category_name, ean, name, brand_origin,
          description, image_url, unit_type, unit_label, price_cents, promo_price_cents,
          stock, low_stock_alert, is_community_seal, community_producer, highlight_badge,
          is_featured, is_active, created_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          product.id,
          product.storeId,
          product.storeCategoryId,
          product.categoryName,
          product.ean ?? null,
          product.name,
          product.brandOrigin,
          product.description,
          product.imageUrl,
          product.unitType,
          product.unitLabel,
          product.priceCents,
          product.promoPriceCents ?? null,
          product.stock,
          product.lowStockAlert,
          product.isCommunitySeal ? 1 : 0,
          product.communityProducer ?? null,
          product.highlightBadge ?? null,
          product.isFeatured ? 1 : 0,
          product.isActive ? 1 : 0,
          product.createdAt,
        ]
      );
    } else {
      mutateDatabase((db) => {
        db.products.unshift(product);
      });
    }

    // Alimenta automaticamente o Catálogo Mestre Comunitário para outros lojistas
    await catalogRepo.upsertFromProduct({
      ean: product.ean,
      name: product.name,
      brandOrigin: product.brandOrigin,
      description: product.description,
      imageUrl: product.imageUrl,
      unitType: product.unitType,
      unitLabel: product.unitLabel,
      priceCents: product.priceCents,
    });

    return product;
  },

  async update(
    storeId: string,
    productId: string,
    patch: Partial<Product>
  ): Promise<Product | null> {
    let updated: Product | null = null;

    if (isMysqlEnabled()) {
      const existing = await productsRepo.findById(productId);
      if (!existing || existing.storeId !== storeId) return null;

      let categoryName = existing.categoryName;
      if (patch.storeCategoryId) {
        const categories = await storesRepo.listCategories(storeId);
        const cat = categories.find((c) => c.id === patch.storeCategoryId);
        if (cat) categoryName = cat.name;
      }

      updated = {
        ...existing,
        ...patch,
        categoryName,
      };

      const pool = await ensureMysqlReady();
      await pool.execute(
        `UPDATE products SET
          store_category_id = ?, category_name = ?, ean = ?, name = ?, brand_origin = ?,
          description = ?, image_url = ?, unit_type = ?, unit_label = ?, price_cents = ?,
          promo_price_cents = ?, stock = ?, low_stock_alert = ?, is_community_seal = ?,
          community_producer = ?, highlight_badge = ?, is_featured = ?, is_active = ?
         WHERE id = ? AND store_id = ?`,
        [
          updated.storeCategoryId,
          updated.categoryName,
          updated.ean ?? null,
          updated.name,
          updated.brandOrigin,
          updated.description,
          updated.imageUrl,
          updated.unitType,
          updated.unitLabel,
          updated.priceCents,
          updated.promoPriceCents ?? null,
          updated.stock,
          updated.lowStockAlert,
          updated.isCommunitySeal ? 1 : 0,
          updated.communityProducer ?? null,
          updated.highlightBadge ?? null,
          updated.isFeatured ? 1 : 0,
          updated.isActive ? 1 : 0,
          productId,
          storeId,
        ]
      );
    } else {
      updated = mutateDatabase((db) => {
        const product = db.products.find(
          (p) => p.id === productId && p.storeId === storeId
        );
        if (!product) return null;
        if (patch.storeCategoryId) {
          const cat = db.storeCategories.find(
            (c) => c.id === patch.storeCategoryId && c.storeId === storeId
          );
          if (cat) product.categoryName = cat.name;
        }
        Object.assign(product, patch);
        return product;
      });
    }

    if (updated) {
      await catalogRepo.upsertFromProduct({
        ean: updated.ean,
        name: updated.name,
        brandOrigin: updated.brandOrigin,
        description: updated.description,
        imageUrl: updated.imageUrl,
        unitType: updated.unitType,
        unitLabel: updated.unitLabel,
        priceCents: updated.priceCents,
      });
    }

    return updated;
  },

  async remove(storeId: string, productId: string): Promise<boolean> {
    if (isMysqlEnabled()) {
      const pool = await ensureMysqlReady();
      const [res] = await pool.execute(
        "DELETE FROM products WHERE id = ? AND store_id = ?",
        [productId, storeId]
      );
      return Number((res as { affectedRows?: number }).affectedRows ?? 0) > 0;
    }

    return mutateDatabase((db) => {
      const before = db.products.length;
      db.products = db.products.filter(
        (p) => !(p.id === productId && p.storeId === storeId)
      );
      return db.products.length < before;
    });
  },
};

/* -------------------------------------------------------------------------- */
/* Entregadores                                                               */
/* -------------------------------------------------------------------------- */

export const couriersRepo = {
  async listByStore(storeId: string): Promise<Courier[]> {
    if (isMysqlEnabled()) {
      const pool = await ensureMysqlReady();
      const [rows] = await pool.query<RowDataPacket[]>(
        "SELECT * FROM couriers WHERE store_id = ?",
        [storeId]
      );
      return rows.map(mapCourier);
    }
    return readDatabase().couriers.filter((c) => c.storeId === storeId);
  },

  async create(
    storeId: string,
    input: { name: string; phone: string; vehicle: "BIKE" | "MOTO" }
  ): Promise<Courier> {
    const courier: Courier = {
      id: `courier-${crypto.randomUUID().slice(0, 8)}`,
      storeId,
      name: input.name.trim(),
      phone: input.phone.trim(),
      vehicle: input.vehicle,
      completedCount: 0,
      rating: 5.0,
      isActive: true,
    };

    if (isMysqlEnabled()) {
      const pool = await ensureMysqlReady();
      await pool.execute(
        `INSERT INTO couriers (id, store_id, name, phone, vehicle, completed_count, rating, is_active)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          courier.id,
          courier.storeId,
          courier.name,
          courier.phone,
          courier.vehicle,
          0,
          5.0,
          1,
        ]
      );
      return courier;
    }

    return mutateDatabase((db) => {
      db.couriers.push(courier);
      return courier;
    });
  },

  async toggleActive(
    storeId: string,
    courierId: string
  ): Promise<Courier | null> {
    if (isMysqlEnabled()) {
      const pool = await ensureMysqlReady();
      const [rows] = await pool.query<RowDataPacket[]>(
        "SELECT * FROM couriers WHERE id = ? AND store_id = ? LIMIT 1",
        [courierId, storeId]
      );
      if (!rows[0]) return null;
      const courier = mapCourier(rows[0]);
      courier.isActive = !courier.isActive;
      await pool.execute(
        "UPDATE couriers SET is_active = ? WHERE id = ? AND store_id = ?",
        [courier.isActive ? 1 : 0, courierId, storeId]
      );
      return courier;
    }

    return mutateDatabase((db) => {
      const c = db.couriers.find(
        (item) => item.id === courierId && item.storeId === storeId
      );
      if (!c) return null;
      c.isActive = !c.isActive;
      return c;
    });
  },
};

/* -------------------------------------------------------------------------- */
/* Cupons                                                                     */
/* -------------------------------------------------------------------------- */

export const couponsRepo = {
  async listByStore(storeId: string): Promise<Coupon[]> {
    if (isMysqlEnabled()) {
      const pool = await ensureMysqlReady();
      const [rows] = await pool.query<RowDataPacket[]>(
        "SELECT * FROM coupons WHERE store_id = ?",
        [storeId]
      );
      return rows.map(mapCoupon);
    }
    return readDatabase().coupons.filter((c) => c.storeId === storeId);
  },

  async create(
    storeId: string,
    input: Omit<Coupon, "id" | "storeId" | "isActive">
  ): Promise<Coupon> {
    const coupon: Coupon = {
      ...input,
      id: `coupon-${crypto.randomUUID().slice(0, 8)}`,
      storeId,
      isActive: true,
    };

    if (isMysqlEnabled()) {
      const pool = await ensureMysqlReady();
      await pool.execute(
        `INSERT INTO coupons (id, store_id, code, description, discount_percent, min_order_cents, is_active)
         VALUES (?, ?, ?, ?, ?, ?, ?)`,
        [
          coupon.id,
          coupon.storeId,
          coupon.code,
          coupon.description,
          coupon.discountPercent,
          coupon.minOrderCents,
          1,
        ]
      );
      return coupon;
    }

    return mutateDatabase((db) => {
      db.coupons.push(coupon);
      return coupon;
    });
  },

  async toggleActive(
    storeId: string,
    couponId: string
  ): Promise<Coupon | null> {
    if (isMysqlEnabled()) {
      const pool = await ensureMysqlReady();
      const [rows] = await pool.query<RowDataPacket[]>(
        "SELECT * FROM coupons WHERE id = ? AND store_id = ? LIMIT 1",
        [couponId, storeId]
      );
      if (!rows[0]) return null;
      const coupon = mapCoupon(rows[0]);
      coupon.isActive = !coupon.isActive;
      await pool.execute(
        "UPDATE coupons SET is_active = ? WHERE id = ? AND store_id = ?",
        [coupon.isActive ? 1 : 0, couponId, storeId]
      );
      return coupon;
    }

    return mutateDatabase((db) => {
      const c = db.coupons.find(
        (item) => item.id === couponId && item.storeId === storeId
      );
      if (!c) return null;
      c.isActive = !c.isActive;
      return c;
    });
  },
};

/* -------------------------------------------------------------------------- */
/* Pedidos                                                                    */
/* -------------------------------------------------------------------------- */

export const ordersRepo = {
  async findByCode(code: string): Promise<Order | undefined> {
    const clean = code.replace(/^#/, "").trim();
    if (isMysqlEnabled()) {
      const pool = await ensureMysqlReady();
      const [rows] = await pool.query<RowDataPacket[]>(
        "SELECT * FROM orders WHERE code = ? OR code = ? OR id = ? LIMIT 1",
        [`#${clean}`, clean, code]
      );
      if (!rows[0]) return undefined;
      const attached = await attachOrderItems([rows[0]]);
      return attached[0];
    }

    return readDatabase().orders.find(
      (o) => o.code.replace(/^#/, "") === clean || o.id === code
    );
  },

  async findById(id: string): Promise<Order | undefined> {
    if (isMysqlEnabled()) {
      const pool = await ensureMysqlReady();
      const [rows] = await pool.query<RowDataPacket[]>(
        "SELECT * FROM orders WHERE id = ? LIMIT 1",
        [id]
      );
      if (!rows[0]) return undefined;
      const attached = await attachOrderItems([rows[0]]);
      return attached[0];
    }
    return readDatabase().orders.find((o) => o.id === id);
  },

  async listAllForAdmin(limit = 50): Promise<Order[]> {
    if (isMysqlEnabled()) {
      const pool = await ensureMysqlReady();
      const [rows] = await pool.query<RowDataPacket[]>(
        "SELECT * FROM orders ORDER BY created_at DESC LIMIT ?",
        [limit]
      );
      return attachOrderItems(rows);
    }

    return readDatabase()
      .orders.slice()
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      .slice(0, limit);
  },

  async listByStore(storeId: string): Promise<Order[]> {
    if (isMysqlEnabled()) {
      const pool = await ensureMysqlReady();
      const [rows] = await pool.query<RowDataPacket[]>(
        "SELECT * FROM orders WHERE store_id = ? ORDER BY created_at DESC",
        [storeId]
      );
      return attachOrderItems(rows);
    }

    return readDatabase()
      .orders.filter((o) => o.storeId === storeId)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  },

  async listByCustomer(
    customerId?: string,
    codes?: string[]
  ): Promise<Order[]> {
    const cleanCodes = (codes ?? [])
      .map((c) => c.replace(/^#/, "").trim())
      .filter(Boolean);

    if (isMysqlEnabled()) {
      if (!customerId && cleanCodes.length === 0) return [];
      const pool = await ensureMysqlReady();
      const conditions: string[] = [];
      const params: unknown[] = [];

      if (customerId) {
        conditions.push("customer_id = ?");
        params.push(customerId);
      }
      if (cleanCodes.length > 0) {
        const hashCodes = cleanCodes.map((c) => `#${c}`);
        const placeholders = hashCodes.map(() => "?").join(",");
        conditions.push(`code IN (${placeholders})`);
        params.push(...hashCodes);
      }

      const [rows] = await pool.query<RowDataPacket[]>(
        `SELECT * FROM orders WHERE ${conditions.join(" OR ")} ORDER BY created_at DESC`,
        params
      );
      return attachOrderItems(rows);
    }

    const codeSet = new Set(cleanCodes);
    return readDatabase()
      .orders.filter(
        (o) =>
          (customerId && o.customerId === customerId) ||
          codeSet.has(o.code.replace(/^#/, ""))
      )
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  },

  /**
   * Cria um pedido recalculando TODOS os valores exclusivamente no servidor.
   * Isso impede que alguém altere o preço no navegador (segurança real!).
   */
  async createOrder(input: {
    storeId: string;
    customerId?: string;
    items: Array<{ productId: string; quantity: number; weightGrams?: number }>;
    fulfillmentType: "DELIVERY" | "PICKUP";
    deliveryAddress?: string;
    deliveryNeighborhood?: string;
    deliveryReference?: string;
    paymentMethod: "PIX" | "CARD" | "CASH";
    changeForCents?: number;
    customerName: string;
    customerPhone: string;
    customerEmail?: string;
    couponCode?: string;
  }): Promise<{ order?: Order; error?: string }> {
    if (isMysqlEnabled()) {
      const pool = await ensureMysqlReady();
      const conn = await pool.getConnection();
      try {
        await conn.beginTransaction();

        const [storeRows] = await conn.query<RowDataPacket[]>(
          "SELECT * FROM stores WHERE id = ? AND status = 'APPROVED' LIMIT 1",
          [input.storeId]
        );
        if (!storeRows[0]) {
          await conn.rollback();
          return { error: "Loja não encontrada ou ainda não aprovada." };
        }
        const store = mapStore(storeRows[0]);

        const openStatus = evaluateStoreOpenStatus(store);
        if (!openStatus.isOpenNow) {
          await conn.rollback();
          return {
            error:
              openStatus.reason === "CLOSED_BY_HOURS"
                ? `${store.name} está fora do horário de funcionamento (${store.openingHours}).`
                : `${store.name} está fechada para novos pedidos no momento.`,
          };
        }
        if (input.fulfillmentType === "DELIVERY" && !store.acceptsDelivery) {
          await conn.rollback();
          return { error: "Esta loja opera apenas com retirada no balcão." };
        }

        const orderItems: OrderItem[] = [];
        let subtotalCents = 0;

        for (const reqItem of input.items) {
          const [prodRows] = await conn.query<RowDataPacket[]>(
            "SELECT * FROM products WHERE id = ? AND store_id = ? AND is_active = 1 LIMIT 1",
            [reqItem.productId, store.id]
          );
          if (!prodRows[0]) {
            await conn.rollback();
            return {
              error:
                "Um dos itens da sacola não está mais disponível nesta loja.",
            };
          }
          const product = mapProduct(prodRows[0]);
          if (product.stock <= 0) {
            await conn.rollback();
            return {
              error: `"${product.name}" está sem estoque no momento.`,
            };
          }

          const isWeightedKg =
            product.unitType === "KG" &&
            typeof reqItem.weightGrams === "number" &&
            reqItem.weightGrams >= 250;

          if (isWeightedKg) {
            const grams = reqItem.weightGrams!;
            if (grams > product.stock * 1000) {
              await conn.rollback();
              return {
                error: `Temos apenas ${product.stock} kg de "${product.name}" disponíveis no estoque.`,
              };
            }
            const pricePerKgCents = getEffectivePriceCents(product);
            const weightedTotalCents = calcWeightedPriceCents(
              pricePerKgCents,
              grams
            );
            subtotalCents += weightedTotalCents;

            const kgToDeduct = Math.max(1, Math.round(grams / 1000));
            const newStock = Math.max(0, product.stock - kgToDeduct);
            await conn.execute("UPDATE products SET stock = ? WHERE id = ?", [
              newStock,
              product.id,
            ]);

            orderItems.push({
              id: `oi-${crypto.randomUUID().slice(0, 8)}`,
              productId: product.id,
              productName: product.name,
              unitLabel: `${formatWeightGrams(grams)} (${formatBRL(
                pricePerKgCents
              )}/kg)`,
              imageUrl: product.imageUrl,
              quantity: 1,
              unitPriceCents: weightedTotalCents,
              checked: false,
            });
          } else {
            if (reqItem.quantity > product.stock) {
              await conn.rollback();
              return {
                error: `Temos apenas ${product.stock} unidade(s) de "${product.name}" disponível(is) no estoque.`,
              };
            }
            const unitPriceCents = getEffectivePriceCents(product);
            subtotalCents += unitPriceCents * reqItem.quantity;

            const newStock = Math.max(0, product.stock - reqItem.quantity);
            await conn.execute("UPDATE products SET stock = ? WHERE id = ?", [
              newStock,
              product.id,
            ]);

            orderItems.push({
              id: `oi-${crypto.randomUUID().slice(0, 8)}`,
              productId: product.id,
              productName: product.name,
              unitLabel: product.unitLabel.split("•")[0].trim(),
              imageUrl: product.imageUrl,
              quantity: reqItem.quantity,
              unitPriceCents,
              checked: false,
            });
          }
        }

        let discountCents = 0;
        let appliedCoupon: string | undefined;
        if (input.couponCode?.trim()) {
          const code = input.couponCode.trim().toUpperCase();
          const [couponRows] = await conn.query<RowDataPacket[]>(
            "SELECT * FROM coupons WHERE store_id = ? AND code = ? AND is_active = 1 LIMIT 1",
            [store.id, code]
          );
          if (couponRows[0]) {
            const coupon = mapCoupon(couponRows[0]);
            if (subtotalCents >= coupon.minOrderCents) {
              discountCents = Math.round(
                (subtotalCents * coupon.discountPercent) / 100
              );
              appliedCoupon = coupon.code;
            }
          }
        }

        const deliveryFeeCents =
          input.fulfillmentType === "DELIVERY" ? store.deliveryFeeCents : 0;
        const totalCents = Math.max(
          0,
          subtotalCents - discountCents + deliveryFeeCents
        );

        if (
          input.paymentMethod === "CASH" &&
          input.changeForCents &&
          input.changeForCents > 0 &&
          input.changeForCents < totalCents
        ) {
          await conn.rollback();
          return {
            error:
              "O valor informado para troco precisa ser maior ou igual ao total do pedido.",
          };
        }

        const [metaRows] = await conn.query<RowDataPacket[]>(
          "SELECT meta_value FROM app_meta WHERE meta_key = 'next_order_number' FOR UPDATE"
        );
        const codeNumber = Number(metaRows[0]?.meta_value ?? 1088);
        await conn.execute(
          `INSERT INTO app_meta (meta_key, meta_value) VALUES ('next_order_number', ?)
           ON DUPLICATE KEY UPDATE meta_value = VALUES(meta_value)`,
          [String(codeNumber + 1)]
        );

        const order: Order = {
          id: `order-${codeNumber}`,
          code: `#${codeNumber}`,
          storeId: store.id,
          storeName: store.name,
          storeWhatsapp: store.whatsapp,
          storePixKey: store.pixKey,
          customerId: input.customerId,
          customerName: input.customerName.trim(),
          customerPhone: input.customerPhone.trim(),
          customerEmail: input.customerEmail?.trim() || undefined,
          fulfillmentType: input.fulfillmentType,
          deliveryAddress: input.deliveryAddress?.trim(),
          deliveryNeighborhood: input.deliveryNeighborhood?.trim(),
          deliveryReference: input.deliveryReference?.trim(),
          paymentMethod: input.paymentMethod,
          changeForCents:
            input.paymentMethod === "CASH" ? input.changeForCents : undefined,
          subtotalCents,
          deliveryFeeCents,
          discountCents,
          couponCode: appliedCoupon,
          totalCents,
          status: "RECEIVED",
          items: orderItems,
          createdAt: new Date().toISOString(),
        };

        await conn.execute(
          `INSERT INTO orders (
            id, code, store_id, store_name, store_whatsapp, store_pix_key,
            customer_id, customer_name, customer_phone, customer_email,
            fulfillment_type, delivery_address, delivery_neighborhood,
            delivery_reference, payment_method, change_for_cents, subtotal_cents,
            delivery_fee_cents, discount_cents, coupon_code, total_cents, status,
            created_at
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [
            order.id,
            order.code,
            order.storeId,
            order.storeName,
            order.storeWhatsapp,
            order.storePixKey,
            order.customerId ?? null,
            order.customerName,
            order.customerPhone,
            order.customerEmail ?? null,
            order.fulfillmentType,
            order.deliveryAddress ?? null,
            order.deliveryNeighborhood ?? null,
            order.deliveryReference ?? null,
            order.paymentMethod,
            order.changeForCents ?? null,
            order.subtotalCents,
            order.deliveryFeeCents,
            order.discountCents,
            order.couponCode ?? null,
            order.totalCents,
            order.status,
            order.createdAt,
          ]
        );

        for (const item of orderItems) {
          await conn.execute(
            `INSERT INTO order_items (
              id, order_id, product_id, product_name, unit_label, image_url,
              quantity, unit_price_cents, checked
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
            [
              item.id,
              order.id,
              item.productId,
              item.productName,
              item.unitLabel,
              item.imageUrl,
              item.quantity,
              item.unitPriceCents,
              0,
            ]
          );
        }

        await conn.commit();
        return { order };
      } catch (err) {
        await conn.rollback();
        throw err;
      } finally {
        conn.release();
      }
    }

    return mutateDatabase((db) => {
      const store = db.stores.find(
        (s) => s.id === input.storeId && s.status === "APPROVED"
      );
      if (!store) {
        return { error: "Loja não encontrada ou ainda não aprovada." };
      }
      const openStatus = evaluateStoreOpenStatus(store);
      if (!openStatus.isOpenNow) {
        return {
          error:
            openStatus.reason === "CLOSED_BY_HOURS"
              ? `${store.name} está fora do horário de funcionamento (${store.openingHours}).`
              : `${store.name} está fechada para novos pedidos no momento.`,
        };
      }

      if (input.fulfillmentType === "DELIVERY" && !store.acceptsDelivery) {
        return { error: "Esta loja opera apenas com retirada no balcão." };
      }

      const orderItems = [];
      let subtotalCents = 0;

      for (const reqItem of input.items) {
        const product = db.products.find(
          (p) =>
            p.id === reqItem.productId &&
            p.storeId === store.id &&
            p.isActive
        );
        if (!product) {
          return {
            error:
              "Um dos itens da sacola não está mais disponível nesta loja.",
          };
        }
        if (product.stock <= 0) {
          return {
            error: `"${product.name}" está sem estoque no momento.`,
          };
        }

        const isWeightedKg =
          product.unitType === "KG" &&
          typeof reqItem.weightGrams === "number" &&
          reqItem.weightGrams >= 250;

        if (isWeightedKg) {
          const grams = reqItem.weightGrams!;
          if (grams > product.stock * 1000) {
            return {
              error: `Temos apenas ${product.stock} kg de "${product.name}" disponíveis no estoque.`,
            };
          }
          const pricePerKgCents = getEffectivePriceCents(product);
          const weightedTotalCents = calcWeightedPriceCents(
            pricePerKgCents,
            grams
          );
          subtotalCents += weightedTotalCents;
          const kgToDeduct = Math.max(1, Math.round(grams / 1000));
          product.stock = Math.max(0, product.stock - kgToDeduct);

          orderItems.push({
            id: `oi-${crypto.randomUUID().slice(0, 8)}`,
            productId: product.id,
            productName: product.name,
            unitLabel: `${formatWeightGrams(grams)} (${formatBRL(
              pricePerKgCents
            )}/kg)`,
            imageUrl: product.imageUrl,
            quantity: 1,
            unitPriceCents: weightedTotalCents,
            checked: false,
          });
        } else {
          if (reqItem.quantity > product.stock) {
            return {
              error: `Temos apenas ${product.stock} unidade(s) de "${product.name}" disponível(is) no estoque.`,
            };
          }

          const unitPriceCents = getEffectivePriceCents(product);
          subtotalCents += unitPriceCents * reqItem.quantity;
          product.stock = Math.max(0, product.stock - reqItem.quantity);

          orderItems.push({
            id: `oi-${crypto.randomUUID().slice(0, 8)}`,
            productId: product.id,
            productName: product.name,
            unitLabel: product.unitLabel.split("•")[0].trim(),
            imageUrl: product.imageUrl,
            quantity: reqItem.quantity,
            unitPriceCents,
            checked: false,
          });
        }
      }

      let discountCents = 0;
      let appliedCoupon: string | undefined;
      if (input.couponCode?.trim()) {
        const code = input.couponCode.trim().toUpperCase();
        const coupon = db.coupons.find(
          (c) => c.storeId === store.id && c.code === code && c.isActive
        );
        if (coupon && subtotalCents >= coupon.minOrderCents) {
          discountCents = Math.round(
            (subtotalCents * coupon.discountPercent) / 100
          );
          appliedCoupon = coupon.code;
        }
      }

      const deliveryFeeCents =
        input.fulfillmentType === "DELIVERY" ? store.deliveryFeeCents : 0;
      const totalCents = Math.max(
        0,
        subtotalCents - discountCents + deliveryFeeCents
      );

      if (
        input.paymentMethod === "CASH" &&
        input.changeForCents &&
        input.changeForCents > 0 &&
        input.changeForCents < totalCents
      ) {
        return {
          error:
            "O valor informado para troco precisa ser maior ou igual ao total do pedido.",
        };
      }

      const codeNumber = db.nextOrderNumber++;
      const order: Order = {
        id: `order-${codeNumber}`,
        code: `#${codeNumber}`,
        storeId: store.id,
        storeName: store.name,
        storeWhatsapp: store.whatsapp,
        storePixKey: store.pixKey,
        customerId: input.customerId,
        customerName: input.customerName.trim(),
        customerPhone: input.customerPhone.trim(),
        customerEmail: input.customerEmail?.trim() || undefined,
        fulfillmentType: input.fulfillmentType,
        deliveryAddress: input.deliveryAddress?.trim(),
        deliveryNeighborhood: input.deliveryNeighborhood?.trim(),
        deliveryReference: input.deliveryReference?.trim(),
        paymentMethod: input.paymentMethod,
        changeForCents:
          input.paymentMethod === "CASH" ? input.changeForCents : undefined,
        subtotalCents,
        deliveryFeeCents,
        discountCents,
        couponCode: appliedCoupon,
        totalCents,
        status: "RECEIVED",
        items: orderItems,
        createdAt: new Date().toISOString(),
      };

      db.orders.unshift(order);
      return { order };
    });
  },

  /** Atualiza o checkbox de separação de um item ou avança o status do pedido (RF07). */
  async updateByMerchant(
    storeId: string,
    orderId: string,
    patch: {
      status?: OrderStatus;
      courierId?: string;
      toggleItemId?: string;
      confirmPix?: boolean;
    }
  ): Promise<Order | null> {
    if (isMysqlEnabled()) {
      const order = await ordersRepo.findById(orderId);
      if (!order || order.storeId !== storeId) return null;

      const pool = await ensureMysqlReady();

      if (patch.confirmPix && !order.paymentConfirmedAt) {
        order.paymentConfirmedAt = new Date().toISOString();
      }

      if (patch.toggleItemId) {
        const item = order.items.find((i) => i.id === patch.toggleItemId);
        if (item) {
          item.checked = !item.checked;
          await pool.execute(
            "UPDATE order_items SET checked = ? WHERE id = ? AND order_id = ?",
            [item.checked ? 1 : 0, item.id, order.id]
          );
        }
      }

      if (patch.courierId) {
        const couriers = await couriersRepo.listByStore(storeId);
        const courier = couriers.find((c) => c.id === patch.courierId);
        if (courier) {
          order.courierId = courier.id;
          order.courierName = courier.name;
          order.courierPhone = courier.phone;
          order.courierVehicle = courier.vehicle;
          order.courierRating = courier.rating;
          order.courierCompletedCount = courier.completedCount;
        }
      }

      if (patch.status) {
        const now = new Date().toISOString();
        order.status = patch.status;
        if (patch.status === "PREPARING" && !order.preparingAt) {
          order.preparingAt = now;
        }
        if (
          (patch.status === "OUT_FOR_DELIVERY" ||
            patch.status === "READY_FOR_PICKUP") &&
          !order.dispatchedAt
        ) {
          order.dispatchedAt = now;
          if (patch.status === "OUT_FOR_DELIVERY" && !order.courierId) {
            const couriers = await couriersRepo.listByStore(storeId);
            const firstActive = couriers.find((c) => c.isActive);
            if (firstActive) {
              order.courierId = firstActive.id;
              order.courierName = firstActive.name;
              order.courierPhone = firstActive.phone;
              order.courierVehicle = firstActive.vehicle;
              order.courierRating = firstActive.rating;
              order.courierCompletedCount = firstActive.completedCount;
            }
          }
        }
        if (patch.status === "DELIVERED" && !order.deliveredAt) {
          order.deliveredAt = now;
          if (order.courierId) {
            await pool.execute(
              "UPDATE couriers SET completed_count = completed_count + 1 WHERE id = ?",
              [order.courierId]
            );
          }
        }
      }

      await pool.execute(
        `UPDATE orders SET
          status = ?, courier_id = ?, courier_name = ?, courier_phone = ?,
          courier_vehicle = ?, courier_rating = ?, courier_completed_count = ?,
          payment_confirmed_at = ?, preparing_at = ?, dispatched_at = ?, delivered_at = ?
         WHERE id = ? AND store_id = ?`,
        [
          order.status,
          order.courierId ?? null,
          order.courierName ?? null,
          order.courierPhone ?? null,
          order.courierVehicle ?? null,
          order.courierRating ?? null,
          order.courierCompletedCount ?? null,
          order.paymentConfirmedAt ?? null,
          order.preparingAt ?? null,
          order.dispatchedAt ?? null,
          order.deliveredAt ?? null,
          order.id,
          storeId,
        ]
      );

      return order;
    }

    return mutateDatabase((db) => {
      const order = db.orders.find(
        (o) => o.id === orderId && o.storeId === storeId
      );
      if (!order) return null;

      if (patch.confirmPix && !order.paymentConfirmedAt) {
        order.paymentConfirmedAt = new Date().toISOString();
      }

      if (patch.toggleItemId) {
        const item = order.items.find((i) => i.id === patch.toggleItemId);
        if (item) item.checked = !item.checked;
      }

      if (patch.courierId) {
        const courier = db.couriers.find(
          (c) => c.id === patch.courierId && c.storeId === storeId
        );
        if (courier) {
          order.courierId = courier.id;
          order.courierName = courier.name;
          order.courierPhone = courier.phone;
          order.courierVehicle = courier.vehicle;
          order.courierRating = courier.rating;
          order.courierCompletedCount = courier.completedCount;
        }
      }

      if (patch.status) {
        const now = new Date().toISOString();
        order.status = patch.status;
        if (patch.status === "PREPARING" && !order.preparingAt) {
          order.preparingAt = now;
        }
        if (
          (patch.status === "OUT_FOR_DELIVERY" ||
            patch.status === "READY_FOR_PICKUP") &&
          !order.dispatchedAt
        ) {
          order.dispatchedAt = now;
          if (patch.status === "OUT_FOR_DELIVERY" && !order.courierId) {
            const firstActive = db.couriers.find(
              (c) => c.storeId === storeId && c.isActive
            );
            if (firstActive) {
              order.courierId = firstActive.id;
              order.courierName = firstActive.name;
              order.courierPhone = firstActive.phone;
              order.courierVehicle = firstActive.vehicle;
              order.courierRating = firstActive.rating;
              order.courierCompletedCount = firstActive.completedCount;
            }
          }
        }
        if (patch.status === "DELIVERED" && !order.deliveredAt) {
          order.deliveredAt = now;
          if (order.courierId) {
            const c = db.couriers.find((x) => x.id === order.courierId);
            if (c) c.completedCount += 1;
          }
        }
      }

      return order;
    });
  },
};

/* -------------------------------------------------------------------------- */
/* Log de E-mails de Aprovação                                                */
/* -------------------------------------------------------------------------- */

export const emailsRepo = {
  async listAll(): Promise<EmailNotificationLog[]> {
    if (isMysqlEnabled()) {
      const pool = await ensureMysqlReady();
      const [rows] = await pool.query<RowDataPacket[]>(
        "SELECT * FROM email_logs ORDER BY sent_at DESC LIMIT 100"
      );
      return rows.map(mapEmailLog);
    }
    return readDatabase().emailLogs;
  },

  async add(log: EmailNotificationLog): Promise<void> {
    if (isMysqlEnabled()) {
      const pool = await ensureMysqlReady();
      await pool.execute(
        `INSERT INTO email_logs (
          id, recipient, subject, store_id, store_name, approve_url,
          reject_url, text_body, delivery_mode, sent_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          log.id,
          log.to,
          log.subject,
          log.storeId ?? null,
          log.storeName ?? null,
          log.approveUrl ?? null,
          log.rejectUrl ?? null,
          log.textBody,
          log.deliveryMode,
          log.sentAt,
        ]
      );
      return;
    }

    mutateDatabase((db) => {
      db.emailLogs.unshift(log);
    });
  },
};

/* -------------------------------------------------------------------------- */
/* Configurações da Plataforma (ex.: Categorias Visíveis na Tela Inicial)     */
/* -------------------------------------------------------------------------- */

const ALL_CATEGORY_SLUGS: StoreCategorySlug[] = STORE_CATEGORIES.map(
  (c) => c.slug
);
const VISIBLE_CATEGORIES_META_KEY = "visible_home_categories";

function sanitizeCategorySlugs(raw: unknown): StoreCategorySlug[] {
  if (!Array.isArray(raw)) return ALL_CATEGORY_SLUGS;
  const validSet = new Set<string>(ALL_CATEGORY_SLUGS);
  const filtered = raw.filter(
    (item): item is StoreCategorySlug =>
      typeof item === "string" && validSet.has(item)
  );
  // Mantém a ordem oficial de STORE_CATEGORIES e evita duplicatas
  return ALL_CATEGORY_SLUGS.filter((slug) => filtered.includes(slug));
}

export const platformSettingsRepo = {
  /**
   * Retorna as categorias habilitadas pelo administrador para a tela inicial.
   * Caso ainda não exista configuração salva no banco, retorna todas por padrão.
   */
  async getVisibleHomeCategories(): Promise<StoreCategorySlug[]> {
    if (isMysqlEnabled()) {
      const pool = await ensureMysqlReady();
      const [rows] = await pool.query<RowDataPacket[]>(
        "SELECT meta_value FROM app_meta WHERE meta_key = ? LIMIT 1",
        [VISIBLE_CATEGORIES_META_KEY]
      );
      if (!rows[0]?.meta_value) return ALL_CATEGORY_SLUGS;
      try {
        return sanitizeCategorySlugs(JSON.parse(String(rows[0].meta_value)));
      } catch {
        return ALL_CATEGORY_SLUGS;
      }
    }

    const db = readDatabase();
    if (db.visibleHomeCategories === undefined) return ALL_CATEGORY_SLUGS;
    return sanitizeCategorySlugs(db.visibleHomeCategories);
  },

  /** Salva a lista de categorias visíveis na tela inicial (uso exclusivo do /admin). */
  async setVisibleHomeCategories(
    slugs: StoreCategorySlug[]
  ): Promise<StoreCategorySlug[]> {
    const clean = sanitizeCategorySlugs(slugs);
    if (isMysqlEnabled()) {
      const pool = await ensureMysqlReady();
      await pool.execute(
        `INSERT INTO app_meta (meta_key, meta_value)
         VALUES (?, ?)
         ON DUPLICATE KEY UPDATE meta_value = VALUES(meta_value)`,
        [VISIBLE_CATEGORIES_META_KEY, JSON.stringify(clean)]
      );
      return clean;
    }

    return mutateDatabase((db) => {
      db.visibleHomeCategories = clean;
      return clean;
    });
  },
};
