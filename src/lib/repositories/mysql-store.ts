/**
 * =============================================================================
 * src/lib/repositories/mysql-store.ts — Conexão MySQL (Hostinger) + Auto-Setup
 * =============================================================================
 * Gerencia a conexão real com o banco MySQL configurado em `DATABASE_URL`
 * (ex.: `mysql://usuario:senha@127.0.0.1:3306/u910951954_PedequatDB`).
 *
 * Destaques pensados para hospedagem Node.js da Hostinger:
 * 1. Pool singleton reutilizado entre requisições (evita estourar conexões).
 * 2. Auto-criação segura das tabelas (`CREATE TABLE IF NOT EXISTS`) na primeira
 *    requisição em produção — dispensa SSH ou rodar migrations manualmente.
 * 3. Seed inicial automático (apenas quando a tabela `cities` está vazia),
 *    criando a cidade piloto, contas de teste e o Catálogo Mestre inicial.
 * 4. Se `DATABASE_URL` não estiver definida (ex.: desenvolvimento local sem
 *    MySQL), o módulo informa `isMysqlEnabled() === false` e o sistema usa o
 *    fallback em `.local-data/store.json`.
 */

import mysql, { type Pool, type RowDataPacket } from "mysql2/promise";
import { createInitialSeed } from "@/data/seed";

declare global {
  // eslint-disable-next-line no-var
  var __pedequatMysqlPool: Pool | undefined;
  // eslint-disable-next-line no-var
  var __pedequatMysqlInitPromise: Promise<void> | undefined;
}

/** Retorna `true` quando `DATABASE_URL` está preenchida com uma URL MySQL válida. */
export function isMysqlEnabled(): boolean {
  const url = process.env.DATABASE_URL?.trim();
  return Boolean(url && /^mysql:\/\//i.test(url));
}

/** Obtém (ou cria) o pool singleton de conexões MySQL. */
export function getMysqlPool(): Pool {
  if (!globalThis.__pedequatMysqlPool) {
    const uri = process.env.DATABASE_URL?.trim();
    if (!uri) {
      throw new Error("DATABASE_URL não configurada.");
    }
    globalThis.__pedequatMysqlPool = mysql.createPool({
      uri,
      waitForConnections: true,
      connectionLimit: 5,
      queueLimit: 25,
      charset: "utf8mb4",
      timezone: "Z",
    });
  }
  return globalThis.__pedequatMysqlPool;
}

const CREATE_TABLE_STATEMENTS: string[] = [
  `CREATE TABLE IF NOT EXISTS app_meta (
    meta_key VARCHAR(64) NOT NULL PRIMARY KEY,
    meta_value VARCHAR(255) NOT NULL
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,

  `CREATE TABLE IF NOT EXISTS cities (
    id VARCHAR(64) NOT NULL PRIMARY KEY,
    name VARCHAR(120) NOT NULL,
    state VARCHAR(2) NOT NULL,
    slug VARCHAR(120) NOT NULL UNIQUE,
    population_estimate INT NOT NULL DEFAULT 0,
    is_active TINYINT(1) NOT NULL DEFAULT 1
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,

  `CREATE TABLE IF NOT EXISTS users (
    id VARCHAR(64) NOT NULL PRIMARY KEY,
    name VARCHAR(160) NOT NULL,
    email VARCHAR(191) NOT NULL UNIQUE,
    phone VARCHAR(40) NOT NULL,
    password_hash VARCHAR(255) NOT NULL,
    role VARCHAR(24) NOT NULL DEFAULT 'CUSTOMER',
    avatar_url VARCHAR(500) NULL,
    default_address VARCHAR(255) NULL,
    neighborhood VARCHAR(120) NULL,
    address_reference VARCHAR(255) NULL,
    delivery_notes VARCHAR(255) NULL,
    created_at VARCHAR(40) NOT NULL
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,

  `CREATE TABLE IF NOT EXISTS stores (
    id VARCHAR(64) NOT NULL PRIMARY KEY,
    owner_id VARCHAR(64) NOT NULL,
    city_id VARCHAR(64) NOT NULL,
    name VARCHAR(160) NOT NULL,
    slug VARCHAR(160) NOT NULL UNIQUE,
    category VARCHAR(40) NOT NULL,
    description TEXT NOT NULL,
    short_tagline VARCHAR(255) NOT NULL,
    address VARCHAR(255) NOT NULL,
    neighborhood VARCHAR(120) NOT NULL,
    distance_label VARCHAR(80) NOT NULL DEFAULT 'No bairro',
    whatsapp VARCHAR(40) NOT NULL,
    pix_key VARCHAR(191) NOT NULL,
    is_open TINYINT(1) NOT NULL DEFAULT 0,
    opening_hours VARCHAR(120) NOT NULL,
    delivery_fee_cents INT NOT NULL DEFAULT 0,
    estimated_time_min INT NOT NULL DEFAULT 20,
    estimated_time_max INT NOT NULL DEFAULT 35,
    accepts_delivery TINYINT(1) NOT NULL DEFAULT 1,
    accepts_pickup TINYINT(1) NOT NULL DEFAULT 1,
    rating DOUBLE NOT NULL DEFAULT 5.0,
    review_count INT NOT NULL DEFAULT 0,
    status VARCHAR(24) NOT NULL DEFAULT 'PENDING',
    rejection_reason TEXT NULL,
    featured_promo_title VARCHAR(255) NULL,
    featured_promo_badge VARCHAR(120) NULL,
    banner_tone VARCHAR(24) NOT NULL DEFAULT 'forest',
    logo_url VARCHAR(500) NULL,
    banner_url VARCHAR(500) NULL,
    brand_color VARCHAR(16) NULL,
    layout_mode VARCHAR(16) NULL,
    delivery_schedule_note VARCHAR(255) NULL,
    created_at VARCHAR(40) NOT NULL,
    approved_at VARCHAR(40) NULL,
    INDEX idx_stores_city_status (city_id, status),
    INDEX idx_stores_owner (owner_id),
    INDEX idx_stores_category (category)
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,

  `CREATE TABLE IF NOT EXISTS store_section_categories (
    id VARCHAR(64) NOT NULL PRIMARY KEY,
    store_id VARCHAR(64) NOT NULL,
    name VARCHAR(120) NOT NULL,
    slug VARCHAR(120) NOT NULL,
    sort_order INT NOT NULL DEFAULT 0,
    INDEX idx_store_cat_store (store_id)
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,

  `CREATE TABLE IF NOT EXISTS catalog_products (
    id VARCHAR(64) NOT NULL PRIMARY KEY,
    ean VARCHAR(32) NULL UNIQUE,
    normalized_name VARCHAR(255) NOT NULL,
    name VARCHAR(191) NOT NULL,
    brand_origin VARCHAR(191) NOT NULL,
    description TEXT NOT NULL,
    image_url VARCHAR(500) NOT NULL,
    unit_type VARCHAR(24) NOT NULL DEFAULT 'UNIT',
    unit_label VARCHAR(120) NOT NULL,
    last_price_cents INT NOT NULL DEFAULT 0,
    min_price_cents INT NOT NULL DEFAULT 0,
    max_price_cents INT NOT NULL DEFAULT 0,
    usage_count INT NOT NULL DEFAULT 1,
    created_at VARCHAR(40) NOT NULL,
    updated_at VARCHAR(40) NOT NULL,
    INDEX idx_catalog_norm_name (normalized_name)
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,

  `CREATE TABLE IF NOT EXISTS products (
    id VARCHAR(64) NOT NULL PRIMARY KEY,
    store_id VARCHAR(64) NOT NULL,
    store_category_id VARCHAR(64) NOT NULL,
    category_name VARCHAR(120) NOT NULL,
    ean VARCHAR(32) NULL,
    name VARCHAR(191) NOT NULL,
    brand_origin VARCHAR(191) NOT NULL,
    description TEXT NOT NULL,
    image_url VARCHAR(500) NOT NULL,
    unit_type VARCHAR(24) NOT NULL DEFAULT 'UNIT',
    unit_label VARCHAR(120) NOT NULL,
    price_cents INT NOT NULL,
    promo_price_cents INT NULL,
    stock INT NOT NULL DEFAULT 0,
    low_stock_alert INT NOT NULL DEFAULT 5,
    is_community_seal TINYINT(1) NOT NULL DEFAULT 0,
    community_producer VARCHAR(191) NULL,
    highlight_badge VARCHAR(120) NULL,
    is_featured TINYINT(1) NOT NULL DEFAULT 0,
    is_active TINYINT(1) NOT NULL DEFAULT 1,
    created_at VARCHAR(40) NOT NULL,
    INDEX idx_products_store_active (store_id, is_active),
    INDEX idx_products_ean (ean)
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,

  `CREATE TABLE IF NOT EXISTS couriers (
    id VARCHAR(64) NOT NULL PRIMARY KEY,
    store_id VARCHAR(64) NOT NULL,
    name VARCHAR(160) NOT NULL,
    phone VARCHAR(40) NOT NULL,
    vehicle VARCHAR(16) NOT NULL DEFAULT 'BIKE',
    completed_count INT NOT NULL DEFAULT 0,
    rating DOUBLE NOT NULL DEFAULT 5.0,
    is_active TINYINT(1) NOT NULL DEFAULT 1,
    INDEX idx_couriers_store (store_id)
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,

  `CREATE TABLE IF NOT EXISTS coupons (
    id VARCHAR(64) NOT NULL PRIMARY KEY,
    store_id VARCHAR(64) NOT NULL,
    code VARCHAR(32) NOT NULL,
    description VARCHAR(255) NOT NULL,
    discount_percent INT NOT NULL,
    min_order_cents INT NOT NULL DEFAULT 0,
    is_active TINYINT(1) NOT NULL DEFAULT 1,
    UNIQUE KEY uq_coupon_store_code (store_id, code)
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,

  `CREATE TABLE IF NOT EXISTS orders (
    id VARCHAR(64) NOT NULL PRIMARY KEY,
    code VARCHAR(32) NOT NULL UNIQUE,
    store_id VARCHAR(64) NOT NULL,
    store_name VARCHAR(160) NOT NULL,
    store_whatsapp VARCHAR(40) NOT NULL,
    store_pix_key VARCHAR(191) NOT NULL,
    customer_id VARCHAR(64) NULL,
    courier_id VARCHAR(64) NULL,
    courier_name VARCHAR(160) NULL,
    courier_phone VARCHAR(40) NULL,
    courier_vehicle VARCHAR(16) NULL,
    courier_rating DOUBLE NULL,
    courier_completed_count INT NULL,
    customer_name VARCHAR(160) NOT NULL,
    customer_phone VARCHAR(40) NOT NULL,
    customer_email VARCHAR(191) NULL,
    fulfillment_type VARCHAR(24) NOT NULL,
    delivery_address VARCHAR(255) NULL,
    delivery_neighborhood VARCHAR(120) NULL,
    delivery_reference VARCHAR(255) NULL,
    payment_method VARCHAR(24) NOT NULL,
    change_for_cents INT NULL,
    subtotal_cents INT NOT NULL,
    delivery_fee_cents INT NOT NULL DEFAULT 0,
    discount_cents INT NOT NULL DEFAULT 0,
    coupon_code VARCHAR(32) NULL,
    total_cents INT NOT NULL,
    status VARCHAR(32) NOT NULL DEFAULT 'RECEIVED',
    created_at VARCHAR(40) NOT NULL,
    preparing_at VARCHAR(40) NULL,
    dispatched_at VARCHAR(40) NULL,
    delivered_at VARCHAR(40) NULL,
    INDEX idx_orders_store_status (store_id, status),
    INDEX idx_orders_customer (customer_id)
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,

  `CREATE TABLE IF NOT EXISTS order_items (
    id VARCHAR(64) NOT NULL PRIMARY KEY,
    order_id VARCHAR(64) NOT NULL,
    product_id VARCHAR(64) NOT NULL,
    product_name VARCHAR(191) NOT NULL,
    unit_label VARCHAR(120) NOT NULL,
    image_url VARCHAR(500) NOT NULL,
    quantity INT NOT NULL,
    unit_price_cents INT NOT NULL,
    checked TINYINT(1) NOT NULL DEFAULT 0,
    INDEX idx_order_items_order (order_id)
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,

  `CREATE TABLE IF NOT EXISTS email_logs (
    id VARCHAR(64) NOT NULL PRIMARY KEY,
    recipient VARCHAR(191) NOT NULL,
    subject VARCHAR(255) NOT NULL,
    store_id VARCHAR(64) NULL,
    store_name VARCHAR(160) NULL,
    approve_url TEXT NULL,
    reject_url TEXT NULL,
    text_body TEXT NOT NULL,
    delivery_mode VARCHAR(32) NOT NULL,
    sent_at VARCHAR(40) NOT NULL
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,

  `CREATE TABLE IF NOT EXISTS media_assets (
    id VARCHAR(64) NOT NULL PRIMARY KEY,
    mime_type VARCHAR(64) NOT NULL,
    data MEDIUMBLOB NOT NULL,
    size_bytes INT NOT NULL,
    uploaded_by_store_id VARCHAR(64) NULL,
    created_at VARCHAR(40) NOT NULL
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,
];

async function ensureUserExtraColumns(pool: Pool): Promise<void> {
  const columns: Array<{ name: string; definition: string }> = [
    { name: "avatar_url", definition: "VARCHAR(500) NULL" },
    { name: "address_reference", definition: "VARCHAR(255) NULL" },
    { name: "delivery_notes", definition: "VARCHAR(255) NULL" },
  ];

  const [existing] = await pool.query<RowDataPacket[]>(
    `SELECT COLUMN_NAME
     FROM INFORMATION_SCHEMA.COLUMNS
     WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'users'`
  );
  const existingNames = new Set(
    existing.map((r) => String(r.COLUMN_NAME).toLowerCase())
  );

  for (const col of columns) {
    if (!existingNames.has(col.name)) {
      await pool.execute(
        `ALTER TABLE users ADD COLUMN ${col.name} ${col.definition}`
      );
    }
  }
}

async function ensureStoreExtraColumns(pool: Pool): Promise<void> {
  const columns: Array<{ name: string; definition: string }> = [
    { name: "logo_url", definition: "VARCHAR(500) NULL" },
    { name: "banner_url", definition: "VARCHAR(500) NULL" },
    { name: "brand_color", definition: "VARCHAR(16) NULL" },
    { name: "layout_mode", definition: "VARCHAR(16) NULL" },
    { name: "delivery_schedule_note", definition: "VARCHAR(255) NULL" },
  ];

  const [existing] = await pool.query<RowDataPacket[]>(
    `SELECT COLUMN_NAME
     FROM INFORMATION_SCHEMA.COLUMNS
     WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'stores'`
  );
  const existingNames = new Set(
    existing.map((r) => String(r.COLUMN_NAME).toLowerCase())
  );

  for (const col of columns) {
    if (!existingNames.has(col.name)) {
      await pool.execute(
        `ALTER TABLE stores ADD COLUMN ${col.name} ${col.definition}`
      );
    }
  }
}

async function ensureOrderExtraColumns(pool: Pool): Promise<void> {
  const columns: Array<{ name: string; definition: string }> = [
    { name: "payment_confirmed_at", definition: "VARCHAR(40) NULL" },
  ];

  const [existing] = await pool.query<RowDataPacket[]>(
    `SELECT COLUMN_NAME
     FROM INFORMATION_SCHEMA.COLUMNS
     WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'orders'`
  );
  const existingNames = new Set(
    existing.map((r) => String(r.COLUMN_NAME).toLowerCase())
  );

  for (const col of columns) {
    if (!existingNames.has(col.name)) {
      await pool.execute(
        `ALTER TABLE orders ADD COLUMN ${col.name} ${col.definition}`
      );
    }
  }
}

async function bootstrapMysqlDatabase(): Promise<void> {
  const pool = getMysqlPool();

  for (const sql of CREATE_TABLE_STATEMENTS) {
    await pool.execute(sql);
  }

  // Evolução segura de schema: garante novas colunas opcionais em bancos já criados
  await ensureUserExtraColumns(pool);
  await ensureStoreExtraColumns(pool);
  await ensureOrderExtraColumns(pool);

  // Verifica se o banco já foi populado (seed inicial só roda uma vez)
  const [rows] = await pool.query<RowDataPacket[]>(
    "SELECT COUNT(*) AS cnt FROM cities"
  );
  const count = Number(rows[0]?.cnt ?? 0);
  if (count > 0) {
    return;
  }

  const seed = createInitialSeed();
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();

    await conn.execute(
      `INSERT IGNORE INTO app_meta (meta_key, meta_value) VALUES ('next_order_number', ?)`,
      [String(seed.nextOrderNumber)]
    );

    for (const c of seed.cities) {
      await conn.execute(
        `INSERT IGNORE INTO cities (id, name, state, slug, population_estimate, is_active)
         VALUES (?, ?, ?, ?, ?, ?)`,
        [c.id, c.name, c.state, c.slug, c.populationEstimate, c.isActive ? 1 : 0]
      );
    }

    for (const u of seed.users) {
      await conn.execute(
        `INSERT IGNORE INTO users (id, name, email, phone, password_hash, role, default_address, neighborhood, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          u.id,
          u.name,
          u.email,
          u.phone,
          u.passwordHash,
          u.role,
          u.defaultAddress ?? null,
          u.neighborhood ?? null,
          u.createdAt,
        ]
      );
    }

    for (const s of seed.stores) {
      await conn.execute(
        `INSERT IGNORE INTO stores (
          id, owner_id, city_id, name, slug, category, description, short_tagline,
          address, neighborhood, distance_label, whatsapp, pix_key, is_open,
          opening_hours, delivery_fee_cents, estimated_time_min, estimated_time_max,
          accepts_delivery, accepts_pickup, rating, review_count, status,
          rejection_reason, featured_promo_title, featured_promo_badge,
          banner_tone, created_at, approved_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          s.id,
          s.ownerId,
          s.cityId,
          s.name,
          s.slug,
          s.category,
          s.description,
          s.shortTagline,
          s.address,
          s.neighborhood,
          s.distanceLabel,
          s.whatsapp,
          s.pixKey,
          s.isOpen ? 1 : 0,
          s.openingHours,
          s.deliveryFeeCents,
          s.estimatedTimeMin,
          s.estimatedTimeMax,
          s.acceptsDelivery ? 1 : 0,
          s.acceptsPickup ? 1 : 0,
          s.rating,
          s.reviewCount,
          s.status,
          s.rejectionReason ?? null,
          s.featuredPromoTitle ?? null,
          s.featuredPromoBadge ?? null,
          s.bannerTone,
          s.createdAt,
          s.approvedAt ?? null,
        ]
      );
    }

    for (const cat of seed.storeCategories) {
      await conn.execute(
        `INSERT IGNORE INTO store_section_categories (id, store_id, name, slug, sort_order)
         VALUES (?, ?, ?, ?, ?)`,
        [cat.id, cat.storeId, cat.name, cat.slug, cat.sortOrder]
      );
    }

    for (const cp of seed.catalogProducts) {
      await conn.execute(
        `INSERT IGNORE INTO catalog_products (
          id, ean, normalized_name, name, brand_origin, description, image_url,
          unit_type, unit_label, last_price_cents, min_price_cents, max_price_cents,
          usage_count, created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          cp.id,
          cp.ean ?? null,
          cp.normalizedName,
          cp.name,
          cp.brandOrigin,
          cp.description,
          cp.imageUrl,
          cp.unitType,
          cp.unitLabel,
          cp.lastPriceCents,
          cp.minPriceCents,
          cp.maxPriceCents,
          cp.usageCount,
          cp.createdAt,
          cp.updatedAt,
        ]
      );
    }

    for (const p of seed.products) {
      await conn.execute(
        `INSERT IGNORE INTO products (
          id, store_id, store_category_id, category_name, ean, name, brand_origin,
          description, image_url, unit_type, unit_label, price_cents, promo_price_cents,
          stock, low_stock_alert, is_community_seal, community_producer, highlight_badge,
          is_featured, is_active, created_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          p.id,
          p.storeId,
          p.storeCategoryId,
          p.categoryName,
          p.ean ?? null,
          p.name,
          p.brandOrigin,
          p.description,
          p.imageUrl,
          p.unitType,
          p.unitLabel,
          p.priceCents,
          p.promoPriceCents ?? null,
          p.stock,
          p.lowStockAlert,
          p.isCommunitySeal ? 1 : 0,
          p.communityProducer ?? null,
          p.highlightBadge ?? null,
          p.isFeatured ? 1 : 0,
          p.isActive ? 1 : 0,
          p.createdAt,
        ]
      );
    }

    for (const c of seed.couriers) {
      await conn.execute(
        `INSERT IGNORE INTO couriers (id, store_id, name, phone, vehicle, completed_count, rating, is_active)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          c.id,
          c.storeId,
          c.name,
          c.phone,
          c.vehicle,
          c.completedCount,
          c.rating,
          c.isActive ? 1 : 0,
        ]
      );
    }

    for (const cp of seed.coupons) {
      await conn.execute(
        `INSERT IGNORE INTO coupons (id, store_id, code, description, discount_percent, min_order_cents, is_active)
         VALUES (?, ?, ?, ?, ?, ?, ?)`,
        [
          cp.id,
          cp.storeId,
          cp.code,
          cp.description,
          cp.discountPercent,
          cp.minOrderCents,
          cp.isActive ? 1 : 0,
        ]
      );
    }

    for (const o of seed.orders) {
      await conn.execute(
        `INSERT IGNORE INTO orders (
          id, code, store_id, store_name, store_whatsapp, store_pix_key,
          customer_id, courier_id, courier_name, courier_phone, courier_vehicle,
          courier_rating, courier_completed_count, customer_name, customer_phone,
          customer_email, fulfillment_type, delivery_address, delivery_neighborhood,
          delivery_reference, payment_method, change_for_cents, subtotal_cents,
          delivery_fee_cents, discount_cents, coupon_code, total_cents, status,
          created_at, preparing_at, dispatched_at, delivered_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          o.id,
          o.code,
          o.storeId,
          o.storeName,
          o.storeWhatsapp,
          o.storePixKey,
          o.customerId ?? null,
          o.courierId ?? null,
          o.courierName ?? null,
          o.courierPhone ?? null,
          o.courierVehicle ?? null,
          o.courierRating ?? null,
          o.courierCompletedCount ?? null,
          o.customerName,
          o.customerPhone,
          o.customerEmail ?? null,
          o.fulfillmentType,
          o.deliveryAddress ?? null,
          o.deliveryNeighborhood ?? null,
          o.deliveryReference ?? null,
          o.paymentMethod,
          o.changeForCents ?? null,
          o.subtotalCents,
          o.deliveryFeeCents,
          o.discountCents,
          o.couponCode ?? null,
          o.totalCents,
          o.status,
          o.createdAt,
          o.preparingAt ?? null,
          o.dispatchedAt ?? null,
          o.deliveredAt ?? null,
        ]
      );

      for (const item of o.items) {
        await conn.execute(
          `INSERT IGNORE INTO order_items (
            id, order_id, product_id, product_name, unit_label, image_url,
            quantity, unit_price_cents, checked
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [
            item.id,
            o.id,
            item.productId,
            item.productName,
            item.unitLabel,
            item.imageUrl,
            item.quantity,
            item.unitPriceCents,
            item.checked ? 1 : 0,
          ]
        );
      }
    }

    for (const log of seed.emailLogs) {
      await conn.execute(
        `INSERT IGNORE INTO email_logs (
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
    }

    await conn.commit();
  } catch (err) {
    await conn.rollback();
    throw err;
  } finally {
    conn.release();
  }
}

/** Garante que todas as tabelas e dados iniciais existam antes de consultar o MySQL. */
export async function ensureMysqlReady(): Promise<Pool> {
  if (!globalThis.__pedequatMysqlInitPromise) {
    globalThis.__pedequatMysqlInitPromise = bootstrapMysqlDatabase().catch(
      (err) => {
        globalThis.__pedequatMysqlInitPromise = undefined;
        throw err;
      }
    );
  }
  await globalThis.__pedequatMysqlInitPromise;
  return getMysqlPool();
}
