"use client";

/**
 * =============================================================================
 * src/components/orders/OrderTrackingClient.tsx — Acompanhamento (Figma 26:1585)
 * =============================================================================
 * Implementa fielmente a Figura 6 do TCC (RF08):
 * - Atualização automática a cada 5 segundos para refletir mudanças feitas pelo
 *   comerciante no painel `/lojista/pedidos`.
 * - Cartão principal com Status Atual, Etapa X de 4, previsão de chegada e
 *   barra de progresso entre a loja e o destino.
 * - Linha do tempo em 4 passos cronológicos.
 * - Cartão do entregador da vila (Vizinho Parceiro) quando em entrega.
 * - Botão "Falar com lojista via WhatsApp" com resumo pronto e "Ver Comprovante".
 */

import React, { useEffect, useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  ArrowRight,
  Bike,
  Camera,
  CheckCircle2,
  Clock,
  FileText,
  Home,
  MapPin,
  MessageCircle,
  Package,
  Phone,
  Printer,
  RefreshCw,
  Star,
  Store as StoreIcon,
  Truck,
  UserCheck,
  X,
} from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import type { Order } from "@/types/domain";
import {
  ORDER_STATUS_META,
  buildOrderWhatsAppUrl,
  formatBRL,
  formatFulfillmentType,
  formatPaymentMethod,
  formatTimeBR,
  normalizePhoneDigits,
} from "@/lib/format";
import { ProductImage } from "@/components/ui/ProductImage";
import { PixPaymentBox } from "@/components/ui/PixPaymentBox";

export function OrderTrackingClient({
  initialOrder,
  isJustCreated,
  storePixKey,
}: {
  initialOrder: Order;
  isJustCreated: boolean;
  storePixKey?: string;
}) {
  const { user } = useAuth();
  const [order, setOrder] = useState<Order>(initialOrder);
  const [showReceipt, setShowReceipt] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [checkingReturn, setCheckingReturn] = useState(false);

  // Polling leve a cada 5s + verificação instantânea ao voltar do app do banco (visibilitychange)
  useEffect(() => {
    if (order.status === "DELIVERED" || order.status === "CANCELLED") return;

    const fetchLatest = async (fromAppReturn = false) => {
      if (fromAppReturn) setCheckingReturn(true);
      try {
        const res = await fetch(
          `/api/orders/${encodeURIComponent(order.code.replace(/^#/, ""))}`,
          { cache: "no-store" }
        );
        if (res.ok) {
          const data = await res.json();
          if (data.order) setOrder(data.order);
        }
      } catch {
        // Silencioso em rede móvel instável
      } finally {
        if (fromAppReturn) {
          setTimeout(() => setCheckingReturn(false), 900);
        }
      }
    };

    const interval = setInterval(() => {
      if (document.visibilityState === "visible") {
        void fetchLatest(false);
      }
    }, 5000);

    const handleVisibility = () => {
      if (document.visibilityState === "visible") {
        void fetchLatest(true);
      }
    };

    document.addEventListener("visibilitychange", handleVisibility);
    return () => {
      clearInterval(interval);
      document.removeEventListener("visibilitychange", handleVisibility);
    };
  }, [order.code, order.status]);

  const manualRefresh = async () => {
    setRefreshing(true);
    try {
      const res = await fetch(
        `/api/orders/${encodeURIComponent(order.code.replace(/^#/, ""))}`,
        { cache: "no-store" }
      );
      if (res.ok) {
        const data = await res.json();
        if (data.order) setOrder(data.order);
      }
    } finally {
      setRefreshing(false);
    }
  };

  const statusMeta = ORDER_STATUS_META[order.status];
  const progressPercent = Math.min(100, Math.max(10, statusMeta.stepNumber * 25));
  const whatsappUrl = buildOrderWhatsAppUrl(order);

  const steps = [
    {
      step: 1,
      title: "Pedido Recebido",
      subtitle: `Confirmado pelo caixa de ${order.storeName}.`,
      time: formatTimeBR(order.createdAt),
      icon: CheckCircle2,
    },
    {
      step: 2,
      title: "Em Separação",
      subtitle: "Separando seus itens fresquinhos no balcão da loja.",
      time: order.preparingAt ? formatTimeBR(order.preparingAt) : undefined,
      icon: Package,
    },
    {
      step: 3,
      title:
        order.fulfillmentType === "DELIVERY"
          ? "Saiu para Entrega"
          : "Pronto para Retirada",
      subtitle:
        order.fulfillmentType === "DELIVERY"
          ? "Entrega com bike ou moto do bairro."
          : "Sacola identificada aguardando você no balcão.",
      time: order.dispatchedAt ? formatTimeBR(order.dispatchedAt) : undefined,
      icon: order.fulfillmentType === "DELIVERY" ? Bike : StoreIcon,
    },
    {
      step: 4,
      title: "Pedido Entregue",
      subtitle: "Finalização e conferência concluídas.",
      time: order.deliveredAt ? formatTimeBR(order.deliveredAt) : undefined,
      icon: Home,
    },
  ];

  return (
    <div className="mx-auto max-w-2xl space-y-4 px-4 pt-4 pb-8 md:px-0 md:pt-6">
      {/* Cabeçalho com número do pedido e nome da loja */}
      <div className="flex items-center justify-between gap-2 rounded-2xl border border-slate-200/80 bg-white p-4 shadow-xs">
        <div className="flex items-center gap-3">
          <Link
            href="/pedidos"
            aria-label="Voltar para meus pedidos"
            className="flex h-10 w-10 items-center justify-center rounded-xl bg-slate-100 text-slate-700"
          >
            <ArrowLeft className="h-5 w-5" />
          </Link>
          <div>
            <h1 className="font-display text-base font-extrabold text-[#1E293B]">
              Acompanhe seu pedido
            </h1>
            <p className="font-mono text-xs text-slate-500">
              Pedido {order.code} • {order.storeName}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={manualRefresh}
          title="Atualizar status agora"
          className="flex h-10 w-10 items-center justify-center rounded-xl border border-emerald-200 bg-emerald-50 text-[#1B6B44]"
        >
          <RefreshCw className={`h-4 w-4 ${refreshing ? "animate-spin" : ""}`} />
        </button>
      </div>

      {/* Aviso de pedido recém-enviado com atalho opcional de resumo no WhatsApp */}
      {isJustCreated && (
        <div className="rounded-2xl border border-emerald-300 bg-emerald-50 p-4">
          <p className="font-display text-sm font-extrabold text-[#1B6B44]">
            Pedido {order.code} enviado com sucesso para {order.storeName}!
          </p>
          <p className="mt-1 text-xs leading-relaxed text-emerald-900">
            Seu pedido já apareceu no painel do comerciante. Se quiser agilizar
            ainda mais o aviso, toque abaixo para enviar o resumo organizado no
            WhatsApp da loja.
          </p>
          <a
            href={whatsappUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="mt-3 inline-flex min-h-11 items-center gap-2 rounded-xl bg-[#1B6B44] px-4 font-display text-xs font-bold text-white"
          >
            <MessageCircle className="h-4 w-4" />
            Enviar resumo no WhatsApp do lojista
          </a>
        </div>
      )}

      {/* Status do Pagamento Pix: confirmado pela loja OU QR Code + Copia e Cola */}
      {order.paymentMethod === "PIX" &&
        order.status !== "CANCELLED" &&
        (order.paymentConfirmedAt ? (
          <div className="flex items-start gap-3 rounded-2xl border border-emerald-300 bg-emerald-50 p-4 shadow-xs">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#1B6B44] text-white">
              <CheckCircle2 className="h-5 w-5" />
            </span>
            <div>
              <p className="font-display text-sm font-extrabold text-[#1B6B44]">
                Pagamento Pix confirmado pela loja!
              </p>
              <p className="mt-0.5 text-xs text-emerald-900">
                Recebimento de <strong>{formatBRL(order.totalCents)}</strong>{" "}
                validado por {order.storeName} às{" "}
                {formatTimeBR(order.paymentConfirmedAt)}.
              </p>
            </div>
          </div>
        ) : (
          storePixKey &&
          order.status !== "DELIVERED" && (
            <div className="space-y-2.5">
              {checkingReturn && (
                <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-white px-3.5 py-2.5 text-xs font-bold text-[#1B6B44] shadow-xs">
                  <RefreshCw className="h-3.5 w-3.5 animate-spin" />
                  Verificando atualização do pagamento e status do pedido...
                </div>
              )}

              <PixPaymentBox
                pixKey={storePixKey}
                storeName={order.storeName}
                amountCents={order.totalCents}
                orderCode={order.code}
              />

              <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-200 bg-amber-50/80 px-3.5 py-2.5 text-xs">
                <span className="font-bold text-amber-900">
                  Aguardando confirmação do Pix pela loja após o pagamento.
                </span>
                <a
                  href={whatsappUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#1B6B44] px-3 py-1.5 font-display text-[11px] font-extrabold text-white hover:bg-[#145335]"
                >
                  <MessageCircle className="h-3.5 w-3.5" />
                  Já paguei • Enviar comprovante
                </a>
              </div>
            </div>
          )
        ))}

      {/* Cartão Principal de Status (Figura 6) */}
      <section className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs">
        <div className="flex items-start justify-between gap-2">
          <div className="flex items-center gap-3">
            <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-emerald-50 text-[#1B6B44]">
              <Package className="h-5 w-5" />
            </span>
            <div>
              <p className="font-display text-[11px] font-bold uppercase tracking-wider text-slate-400">
                Status atual
              </p>
              <h2 className="font-display text-lg font-extrabold text-[#1E293B]">
                {statusMeta.label}
              </h2>
            </div>
          </div>
          <span className="rounded-full bg-emerald-50 px-3 py-1 font-display text-xs font-extrabold text-[#1B6B44]">
            Etapa {statusMeta.stepNumber} de 4
          </span>
        </div>

        <div className="mt-4 rounded-xl bg-[#F9FAF8] p-3.5">
          <div className="flex items-center justify-between text-xs">
            <span className="text-slate-500">Previsão estimada</span>
            <span className="font-mono font-bold text-[#1B6B44]">
              {order.status === "DELIVERED" ? "Concluído" : "20–35 min"}
            </span>
          </div>
          <p className="mt-1 flex items-center gap-1.5 text-xs text-slate-600">
            <Clock className="h-3.5 w-3.5 text-[#1B6B44]" />
            {statusMeta.description}
          </p>
        </div>

        {/* Barra de progresso entre a loja e o destino */}
        <div className="mt-4">
          <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100">
            <div
              className="h-full rounded-full bg-[#1B6B44] transition-all duration-500"
              style={{ width: `${progressPercent}%` }}
            />
          </div>
          <div className="mt-2 flex items-center justify-between text-[11px] font-bold text-slate-500">
            <span className="text-[#1B6B44]">{order.storeName}</span>
            <span>
              {order.fulfillmentType === "DELIVERY"
                ? `Destino: ${order.deliveryNeighborhood || "Seu endereço"}`
                : "Retirada no balcão"}
            </span>
          </div>
        </div>
      </section>

      {/* Linha do Tempo Cronológica (4 passos) */}
      <section className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="font-display text-sm font-extrabold text-[#1E293B]">
            Progresso do Pedido
          </h2>
          <span className="inline-flex items-center gap-1 text-[11px] font-bold text-[#1B6B44]">
            <span className="h-2 w-2 animate-pulse rounded-full bg-[#1B6B44]" />
            Tempo real
          </span>
        </div>

        <ol className="space-y-4">
          {steps.map((s) => {
            const Icon = s.icon;
            const done = statusMeta.stepNumber > s.step;
            const current = statusMeta.stepNumber === s.step;

            return (
              <li key={s.step} className="flex items-start gap-3">
                <span
                  className={`mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full ${
                    done
                      ? "bg-[#1B6B44] text-white"
                      : current
                      ? "border-2 border-[#1B6B44] bg-emerald-50 text-[#1B6B44]"
                      : "bg-slate-100 text-slate-400"
                  }`}
                >
                  <Icon className="h-4 w-4" />
                </span>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <p
                      className={`font-display text-sm font-extrabold ${
                        done || current ? "text-[#1E293B]" : "text-slate-400"
                      }`}
                    >
                      {s.title}
                    </p>
                    {current ? (
                      <span className="rounded-full bg-[#1B6B44] px-2 py-0.5 font-display text-[10px] font-bold text-white">
                        Agora
                      </span>
                    ) : s.time ? (
                      <span className="font-mono text-xs text-slate-400">
                        {s.time}
                      </span>
                    ) : (
                      <span className="text-[11px] text-slate-400">Próximo</span>
                    )}
                  </div>
                  <p className="mt-0.5 text-xs text-slate-500">{s.subtitle}</p>
                </div>
              </li>
            );
          })}
        </ol>
      </section>

      {/* Cartão do Entregador da Vila (Vizinho Parceiro) */}
      {order.fulfillmentType === "DELIVERY" && order.courierName && (
        <section className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-xs">
          <div className="mb-3 flex items-center justify-between">
            <span className="flex items-center gap-1.5 font-display text-xs font-extrabold text-[#1B6B44]">
              <Bike className="h-4 w-4" />
              Entrega por {order.courierVehicle === "MOTO" ? "Moto" : "Bike"} da
              Vila
            </span>
            <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 font-display text-[11px] font-bold text-[#1B6B44]">
              Vizinho Parceiro
            </span>
          </div>

          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="flex h-11 w-11 items-center justify-center rounded-full bg-emerald-100 font-display text-sm font-extrabold text-[#1B6B44]">
                {order.courierName
                  .split(" ")
                  .map((p) => p[0])
                  .slice(0, 2)
                  .join("")}
              </div>
              <div>
                <p className="font-display text-sm font-extrabold text-[#1E293B]">
                  {order.courierName}
                </p>
                <p className="flex items-center gap-1 text-xs text-slate-500">
                  <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" />
                  {(order.courierRating ?? 4.9).toFixed(1)} • Mais de{" "}
                  {order.courierCompletedCount ?? 100} entregas
                </p>
              </div>
            </div>

            {order.courierPhone && (
              <div className="flex items-center gap-2">
                <a
                  href={`tel:${order.courierPhone.replace(/\D/g, "")}`}
                  aria-label="Ligar para entregador"
                  className="flex h-10 w-10 items-center justify-center rounded-full border border-slate-200 text-slate-600 hover:bg-slate-50"
                >
                  <Phone className="h-4 w-4" />
                </a>
                <a
                  href={`https://wa.me/${normalizePhoneDigits(order.courierPhone)}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label="WhatsApp do entregador"
                  className="flex h-10 w-10 items-center justify-center rounded-full bg-[#1B6B44] text-white hover:bg-[#145335]"
                >
                  <MessageCircle className="h-4 w-4" />
                </a>
              </div>
            )}
          </div>
        </section>
      )}

      {/* Dados de Entrega */}
      <section className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-xs">
        <h2 className="mb-3 font-display text-sm font-extrabold text-[#1E293B]">
          Dados de Recebimento
        </h2>
        <div className="space-y-3 text-xs">
          {order.fulfillmentType === "DELIVERY" && (
            <div className="flex items-start gap-2.5">
              <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-[#1B6B44]" />
              <div>
                <p className="text-slate-400">Endereço de Entrega</p>
                <p className="font-display text-sm font-bold text-[#1E293B]">
                  {order.deliveryAddress}
                </p>
                <p className="text-slate-500">
                  {order.deliveryNeighborhood}
                  {order.deliveryReference ? ` • ${order.deliveryReference}` : ""}
                </p>
              </div>
            </div>
          )}
          <div className="flex items-start gap-2.5">
            <Truck className="mt-0.5 h-4 w-4 shrink-0 text-[#1B6B44]" />
            <div>
              <p className="text-slate-400">Modalidade</p>
              <p className="font-display text-sm font-bold text-[#1E293B]">
                {formatFulfillmentType(order.fulfillmentType)} (
                {order.deliveryFeeCents === 0
                  ? "Grátis"
                  : formatBRL(order.deliveryFeeCents)}
                )
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Itens Selecionados & Pagamento */}
      <section className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-xs">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="font-display text-sm font-extrabold text-[#1E293B]">
            Itens Selecionados ({order.items.length})
          </h2>
          <span className="font-mono text-xs text-slate-400">
            Pedido {order.code}
          </span>
        </div>

        <div className="divide-y divide-slate-100">
          {order.items.map((item) => (
            <div key={item.id} className="flex items-center justify-between gap-3 py-2.5">
              <div className="flex items-center gap-3">
                <ProductImage
                  src={item.imageUrl}
                  alt={item.productName}
                  className="h-11 w-11 rounded-xl object-cover"
                />
                <div>
                  <p className="font-display text-sm font-bold text-[#1E293B]">
                    {item.productName}
                  </p>
                  <p className="text-xs text-slate-500">
                    {item.quantity}x • {item.unitLabel}
                  </p>
                </div>
              </div>
              <p className="font-display text-sm font-extrabold text-[#1E293B]">
                {formatBRL(item.unitPriceCents * item.quantity)}
              </p>
            </div>
          ))}
        </div>

        <div className="mt-3 space-y-1.5 border-t border-slate-100 pt-3 text-xs">
          <div className="flex justify-between text-slate-600">
            <span>Forma de pagamento</span>
            <span className="font-bold text-[#1E293B]">
              {formatPaymentMethod(order.paymentMethod)}
            </span>
          </div>
          {order.paymentMethod === "CASH" && order.changeForCents && (
            <div className="flex justify-between text-[#1B6B44]">
              <span>Troco solicitado</span>
              <span className="font-bold">
                Para {formatBRL(order.changeForCents)} (levar{" "}
                {formatBRL(Math.max(0, order.changeForCents - order.totalCents))})
              </span>
            </div>
          )}
          <div className="flex justify-between pt-1.5 font-display text-base font-extrabold text-[#1E293B]">
            <span>Total a Pagar</span>
            <span className="text-[#1B6B44]">{formatBRL(order.totalCents)}</span>
          </div>
        </div>
      </section>

      {/* Ações Finais (Falar com lojista via WhatsApp + Ver Comprovante) */}
      <div className="space-y-2.5">
        <a
          href={whatsappUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-[#1B6B44] px-5 font-display text-sm font-extrabold text-white shadow-sm hover:bg-[#145335]"
        >
          <MessageCircle className="h-4 w-4" />
          Falar com lojista via WhatsApp
        </a>

        <button
          type="button"
          onClick={() => setShowReceipt(true)}
          className="flex min-h-12 w-full items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-5 font-display text-sm font-bold text-[#1B6B44] hover:bg-emerald-50"
        >
          <FileText className="h-4 w-4" />
          Ver Comprovante do Pedido
        </button>
      </div>

      {/* Convite Pós-Compra: Complementar Perfil com Foto e Dados Extras */}
      <section className="rounded-2xl border border-emerald-200 bg-emerald-50/60 p-4">
        <div className="flex items-start gap-3">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white text-[#1B6B44] shadow-2xs">
            {user ? <Camera className="h-5 w-5" /> : <UserCheck className="h-5 w-5" />}
          </span>
          <div className="min-w-0 flex-1">
            <h3 className="font-display text-sm font-extrabold text-[#1E293B]">
              {user
                ? "Quer deixar seu perfil completo?"
                : "Salve seus dados para a próxima compra"}
            </h3>
            <p className="mt-0.5 text-xs leading-relaxed text-slate-600">
              {user
                ? "Adicione sua foto, ponto de referência e observações de entrega no seu perfil para comprar ainda mais rápido."
                : "Crie sua conta gratuita de morador para adicionar foto, salvar seu endereço e ver todos os seus pedidos em um só lugar."}
            </p>
            <Link
              href={user ? "/perfil" : "/cadastro"}
              className="mt-3 inline-flex min-h-10 items-center gap-1.5 rounded-xl bg-[#1B6B44] px-4 font-display text-xs font-extrabold text-white shadow-xs hover:bg-[#145335]"
            >
              {user ? "Complementar meu perfil" : "Completar meu cadastro"}
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        </div>
      </section>

      {/* Modal de Comprovante do Pedido (imprimível) */}
      {showReceipt && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/55 p-4"
          role="dialog"
          aria-modal="true"
          onClick={() => setShowReceipt(false)}
        >
          <div
            className="w-full max-w-md rounded-3xl bg-white p-6 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-dashed border-slate-200 pb-3">
              <div>
                <p className="font-display text-base font-extrabold text-[#1B6B44]">
                  Comprovante PedeQuat
                </p>
                <p className="font-mono text-xs text-slate-500">
                  Pedido {order.code} • {order.storeName}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowReceipt(false)}
                className="flex h-9 w-9 items-center justify-center rounded-full bg-slate-100 text-slate-600"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-4 space-y-2 text-xs text-slate-700">
              <p>
                <strong>Cliente:</strong> {order.customerName} ({order.customerPhone})
              </p>
              <p>
                <strong>Modalidade:</strong>{" "}
                {formatFulfillmentType(order.fulfillmentType)}
              </p>
              {order.deliveryAddress && (
                <p>
                  <strong>Endereço:</strong> {order.deliveryAddress} —{" "}
                  {order.deliveryNeighborhood}
                </p>
              )}
              <p>
                <strong>Pagamento:</strong> {formatPaymentMethod(order.paymentMethod)}
              </p>
              <div className="my-3 border-y border-dashed border-slate-200 py-2.5">
                {order.items.map((item) => (
                  <div key={item.id} className="flex justify-between py-1">
                    <span>
                      {item.quantity}x {item.productName}
                    </span>
                    <span className="font-mono font-bold">
                      {formatBRL(item.unitPriceCents * item.quantity)}
                    </span>
                  </div>
                ))}
              </div>
              <div className="flex justify-between font-display text-base font-extrabold text-[#1E293B]">
                <span>Total</span>
                <span className="text-[#1B6B44]">{formatBRL(order.totalCents)}</span>
              </div>
            </div>

            <button
              type="button"
              onClick={() => window.print()}
              className="mt-5 flex min-h-11 w-full items-center justify-center gap-2 rounded-xl bg-[#1B6B44] font-display text-sm font-bold text-white"
            >
              <Printer className="h-4 w-4" />
              Imprimir / Salvar PDF
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
