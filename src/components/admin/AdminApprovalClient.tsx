"use client";

/**
 * =============================================================================
 * src/components/admin/AdminApprovalClient.tsx — Painel Administrativo (/admin)
 * =============================================================================
 * Interface limpa e direta para o administrador principal gerenciar:
 * - Lojas cadastradas: abrir gestão completa, ativar, desativar (pausar sem
 *   apagar dados) ou excluir permanentemente do MySQL.
 * - Fila de solicitações pendentes de novos comércios.
 * - Visão consolidada de pedidos, usuários e logs de e-mails enviados.
 */

import React, { useState } from "react";
import Link from "next/link";
import {
  CheckCircle2,
  ExternalLink,
  Eye,
  EyeOff,
  Loader2,
  MapPin,
  PauseCircle,
  PlayCircle,
  Search,
  Settings2,
  Sparkles,
  Trash2,
  XCircle,
} from "lucide-react";
import type {
  City,
  EmailNotificationLog,
  Order,
  PublicUser,
  Store,
  StoreCategorySlug,
} from "@/types/domain";
import {
  ORDER_STATUS_META,
  STORE_CATEGORIES,
  formatBRL,
  formatDateTimeBR,
  getCategoryMeta,
  getStoreLogoUrl,
} from "@/lib/format";
import { CategoryIcon } from "@/components/ui/CategoryIcon";

type AdminStore = Store & { ownerName: string; ownerEmail: string };

const STATUS_STYLE: Record<
  Store["status"],
  { dot: string; label: string; text: string }
> = {
  APPROVED: { dot: "bg-emerald-600", label: "Ativa", text: "text-emerald-800" },
  PENDING: { dot: "bg-amber-500", label: "Pendente", text: "text-amber-800" },
  DISABLED: { dot: "bg-slate-400", label: "Desativada", text: "text-slate-600" },
  REJECTED: { dot: "bg-rose-500", label: "Recusada", text: "text-rose-700" },
};

export function AdminApprovalClient({
  adminEmail,
  initialStores,
  cities,
  emailLogs,
  initialUsers,
  recentOrders,
  initialVisibleCategories,
  storageMode,
}: {
  adminEmail: string;
  initialStores: AdminStore[];
  cities: City[];
  emailLogs: EmailNotificationLog[];
  initialUsers: PublicUser[];
  recentOrders: Order[];
  initialVisibleCategories: StoreCategorySlug[];
  storageMode: "mysql" | "local";
}) {
  const [stores, setStores] = useState<AdminStore[]>(initialStores);
  const [users, setUsers] = useState<PublicUser[]>(initialUsers);
  const [visibleCategories, setVisibleCategories] = useState<
    StoreCategorySlug[]
  >(initialVisibleCategories);
  const [savingCategories, setSavingCategories] = useState(false);
  const [categoriesNotice, setCategoriesNotice] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [storeSearch, setStoreSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<
    "ALL" | "APPROVED" | "DISABLED" | "PENDING"
  >("ALL");
  const [tab, setTab] = useState<
    "STORES" | "PENDING" | "CATEGORIES" | "ORDERS" | "USERS" | "EMAILS"
  >("STORES");

  const pendingStores = stores.filter((s) => s.status === "PENDING");
  const approvedStores = stores.filter((s) => s.status === "APPROVED");
  const disabledStores = stores.filter((s) => s.status === "DISABLED");
  const totalRevenueCents = recentOrders
    .filter((o) => o.status !== "CANCELLED")
    .reduce((sum, o) => sum + o.totalCents, 0);

  const filteredStores = stores.filter((s) => {
    if (statusFilter !== "ALL" && s.status !== statusFilter) return false;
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

  const changeStoreStatus = async (
    storeId: string,
    status: "APPROVED" | "REJECTED" | "DISABLED"
  ) => {
    let rejectionReason: string | undefined;
    if (status === "REJECTED") {
      const reason = window.prompt(
        "Motivo da recusa (opcional — será exibido ao solicitante):"
      );
      if (reason === null) return;
      rejectionReason = reason;
    } else if (status === "DISABLED") {
      const reason = window.prompt(
        "Deseja registrar um motivo para desativar esta loja? (opcional)"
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
      `Excluir permanentemente "${store.name}"?\n\nTodos os produtos, categorias, cupons, entregadores e pedidos desta loja serão removidos do banco de dados. Se quiser apenas tirar do ar temporariamente, use "Desativar".`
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
        window.alert(data?.error ?? "Não foi possível excluir a loja.");
      }
    } finally {
      setBusyId(null);
    }
  };

  const deleteUser = async (u: PublicUser) => {
    const ok = window.confirm(
      `Remover a conta de "${u.name}" (${u.email}) do banco de dados?`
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

  const persistVisibleCategories = async (next: StoreCategorySlug[]) => {
    setSavingCategories(true);
    setCategoriesNotice(null);
    const previous = visibleCategories;
    setVisibleCategories(next);
    try {
      const res = await fetch("/api/admin/categories", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ visibleCategories: next }),
      });
      if (res.ok) {
        const data = await res.json();
        setVisibleCategories(data.visibleCategories);
        setCategoriesNotice(
          "Categorias da tela inicial atualizadas com sucesso!"
        );
        setTimeout(() => setCategoriesNotice(null), 3500);
      } else {
        setVisibleCategories(previous);
        window.alert("Não foi possível atualizar as categorias visíveis.");
      }
    } catch {
      setVisibleCategories(previous);
      window.alert("Erro de conexão ao salvar categorias.");
    } finally {
      setSavingCategories(false);
    }
  };

  const toggleHomeCategory = (slug: StoreCategorySlug) => {
    const exists = visibleCategories.includes(slug);
    const next = exists
      ? visibleCategories.filter((c) => c !== slug)
      : STORE_CATEGORIES.map((c) => c.slug).filter(
          (c) => c === slug || visibleCategories.includes(c)
        );
    persistVisibleCategories(next);
  };

  const enableOnlyPopulatedCategories = () => {
    const populated = new Set(approvedStores.map((s) => s.category));
    const next = STORE_CATEGORIES.map((c) => c.slug).filter((slug) =>
      populated.has(slug)
    );
    persistVisibleCategories(next);
  };

  return (
    <div className="mx-auto max-w-5xl space-y-6 px-4 pt-5 md:px-0 md:pt-8">
      {/* Cabeçalho editorial limpo */}
      <header className="flex flex-col justify-between gap-4 border-b border-slate-200 pb-5 sm:flex-row sm:items-end">
        <div>
          <p className="text-xs font-semibold text-slate-500">
            Administração • Quatipuru, PA
          </p>
          <h1 className="mt-0.5 font-display text-2xl font-extrabold tracking-tight text-slate-900">
            Visão Geral do PedeQuat
          </h1>
          <p className="mt-1 text-xs text-slate-500">
            Conta master conectada:{" "}
            <span className="font-mono font-semibold text-slate-700">
              {adminEmail}
            </span>
          </p>
        </div>

        <div className="flex items-center gap-2 text-xs text-slate-500">
          <span className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 font-semibold text-slate-700">
            <span
              className={`h-2 w-2 rounded-full ${
                storageMode === "mysql" ? "bg-emerald-600" : "bg-amber-500"
              }`}
            />
            {storageMode === "mysql"
              ? "MySQL conectado"
              : "Modo local (.local-data)"}
          </span>
        </div>
      </header>

      {/* Indicadores enxutos em linha (visual SaaS limpo) */}
      <section className="grid grid-cols-2 divide-y divide-slate-100 overflow-hidden rounded-2xl border border-slate-200 bg-white sm:grid-cols-4 sm:divide-x sm:divide-y-0">
        <div className="p-4">
          <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">
            Lojas ativas
          </p>
          <p className="mt-1 font-display text-2xl font-extrabold text-slate-900">
            {approvedStores.length}
            <span className="ml-1 text-sm font-semibold text-slate-400">
              / {stores.length}
            </span>
          </p>
          <p className="mt-0.5 text-[11px] text-slate-500">
            {disabledStores.length} desativada(s)
          </p>
        </div>

        <div className="p-4">
          <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">
            Aguardando aprovação
          </p>
          <p className="mt-1 font-display text-2xl font-extrabold text-slate-900">
            {pendingStores.length}
          </p>
          <p className="mt-0.5 text-[11px] text-slate-500">
            {pendingStores.length > 0 ? "Requer atenção" : "Fila zerada"}
          </p>
        </div>

        <div className="p-4">
          <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">
            Volume de pedidos
          </p>
          <p className="mt-1 font-display text-2xl font-extrabold text-slate-900">
            {formatBRL(totalRevenueCents)}
          </p>
          <p className="mt-0.5 text-[11px] text-slate-500">
            {recentOrders.length} pedido(s) registrados
          </p>
        </div>

        <div className="p-4">
          <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">
            Usuários na base
          </p>
          <p className="mt-1 font-display text-2xl font-extrabold text-slate-900">
            {users.length}
          </p>
          <p className="mt-0.5 text-[11px] text-slate-500">
            Clientes, lojistas e admin
          </p>
        </div>
      </section>

      {/* Navegação por abas com borda inferior limpa */}
      <nav className="no-scrollbar flex gap-6 overflow-x-auto border-b border-slate-200">
        {[
          { id: "STORES" as const, label: "Lojas", count: stores.length },
          {
            id: "PENDING" as const,
            label: "Aprovações",
            count: pendingStores.length,
          },
          {
            id: "CATEGORIES" as const,
            label: "Categorias",
            count: visibleCategories.length,
          },
          { id: "ORDERS" as const, label: "Pedidos", count: recentOrders.length },
          { id: "USERS" as const, label: "Usuários", count: users.length },
          { id: "EMAILS" as const, label: "E-mails", count: emailLogs.length },
        ].map((item) => {
          const active = tab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id)}
              className={`relative shrink-0 pb-3 text-sm font-bold transition ${
                active
                  ? "text-slate-900"
                  : "text-slate-500 hover:text-slate-800"
              }`}
            >
              <span>{item.label}</span>
              <span
                className={`ml-1.5 rounded-md px-1.5 py-0.5 font-mono text-[11px] ${
                  active
                    ? "bg-slate-900 text-white"
                    : "bg-slate-100 text-slate-500"
                }`}
              >
                {item.count}
              </span>
              {active && (
                <span className="absolute bottom-0 left-0 right-0 h-0.5 rounded-full bg-[#1B6B44]" />
              )}
            </button>
          );
        })}
      </nav>

      {/* ABA 1: TODAS AS LOJAS */}
      {tab === "STORES" && (
        <div className="space-y-4">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="search"
                value={storeSearch}
                onChange={(e) => setStoreSearch(e.target.value)}
                placeholder="Buscar loja por nome, responsável ou bairro..."
                className="h-10 w-full rounded-xl border border-slate-200 bg-white pl-10 pr-4 text-sm text-slate-800 outline-none focus:border-slate-400"
              />
            </div>

            <div className="flex gap-1.5">
              {[
                { id: "ALL" as const, label: "Todas" },
                { id: "APPROVED" as const, label: "Ativas" },
                { id: "DISABLED" as const, label: "Desativadas" },
                { id: "PENDING" as const, label: "Pendentes" },
              ].map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setStatusFilter(f.id)}
                  className={`h-10 rounded-xl px-3 text-xs font-bold transition ${
                    statusFilter === f.id
                      ? "bg-slate-900 text-white"
                      : "border border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>
          </div>

          <div className="divide-y divide-slate-100 overflow-hidden rounded-2xl border border-slate-200 bg-white">
            {filteredStores.length === 0 ? (
              <p className="p-8 text-center text-sm text-slate-500">
                Nenhuma loja encontrada com esse filtro.
              </p>
            ) : (
              filteredStores.map((store) => {
                const cat = getCategoryMeta(store.category);
                const st = STATUS_STYLE[store.status];
                const busy = busyId === store.id;
                return (
                  <div
                    key={store.id}
                    className="flex flex-col justify-between gap-3 p-4 transition hover:bg-slate-50/70 sm:flex-row sm:items-center"
                  >
                    <div className="flex min-w-0 items-center gap-3.5">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={getStoreLogoUrl(store)}
                        alt={store.name}
                        className={`h-11 w-11 shrink-0 rounded-xl border border-slate-200 bg-white object-cover ${
                          store.status === "DISABLED" ? "opacity-50 grayscale" : ""
                        }`}
                      />
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <h2 className="truncate font-display text-sm font-extrabold text-slate-900">
                            {store.name}
                          </h2>
                          <span
                            className={`inline-flex items-center gap-1.5 text-xs font-semibold ${st.text}`}
                          >
                            <span className={`h-1.5 w-1.5 rounded-full ${st.dot}`} />
                            {st.label}
                          </span>
                          <span className="text-xs text-slate-400">
                            • {cat.shortLabel}
                          </span>
                        </div>
                        <p className="mt-0.5 truncate text-xs text-slate-500">
                          {store.ownerName} ({store.ownerEmail}) •{" "}
                          {store.neighborhood}
                        </p>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5 sm:shrink-0">
                      <Link
                        href={`/admin/lojas/${store.id}`}
                        className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#1B6B44] px-3 text-xs font-bold text-white transition hover:bg-[#145335]"
                      >
                        <Settings2 className="h-3.5 w-3.5" />
                        Gerenciar
                      </Link>

                      {store.status === "APPROVED" ? (
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => changeStoreStatus(store.id, "DISABLED")}
                          className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-xs font-bold text-slate-700 transition hover:bg-slate-100 disabled:opacity-50"
                        >
                          <PauseCircle className="h-3.5 w-3.5 text-slate-500" />
                          Desativar
                        </button>
                      ) : (
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => changeStoreStatus(store.id, "APPROVED")}
                          className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-emerald-200 bg-emerald-50 px-3 text-xs font-bold text-[#1B6B44] transition hover:bg-emerald-100 disabled:opacity-50"
                        >
                          <PlayCircle className="h-3.5 w-3.5" />
                          Ativar
                        </button>
                      )}

                      {store.status === "APPROVED" && (
                        <Link
                          href={`/loja/${store.slug}`}
                          target="_blank"
                          title="Abrir página da loja"
                          className="flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-500 hover:bg-slate-100 hover:text-slate-900"
                        >
                          <ExternalLink className="h-3.5 w-3.5" />
                        </Link>
                      )}

                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => deleteStore(store)}
                        title="Excluir loja permanentemente"
                        className="flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-400 transition hover:border-rose-200 hover:bg-rose-50 hover:text-rose-600 disabled:opacity-50"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      )}

      {/* ABA 2: FILA DE APROVAÇÕES */}
      {tab === "PENDING" && (
        <div className="space-y-3">
          {pendingStores.length === 0 ? (
            <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center">
              <CheckCircle2 className="mx-auto h-8 w-8 text-[#1B6B44]" />
              <p className="mt-2 font-display text-sm font-extrabold text-slate-900">
                Nenhuma solicitação pendente
              </p>
              <p className="mt-0.5 text-xs text-slate-500">
                Novos pedidos de entrada de comércios aparecerão aqui.
              </p>
            </div>
          ) : (
            pendingStores.map((store) => {
              const cat = getCategoryMeta(store.category);
              const busy = busyId === store.id;
              return (
                <article
                  key={store.id}
                  className="rounded-2xl border border-slate-200 bg-white p-5"
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <p className="text-xs font-semibold text-amber-700">
                        Aguardando aprovação • {cat.shortLabel}
                      </p>
                      <h2 className="mt-1 font-display text-lg font-extrabold text-slate-900">
                        {store.name}
                      </h2>
                      <p className="text-xs text-slate-500">
                        Solicitado em {formatDateTimeBR(store.createdAt)} por{" "}
                        {store.ownerName} ({store.ownerEmail})
                      </p>
                    </div>
                  </div>

                  <p className="mt-3 text-sm text-slate-600">
                    {store.description}
                  </p>

                  <div className="mt-3 grid gap-2 rounded-xl border border-slate-100 bg-slate-50 p-3 text-xs text-slate-700 sm:grid-cols-3">
                    <p>
                      <strong>Endereço:</strong> {store.address} —{" "}
                      {store.neighborhood}
                    </p>
                    <p>
                      <strong>WhatsApp:</strong> {store.whatsapp}
                    </p>
                    <p>
                      <strong>Pix:</strong>{" "}
                      <code className="font-mono">{store.pixKey}</code>
                    </p>
                  </div>

                  <div className="mt-4 flex flex-wrap gap-2">
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => changeStoreStatus(store.id, "APPROVED")}
                      className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-[#1B6B44] px-4 text-xs font-bold text-white hover:bg-[#145335] disabled:opacity-50"
                    >
                      <CheckCircle2 className="h-4 w-4" />
                      Aprovar loja
                    </button>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => changeStoreStatus(store.id, "REJECTED")}
                      className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-4 text-xs font-bold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
                    >
                      <XCircle className="h-4 w-4" />
                      Recusar
                    </button>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => deleteStore(store)}
                      className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-rose-200 bg-white px-4 text-xs font-bold text-rose-700 hover:bg-rose-50 disabled:opacity-50"
                    >
                      <Trash2 className="h-4 w-4" />
                      Excluir
                    </button>
                  </div>
                </article>
              );
            })
          )}
        </div>
      )}

      {/* ABA 3: CONTROLE DE CATEGORIAS DA TELA INICIAL */}
      {tab === "CATEGORIES" && (
        <div className="space-y-4">
          <div className="flex flex-col justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 sm:flex-row sm:items-center">
            <div>
              <h2 className="font-display text-base font-extrabold text-slate-900">
                Categorias visíveis na Tela Inicial e na Busca
              </h2>
              <p className="mt-0.5 text-xs text-slate-500">
                Ative apenas as categorias que já possuem lojas ativas na cidade
                (ex.: deixe só Mercados enquanto novas lojas entram). Novos
                lojistas continuam podendo escolher qualquer segmento no
                cadastro.
              </p>
            </div>
            <div className="flex shrink-0 flex-wrap gap-2">
              <button
                type="button"
                disabled={savingCategories}
                onClick={enableOnlyPopulatedCategories}
                className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-emerald-200 bg-emerald-50 px-3 text-xs font-bold text-[#1B6B44] hover:bg-emerald-100 disabled:opacity-50"
              >
                <Sparkles className="h-3.5 w-3.5" />
                Só com lojas ativas
              </button>
              <button
                type="button"
                disabled={savingCategories}
                onClick={() =>
                  persistVisibleCategories(STORE_CATEGORIES.map((c) => c.slug))
                }
                className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 text-xs font-bold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
              >
                Ativar todas
              </button>
            </div>
          </div>

          {categoriesNotice && (
            <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs font-bold text-[#1B6B44]">
              <CheckCircle2 className="h-4 w-4 shrink-0" />
              {categoriesNotice}
            </div>
          )}

          <div className="grid gap-3 sm:grid-cols-2">
            {STORE_CATEGORIES.map((cat) => {
              const isVisible = visibleCategories.includes(cat.slug);
              const activeStoresInCat = approvedStores.filter(
                (s) => s.category === cat.slug
              ).length;

              return (
                <div
                  key={cat.slug}
                  className={`flex items-center justify-between gap-3 rounded-2xl border p-4 transition ${
                    isVisible
                      ? "border-emerald-200 bg-white shadow-2xs"
                      : "border-slate-200/80 bg-slate-50/70 opacity-80"
                  }`}
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <span
                      className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ${
                        isVisible
                          ? `${cat.accentBg} ${cat.accentText}`
                          : "bg-slate-200/70 text-slate-400"
                      }`}
                    >
                      <CategoryIcon iconKey={cat.iconKey} className="h-5 w-5" />
                    </span>
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <p className="truncate font-display text-sm font-extrabold text-slate-900">
                          {cat.label}
                        </p>
                        <span
                          className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                            activeStoresInCat > 0
                              ? "bg-emerald-50 text-[#1B6B44]"
                              : "bg-slate-100 text-slate-500"
                          }`}
                        >
                          {activeStoresInCat}{" "}
                          {activeStoresInCat === 1
                            ? "loja ativa"
                            : "lojas ativas"}
                        </span>
                      </div>
                      <p className="mt-0.5 line-clamp-1 text-xs text-slate-500">
                        {cat.description}
                      </p>
                    </div>
                  </div>

                  <button
                    type="button"
                    disabled={savingCategories}
                    onClick={() => toggleHomeCategory(cat.slug)}
                    className={`inline-flex h-9 shrink-0 items-center gap-1.5 rounded-xl px-3 text-xs font-bold transition disabled:opacity-50 ${
                      isVisible
                        ? "bg-[#1B6B44] text-white hover:bg-[#145335]"
                        : "border border-slate-200 bg-white text-slate-600 hover:bg-slate-100"
                    }`}
                  >
                    {savingCategories ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : isVisible ? (
                      <Eye className="h-3.5 w-3.5" />
                    ) : (
                      <EyeOff className="h-3.5 w-3.5" />
                    )}
                    {isVisible ? "Ativa" : "Oculta"}
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* ABA 4: PEDIDOS */}
      {tab === "ORDERS" && (
        <div className="divide-y divide-slate-100 overflow-hidden rounded-2xl border border-slate-200 bg-white">
          {recentOrders.length === 0 ? (
            <p className="p-8 text-center text-sm text-slate-500">
              Nenhum pedido registrado.
            </p>
          ) : (
            recentOrders.map((order) => {
              const meta = ORDER_STATUS_META[order.status];
              return (
                <div
                  key={order.id}
                  className="flex flex-wrap items-center justify-between gap-3 p-4 text-xs hover:bg-slate-50/60"
                >
                  <div>
                    <p className="font-display text-sm font-bold text-slate-900">
                      {order.code} • {order.storeName}
                    </p>
                    <p className="text-slate-500">
                      {order.customerName} ({order.customerPhone}) •{" "}
                      {formatDateTimeBR(order.createdAt)}
                    </p>
                  </div>
                  <div className="flex items-center gap-3">
                    <span
                      className={`rounded-md px-2 py-1 text-[11px] font-bold ${meta.badgeClass}`}
                    >
                      {meta.label}
                    </span>
                    <span className="font-mono text-sm font-bold text-slate-900">
                      {formatBRL(order.totalCents)}
                    </span>
                    <Link
                      href={`/admin/lojas/${order.storeId}`}
                      className="rounded-lg border border-slate-200 px-2.5 py-1.5 font-bold text-slate-600 hover:bg-slate-100"
                    >
                      Abrir loja
                    </Link>
                  </div>
                </div>
              );
            })
          )}
        </div>
      )}

      {/* ABA 4: USUÁRIOS */}
      {tab === "USERS" && (
        <div className="divide-y divide-slate-100 overflow-hidden rounded-2xl border border-slate-200 bg-white">
          {users.map((u) => (
            <div
              key={u.id}
              className="flex flex-wrap items-center justify-between gap-3 p-4 text-xs hover:bg-slate-50/60"
            >
              <div className="flex items-center gap-3">
                {u.avatarUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={u.avatarUrl}
                    alt={u.name}
                    className="h-9 w-9 rounded-full border border-slate-200 object-cover"
                  />
                ) : (
                  <span className="flex h-9 w-9 items-center justify-center rounded-full bg-slate-100 font-display text-xs font-bold text-slate-600">
                    {u.name.slice(0, 2).toUpperCase()}
                  </span>
                )}
                <div>
                  <div className="flex items-center gap-2">
                    <p className="font-display text-sm font-bold text-slate-900">
                      {u.name}
                    </p>
                    <span className="rounded-md bg-slate-100 px-2 py-0.5 text-[10px] font-bold text-slate-600">
                      {u.role === "ADMIN"
                        ? "Admin"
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
              </div>
              <div className="flex items-center gap-2">
                {u.storeId && (
                  <Link
                    href={`/admin/lojas/${u.storeId}`}
                    className="rounded-lg border border-slate-200 px-2.5 py-1.5 font-bold text-slate-700 hover:bg-slate-100"
                  >
                    Ver loja
                  </Link>
                )}
                {u.role !== "ADMIN" && (
                  <button
                    type="button"
                    disabled={busyId === u.id}
                    onClick={() => deleteUser(u)}
                    title="Remover usuário"
                    className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 text-slate-400 hover:border-rose-200 hover:bg-rose-50 hover:text-rose-600 disabled:opacity-50"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* ABA 5: LOGS DE E-MAIL */}
      {tab === "EMAILS" && (
        <div className="space-y-3">
          {emailLogs.map((log) => (
            <article
              key={log.id}
              className="rounded-2xl border border-slate-200 bg-white p-4 text-xs"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="font-display text-sm font-bold text-slate-900">
                  {log.subject}
                </p>
                <span className="rounded-md bg-slate-100 px-2 py-0.5 font-mono text-[10px] font-semibold text-slate-600">
                  {log.deliveryMode === "SMTP" ? "SMTP" : "Prévia local"}
                </span>
              </div>
              <p className="mt-1 text-slate-500">
                Para: {log.to} • {formatDateTimeBR(log.sentAt)}
              </p>
              <pre className="mt-3 overflow-x-auto whitespace-pre-wrap rounded-xl bg-slate-50 p-3 font-sans text-xs text-slate-700">
                {log.textBody}
              </pre>
            </article>
          ))}
        </div>
      )}

      {/* Municípios ativos */}
      <section className="rounded-2xl border border-slate-200 bg-white p-4">
        <h2 className="mb-3 flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-slate-500">
          <MapPin className="h-3.5 w-3.5 text-[#1B6B44]" />
          Municípios configurados
        </h2>
        <div className="grid gap-2.5 sm:grid-cols-3">
          {cities.map((c) => (
            <div
              key={c.id}
              className="flex items-center justify-between rounded-xl border border-slate-100 bg-slate-50/70 px-3 py-2.5 text-xs"
            >
              <div>
                <p className="font-bold text-slate-900">
                  {c.name} - {c.state}
                </p>
                <p className="text-[11px] text-slate-500">
                  ~{c.populationEstimate.toLocaleString("pt-BR")} hab.
                </p>
              </div>
              <span
                className={`text-[11px] font-bold ${
                  c.isActive ? "text-[#1B6B44]" : "text-slate-400"
                }`}
              >
                {c.isActive ? "Ativa" : "Em breve"}
              </span>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
