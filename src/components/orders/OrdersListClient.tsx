"use client";

/**
 * =============================================================================
 * src/components/orders/OrdersListClient.tsx — Lista de Pedidos do Morador
 * =============================================================================
 * Funciona tanto para quem criou conta quanto para quem comprou sem cadastro
 * (RNF01), buscando os pedidos salvos no navegador e permitindo consultar
 * qualquer código de pedido (ex.: #1084).
 */

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  ClipboardList,
  Search,
  Store as StoreIcon,
} from "lucide-react";
import type { Order } from "@/types/domain";
import { useCart } from "@/context/CartContext";
import {
  ORDER_STATUS_META,
  formatBRL,
  formatDateTimeBR,
} from "@/lib/format";

export function OrdersListClient() {
  const router = useRouter();
  const { recentOrderCodes } = useCart();
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);
  const [lookupCode, setLookupCode] = useState("");

  useEffect(() => {
    const query = recentOrderCodes
      .map((c) => c.replace(/^#/, ""))
      .join(",");

    let cancelled = false;
    const fetchOrders = async (isInitial: boolean) => {
      try {
        const res = await fetch(`/api/orders?codes=${encodeURIComponent(query)}`, {
          cache: "no-store",
        });
        if (res.ok && !cancelled) {
          const data = await res.json();
          setOrders(data.orders ?? []);
        }
      } catch {
        // Silencioso em rede móvel instável
      } finally {
        if (isInitial && !cancelled) setLoading(false);
      }
    };

    void fetchOrders(true);

    // Atualiza a lista de pedidos a cada 10s enquanto a aba está visível
    const interval = setInterval(() => {
      if (document.visibilityState === "visible") {
        void fetchOrders(false);
      }
    }, 10_000);

    return () => {
      cancelled = true;
      clearInterval(interval);
    };
  }, [recentOrderCodes]);

  const handleLookup = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = lookupCode.replace(/^#/, "").trim();
    if (!clean) return;
    router.push(`/pedidos/${encodeURIComponent(clean)}`);
  };

  return (
    <div className="mx-auto max-w-2xl space-y-5 px-4 pt-4 md:px-0 md:pt-6">
      <div>
        <h1 className="font-display text-2xl font-extrabold text-[#1E293B]">
          Meus Pedidos
        </h1>
        <p className="text-sm text-slate-500">
          Acompanhe o andamento em tempo real ou consulte pelo número do pedido.
        </p>
      </div>

      {/* Busca direta por código do pedido */}
      <form onSubmit={handleLookup} className="flex gap-2">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={lookupCode}
            onChange={(e) => setLookupCode(e.target.value)}
            placeholder="Consultar por código (ex.: 1084)"
            className="h-12 w-full rounded-xl border border-slate-200 bg-white pl-10 pr-4 text-sm outline-none focus:border-[#1B6B44]"
          />
        </div>
        <button
          type="submit"
          className="h-12 rounded-xl bg-[#1B6B44] px-5 font-display text-sm font-bold text-white hover:bg-[#145335]"
        >
          Buscar
        </button>
      </form>

      {loading ? (
        <div className="space-y-3">
          {[1, 2].map((n) => (
            <div
              key={n}
              className="h-28 animate-pulse rounded-2xl border border-slate-200 bg-white"
            />
          ))}
        </div>
      ) : orders.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center">
          <ClipboardList className="mx-auto h-10 w-10 text-slate-300" />
          <p className="mt-3 font-display text-base font-bold text-[#1E293B]">
            Você ainda não tem pedidos por aqui
          </p>
          <p className="mt-1 text-sm text-slate-500">
            Explore as lojas de Quatipuru ou digite o número do seu pedido acima
            para acompanhar o andamento em tempo real.
          </p>
          <Link
            href="/"
            className="mt-5 inline-flex min-h-11 items-center rounded-xl bg-[#1B6B44] px-5 font-display text-sm font-bold text-white"
          >
            Ir para a vitrine
          </Link>
        </div>
      ) : (
        <div className="space-y-3">
          {orders.map((order) => {
            const statusMeta = ORDER_STATUS_META[order.status];
            return (
              <Link
                key={order.id}
                href={`/pedidos/${encodeURIComponent(
                  order.code.replace(/^#/, "")
                )}`}
                className="block rounded-2xl border border-slate-200/80 bg-white p-4 shadow-xs transition hover:border-emerald-300"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="flex items-center gap-1.5 font-display text-sm font-extrabold text-[#1E293B]">
                      <StoreIcon className="h-4 w-4 text-[#1B6B44]" />
                      {order.storeName}
                    </p>
                    <p className="mt-0.5 font-mono text-xs text-slate-500">
                      Pedido {order.code} • {formatDateTimeBR(order.createdAt)}
                    </p>
                  </div>
                  <span
                    className={`rounded-full px-2.5 py-1 font-display text-[11px] font-bold ${statusMeta.badgeClass}`}
                  >
                    {statusMeta.label}
                  </span>
                </div>

                <div className="mt-3 flex items-center justify-between border-t border-slate-100 pt-3">
                  <p className="text-xs text-slate-600">
                    {order.items.length}{" "}
                    {order.items.length === 1 ? "item" : "itens"} •{" "}
                    <strong className="font-display text-sm text-[#1E293B]">
                      {formatBRL(order.totalCents)}
                    </strong>
                  </p>
                  <span className="inline-flex items-center gap-1 font-display text-xs font-bold text-[#1B6B44]">
                    Acompanhar
                    <ArrowRight className="h-3.5 w-3.5" />
                  </span>
                </div>
              </Link>
            );
          })}
        </div>
      )}
    </div>
  );
}
