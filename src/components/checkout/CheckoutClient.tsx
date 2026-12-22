"use client";

/**
 * =============================================================================
 * src/components/checkout/CheckoutClient.tsx — Sacola e Checkout (Figma 23:1310)
 * =============================================================================
 * Reúne todas as decisões do fechamento em UMA ÚNICA TELA organizada em 3 blocos
 * numerados (RF04, RF05, RF06 e RNF01):
 * - Revisão de itens da sacola dedicada da loja
 * - Bloco 1: Forma de Recebimento (Entrega domicílio vs. Retirar balcão)
 * - Bloco 2: Pagamento na Entrega (Pix c/ chave copiável, Cartão, Dinheiro c/ troco)
 * - Bloco 3: Identificação Rápida sem exigir criação prévia de conta
 *
 * SEGURANÇA: o preço total exibido aqui é apenas informativo — ao confirmar,
 * o servidor recalcula tudo com os preços oficiais em `POST /api/orders`.
 */

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  ArrowRight,
  Banknote,
  Bike,
  Check,
  Clock,
  CreditCard,
  Loader2,
  MapPin,
  Minus,
  Plus,
  QrCode,
  ShieldCheck,
  ShoppingBag,
  Store as StoreIcon,
  Tag,
  Trash2,
} from "lucide-react";
import type { FulfillmentType, PaymentMethod, Store } from "@/types/domain";
import { getCartItemLineTotalCents, useCart } from "@/context/CartContext";
import { useAuth } from "@/context/AuthContext";
import {
  KG_STEP_GRAMS,
  formatBRL,
  formatCurrencyMask,
  formatWeightGrams,
  parseCurrencyMaskToCents,
} from "@/lib/format";
import { ProductImage } from "@/components/ui/ProductImage";
import { PixPaymentBox } from "@/components/ui/PixPaymentBox";

const QUICK_CUSTOMER_KEY = "pedequat_quick_customer_v1";

export function CheckoutClient({ stores }: { stores: Store[] }) {
  const router = useRouter();
  const {
    cart,
    totalItems,
    subtotalCents,
    addItem,
    decrementItem,
    removeItem,
    clearCart,
    rememberOrderCode,
  } = useCart();
  const { user } = useAuth();

  const currentStore = useMemo(
    () => stores.find((s) => s.id === cart.storeId) ?? null,
    [stores, cart.storeId]
  );

  // Bloco 1: Entrega ou Retirada (RF05) — inicia vazio para não mostrar endereço fictício
  const [fulfillment, setFulfillment] = useState<FulfillmentType>("DELIVERY");
  const [editingAddress, setEditingAddress] = useState(false);
  const [address, setAddress] = useState("");
  const [neighborhood, setNeighborhood] = useState("");
  const [reference, setReference] = useState("");

  // Bloco 2: Pagamento local (RF06)
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>("CASH");
  const [changeInputReais, setChangeInputReais] = useState("50,00");
  const [exactCash, setExactCash] = useState(false);

  // Cupom opcional
  const [couponInput, setCouponInput] = useState("");
  const [appliedCoupon, setAppliedCoupon] = useState<{
    code: string;
    discountCents: number;
  } | null>(null);
  const [couponFeedback, setCouponFeedback] = useState<string | null>(null);

  // Bloco 3: Identificação rápida (RNF01)
  const [customerName, setCustomerName] = useState("");
  const [customerPhone, setCustomerPhone] = useState("");
  const [customerEmail, setCustomerEmail] = useState("");
  const [saveProfileLocally, setSaveProfileLocally] = useState(true);

  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Pré-preenche dados do usuário logado ou salvos anteriormente no celular
  useEffect(() => {
    if (user) {
      setCustomerName(user.name);
      setCustomerPhone(user.phone);
      setCustomerEmail(user.email);
      if (user.defaultAddress) setAddress(user.defaultAddress);
      if (user.neighborhood) setNeighborhood(user.neighborhood);
      if (user.addressReference || user.deliveryNotes) {
        const combinedRef = [user.addressReference, user.deliveryNotes]
          .filter(Boolean)
          .join(" • ");
        setReference(combinedRef);
      }
      return;
    }

    try {
      const saved = localStorage.getItem(QUICK_CUSTOMER_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (parsed.name) setCustomerName(parsed.name);
        if (parsed.phone) setCustomerPhone(parsed.phone);
        if (parsed.email) setCustomerEmail(parsed.email);
        if (parsed.address) setAddress(parsed.address);
        if (parsed.neighborhood) setNeighborhood(parsed.neighborhood);
        if (parsed.reference) setReference(parsed.reference);
      }
    } catch {
      // Ignora
    }
  }, [user]);

  const deliveryFeeCents =
    fulfillment === "DELIVERY" ? currentStore?.deliveryFeeCents ?? 0 : 0;
  const discountCents = appliedCoupon?.discountCents ?? 0;
  const totalCents = Math.max(
    0,
    subtotalCents - discountCents + deliveryFeeCents
  );

  // Se a sacola antiga apontar para uma loja que foi desativada ou excluída, limpa automaticamente
  useEffect(() => {
    if (cart.items.length > 0 && !currentStore) {
      clearCart();
    }
  }, [cart.items.length, currentStore, clearCart]);

  // Converte texto em reais (ex.: "50,00") para centavos usando máscara BRL
  const changeForCents = useMemo(() => {
    if (paymentMethod !== "CASH" || exactCash) return 0;
    return parseCurrencyMaskToCents(changeInputReais);
  }, [paymentMethod, exactCash, changeInputReais]);

  const changeDueCents = Math.max(0, changeForCents - totalCents);

  const handleApplyCoupon = async () => {
    if (!currentStore || !couponInput.trim()) return;
    setCouponFeedback(null);
    const res = await fetch("/api/coupons/validate", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        storeId: currentStore.id,
        code: couponInput.trim(),
        subtotalCents,
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      setAppliedCoupon(null);
      setCouponFeedback(data.error ?? "Cupom inválido.");
      return;
    }
    setAppliedCoupon({
      code: data.coupon.code,
      discountCents: data.discountCents,
    });
    setCouponFeedback(`Cupom ${data.coupon.code} aplicado!`);
  };

  const hasAddress =
    address.trim().length >= 4 && neighborhood.trim().length >= 2;

  const handleSubmitOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentStore) return;
    setErrorMsg(null);

    if (fulfillment === "DELIVERY" && !hasAddress) {
      setEditingAddress(true);
      setErrorMsg(
        "Inclua sua rua/número e bairro para entrega (ou selecione Retirar no Balcão)."
      );
      return;
    }

    if (paymentMethod === "CASH" && !exactCash && changeForCents < totalCents) {
      setErrorMsg(
        "O valor para troco deve ser maior ou igual ao total a pagar (ou selecione Exato)."
      );
      return;
    }

    setSubmitting(true);
    try {
      if (saveProfileLocally) {
        try {
          localStorage.setItem(
            QUICK_CUSTOMER_KEY,
            JSON.stringify({
              name: customerName,
              phone: customerPhone,
              email: customerEmail,
              address,
              neighborhood,
              reference,
            })
          );
        } catch {
          // Ignora
        }
      }

      const res = await fetch("/api/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          storeId: currentStore.id,
          items: cart.items.map((item) => ({
            productId: item.productId,
            quantity: item.quantity,
            ...(item.unitType === "KG" && item.weightGrams
              ? { weightGrams: item.weightGrams }
              : {}),
          })),
          fulfillmentType: fulfillment,
          deliveryAddress: fulfillment === "DELIVERY" ? address : undefined,
          deliveryNeighborhood:
            fulfillment === "DELIVERY" ? neighborhood : undefined,
          deliveryReference: fulfillment === "DELIVERY" ? reference : undefined,
          paymentMethod,
          changeForCents:
            paymentMethod === "CASH" && !exactCash ? changeForCents : undefined,
          customerName,
          customerPhone,
          customerEmail,
          couponCode: appliedCoupon?.code,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error ?? "Não foi possível enviar o pedido.");
        return;
      }

      const orderCode: string = data.order.code;
      rememberOrderCode(orderCode);
      clearCart();
      router.push(
        `/pedidos/${encodeURIComponent(orderCode.replace(/^#/, ""))}?novo=1`
      );
    } finally {
      setSubmitting(false);
    }
  };

  // Estado de sacola vazia
  if (cart.items.length === 0 || !currentStore) {
    return (
      <div className="mx-auto max-w-lg px-4 py-12 text-center">
        <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-emerald-50 text-[#1B6B44]">
          <ShoppingBag className="h-8 w-8" />
        </div>
        <h1 className="mt-4 font-display text-xl font-extrabold text-[#1E293B]">
          Sua sacola está vazia
        </h1>
        <p className="mt-2 text-sm text-slate-500">
          Escolha produtos fresquinhos nos mercadinhos, padarias e comércios de
          Quatipuru — sem precisar criar conta antes.
        </p>
        <Link
          href="/"
          className="mt-6 inline-flex min-h-12 items-center gap-2 rounded-xl bg-[#1B6B44] px-6 font-display text-sm font-bold text-white hover:bg-[#145335]"
        >
          Explorar vitrine do bairro
          <ArrowRight className="h-4 w-4" />
        </Link>
      </div>
    );
  }

  return (
    <form
      onSubmit={handleSubmitOrder}
      className="mx-auto max-w-2xl space-y-5 px-4 pt-4 pb-10 md:px-0 md:pt-6"
    >
      {/* Topo da tela — Fiel à Figura 5 do TCC */}
      <div className="flex items-center justify-between gap-2 rounded-2xl border border-slate-200/80 bg-white p-4 shadow-xs">
        <div className="flex items-center gap-3">
          <Link
            href={`/loja/${currentStore.slug}`}
            aria-label="Voltar para a loja"
            className="flex h-10 w-10 items-center justify-center rounded-xl bg-slate-100 text-slate-700 hover:bg-slate-200"
          >
            <ArrowLeft className="h-5 w-5" />
          </Link>
          <div>
            <h1 className="font-display text-base font-extrabold text-[#1E293B]">
              Sacola / Checkout
            </h1>
            <p className="flex items-center gap-1 text-xs font-semibold text-[#1B6B44]">
              <StoreIcon className="h-3.5 w-3.5" />
              {currentStore.name}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <span className="hidden items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-1 font-display text-[11px] font-bold text-[#1B6B44] sm:inline-flex">
            <ShieldCheck className="h-3.5 w-3.5" />
            Checkout Seguro
          </span>
          <button
            type="button"
            onClick={clearCart}
            title="Esvaziar sacola"
            className="flex h-10 w-10 items-center justify-center rounded-xl text-slate-400 hover:bg-rose-50 hover:text-rose-600"
          >
            <Trash2 className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Aviso de pedidos 24h e horário comercial da loja */}
      {currentStore && (
        <div className="flex items-center gap-2 rounded-2xl border border-emerald-200 bg-emerald-50/70 px-4 py-2.5 text-xs font-bold text-[#1B6B44]">
          <Clock className="h-4 w-4 shrink-0" />
          <span>
            {currentStore.deliveryScheduleNote ||
              "Faça seu pedido 24h • Entregas realizadas em horário comercial"}{" "}
            ({currentStore.openingHours})
          </span>
        </div>
      )}

      {/* Lista de Itens na Sacola (RF04) */}
      <section className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-xs">
        <div className="mb-3 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <h2 className="font-display text-sm font-extrabold text-[#1E293B]">
              Itens na Sacola
            </h2>
            <span className="rounded-full bg-emerald-50 px-2 py-0.5 font-display text-[11px] font-bold text-[#1B6B44]">
              {totalItems} {totalItems === 1 ? "item" : "itens"}
            </span>
          </div>
          <p className="font-display text-sm font-extrabold text-[#1E293B]">
            Subtotal: {formatBRL(subtotalCents)}
          </p>
        </div>

        <div className="divide-y divide-slate-100">
          {cart.items.map((item) => {
            const isKg = item.unitType === "KG" && Boolean(item.weightGrams);
            const lineTotal = getCartItemLineTotalCents(item);
            const isAtMin = isKg
              ? (item.weightGrams ?? KG_STEP_GRAMS) <= KG_STEP_GRAMS
              : item.quantity === 1;

            return (
              <div
                key={item.productId}
                className="flex items-center gap-3 py-3"
              >
                <ProductImage
                  src={item.imageUrl}
                  alt={item.name}
                  className="h-14 w-14 shrink-0 rounded-xl bg-[#F9FAF8] object-contain p-1"
                />
                <div className="min-w-0 flex-1">
                  <p className="truncate font-display text-sm font-bold text-[#1E293B]">
                    {item.name}
                  </p>
                  <p className="text-xs text-slate-500">
                    {isKg
                      ? `${formatWeightGrams(item.weightGrams!)} • ${formatBRL(
                          item.unitPriceCents
                        )}/kg`
                      : `${item.unitLabel} • ${formatBRL(item.unitPriceCents)}`}
                  </p>
                </div>
                <div className="flex flex-col items-end gap-1.5">
                  <p className="font-display text-sm font-extrabold text-[#1E293B]">
                    {formatBRL(lineTotal)}
                  </p>
                  <div className="flex items-center gap-1 rounded-full border border-slate-200 bg-slate-50 px-1 py-0.5">
                    <button
                      type="button"
                      onClick={() =>
                        isAtMin
                          ? removeItem(item.productId)
                          : decrementItem(item.productId)
                      }
                      aria-label="Diminuir quantidade"
                      className="flex h-7 w-7 items-center justify-center rounded-full text-slate-600 hover:bg-white"
                    >
                      {isAtMin ? (
                        <Trash2 className="h-3.5 w-3.5 text-rose-500" />
                      ) : (
                        <Minus className="h-3.5 w-3.5" />
                      )}
                    </button>
                    <span className="min-w-6 px-1 text-center font-display text-xs font-extrabold">
                      {isKg
                        ? formatWeightGrams(item.weightGrams!)
                        : item.quantity}
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        addItem(
                          {
                            id: currentStore.id,
                            name: currentStore.name,
                            slug: currentStore.slug,
                          },
                          {
                            productId: item.productId,
                            name: item.name,
                            unitLabel: item.unitLabel,
                            imageUrl: item.imageUrl,
                            unitPriceCents: item.unitPriceCents,
                            unitType: item.unitType,
                            weightGrams: item.weightGrams,
                          }
                        )
                      }
                      aria-label="Aumentar quantidade"
                      className="flex h-7 w-7 items-center justify-center rounded-full bg-[#1B6B44] text-white"
                    >
                      <Plus className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        <Link
          href={`/loja/${currentStore.slug}`}
          className="mt-3 flex min-h-11 w-full items-center justify-center gap-2 rounded-xl border border-dashed border-emerald-300 bg-emerald-50/40 font-display text-xs font-bold text-[#1B6B44] hover:bg-emerald-50"
        >
          <Plus className="h-4 w-4" />
          Adicionar mais itens em {currentStore.name}
        </Link>

        {/* Cupom da Vila opcional */}
        <div className="mt-3 flex gap-2 border-t border-slate-100 pt-3">
          <div className="relative flex-1">
            <Tag className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={couponInput}
              onChange={(e) => setCouponInput(e.target.value.toUpperCase())}
              placeholder="Cupom da vila (ex.: VILA10)"
              className="h-10 w-full rounded-xl border border-slate-200 bg-[#F9FAF8] pl-9 pr-3 text-xs font-bold uppercase text-[#1E293B] outline-none focus:border-[#1B6B44]"
            />
          </div>
          <button
            type="button"
            onClick={handleApplyCoupon}
            className="h-10 rounded-xl border border-[#1B6B44] px-4 font-display text-xs font-bold text-[#1B6B44] hover:bg-emerald-50"
          >
            Aplicar
          </button>
        </div>
        {couponFeedback && (
          <p
            className={`mt-1.5 text-xs font-semibold ${
              appliedCoupon ? "text-[#1B6B44]" : "text-rose-600"
            }`}
          >
            {couponFeedback}
          </p>
        )}
      </section>

      {/* BLOCO 1 — Forma de Recebimento (RF05) */}
      <section className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-xs">
        <div className="mb-3 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <span className="flex h-6 w-6 items-center justify-center rounded-full bg-[#1B6B44] font-display text-xs font-extrabold text-white">
              1
            </span>
            <h2 className="font-display text-sm font-extrabold text-[#1E293B]">
              Forma de Recebimento
            </h2>
          </div>
          <span className="text-[11px] font-bold text-[#1B6B44]">Obrigatório</span>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          {currentStore.acceptsDelivery && (
            <button
              type="button"
              onClick={() => setFulfillment("DELIVERY")}
              className={`flex flex-col justify-between rounded-2xl border-2 p-3.5 text-left transition ${
                fulfillment === "DELIVERY"
                  ? "border-[#1B6B44] bg-emerald-50/50"
                  : "border-slate-200 bg-white hover:border-slate-300"
              }`}
            >
              <div className="flex items-start justify-between gap-2">
                <span className="flex items-center gap-1.5 font-display text-sm font-extrabold text-[#1E293B]">
                  <Bike className="h-4 w-4 text-[#1B6B44]" />
                  Entrega domicílio
                </span>
                <span
                  className={`flex h-5 w-5 items-center justify-center rounded-full border ${
                    fulfillment === "DELIVERY"
                      ? "border-[#1B6B44] bg-[#1B6B44] text-white"
                      : "border-slate-300"
                  }`}
                >
                  {fulfillment === "DELIVERY" && <Check className="h-3 w-3" />}
                </span>
              </div>
              <p className="mt-1.5 text-xs text-slate-600">
                {address} — {neighborhood}
              </p>
              <div className="mt-2 flex items-center justify-between text-xs font-bold">
                <span className="text-slate-500">
                  Bike ou moto • {currentStore.estimatedTimeMin}–
                  {currentStore.estimatedTimeMax} min
                </span>
                <span className="text-[#1B6B44]">
                  {currentStore.deliveryFeeCents === 0
                    ? "Grátis"
                    : formatBRL(currentStore.deliveryFeeCents)}
                </span>
              </div>
            </button>
          )}

          {currentStore.acceptsPickup && (
            <button
              type="button"
              onClick={() => setFulfillment("PICKUP")}
              className={`flex flex-col justify-between rounded-2xl border-2 p-3.5 text-left transition ${
                fulfillment === "PICKUP"
                  ? "border-[#1B6B44] bg-emerald-50/50"
                  : "border-slate-200 bg-white hover:border-slate-300"
              }`}
            >
              <div className="flex items-start justify-between gap-2">
                <span className="flex items-center gap-1.5 font-display text-sm font-extrabold text-[#1E293B]">
                  <StoreIcon className="h-4 w-4 text-[#1B6B44]" />
                  Retirar balcão
                </span>
                <span
                  className={`flex h-5 w-5 items-center justify-center rounded-full border ${
                    fulfillment === "PICKUP"
                      ? "border-[#1B6B44] bg-[#1B6B44] text-white"
                      : "border-slate-300"
                  }`}
                >
                  {fulfillment === "PICKUP" && <Check className="h-3 w-3" />}
                </span>
              </div>
              <p className="mt-1.5 text-xs text-slate-600">
                {currentStore.address} • {currentStore.neighborhood}
              </p>
              <div className="mt-2 flex items-center justify-between text-xs font-bold">
                <span className="text-slate-500">15–20 min</span>
                <span className="text-[#1B6B44]">Grátis</span>
              </div>
            </button>
          )}
        </div>

        {/* Endereço de entrega — sem endereço fixo; botão "Incluir seu endereço" quando vazio */}
        {fulfillment === "DELIVERY" && (
          <div className="mt-3 rounded-xl border border-slate-200 bg-[#F9FAF8] p-3.5">
            <div className="flex items-center justify-between gap-2">
              <span className="flex items-center gap-1.5 text-xs font-bold text-[#1E293B]">
                <MapPin className="h-3.5 w-3.5 text-[#1B6B44]" />
                Endereço de entrega
              </span>
              {hasAddress && (
                <button
                  type="button"
                  onClick={() => setEditingAddress((v) => !v)}
                  className="font-display text-xs font-bold text-[#1B6B44] hover:underline"
                >
                  {editingAddress ? "Pronto" : "Alterar endereço"}
                </button>
              )}
            </div>
            {editingAddress ? (
              <div className="mt-3 grid gap-2.5 sm:grid-cols-2">
                <div className="sm:col-span-2">
                  <label className="text-[11px] font-bold text-slate-600">
                    Rua e número *
                  </label>
                  <input
                    type="text"
                    required
                    value={address}
                    onChange={(e) => setAddress(e.target.value)}
                    placeholder="Ex.: Av. Principal, 120"
                    className="mt-1 h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm outline-none focus:border-[#1B6B44]"
                  />
                </div>
                <div>
                  <label className="text-[11px] font-bold text-slate-600">
                    Bairro / Vila *
                  </label>
                  <input
                    type="text"
                    required
                    value={neighborhood}
                    onChange={(e) => setNeighborhood(e.target.value)}
                    placeholder="Ex.: Centro / Taperinha"
                    className="mt-1 h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm outline-none focus:border-[#1B6B44]"
                  />
                </div>
                <div>
                  <label className="text-[11px] font-bold text-slate-600">
                    Ponto de referência
                  </label>
                  <input
                    type="text"
                    value={reference}
                    onChange={(e) => setReference(e.target.value)}
                    placeholder="Ex.: Portão verde / próx. à praça"
                    className="mt-1 h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm outline-none focus:border-[#1B6B44]"
                  />
                </div>
                {hasAddress && (
                  <div className="sm:col-span-2">
                    <button
                      type="button"
                      onClick={() => setEditingAddress(false)}
                      className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-[#1B6B44] px-4 font-display text-xs font-extrabold text-white"
                    >
                      <Check className="h-3.5 w-3.5" />
                      Confirmar endereço
                    </button>
                  </div>
                )}
              </div>
            ) : hasAddress ? (
              <p className="mt-1.5 text-xs text-slate-600">
                {address}, {neighborhood}
                {reference ? ` (${reference})` : ""}
              </p>
            ) : (
              <div className="mt-2.5">
                <p className="text-xs text-slate-500">
                  Nenhum endereço informado ainda.
                </p>
                <button
                  type="button"
                  onClick={() => setEditingAddress(true)}
                  className="mt-2 inline-flex min-h-10 w-full items-center justify-center gap-1.5 rounded-xl border border-dashed border-[#1B6B44] bg-white px-4 font-display text-xs font-extrabold text-[#1B6B44] transition hover:bg-emerald-50"
                >
                  <Plus className="h-4 w-4" />
                  Incluir seu endereço de entrega
                </button>
              </div>
            )}
          </div>
        )}
      </section>

      {/* BLOCO 2 — Pagamento Local (RF06: Pix, Cartão na Maquininha ou Dinheiro c/ Troco) */}
      <section className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-xs">
        <div className="mb-3 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <span className="flex h-6 w-6 items-center justify-center rounded-full bg-[#1B6B44] font-display text-xs font-extrabold text-white">
              2
            </span>
            <h2 className="font-display text-sm font-extrabold text-[#1E293B]">
              {fulfillment === "DELIVERY"
                ? "Pagamento na Entrega"
                : "Pagamento na Retirada"}
            </h2>
          </div>
          <span className="text-[11px] font-semibold text-slate-500">
            {fulfillment === "DELIVERY" ? "Pague ao entregador" : "Pague no balcão"}
          </span>
        </div>

        <div className="grid grid-cols-3 gap-2">
          {[
            { id: "PIX" as PaymentMethod, label: "Pix", icon: QrCode },
            { id: "CARD" as PaymentMethod, label: "Cartão", icon: CreditCard },
            { id: "CASH" as PaymentMethod, label: "Dinheiro", icon: Banknote },
          ].map((opt) => {
            const Icon = opt.icon;
            const active = paymentMethod === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                onClick={() => setPaymentMethod(opt.id)}
                className={`flex min-h-12 items-center justify-center gap-1.5 rounded-xl border font-display text-xs font-extrabold transition ${
                  active
                    ? "border-[#1B6B44] bg-[#1B6B44] text-white shadow-xs"
                    : "border-slate-200 bg-slate-50 text-slate-700 hover:border-emerald-300"
                }`}
              >
                <Icon className="h-4 w-4" />
                {opt.label}
              </button>
            );
          })}
        </div>

        {/* Detalhes específicos por forma de pagamento */}
        {paymentMethod === "PIX" && (
          <div className="mt-3">
            <PixPaymentBox
              pixKey={currentStore.pixKey}
              storeName={currentStore.name}
              amountCents={totalCents}
              compact
            />
          </div>
        )}

        {paymentMethod === "CARD" && (
          <div className="mt-3 rounded-xl border border-slate-200 bg-[#F9FAF8] p-3.5 text-xs text-slate-600">
            <strong className="text-[#1E293B]">Maquininha física:</strong>{" "}
            {fulfillment === "DELIVERY"
              ? "O entregador levará a maquininha de débito e crédito até a sua porta."
              : "Você paga diretamente na maquininha do balcão ao retirar sua sacola."}
          </div>
        )}

        {paymentMethod === "CASH" && (
          <div className="mt-3 rounded-xl border border-emerald-200 bg-emerald-50/60 p-3.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label
                htmlFor="change-input"
                className="font-display text-xs font-extrabold text-[#1E293B]"
              >
                Pagar com quanto em dinheiro?
              </label>
              <span className="rounded-full bg-white px-2.5 py-0.5 font-display text-xs font-extrabold text-[#1B6B44] shadow-2xs">
                {exactCash
                  ? "Sem troco (Exato)"
                  : `Troco: ${formatBRL(changeDueCents)}`}
              </span>
            </div>

            <div className="mt-2.5 flex flex-wrap items-center gap-2">
              <div className="relative w-28">
                <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 font-display text-xs font-bold text-slate-400">
                  R$
                </span>
                <input
                  id="change-input"
                  type="text"
                  inputMode="numeric"
                  disabled={exactCash}
                  value={exactCash ? "" : changeInputReais}
                  onChange={(e) => {
                    setExactCash(false);
                    setChangeInputReais(formatCurrencyMask(e.target.value));
                  }}
                  placeholder="50,00"
                  className="h-10 w-full rounded-xl border border-slate-200 bg-white pl-8 pr-2 font-mono text-sm font-bold text-[#1E293B] outline-none focus:border-[#1B6B44] disabled:bg-slate-100"
                />
              </div>

              <button
                type="button"
                onClick={() => setExactCash(true)}
                className={`h-10 rounded-xl px-3 font-display text-xs font-bold ${
                  exactCash
                    ? "bg-[#1B6B44] text-white"
                    : "border border-slate-200 bg-white text-slate-700"
                }`}
              >
                Exato
              </button>

              {["30,00", "50,00", "100,00"].map((val) => {
                const selected = !exactCash && changeInputReais === val;
                return (
                  <button
                    key={val}
                    type="button"
                    onClick={() => {
                      setExactCash(false);
                      setChangeInputReais(val);
                    }}
                    className={`h-10 rounded-xl px-3 font-display text-xs font-bold ${
                      selected
                        ? "bg-[#1B6B44] text-white"
                        : "border border-slate-200 bg-white text-slate-700"
                    }`}
                  >
                    R$ {val.split(",")[0]}
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </section>

      {/* BLOCO 3 — Identificação Rápida (RNF01 — sem cadastro burocrático) */}
      <section className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-xs">
        <div className="mb-3 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <span className="flex h-6 w-6 items-center justify-center rounded-full bg-[#1B6B44] font-display text-xs font-extrabold text-white">
              3
            </span>
            <h2 className="font-display text-sm font-extrabold text-[#1E293B]">
              Identificação Rápida
            </h2>
          </div>
          <span className="text-[11px] font-bold text-[#1B6B44]">
            Envio via WhatsApp
          </span>
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <label
              htmlFor="cust-name"
              className="text-xs font-bold text-slate-600"
            >
              Nome Completo *
            </label>
            <input
              id="cust-name"
              type="text"
              required
              value={customerName}
              onChange={(e) => setCustomerName(e.target.value)}
              placeholder="Ex.: Carlos Silva"
              className="mt-1 h-11 w-full rounded-xl border border-slate-200 bg-[#F9FAF8] px-3.5 text-sm outline-none focus:border-[#1B6B44] focus:bg-white"
            />
          </div>

          <div>
            <label
              htmlFor="cust-phone"
              className="text-xs font-bold text-slate-600"
            >
              WhatsApp / Celular *
            </label>
            <input
              id="cust-phone"
              type="tel"
              required
              value={customerPhone}
              onChange={(e) => setCustomerPhone(e.target.value)}
              placeholder="(91) 98765-4321"
              className="mt-1 h-11 w-full rounded-xl border border-slate-200 bg-[#F9FAF8] px-3.5 text-sm outline-none focus:border-[#1B6B44] focus:bg-white"
            />
          </div>

          <div>
            <label
              htmlFor="cust-email"
              className="text-xs font-bold text-slate-600"
            >
              E-mail (2ª via opcional)
            </label>
            <input
              id="cust-email"
              type="email"
              value={customerEmail}
              onChange={(e) => setCustomerEmail(e.target.value)}
              placeholder="voce@exemplo.com"
              className="mt-1 h-11 w-full rounded-xl border border-slate-200 bg-[#F9FAF8] px-3.5 text-sm outline-none focus:border-[#1B6B44] focus:bg-white"
            />
          </div>

          <label className="flex cursor-pointer items-center gap-2.5 self-end rounded-xl border border-slate-200 bg-[#F9FAF8] px-3.5 py-2.5 text-xs font-bold text-slate-700">
            <input
              type="checkbox"
              checked={saveProfileLocally}
              onChange={(e) => setSaveProfileLocally(e.target.checked)}
              className="h-4 w-4 accent-[#1B6B44]"
            />
            Salvar dados para próximas compras
          </label>
        </div>
      </section>

      {/* Resumo Financeiro + Botão Finalizar */}
      <section className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-xs">
        <div className="space-y-1.5 text-xs text-slate-600">
          <div className="flex justify-between">
            <span>Subtotal dos itens</span>
            <span className="font-bold text-[#1E293B]">
              {formatBRL(subtotalCents)}
            </span>
          </div>
          {discountCents > 0 && (
            <div className="flex justify-between text-[#1B6B44]">
              <span>Desconto ({appliedCoupon?.code})</span>
              <span className="font-bold">-{formatBRL(discountCents)}</span>
            </div>
          )}
          <div className="flex justify-between">
            <span>
              {fulfillment === "DELIVERY" ? "Taxa de entrega" : "Retirada balcão"}
            </span>
            <span className="font-bold text-[#1B6B44]">
              {deliveryFeeCents === 0 ? "Grátis" : formatBRL(deliveryFeeCents)}
            </span>
          </div>
          {paymentMethod === "CASH" && !exactCash && changeForCents >= totalCents && (
            <div className="flex justify-between text-[#1B6B44]">
              <span>Troco para {formatBRL(changeForCents)}</span>
              <span className="font-bold">{formatBRL(changeDueCents)}</span>
            </div>
          )}
        </div>

        <div className="mt-3 flex items-center justify-between border-t border-slate-100 pt-3">
          <div>
            <p className="text-xs text-slate-500">Total a pagar</p>
            <p className="font-display text-2xl font-extrabold text-[#1B6B44]">
              {formatBRL(totalCents)}
            </p>
          </div>
          <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-3 py-1 text-xs font-bold text-[#1B6B44]">
            <Clock className="h-3.5 w-3.5" />
            {fulfillment === "DELIVERY"
              ? `~${currentStore.estimatedTimeMax} min`
              : "~15 min"}
          </span>
        </div>

        {errorMsg && (
          <div className="mt-3 rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs font-bold text-rose-700">
            {errorMsg}
          </div>
        )}

        <button
          type="submit"
          disabled={submitting}
          className="mt-4 flex min-h-14 w-full items-center justify-center gap-2 rounded-2xl bg-[#1B6B44] px-6 font-display text-base font-extrabold text-white shadow-md transition hover:bg-[#145335] disabled:opacity-60"
        >
          {submitting ? (
            <>
              <Loader2 className="h-5 w-5 animate-spin" />
              Enviando pedido para a loja...
            </>
          ) : (
            <>
              Finalizar Pedido • {formatBRL(totalCents)}
              <ArrowRight className="h-5 w-5" />
            </>
          )}
        </button>
      </section>
    </form>
  );
}
