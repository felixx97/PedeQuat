"use client";

/**
 * =============================================================================
 * src/components/merchant/MerchantOrdersClient.tsx — Checklist de Pedidos (RF07)
 * =============================================================================
 * Resolve diretamente a maior dor encontrada na pesquisa do TCC (78,9% dos
 * comerciantes atendem o balcão e separam pedidos sozinhos):
 * - Lista limpa por abas (Pendentes, Em Separação, Saiu/Pronto, Finalizados)
 * - Caixas de marcação (checkboxes) grandes para conferir item por item
 * - Destaque imediato para troco em dinheiro, maquininha de cartão ou Pix
 * - Botão grande de 1 toque para avançar etapa e atualizar a tela do cliente
 */

import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  Bike,
  Check,
  CheckCircle2,
  Clock,
  MapPin,
  MessageCircle,
  Package,
  RefreshCw,
  Store as StoreIcon,
} from "lucide-react";
import type { Courier, Order, OrderStatus } from "@/types/domain";
import {
  ORDER_STATUS_META,
  buildCustomerStatusWhatsAppUrl,
  formatBRL,
  formatDateTimeBR,
  formatPaymentMethod,
} from "@/lib/format";

type TabId = "PENDING" | "PREPARING" | "DISPATCHED" | "DONE";

export function MerchantOrdersClient({
  initialOrders,
  couriers,
}: {
  initialOrders: Order[];
  couriers: Courier[];
}) {
  const [orders, setOrders] = useState<Order[]>(initialOrders);
  const [tab, setTab] = useState<TabId>("PENDING");
  const [busyOrderId, setBusyOrderId] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);

  const activeCouriers = couriers.filter((c) => c.isActive);

  const refresh = useCallback(async (silent = false) => {
    if (!silent) setRefreshing(true);
    try {
      const res = await fetch("/api/merchant/orders", { cache: "no-store" });
      if (res.ok) {
        const data = await res.json();
        setOrders(data.orders ?? []);
      }
    } catch {
      // Silencioso em rede móvel instável
    } finally {
      if (!silent) setRefreshing(false);
    }
  }, []);

  // Sincronização automática a cada 10s enquanto a tela está aberta,
  // para que novos pedidos apareçam no painel sem precisar clicar em atualizar.
  useEffect(() => {
    const interval = setInterval(() => {
      if (document.visibilityState === "visible" && !busyOrderId) {
        void refresh(true);
      }
    }, 10_000);
    return () => clearInterval(interval);
  }, [busyOrderId, refresh]);

  const patchOrder = async (payload: {
    orderId: string;
    status?: OrderStatus;
    courierId?: string;
    toggleItemId?: string;
    confirmPix?: boolean;
  }) => {
    setBusyOrderId(payload.orderId);
    try {
      const res = await fetch("/api/merchant/orders", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      if (res.ok) {
        const data = await res.json();
        setOrders((prev) =>
          prev.map((o) => (o.id === data.order.id ? data.order : o))
        );
      }
    } finally {
      setBusyOrderId(null);
    }
  };

  const counts = useMemo(
    () => ({
      PENDING: orders.filter((o) => o.status === "RECEIVED").length,
      PREPARING: orders.filter((o) => o.status === "PREPARING").length,
      DISPATCHED: orders.filter(
        (o) =>
          o.status === "OUT_FOR_DELIVERY" || o.status === "READY_FOR_PICKUP"
      ).length,
      DONE: orders.filter(
        (o) => o.status === "DELIVERED" || o.status === "CANCELLED"
      ).length,
    }),
    [orders]
  );

  const filtered = useMemo(() => {
    return orders.filter((o) => {
      if (tab === "PENDING") return o.status === "RECEIVED";
      if (tab === "PREPARING") return o.status === "PREPARING";
      if (tab === "DISPATCHED")
        return (
          o.status === "OUT_FOR_DELIVERY" || o.status === "READY_FOR_PICKUP"
        );
      return o.status === "DELIVERED" || o.status === "CANCELLED";
    });
  }, [orders, tab]);

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between gap-2">
        <div>
          <h1 className="font-display text-2xl font-extrabold text-[#1E293B]">
            Atender Pedidos
          </h1>
          <p className="text-xs text-slate-500">
            Marque cada item separado no balcão e avance o status com um toque.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <span className="hidden items-center gap-1.5 rounded-full bg-emerald-50 px-2.5 py-1 text-[11px] font-bold text-[#1B6B44] sm:inline-flex">
            <span className="h-2 w-2 animate-pulse rounded-full bg-[#1B6B44]" />
            Ao vivo
          </span>
          <button
            type="button"
            onClick={() => refresh(false)}
            className="inline-flex min-h-11 items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 font-display text-xs font-bold text-slate-700 hover:bg-slate-50"
          >
            <RefreshCw className={`h-4 w-4 ${refreshing ? "animate-spin" : ""}`} />
            Atualizar
          </button>
        </div>
      </div>

      {/* Abas de status */}
      <div className="no-scrollbar flex gap-2 overflow-x-auto pb-1">
        {(
          [
            { id: "PENDING", label: "Pendentes", count: counts.PENDING },
            { id: "PREPARING", label: "Em Separação", count: counts.PREPARING },
            { id: "DISPATCHED", label: "Saiu / Pronto", count: counts.DISPATCHED },
            { id: "DONE", label: "Concluídos", count: counts.DONE },
          ] as Array<{ id: TabId; label: string; count: number }>
        ).map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => setTab(item.id)}
            className={`inline-flex min-h-10 shrink-0 items-center gap-2 rounded-full px-4 font-display text-xs font-extrabold transition ${
              tab === item.id
                ? "bg-[#1B6B44] text-white"
                : "border border-slate-200 bg-white text-slate-700"
            }`}
          >
            {item.label}
            <span
              className={`rounded-full px-2 py-0.5 text-[11px] ${
                tab === item.id
                  ? "bg-white/20 text-white"
                  : "bg-slate-100 text-slate-600"
              }`}
            >
              {item.count}
            </span>
          </button>
        ))}
      </div>

      {filtered.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center text-sm text-slate-500">
          Nenhum pedido nesta aba no momento.
        </div>
      ) : (
        <div className="space-y-4">
          {filtered.map((order) => {
            const statusMeta = ORDER_STATUS_META[order.status];
            const checkedCount = order.items.filter((i) => i.checked).length;
            const isBusy = busyOrderId === order.id;

            // Define o próximo botão principal conforme o fluxo da Figura 2 do TCC
            let nextAction: { label: string; nextStatus: OrderStatus } | null =
              null;
            if (order.status === "RECEIVED") {
              nextAction = {
                label: "Aceitar e Iniciar Separação",
                nextStatus: "PREPARING",
              };
            } else if (order.status === "PREPARING") {
              nextAction =
                order.fulfillmentType === "DELIVERY"
                  ? {
                      label: "Despachar para Entrega",
                      nextStatus: "OUT_FOR_DELIVERY",
                    }
                  : {
                      label: "Marcar Pronto para Retirada",
                      nextStatus: "READY_FOR_PICKUP",
                    };
            } else if (
              order.status === "OUT_FOR_DELIVERY" ||
              order.status === "READY_FOR_PICKUP"
            ) {
              nextAction = {
                label: "Confirmar Entrega / Finalizar",
                nextStatus: "DELIVERED",
              };
            }

            return (
              <article
                key={order.id}
                className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs"
              >
                {/* Cabeçalho do pedido */}
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 bg-[#F9FAF8] px-4 py-3">
                  <div className="flex items-center gap-2.5">
                    <span className="font-mono text-sm font-extrabold text-[#1B6B44]">
                      {order.code}
                    </span>
                    <span className="font-display text-sm font-extrabold text-[#1E293B]">
                      {order.customerName}
                    </span>
                    <span className="text-xs text-slate-500">
                      • {formatDateTimeBR(order.createdAt)}
                    </span>
                  </div>
                  <span
                    className={`rounded-full px-2.5 py-1 font-display text-[11px] font-bold ${statusMeta.badgeClass}`}
                  >
                    {statusMeta.label}
                  </span>
                </div>

                <div className="space-y-4 p-4">
                  {/* Informações de entrega e pagamento em destaque */}
                  <div className="grid gap-2.5 text-xs sm:grid-cols-2">
                    <div className="rounded-xl border border-slate-200/80 bg-[#F9FAF8] p-3">
                      <p className="flex items-center gap-1.5 font-display font-extrabold text-[#1E293B]">
                        {order.fulfillmentType === "DELIVERY" ? (
                          <>
                            <MapPin className="h-4 w-4 text-[#1B6B44]" />
                            Entrega em Domicílio
                          </>
                        ) : (
                          <>
                            <StoreIcon className="h-4 w-4 text-[#1B6B44]" />
                            Retirada no Balcão
                          </>
                        )}
                      </p>
                      <p className="mt-1 text-slate-600">
                        {order.fulfillmentType === "DELIVERY"
                          ? `${order.deliveryAddress} — ${order.deliveryNeighborhood}${
                              order.deliveryReference
                                ? ` (${order.deliveryReference})`
                                : ""
                            }`
                          : "O cliente virá retirar na loja."}
                      </p>
                      <p className="mt-1 text-slate-500">
                        Tel/WhatsApp: {order.customerPhone}
                      </p>
                    </div>

                    <div className="rounded-xl border border-amber-200 bg-amber-50/70 p-3">
                      <p className="font-display font-extrabold text-amber-900">
                        Pagamento: {formatPaymentMethod(order.paymentMethod)}
                      </p>
                      <p className="mt-1 font-display text-base font-extrabold text-[#1E293B]">
                        Total: {formatBRL(order.totalCents)}
                      </p>
                      {order.paymentMethod === "CASH" && order.changeForCents && (
                        <p className="mt-1 flex items-center gap-1 font-bold text-amber-900">
                          <AlertTriangle className="h-3.5 w-3.5" />
                          Troco para {formatBRL(order.changeForCents)} → Levar{" "}
                          {formatBRL(
                            Math.max(0, order.changeForCents - order.totalCents)
                          )}
                        </p>
                      )}
                      {order.paymentMethod === "PIX" && (
                        <div className="mt-2 border-t border-amber-200/80 pt-2">
                          {order.paymentConfirmedAt ? (
                            <p className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-100 px-2.5 py-1 text-[11px] font-extrabold text-[#1B6B44]">
                              <CheckCircle2 className="h-3.5 w-3.5" />
                              Pix confirmado no extrato (
                              {formatDateTimeBR(order.paymentConfirmedAt)})
                            </p>
                          ) : (
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <span className="text-[11px] font-bold text-amber-900">
                                Confira no app do banco se o Pix caiu:
                              </span>
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() =>
                                  patchOrder({
                                    orderId: order.id,
                                    confirmPix: true,
                                  })
                                }
                                className="inline-flex h-8 items-center gap-1 rounded-lg bg-[#1B6B44] px-3 font-display text-[11px] font-extrabold text-white hover:bg-[#145335] disabled:opacity-60"
                              >
                                <Check className="h-3.5 w-3.5" />
                                Confirmar Pix Recebido
                              </button>
                            </div>
                          )}
                        </div>
                      )}
                      {order.paymentMethod === "CARD" &&
                        order.fulfillmentType === "DELIVERY" && (
                          <p className="mt-1 font-bold text-amber-900">
                            Lembrar de enviar a maquininha com o entregador!
                          </p>
                        )}
                    </div>
                  </div>

                  {/* Checklist interativo de separação física (RF07) */}
                  <div>
                    <div className="mb-2 flex items-center justify-between">
                      <p className="flex items-center gap-1.5 font-display text-xs font-extrabold uppercase tracking-wider text-slate-500">
                        <Package className="h-4 w-4 text-[#1B6B44]" />
                        Checklist de Separação ({checkedCount}/{order.items.length})
                      </p>
                      {checkedCount === order.items.length && (
                        <span className="inline-flex items-center gap-1 text-xs font-bold text-[#1B6B44]">
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          Tudo conferido!
                        </span>
                      )}
                    </div>

                    <div className="space-y-2">
                      {order.items.map((item) => (
                        <button
                          key={item.id}
                          type="button"
                          disabled={isBusy || order.status === "DELIVERED"}
                          onClick={() =>
                            patchOrder({
                              orderId: order.id,
                              toggleItemId: item.id,
                            })
                          }
                          className={`flex min-h-12 w-full items-center justify-between gap-3 rounded-xl border px-3.5 py-2.5 text-left transition ${
                            item.checked
                              ? "border-emerald-300 bg-emerald-50/70"
                              : "border-slate-200 bg-white hover:border-emerald-300"
                          }`}
                        >
                          <div className="flex items-center gap-3">
                            <span
                              className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-lg border-2 ${
                                item.checked
                                  ? "border-[#1B6B44] bg-[#1B6B44] text-white"
                                  : "border-slate-300 bg-white"
                              }`}
                            >
                              {item.checked && <Check className="h-4 w-4 stroke-[3]" />}
                            </span>
                            <div>
                              <p
                                className={`font-display text-sm font-bold ${
                                  item.checked
                                    ? "text-emerald-900 line-through"
                                    : "text-[#1E293B]"
                                }`}
                              >
                                {item.quantity}x {item.productName}
                              </p>
                              <p className="text-xs text-slate-500">
                                {item.unitLabel}
                              </p>
                            </div>
                          </div>
                          <span className="font-mono text-xs font-bold text-slate-700">
                            {formatBRL(item.unitPriceCents * item.quantity)}
                          </span>
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Seleção de entregador (para pedidos de entrega) */}
                  {order.fulfillmentType === "DELIVERY" &&
                    order.status !== "DELIVERED" &&
                    order.status !== "CANCELLED" &&
                    activeCouriers.length > 0 && (
                      <div className="flex flex-wrap items-center gap-2 rounded-xl border border-slate-200 bg-[#F9FAF8] p-3">
                        <span className="flex items-center gap-1.5 text-xs font-bold text-slate-700">
                          <Bike className="h-4 w-4 text-[#1B6B44]" />
                          Entregador:
                        </span>
                        <select
                          value={order.courierId ?? ""}
                          onChange={(e) =>
                            patchOrder({
                              orderId: order.id,
                              courierId: e.target.value,
                            })
                          }
                          className="h-9 flex-1 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-bold text-[#1E293B] outline-none"
                        >
                          <option value="">Escolher entregador...</option>
                          {activeCouriers.map((c) => (
                            <option key={c.id} value={c.id}>
                              {c.name} ({c.vehicle === "BIKE" ? "Bike" : "Moto"})
                            </option>
                          ))}
                        </select>
                      </div>
                    )}

                  {/* Botões de ação */}
                  <div className="flex flex-col gap-2 pt-1 sm:flex-row">
                    {nextAction && (
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() =>
                          patchOrder({
                            orderId: order.id,
                            status: nextAction!.nextStatus,
                          })
                        }
                        className="flex min-h-12 flex-1 items-center justify-center gap-2 rounded-xl bg-[#1B6B44] px-4 font-display text-sm font-extrabold text-white hover:bg-[#145335] disabled:opacity-60"
                      >
                        <Clock className="h-4 w-4" />
                        {nextAction.label}
                      </button>
                    )}

                    <a
                      href={buildCustomerStatusWhatsAppUrl(order)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex min-h-12 items-center justify-center gap-2 rounded-xl border border-emerald-300 bg-emerald-50 px-4 font-display text-xs font-extrabold text-[#1B6B44] hover:bg-emerald-100"
                    >
                      <MessageCircle className="h-4 w-4" />
                      Avisar cliente no WhatsApp
                    </a>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
