"use client";

/**
 * =============================================================================
 * src/components/admin/AdminApprovalClient.tsx — Painel Mestre (/admin)
 * =============================================================================
 * Controle total da plataforma exclusivo para o Administrador (admin@pedequat.com.br):
 * - Gerenciar todas as lojas (abrir painel completo de edição, aprovar/recusar ou apagar)
 * - Revisar solicitações pendentes de novos comércios
 * - Acompanhar pedidos de todas as lojas da plataforma
 * - Gerenciar usuários cadastrados (clientes e lojistas)
 * - Inspecionar logs de e-mails de aprovação
 */

import React, { useState } from "react";
import Link from "next/link";
import {
  CheckCircle2,
  ClipboardList,
  Clock,
  ExternalLink,
  Mail,
  MapPin,
  Pencil,
  Search,
  ShieldCheck,
  Store as StoreIcon,
  Trash2,
  Users,
  XCircle,
} from "lucide-react";
import type {
  City,
  EmailNotificationLog,
  Order,
  PublicUser,
  Store,
} from "@/types/domain";
import {
  ORDER_STATUS_META,
  formatBRL,
  formatDateTimeBR,
  getCategoryMeta,
  getStoreLogoUrl,
} from "@/lib/format";

type AdminStore = Store & { ownerName: string; ownerEmail: string };

export function AdminApprovalClient({
  adminEmail,
  initialStores,
  cities,
  emailLogs,
  initialUsers,
  recentOrders,
}: {
  adminEmail: string;
  initialStores: AdminStore[];
  cities: City[];
  emailLogs: EmailNotificationLog[];
  initialUsers: PublicUser[];
  recentOrders: Order[];
}) {
  const [stores, setStores] = useState<AdminStore[]>(initialStores);
  const [users, setUsers] = useState<PublicUser[]>(initialUsers);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [storeSearch, setStoreSearch] = useState("");
  const [tab, setTab] = useState<
    "STORES" | "PENDING" | "ORDERS" | "USERS" | "EMAILS"
  >("STORES");

  const pendingStores = stores.filter((s) => s.status === "PENDING");
  const approvedStores = stores.filter((s) => s.status === "APPROVED");
  const totalRevenueCents = recentOrders
    .filter((o) => o.status !== "CANCELLED")
    .reduce((sum, o) => sum + o.totalCents, 0);

  const filteredStores = stores.filter((s) => {
    const q = storeSearch.trim().toLowerCase();
    if (!q) return true;
    return (
      s.name.toLowerCase().includes(q) ||
      s.ownerName.toLowerCase().includes(q) ||
      s.ownerEmail.toLowerCase().includes(q) ||
      s.neighborhood.toLowerCase().includes(q) ||
      s.category.toLowerCase().includes(q)
    );
  });

  const decide = async (
    storeId: string,
    status: "APPROVED" | "REJECTED"
  ) => {
    let rejectionReason: string | undefined;
    if (status === "REJECTED") {
      const reason = window.prompt(
        "Informe brevemente o motivo da recusa (opcional):"
      );
      if (reason === null) return;
      rejectionReason = reason;
    }

    setBusyId(storeId);
    try {
      const res = await fetch("/api/admin/stores", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ storeId, status, rejectionReason }),
      });
      if (res.ok) {
        const data = await res.json();
        setStores((prev) =>
          prev.map((s) => (s.id === storeId ? { ...s, ...data.store } : s))
        );
      }
    } finally {
      setBusyId(null);
    }
  };

  const deleteStore = async (store: AdminStore) => {
    const ok = window.confirm(
      `Tem certeza que deseja APAGAR COMPLETAMENTE a loja "${store.name}"?\n\nIsso removerá a loja, seus produtos, categorias, cupons, entregadores e pedidos vinculados do banco de dados. Esta ação não pode ser desfeita.`
    );
    if (!ok) return;

    setBusyId(store.id);
    try {
      const res = await fetch(`/api/admin/stores/${store.id}`, {
        method: "DELETE",
      });
      if (res.ok) {
        setStores((prev) => prev.filter((s) => s.id !== store.id));
      } else {
        const data = await res.json().catch(() => null);
        window.alert(data?.error ?? "Não foi possível apagar a loja.");
      }
    } finally {
      setBusyId(null);
    }
  };

  const deleteUser = async (u: PublicUser) => {
    const ok = window.confirm(
      `Deseja remover a conta de "${u.name}" (${u.email}) do banco de dados?`
    );
    if (!ok) return;

    setBusyId(u.id);
    try {
      const res = await fetch(
        `/api/admin/users?userId=${encodeURIComponent(u.id)}`,
        { method: "DELETE" }
      );
      if (res.ok) {
        setUsers((prev) => prev.filter((item) => item.id !== u.id));
      } else {
        const data = await res.json().catch(() => null);
        window.alert(data?.error ?? "Não foi possível remover o usuário.");
      }
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-6 px-4 pt-4 md:px-0 md:pt-6">
      {/* Cabeçalho Super-Admin */}
      <section className="rounded-3xl bg-[#1E293B] p-6 text-white shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1 font-display text-xs font-bold text-[#F59E0B]">
              <ShieldCheck className="h-3.5 w-3.5" />
              Controle Geral do Administrador
            </span>
            <h1 className="mt-2 font-display text-2xl font-extrabold">
              Painel Mestre — PedeQuat
            </h1>
            <p className="mt-1 text-xs text-slate-300">
              Acesso total autorizado para{" "}
              <code className="rounded bg-white/10 px-2 py-0.5 font-mono text-emerald-300">
                {adminEmail}
              </code>
            </p>
          </div>
        </div>

        <div className="mt-5 grid grid-cols-2 gap-3 text-center sm:grid-cols-4">
          <div className="rounded-2xl bg-white/10 p-3">
            <p className="font-display text-2xl font-extrabold text-emerald-400">
              {approvedStores.length}/{stores.length}
            </p>
            <p className="text-[11px] text-slate-300">Lojas Ativas / Total</p>
          </div>
          <div className="rounded-2xl bg-white/10 p-3">
            <p className="font-display text-2xl font-extrabold text-[#F59E0B]">
              {pendingStores.length}
            </p>
            <p className="text-[11px] text-slate-300">Aguardando Aceite</p>
          </div>
          <div className="rounded-2xl bg-white/10 p-3">
            <p className="font-display text-2xl font-extrabold text-white">
              {recentOrders.length}
            </p>
            <p className="text-[11px] text-slate-300">
              Pedidos ({formatBRL(totalRevenueCents)})
            </p>
          </div>
          <div className="rounded-2xl bg-white/10 p-3">
            <p className="font-display text-2xl font-extrabold text-sky-300">
              {users.length}
            </p>
            <p className="text-[11px] text-slate-300">Usuários na Base</p>
          </div>
        </div>
      </section>

      {/* Navegação por abas */}
      <div className="no-scrollbar flex gap-2 overflow-x-auto pb-1">
        {[
          {
            id: "STORES" as const,
            label: `Todas as Lojas (${stores.length})`,
            icon: StoreIcon,
          },
          {
            id: "PENDING" as const,
            label: `Pendentes (${pendingStores.length})`,
            icon: Clock,
          },
          {
            id: "ORDERS" as const,
            label: `Pedidos (${recentOrders.length})`,
            icon: ClipboardList,
          },
          {
            id: "USERS" as const,
            label: `Usuários (${users.length})`,
            icon: Users,
          },
          {
            id: "EMAILS" as const,
            label: `E-mails (${emailLogs.length})`,
            icon: Mail,
          },
        ].map((item) => {
          const Icon = item.icon;
          const active = tab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id)}
              className={`inline-flex min-h-10 shrink-0 items-center gap-1.5 rounded-full px-4 font-display text-xs font-extrabold transition ${
                active
                  ? "bg-[#1B6B44] text-white shadow-xs"
                  : "border border-slate-200 bg-white text-slate-700 hover:border-emerald-300"
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              {item.label}
            </button>
          );
        })}
      </div>

      {/* ABA 1: TODAS AS LOJAS (Editar completo, Ver Vitrine, Aprovar/Recusar ou Apagar) */}
      {tab === "STORES" && (
        <div className="space-y-4">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="search"
              value={storeSearch}
              onChange={(e) => setStoreSearch(e.target.value)}
              placeholder="Filtrar loja por nome, bairro, categoria ou responsável..."
              className="h-11 w-full rounded-xl border border-slate-200 bg-white pl-10 pr-4 text-sm outline-none focus:border-[#1B6B44]"
            />
          </div>

          <div className="space-y-3">
            {filteredStores.map((store) => {
              const cat = getCategoryMeta(store.category);
              const busy = busyId === store.id;
              return (
                <article
                  key={store.id}
                  className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs"
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="flex items-center gap-3">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={getStoreLogoUrl(store)}
                        alt={store.name}
                        className="h-12 w-12 shrink-0 rounded-xl border border-slate-200 bg-white object-cover"
                      />
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <h2 className="font-display text-base font-extrabold text-[#1E293B]">
                            {store.name}
                          </h2>
                          <span
                            className={`rounded-full px-2 py-0.5 font-display text-[10px] font-extrabold ${
                              store.status === "APPROVED"
                                ? "bg-emerald-100 text-[#1B6B44]"
                                : store.status === "PENDING"
                                ? "bg-amber-100 text-amber-900"
                                : "bg-rose-100 text-rose-700"
                            }`}
                          >
                            {store.status === "APPROVED"
                              ? store.isOpen
                                ? "Aprovada • Aberta"
                                : "Aprovada • Fechada"
                              : store.status === "PENDING"
                              ? "Pendente"
                              : "Recusada"}
                          </span>
                          <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-bold text-slate-600">
                            {cat.shortLabel}
                          </span>
                        </div>
                        <p className="mt-0.5 text-xs text-slate-500">
                          {store.ownerName} ({store.ownerEmail}) •{" "}
                          {store.neighborhood} • {store.whatsapp}
                        </p>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <Link
                        href={`/admin/lojas/${store.id}`}
                        className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-[#1B6B44] px-3.5 font-display text-xs font-extrabold text-white hover:bg-[#145335]"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                        Gerenciar Loja
                      </Link>

                      {store.status === "APPROVED" && (
                        <Link
                          href={`/loja/${store.slug}`}
                          target="_blank"
                          className="inline-flex h-9 items-center gap-1 rounded-xl border border-slate-200 px-3 text-xs font-bold text-slate-700 hover:bg-slate-50"
                        >
                          Vitrine
                          <ExternalLink className="h-3.5 w-3.5" />
                        </Link>
                      )}

                      {store.status !== "APPROVED" && (
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => decide(store.id, "APPROVED")}
                          className="inline-flex h-9 items-center gap-1 rounded-xl border border-emerald-200 bg-emerald-50 px-3 text-xs font-bold text-[#1B6B44] hover:bg-emerald-100 disabled:opacity-60"
                        >
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          Aprovar
                        </button>
                      )}

                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => deleteStore(store)}
                        className="inline-flex h-9 items-center gap-1 rounded-xl border border-rose-200 bg-rose-50 px-3 text-xs font-bold text-rose-700 hover:bg-rose-100 disabled:opacity-60"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        Apagar
                      </button>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        </div>
      )}

      {/* ABA 2: SOLICITAÇÕES PENDENTES */}
      {tab === "PENDING" && (
        <div className="space-y-4">
          {pendingStores.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center">
              <CheckCircle2 className="mx-auto h-10 w-10 text-[#1B6B44]" />
              <p className="mt-2 font-display text-base font-extrabold text-[#1E293B]">
                Tudo em dia!
              </p>
              <p className="text-xs text-slate-500">
                Não há novas solicitações pendentes no momento.
              </p>
            </div>
          ) : (
            pendingStores.map((store) => {
              const cat = getCategoryMeta(store.category);
              const busy = busyId === store.id;
              return (
                <article
                  key={store.id}
                  className="rounded-2xl border-2 border-amber-200 bg-white p-5 shadow-xs"
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2.5 py-0.5 font-display text-[11px] font-extrabold text-amber-900">
                        <Clock className="h-3 w-3" />
                        Aguardando aceite • {cat.shortLabel}
                      </span>
                      <h2 className="mt-2 font-display text-lg font-extrabold text-[#1E293B]">
                        {store.name}
                      </h2>
                      <p className="text-xs text-slate-500">
                        Solicitado em {formatDateTimeBR(store.createdAt)} por{" "}
                        <strong>{store.ownerName}</strong> ({store.ownerEmail})
                      </p>
                    </div>
                  </div>

                  <p className="mt-3 text-sm text-slate-600">
                    {store.description}
                  </p>

                  <div className="mt-3 grid gap-2 rounded-xl bg-[#F9FAF8] p-3 text-xs text-slate-700 sm:grid-cols-3">
                    <p>
                      <strong>Endereço:</strong> {store.address} —{" "}
                      {store.neighborhood}
                    </p>
                    <p>
                      <strong>WhatsApp:</strong> {store.whatsapp}
                    </p>
                    <p>
                      <strong>Chave Pix:</strong>{" "}
                      <code className="font-mono">{store.pixKey}</code>
                    </p>
                  </div>

                  <div className="mt-4 flex flex-col gap-2 sm:flex-row">
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => decide(store.id, "APPROVED")}
                      className="flex min-h-11 flex-1 items-center justify-center gap-2 rounded-xl bg-[#1B6B44] font-display text-sm font-extrabold text-white hover:bg-[#145335] disabled:opacity-60"
                    >
                      <CheckCircle2 className="h-4 w-4" />
                      Aprovar e Publicar
                    </button>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => decide(store.id, "REJECTED")}
                      className="flex min-h-11 items-center justify-center gap-2 rounded-xl border border-amber-300 bg-amber-50 px-4 font-display text-sm font-bold text-amber-900 hover:bg-amber-100 disabled:opacity-60"
                    >
                      <XCircle className="h-4 w-4" />
                      Recusar
                    </button>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => deleteStore(store)}
                      className="flex min-h-11 items-center justify-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-4 font-display text-sm font-bold text-rose-700 hover:bg-rose-100 disabled:opacity-60"
                    >
                      <Trash2 className="h-4 w-4" />
                      Apagar
                    </button>
                  </div>
                </article>
              );
            })
          )}
        </div>
      )}

      {/* ABA 3: PEDIDOS DE TODA A PLATAFORMA */}
      {tab === "ORDERS" && (
        <div className="divide-y divide-slate-100 overflow-hidden rounded-2xl border border-slate-200 bg-white">
          {recentOrders.length === 0 ? (
            <p className="p-8 text-center text-sm text-slate-500">
              Nenhum pedido registrado ainda.
            </p>
          ) : (
            recentOrders.map((order) => {
              const meta = ORDER_STATUS_META[order.status];
              return (
                <div
                  key={order.id}
                  className="flex flex-wrap items-center justify-between gap-3 p-4 text-xs"
                >
                  <div>
                    <p className="font-display text-sm font-extrabold text-[#1E293B]">
                      {order.code} • {order.storeName}
                    </p>
                    <p className="text-slate-500">
                      Cliente: <strong>{order.customerName}</strong> (
                      {order.customerPhone}) • {formatDateTimeBR(order.createdAt)}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <span
                      className={`rounded-full px-2.5 py-1 font-display text-[11px] font-bold ${meta.badgeClass}`}
                    >
                      {meta.label}
                    </span>
                    <span className="font-mono text-sm font-extrabold text-[#1B6B44]">
                      {formatBRL(order.totalCents)}
                    </span>
                    <Link
                      href={`/admin/lojas/${order.storeId}`}
                      className="rounded-lg border border-slate-200 px-2.5 py-1 font-bold text-slate-600 hover:bg-slate-50"
                    >
                      Gerenciar
                    </Link>
                  </div>
                </div>
              );
            })
          )}
        </div>
      )}

      {/* ABA 4: USUÁRIOS CADASTRADOS */}
      {tab === "USERS" && (
        <div className="divide-y divide-slate-100 overflow-hidden rounded-2xl border border-slate-200 bg-white">
          {users.map((u) => (
            <div
              key={u.id}
              className="flex flex-wrap items-center justify-between gap-3 p-4 text-xs"
            >
              <div>
                <div className="flex items-center gap-2">
                  <p className="font-display text-sm font-extrabold text-[#1E293B]">
                    {u.name}
                  </p>
                  <span
                    className={`rounded-full px-2 py-0.5 font-display text-[10px] font-extrabold ${
                      u.role === "ADMIN"
                        ? "bg-amber-100 text-amber-900"
                        : u.role === "MERCHANT"
                        ? "bg-emerald-100 text-[#1B6B44]"
                        : "bg-slate-100 text-slate-600"
                    }`}
                  >
                    {u.role === "ADMIN"
                      ? "Administrador"
                      : u.role === "MERCHANT"
                      ? "Lojista"
                      : "Cliente"}
                  </span>
                </div>
                <p className="text-slate-500">
                  {u.email} • {u.phone}
                  {u.neighborhood ? ` • ${u.neighborhood}` : ""}
                </p>
              </div>
              <div className="flex items-center gap-2">
                {u.storeId && (
                  <Link
                    href={`/admin/lojas/${u.storeId}`}
                    className="rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 py-1.5 font-bold text-[#1B6B44] hover:bg-emerald-100"
                  >
                    Ver loja
                  </Link>
                )}
                {u.role !== "ADMIN" && (
                  <button
                    type="button"
                    disabled={busyId === u.id}
                    onClick={() => deleteUser(u)}
                    className="inline-flex items-center gap-1 rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-1.5 font-bold text-rose-700 hover:bg-rose-100 disabled:opacity-60"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    Apagar
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* ABA 5: E-MAILS DE APROVAÇÃO */}
      {tab === "EMAILS" && (
        <div className="space-y-3">
          {emailLogs.map((log) => (
            <article
              key={log.id}
              className="rounded-2xl border border-slate-200 bg-white p-4 text-xs"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="font-display text-sm font-extrabold text-[#1E293B]">
                  {log.subject}
                </p>
                <span className="rounded-full bg-slate-100 px-2.5 py-0.5 font-mono text-[10px] font-bold text-slate-600">
                  {log.deliveryMode === "SMTP"
                    ? "Enviado via SMTP"
                    : "Prévia Local"}
                </span>
              </div>
              <p className="mt-1 text-slate-500">
                Para: <strong>{log.to}</strong> • {formatDateTimeBR(log.sentAt)}
              </p>
              <pre className="mt-3 overflow-x-auto whitespace-pre-wrap rounded-xl bg-[#F9FAF8] p-3 font-sans text-xs text-slate-700">
                {log.textBody}
              </pre>
            </article>
          ))}
        </div>
      )}

      {/* Municípios na Rede */}
      <section className="rounded-2xl border border-slate-200 bg-white p-4">
        <h2 className="mb-3 flex items-center gap-2 font-display text-sm font-extrabold text-[#1E293B]">
          <MapPin className="h-4 w-4 text-[#1B6B44]" />
          Municípios na Rede
        </h2>
        <div className="grid gap-2.5 sm:grid-cols-3">
          {cities.map((c) => (
            <div
              key={c.id}
              className="flex items-center justify-between rounded-xl border border-slate-200 bg-[#F9FAF8] p-3 text-xs"
            >
              <div>
                <p className="font-display font-extrabold text-[#1E293B]">
                  {c.name} - {c.state}
                </p>
                <p className="text-slate-500">
                  ~{c.populationEstimate.toLocaleString("pt-BR")} hab.
                </p>
              </div>
              <span
                className={`rounded-full px-2 py-0.5 font-display text-[10px] font-bold ${
                  c.isActive
                    ? "bg-emerald-100 text-[#1B6B44]"
                    : "bg-slate-200 text-slate-600"
                }`}
              >
                {c.isActive ? "Ativa" : "Expansão"}
              </span>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
