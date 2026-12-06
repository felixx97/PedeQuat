/**
 * =============================================================================
 * src/lib/repositories/index.ts — Camada de Repositórios (Padrão Repository)
 * =============================================================================
 * TODA leitura e gravação de dados do PedeQuat passa por este arquivo.
 *
 * Benefícios didáticos e arquiteturais:
 * 1. Desacoplamento: as páginas e APIs não sabem se os dados vêm do arquivo
 *    local ou do MySQL da Hostinger. Quando você ativar o banco na Hostinger,
 *    só atualizamos este diretório.
 * 2. Segurança: nunca devolvemos `passwordHash` para o front-end e sempre
 *    recalculamos preços, descontos e totais dos pedidos no servidor.
 */

import crypto from "crypto";
import type {
  City,
  Coupon,
  Courier,
  EmailNotificationLog,
  Order,
  OrderStatus,
  Product,
  PublicUser,
  Store,
  StoreCategorySlug,
  StoreSectionCategory,
  UserRecord,
} from "@/types/domain";
import { getEffectivePriceCents, slugify } from "@/lib/format";
import { mutateDatabase, readDatabase } from "@/lib/repositories/db-store";

/** Remove o hash de senha antes de retornar um usuário para fora do servidor. */
export function toPublicUser(user: UserRecord): PublicUser {
  const db = readDatabase();
  const ownedStore = db.stores.find((s) => s.ownerId === user.id);
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    phone: user.phone,
    role: user.role,
    defaultAddress: user.defaultAddress,
    neighborhood: user.neighborhood,
    storeId: ownedStore?.id,
    storeStatus: ownedStore?.status,
  };
}

export const citiesRepo = {
  listAll(): City[] {
    return readDatabase().cities;
  },
  getPrimary(): City {
    const cities = readDatabase().cities;
    return cities.find((c) => c.isActive) ?? cities[0];
  },
};

export const usersRepo = {
  findByEmail(email: string): UserRecord | undefined {
    const normalized = email.trim().toLowerCase();
    return readDatabase().users.find(
      (u) => u.email.trim().toLowerCase() === normalized
    );
  },

  findById(id: string): UserRecord | undefined {
    return readDatabase().users.find((u) => u.id === id);
  },

  create(user: Omit<UserRecord, "id" | "createdAt">): UserRecord {
    return mutateDatabase((db) => {
      const record: UserRecord = {
        ...user,
        email: user.email.trim().toLowerCase(),
        id: `user-${crypto.randomUUID().slice(0, 8)}`,
        createdAt: new Date().toISOString(),
      };
      db.users.push(record);
      return record;
    });
  },

  updateProfile(
    userId: string,
    patch: { name?: string; phone?: string; defaultAddress?: string; neighborhood?: string }
  ): PublicUser | null {
    const updated = mutateDatabase((db) => {
      const user = db.users.find((u) => u.id === userId);
      if (!user) return null;
      if (patch.name) user.name = patch.name.trim();
      if (patch.phone) user.phone = patch.phone.trim();
      if (patch.defaultAddress !== undefined)
        user.defaultAddress = patch.defaultAddress.trim();
      if (patch.neighborhood !== undefined)
        user.neighborhood = patch.neighborhood.trim();
      return user;
    });
    return updated ? toPublicUser(updated) : null;
  },
};

export const storesRepo = {
  /** Lista apenas lojas APROVADAS pelo administrador (para a vitrine pública). */
  listApproved(filters?: {
    category?: string;
    onlyOpen?: boolean;
    onlyFreeDelivery?: boolean;
    query?: string;
  }): Store[] {
    let stores = readDatabase().stores.filter((s) => s.status === "APPROVED");

    if (filters?.category && filters.category !== "tudo") {
      stores = stores.filter((s) => s.category === filters.category);
    }
    if (filters?.onlyOpen) {
      stores = stores.filter((s) => s.isOpen);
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

  /** Lista todas as lojas (incluindo PENDING e REJECTED) — uso exclusivo do `/admin`. */
  listAllForAdmin(): Array<Store & { ownerName: string; ownerEmail: string }> {
    const db = readDatabase();
    return db.stores
      .map((store) => {
        const owner = db.users.find((u) => u.id === store.ownerId);
        return {
          ...store,
          ownerName: owner?.name ?? "Desconhecido",
          ownerEmail: owner?.email ?? "",
        };
      })
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  },

  findBySlug(slug: string): Store | undefined {
    return readDatabase().stores.find((s) => s.slug === slug);
  },

  findById(id: string): Store | undefined {
    return readDatabase().stores.find((s) => s.id === id);
  },

  findByOwnerId(ownerId: string): Store | undefined {
    return readDatabase().stores.find((s) => s.ownerId === ownerId);
  },

  listCategories(storeId: string): StoreSectionCategory[] {
    return readDatabase()
      .storeCategories.filter((c) => c.storeId === storeId)
      .sort((a, b) => a.sortOrder - b.sortOrder);
  },

  createCategory(storeId: string, name: string): StoreSectionCategory {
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

  deleteCategory(storeId: string, categoryId: string): boolean {
    return mutateDatabase((db) => {
      const before = db.storeCategories.length;
      db.storeCategories = db.storeCategories.filter(
        (c) => !(c.storeId === storeId && c.id === categoryId)
      );
      return db.storeCategories.length < before;
    });
  },

  /** Cria uma solicitação de loja com status inicial PENDING (aguardando aceite). */
  createPendingStore(input: {
    ownerId: string;
    name: string;
    category: StoreCategorySlug;
    description: string;
    address: string;
    neighborhood: string;
    whatsapp: string;
    pixKey: string;
    openingHours: string;
    acceptsDelivery: boolean;
    acceptsPickup: boolean;
    deliveryFeeCents: number;
  }): Store {
    return mutateDatabase((db) => {
      const baseSlug = slugify(input.name) || "loja-local";
      const slugExists = db.stores.some((s) => s.slug === baseSlug);
      const uniqueSlug = slugExists
        ? `${baseSlug}-${crypto.randomUUID().slice(0, 4)}`
        : baseSlug;

      const store: Store = {
        id: `store-${crypto.randomUUID().slice(0, 8)}`,
        ownerId: input.ownerId,
        cityId: "city-quatipuru",
        name: input.name.trim(),
        slug: uniqueSlug,
        category: input.category,
        description: input.description.trim(),
        shortTagline: `${input.neighborhood} • Comércio local`,
        address: input.address.trim(),
        neighborhood: input.neighborhood.trim(),
        distanceLabel: "No bairro",
        whatsapp: input.whatsapp.trim(),
        pixKey: input.pixKey.trim(),
        isOpen: false, // Só pode abrir depois de aprovada!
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

      db.stores.push(store);

      // Cria 2 categorias iniciais para o lojista já começar organizado ao ser aprovado
      db.storeCategories.push(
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
        }
      );

      return store;
    });
  },

  updateSettings(storeId: string, patch: Partial<Store>): Store | null {
    return mutateDatabase((db) => {
      const store = db.stores.find((s) => s.id === storeId);
      if (!store) return null;
      Object.assign(store, patch);
      return store;
    });
  },

  /** Ação exclusiva do Administrador: aprova ou recusa um comércio. */
  setApprovalStatus(
    storeId: string,
    status: "APPROVED" | "REJECTED",
    rejectionReason?: string
  ): Store | null {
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
          rejectionReason?.trim() || "Solicitação recusada pela coordenação.";
      }
      return store;
    });
  },
};

export const productsRepo = {
  /** Lista produtos ativos pertencentes apenas a lojas APROVADAS. */
  listPublic(filters?: {
    storeId?: string;
    categorySlug?: string;
    sectionSlug?: string;
    query?: string;
    featuredOnly?: boolean;
  }): Array<Product & { storeName: string; storeSlug: string; storeCategory: StoreCategorySlug }> {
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

  listByStoreForMerchant(storeId: string): Product[] {
    return readDatabase()
      .products.filter((p) => p.storeId === storeId)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  },

  findById(id: string): Product | undefined {
    return readDatabase().products.find((p) => p.id === id);
  },

  findByEan(ean: string): Product | undefined {
    const clean = ean.replace(/\D/g, "");
    return readDatabase().products.find((p) => p.ean === clean);
  },

  create(
    storeId: string,
    input: Omit<Product, "id" | "storeId" | "categoryName" | "createdAt">
  ): Product {
    return mutateDatabase((db) => {
      const cat = db.storeCategories.find(
        (c) => c.id === input.storeCategoryId && c.storeId === storeId
      );
      const product: Product = {
        ...input,
        id: `prod-${crypto.randomUUID().slice(0, 8)}`,
        storeId,
        categoryName: cat?.name ?? "Geral",
        createdAt: new Date().toISOString(),
      };
      db.products.unshift(product);
      return product;
    });
  },

  update(
    storeId: string,
    productId: string,
    patch: Partial<Product>
  ): Product | null {
    return mutateDatabase((db) => {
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
  },

  remove(storeId: string, productId: string): boolean {
    return mutateDatabase((db) => {
      const before = db.products.length;
      db.products = db.products.filter(
        (p) => !(p.id === productId && p.storeId === storeId)
      );
      return db.products.length < before;
    });
  },
};

export const couriersRepo = {
  listByStore(storeId: string): Courier[] {
    return readDatabase().couriers.filter((c) => c.storeId === storeId);
  },
  create(
    storeId: string,
    input: { name: string; phone: string; vehicle: "BIKE" | "MOTO" }
  ): Courier {
    return mutateDatabase((db) => {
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
      db.couriers.push(courier);
      return courier;
    });
  },
  toggleActive(storeId: string, courierId: string): Courier | null {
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

export const couponsRepo = {
  listByStore(storeId: string): Coupon[] {
    return readDatabase().coupons.filter((c) => c.storeId === storeId);
  },
  create(
    storeId: string,
    input: Omit<Coupon, "id" | "storeId" | "isActive">
  ): Coupon {
    return mutateDatabase((db) => {
      const coupon: Coupon = {
        ...input,
        id: `coupon-${crypto.randomUUID().slice(0, 8)}`,
        storeId,
        isActive: true,
      };
      db.coupons.push(coupon);
      return coupon;
    });
  },
  toggleActive(storeId: string, couponId: string): Coupon | null {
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

export const ordersRepo = {
  findByCode(code: string): Order | undefined {
    const clean = code.replace(/^#/, "").trim();
    return readDatabase().orders.find(
      (o) => o.code.replace(/^#/, "") === clean || o.id === code
    );
  },

  findById(id: string): Order | undefined {
    return readDatabase().orders.find((o) => o.id === id);
  },

  listByStore(storeId: string): Order[] {
    return readDatabase()
      .orders.filter((o) => o.storeId === storeId)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  },

  listByCustomer(customerId?: string, codes?: string[]): Order[] {
    const cleanCodes = new Set(
      (codes ?? []).map((c) => c.replace(/^#/, "").trim())
    );
    return readDatabase()
      .orders.filter(
        (o) =>
          (customerId && o.customerId === customerId) ||
          cleanCodes.has(o.code.replace(/^#/, ""))
      )
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  },

  /**
   * Cria um pedido recalculando TODOS os valores exclusivamente no servidor.
   * Isso impede que alguém altere o preço no navegador (segurança real!).
   */
  createOrder(input: {
    storeId: string;
    customerId?: string;
    items: Array<{ productId: string; quantity: number }>;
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
  }): { order?: Order; error?: string } {
    return mutateDatabase((db) => {
      const store = db.stores.find(
        (s) => s.id === input.storeId && s.status === "APPROVED"
      );
      if (!store) {
        return { error: "Loja não encontrada ou ainda não aprovada." };
      }
      if (!store.isOpen) {
        return { error: `${store.name} está fechada para novos pedidos no momento.` };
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
            error: "Um dos itens da sacola não está mais disponível nesta loja.",
          };
        }

        const unitPriceCents = getEffectivePriceCents(product);
        subtotalCents += unitPriceCents * reqItem.quantity;

        // Deduz estoque suavemente sem deixar negativo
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

      // Validação de cupom no servidor (se enviado)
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
          error: "O valor informado para troco precisa ser maior ou igual ao total do pedido.",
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
  updateByMerchant(
    storeId: string,
    orderId: string,
    patch: {
      status?: OrderStatus;
      courierId?: string;
      toggleItemId?: string;
    }
  ): Order | null {
    return mutateDatabase((db) => {
      const order = db.orders.find(
        (o) => o.id === orderId && o.storeId === storeId
      );
      if (!order) return null;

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
          // Se o lojista não escolheu entregador para entrega, vincula automaticamente o primeiro ativo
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

export const emailsRepo = {
  listAll(): EmailNotificationLog[] {
    return readDatabase().emailLogs;
  },
  add(log: EmailNotificationLog): void {
    mutateDatabase((db) => {
      db.emailLogs.unshift(log);
    });
  },
};
