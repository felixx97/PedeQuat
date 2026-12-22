/**
 * =============================================================================
 * GET /api/notifications — Central de Notificações ao Vivo por Perfil (RBAC)
 * =============================================================================
 * Gera alertas acionáveis em tempo real a partir do estado atual do banco MySQL
 * sem necessidade de infraestrutura externa de mensageria:
 *
 * - LOJISTA (`MERCHANT`):
 *   • Novos pedidos recebidos aguardando aceite (prioridade alta)
 *   • Pedidos em separação aguardando despacho (prioridade média)
 *   • Produtos ativos com estoque zerado (prioridade alta)
 *   • Produtos ativos com estoque igual ou abaixo do limite mínimo (média)
 *   • Alertas operacionais úteis (chave Pix ausente, entregadores pendentes)
 *
 * - ADMINISTRADOR (`ADMIN`):
 *   • Novas solicitações de cadastro de lojas aguardando aprovação (alta)
 *   • Pedidos pendentes na plataforma (informativo)
 *
 * - MORADOR / CLIENTE (`CUSTOMER` ou visitante via `?codes=`):
 *   • Atualizações de status dos pedidos em andamento em tempo real
 */

import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth/guards";
import {
  couriersRepo,
  ordersRepo,
  productsRepo,
  storesRepo,
} from "@/lib/repositories";
import { ORDER_STATUS_META, formatBRL } from "@/lib/format";

export type NotificationKind =
  | "ORDER"
  | "STOCK_OUT"
  | "STOCK_LOW"
  | "APPROVAL"
  | "SYSTEM";

export interface AppNotification {
  /** ID determinístico para controle de leitura e detecção de alertas novos. */
  id: string;
  kind: NotificationKind;
  priority: "high" | "medium" | "info";
  title: string;
  message: string;
  href: string;
  createdAt: string;
}

export async function GET(request: Request) {
  const user = await getCurrentUser();
  const { searchParams } = new URL(request.url);
  const codesParam = searchParams.get("codes") ?? "";
  const codes = codesParam
    .split(",")
    .map((c) => c.trim())
    .filter(Boolean)
    .slice(0, 20);

  const notifications: AppNotification[] = [];
  const nowIso = new Date().toISOString();

  // 1) Notificações do COMERCIANTE (Lojista)
  if (user?.role === "MERCHANT") {
    const store = await storesRepo.findByOwnerId(user.id);

    if (store && store.status === "APPROVED") {
      const [orders, products, couriers] = await Promise.all([
        ordersRepo.listByStore(store.id),
        productsRepo.listByStoreForMerchant(store.id),
        couriersRepo.listByStore(store.id),
      ]);

      // Pedidos pendentes (prioridade máxima — dispara som e notificação)
      const pendingOrders = orders.filter((o) => o.status === "RECEIVED");
      for (const order of pendingOrders.slice(0, 10)) {
        const modeLabel =
          order.fulfillmentType === "DELIVERY" ? "Entrega" : "Retirada";
        notifications.push({
          id: `merchant-order-new-${order.id}`,
          kind: "ORDER",
          priority: "high",
          title: `Novo pedido ${order.code}`,
          message: `${order.customerName} • ${formatBRL(order.totalCents)} (${modeLabel})`,
          href: "/lojista/pedidos",
          createdAt: order.createdAt,
        });
      }

      // Pedidos em separação (lembrete operacional)
      const preparingOrders = orders.filter((o) => o.status === "PREPARING");
      if (preparingOrders.length > 0) {
        notifications.push({
          id: `merchant-preparing-${preparingOrders.map((o) => o.id).join("_")}`,
          kind: "ORDER",
          priority: "medium",
          title:
            preparingOrders.length === 1
              ? `1 pedido em separação (${preparingOrders[0].code})`
              : `${preparingOrders.length} pedidos em separação`,
          message: "Confira os itens no checklist e avance para entrega/retirada.",
          href: "/lojista/pedidos",
          createdAt: preparingOrders[0].preparingAt ?? preparingOrders[0].createdAt,
        });
      }

      // Produtos ativos SEM estoque
      const outOfStock = products.filter((p) => p.isActive && p.stock <= 0);
      for (const prod of outOfStock.slice(0, 6)) {
        notifications.push({
          id: `merchant-stock-out-${prod.id}`,
          kind: "STOCK_OUT",
          priority: "high",
          title: `Sem estoque: ${prod.name}`,
          message:
            "Item zerado (saiu automaticamente dos Destaques). Reponha o estoque no catálogo.",
          href: "/lojista/produtos",
          createdAt: nowIso,
        });
      }

      // Produtos ativos com ESTOQUE BAIXO
      const lowStock = products.filter(
        (p) => p.isActive && p.stock > 0 && p.stock <= p.lowStockAlert
      );
      for (const prod of lowStock.slice(0, 6)) {
        notifications.push({
          id: `merchant-stock-low-${prod.id}-${prod.stock}`,
          kind: "STOCK_LOW",
          priority: "medium",
          title: `Estoque baixo: ${prod.name}`,
          message: `Restam apenas ${prod.stock} unidade(s) (alerta configurado em ${prod.lowStockAlert}).`,
          href: "/lojista/produtos",
          createdAt: nowIso,
        });
      }

      // Lembretes úteis de configuração da loja
      if (!store.pixKey?.trim()) {
        notifications.push({
          id: `merchant-missing-pix-${store.id}`,
          kind: "SYSTEM",
          priority: "info",
          title: "Cadastre sua chave Pix",
          message:
            "Adicione sua chave Pix nas configurações para gerar QR Code automático no checkout.",
          href: "/lojista/configuracoes",
          createdAt: nowIso,
        });
      }

      if (
        store.acceptsDelivery &&
        couriers.filter((c) => c.isActive).length === 0
      ) {
        notifications.push({
          id: `merchant-no-couriers-${store.id}`,
          kind: "SYSTEM",
          priority: "info",
          title: "Nenhum entregador ativo",
          message:
            "Cadastre pelo menos um entregador (bike/moto) para vincular às entregas.",
          href: "/lojista/entregadores",
          createdAt: nowIso,
        });
      }
    } else if (store && store.status === "PENDING") {
      notifications.push({
        id: `merchant-awaiting-approval-${store.id}`,
        kind: "APPROVAL",
        priority: "info",
        title: "Cadastro em análise",
        message:
          "Sua loja está aguardando aprovação da administração do PedeQuat.",
        href: "/lojista/aguardando-aprovacao",
        createdAt: store.createdAt,
      });
    }
  }

  // 2) Notificações do ADMINISTRADOR
  if (user?.role === "ADMIN") {
    const [allStores, recentOrders] = await Promise.all([
      storesRepo.listAllForAdmin(),
      ordersRepo.listAllForAdmin(20),
    ]);

    const pendingStores = allStores.filter((s) => s.status === "PENDING");
    for (const store of pendingStores) {
      notifications.push({
        id: `admin-pending-store-${store.id}`,
        kind: "APPROVAL",
        priority: "high",
        title: `Aprovação pendente: ${store.name}`,
        message: `Novo comércio em ${store.neighborhood} solicitou entrada no PedeQuat.`,
        href: "/admin",
        createdAt: store.createdAt,
      });
    }

    const openOrders = recentOrders.filter((o) => o.status === "RECEIVED");
    if (openOrders.length > 0) {
      notifications.push({
        id: `admin-open-orders-${openOrders[0].id}`,
        kind: "ORDER",
        priority: "info",
        title: `${openOrders.length} pedido(s) aguardando lojas`,
        message: `Mais recente: ${openOrders[0].code} em ${openOrders[0].storeName}.`,
        href: "/admin",
        createdAt: openOrders[0].createdAt,
      });
    }
  }

  // 3) Notificações de pedidos do CLIENTE (logado ou visitante via códigos locais)
  if (!user || user.role === "CUSTOMER") {
    const customerOrders = await ordersRepo.listByCustomer(user?.id, codes);
    const activeOrders = customerOrders.filter(
      (o) => o.status !== "DELIVERED" && o.status !== "CANCELLED"
    );

    for (const order of activeOrders.slice(0, 6)) {
      const meta = ORDER_STATUS_META[order.status];
      notifications.push({
        id: `customer-order-${order.id}-${order.status}`,
        kind: "ORDER",
        // Toda evolução de status após "Recebido" (Em Separação, Saiu p/ Entrega, Pronto) dispara alerta ao cliente!
        priority: order.status !== "RECEIVED" ? "high" : "medium",
        title: `Pedido ${order.code} • ${meta.label}`,
        message: `${order.storeName} — ${meta.description}`,
        href: `/pedidos/${encodeURIComponent(order.code.replace(/^#/, ""))}`,
        createdAt:
          order.dispatchedAt ?? order.preparingAt ?? order.createdAt,
      });
    }
  }

  return NextResponse.json({ notifications });
}
