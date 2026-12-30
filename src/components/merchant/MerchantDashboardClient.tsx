"use client";

/**
 * =============================================================================
 * src/components/merchant/MerchantDashboardClient.tsx — Painel (Figma 29:2)
 * =============================================================================
 * Espelha fielmente a Figura 7 do TCC:
 * - Cartão da loja com selo verificado, avaliação e toggle "Loja Aberta/Fechada"
 * - Banner verde em destaque com contagem de Pedidos Pendentes -> Atender Pedidos
 * - Resumo do Dia em 4 cartões (Faturamento, Concluídos, Ticket Médio, Separação)
 * - Gestão Operacional agrupada em Catálogo & Estoque, Vendas & Fidelização,
 *   Logística & Raio de Entrega e Financeiro & Fechamento
 */

import React, { useEffect, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  BadgeCheck,
  Bike,
  ChevronRight,
  ClipboardList,
  Clock,
  FolderTree,
  History,
  Package,
  PlusSquare,
  ShoppingBag,
  Star,
  Store as StoreIcon,
  Tag,
  Wallet,
} from "lucide-react";
import type { Order, Product, Store } from "@/types/domain";
import {
  evaluateStoreOpenStatus,
  formatBRL,
  formatTimeBR,
  getStoreLogoUrl,
} from "@/lib/format";
import {
  readRouteScroll,
  restoreWindowScroll,
  saveRouteScroll,
} from "@/lib/nav-state";

export function MerchantDashboardClient({
  initialStore,
  orders,
  products,
  activeCouriersCount,
}: {
  initialStore: Store;
  orders: Order[];
  products: Product[];
  activeCouriersCount: number;
}) {
  const [store, setStore] = useState(initialStore);
  const [toggling, setToggling] = useState(false);

  // Restaura a posição exata do scroll no Painel Lojista ao voltar de qualquer subtela
  useEffect(() => {
    const savedY = readRouteScroll("/lojista");
    if (savedY && savedY > 0) {
      return restoreWindowScroll(savedY);
    }
  }, []);

  const pendingOrders = orders.filter((o) => o.status === "RECEIVED");
  const inProgressOrders = orders.filter(
    (o) =>
      o.status === "PREPARING" ||
      o.status === "OUT_FOR_DELIVERY" ||
      o.status === "READY_FOR_PICKUP"
  );
  const deliveredOrders = orders.filter((o) => o.status === "DELIVERED");
  const validOrders = orders.filter((o) => o.status !== "CANCELLED");

  const revenueCents = validOrders.reduce((acc, o) => acc + o.totalCents, 0);
  const avgTicketCents =
    validOrders.length > 0 ? Math.round(revenueCents / validOrders.length) : 0;

  const lowStockCount = products.filter(
    (p) => p.stock <= p.lowStockAlert
  ).length;
  const outOfStockCount = products.filter((p) => p.stock === 0).length;

  const toggleOpen = async () => {
    setToggling(true);
    try {
      const res = await fetch("/api/merchant/store", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ isOpen: !store.isOpen }),
      });
      if (res.ok) {
        const data = await res.json();
        setStore(data.store);
      }
    } finally {
      setToggling(false);
    }
  };

  const latestPending = pendingOrders[0];
  const openStatus = evaluateStoreOpenStatus(store);

  return (
    <div className="space-y-5">
      {/* Cartão superior da loja + Toggle Loja Aberta (Figura 7) */}
      <section className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-xs">
        <div className="flex items-center gap-3">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={getStoreLogoUrl(store)}
            alt={store.name}
            className="h-12 w-12 shrink-0 rounded-2xl border border-slate-200 bg-white object-cover"
          />
          <div className="min-w-0 flex-1">
            <h1 className="flex items-center gap-1.5 font-display text-lg font-extrabold text-[#1E293B]">
              <span className="truncate">{store.name}</span>
              <BadgeCheck className="h-4 w-4 shrink-0 text-[#1B6B44]" />
            </h1>
            <p className="text-xs text-slate-500">
              {store.neighborhood} • Quatipuru - PA
            </p>
            <p className="mt-0.5 flex items-center gap-1 text-xs font-bold text-amber-600">
              <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" />
              {store.rating.toFixed(1)}{" "}
              <span className="font-normal text-slate-400">
                ({store.reviewCount} avaliações)
              </span>
            </p>
          </div>
        </div>

        <div className="mt-4 flex items-center justify-between gap-3 rounded-xl border border-slate-100 bg-[#F9FAF8] px-3.5 py-3">
          <div>
            <p className="flex items-center gap-2 font-display text-sm font-extrabold text-[#1E293B]">
              <span
                className={`h-2.5 w-2.5 rounded-full ${
                  openStatus.isOpenNow ? "bg-[#1B6B44]" : "bg-rose-500"
                }`}
              />
              {openStatus.isOpenNow
                ? "Loja Aberta Agora"
                : openStatus.reason === "CLOSED_BY_HOURS"
                ? `Fechada pelo horário (${store.openingHours})`
                : "Loja Fechada Manualmente"}
            </p>
            <p className="text-xs text-slate-500">
              {openStatus.isOpenNow
                ? `Recebendo pedidos • Horário: ${store.openingHours}`
                : openStatus.reason === "CLOSED_BY_HOURS"
                ? `Chave ligada: reabre automaticamente às ${openStatus.opensAt ?? "horário comercial"} (hora de Quatipuru)`
                : "Clientes veem o catálogo, mas não conseguem finalizar pedidos"}
            </p>
          </div>

          <button
            type="button"
            disabled={toggling}
            onClick={toggleOpen}
            role="switch"
            aria-checked={store.isOpen}
            aria-label="Alternar loja aberta ou fechada"
            className={`relative inline-flex h-8 w-14 shrink-0 items-center rounded-full transition ${
              store.isOpen ? "bg-[#1B6B44]" : "bg-slate-300"
            }`}
          >
            <span
              className={`inline-block h-6 w-6 transform rounded-full bg-white shadow transition ${
                store.isOpen ? "translate-x-7" : "translate-x-1"
              }`}
            />
          </button>
        </div>
      </section>

      {/* Bloco Verde em Destaque — Pedidos Pendentes (RF07) */}
      <section className="rounded-2xl bg-gradient-to-br from-[#1B6B44] to-[#145335] p-5 text-white shadow-md">
        <div className="flex items-start gap-3.5">
          <div className="relative flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-white/15">
            <ShoppingBag className="h-6 w-6 text-white" />
            {pendingOrders.length > 0 && (
              <span className="absolute -right-1.5 -top-1.5 flex h-6 min-w-6 items-center justify-center rounded-full bg-[#F59E0B] px-1 font-display text-xs font-extrabold text-slate-900">
                {pendingOrders.length}
              </span>
            )}
          </div>
          <div className="min-w-0 flex-1">
            <h2 className="font-display text-xl font-extrabold">
              {pendingOrders.length === 0
                ? "Nenhum pedido aguardando"
                : `${pendingOrders.length} ${
                    pendingOrders.length === 1
                      ? "Pedido Pendente"
                      : "Pedidos Pendentes"
                  }`}
            </h2>
            <span className="mt-1 inline-block rounded-full bg-white/15 px-2.5 py-0.5 font-display text-[11px] font-bold text-emerald-100">
              {pendingOrders.length > 0
                ? "Aguardando Separação"
                : `${inProgressOrders.length} em andamento agora`}
            </span>
            {latestPending && (
              <p className="mt-2 truncate text-xs text-emerald-100">
                Último às {formatTimeBR(latestPending.createdAt)}:{" "}
                <strong className="text-white">
                  {latestPending.customerName}
                </strong>{" "}
                ({latestPending.deliveryAddress || "Retirada no balcão"})
              </p>
            )}
          </div>
        </div>

        <Link
          href="/lojista/pedidos"
          onClick={() => saveRouteScroll("/lojista")}
          className="mt-4 flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-white font-display text-sm font-extrabold text-[#1B6B44] shadow-xs transition hover:bg-emerald-50"
        >
          <ClipboardList className="h-4 w-4" />
          Atender Pedidos
          <ArrowRight className="h-4 w-4" />
        </Link>
      </section>

      {/* Resumo do Dia — 4 cartões */}
      <section>
        <div className="mb-2.5 flex items-center justify-between">
          <h2 className="font-display text-xs font-extrabold uppercase tracking-wider text-slate-500">
            Resumo do Dia
          </h2>
          <span className="text-xs text-slate-400">Atualizado agora</span>
        </div>
        <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
          <StatCard
            label="Faturamento"
            value={formatBRL(revenueCents)}
            sub={`${validOrders.length} pedidos válidos`}
          />
          <StatCard
            label="Concluídos"
            value={`${deliveredOrders.length} pedidos`}
            sub={`${inProgressOrders.length} em andamento`}
          />
          <StatCard
            label="Ticket Médio"
            value={formatBRL(avgTicketCents)}
            sub="Média da vila"
          />
          <StatCard
            label="Separação"
            value="12 min"
            sub="Entrega ágil"
          />
        </div>
      </section>

      {/* Gestão Operacional — Atalhos organizados por blocos (Figura 7) */}
      <section className="space-y-4">
        <div>
          <h2 className="font-display text-base font-extrabold text-[#1E293B]">
            Gestão Operacional
          </h2>
          <p className="text-xs text-slate-500">
            Atalhos rápidos para administrar o seu comércio pelo celular ou PC
          </p>
        </div>

        <ShortcutGroup title="Catálogo & Estoque">
          <ShortcutRow
            href="/lojista/produtos/novo"
            icon={<PlusSquare className="h-5 w-5 text-[#1B6B44]" />}
            title="Cadastrar Novo Produto"
            subtitle="Foto, código de barras (EAN), peso e preço"
          />
          <ShortcutRow
            href="/lojista/produtos"
            icon={<Package className="h-5 w-5 text-[#1B6B44]" />}
            title="Gerenciar Catálogo & Preços"
            subtitle={`${products.length} itens cadastrados • ${outOfStockCount} sem estoque`}
            badge={
              lowStockCount > 0 ? `${lowStockCount} alertas` : undefined
            }
          />
          <ShortcutRow
            href="/lojista/categorias"
            icon={<FolderTree className="h-5 w-5 text-[#1B6B44]" />}
            title="Categorias da Loja"
            subtitle="Organizar seções: Hortifrúti, Padaria, Frios..."
          />
        </ShortcutGroup>

        <ShortcutGroup title="Vendas & Fidelização">
          <ShortcutRow
            href="/lojista/pedidos"
            icon={<History className="h-5 w-5 text-sky-700" />}
            title="Histórico & Fila de Pedidos"
            subtitle="Conferir checklist de separação e despachar"
          />
          <ShortcutRow
            href="/lojista/cupons"
            icon={<Tag className="h-5 w-5 text-amber-700" />}
            title="Promoções & Cupons da Vila"
            subtitle="Criar códigos de desconto para os vizinhos"
          />
        </ShortcutGroup>

        <ShortcutGroup title="Identidade, Logística & Entrega">
          <ShortcutRow
            href="/lojista/configuracoes"
            icon={<StoreIcon className="h-5 w-5 text-[#1B6B44]" />}
            title="Perfil da Loja: Logo, Banner & Cores"
            subtitle="Logo, capa, cor da empresa, entrega 24h/horário comercial e Pix"
          />
          <ShortcutRow
            href="/lojista/entregadores"
            icon={<Bike className="h-5 w-5 text-[#1B6B44]" />}
            title="Entregadores Parceiros"
            subtitle={`${activeCouriersCount} entregadores ativos na vila`}
          />
        </ShortcutGroup>

        <ShortcutGroup title="Financeiro & Fechamento">
          <ShortcutRow
            href="/lojista/financeiro"
            icon={<Wallet className="h-5 w-5 text-[#1B6B44]" />}
            title="Extrato & Resumo Pix"
            subtitle={`Total movimentado: ${formatBRL(revenueCents)}`}
          />
        </ShortcutGroup>
      </section>
    </div>
  );
}

function StatCard({
  label,
  value,
  sub,
}: {
  label: string;
  value: string;
  sub: string;
}) {
  return (
    <div className="rounded-2xl border border-slate-200/80 bg-white p-3.5 shadow-xs">
      <p className="text-xs font-semibold text-slate-500">{label}</p>
      <p className="mt-1 font-display text-lg font-extrabold text-[#1E293B]">
        {value}
      </p>
      <p className="mt-0.5 text-[11px] font-semibold text-[#1B6B44]">{sub}</p>
    </div>
  );
}

function ShortcutGroup({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  return (
    <div className="space-y-2">
      <p className="font-display text-[11px] font-extrabold uppercase tracking-wider text-slate-400">
        {title}
      </p>
      <div className="divide-y divide-slate-100 overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-xs">
        {children}
      </div>
    </div>
  );
}

function ShortcutRow({
  href,
  icon,
  title,
  subtitle,
  badge,
}: {
  href: string;
  icon: React.ReactNode;
  title: string;
  subtitle: string;
  badge?: string;
}) {
  return (
    <Link
      href={href}
      onClick={() => saveRouteScroll("/lojista")}
      className="flex min-h-16 items-center justify-between gap-3 px-4 py-3 transition hover:bg-emerald-50/40"
    >
      <div className="flex min-w-0 items-center gap-3">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-slate-50">
          {icon}
        </span>
        <div className="min-w-0">
          <p className="truncate font-display text-sm font-extrabold text-[#1E293B]">
            {title}
          </p>
          <p className="truncate text-xs text-slate-500">{subtitle}</p>
        </div>
      </div>

      <div className="flex shrink-0 items-center gap-2">
        {badge && (
          <span className="rounded-full bg-rose-100 px-2.5 py-0.5 font-display text-[11px] font-bold text-rose-700">
            {badge}
          </span>
        )}
        <ChevronRight className="h-4 w-4 text-slate-400" />
      </div>
    </Link>
  );
}
