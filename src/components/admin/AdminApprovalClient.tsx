"use client";

/**
 * =============================================================================
 * src/components/admin/AdminApprovalClient.tsx — Painel de Aprovação (/admin)
 * =============================================================================
 * Área exclusiva do Administrador do PedeQuat:
 * - Revisar solicitações pendentes de comerciantes (Aprovar ou Recusar)
 * - Inspecionar os e-mails de aprovação enviados para `ADMIN_APPROVAL_EMAIL`
 *   (incluindo os links assinados HMAC-SHA256 de 1 clique!)
 * - Acompanhar todas as lojas aprovadas e cidades suportadas
 */

import React, { useState } from "react";
import Link from "next/link";
import {
  CheckCircle2,
  Clock,
  ExternalLink,
  Mail,
  MapPin,
  ShieldCheck,
  Store as StoreIcon,
  XCircle,
} from "lucide-react";
import type { City, EmailNotificationLog, Store } from "@/types/domain";
import { formatDateTimeBR, getCategoryMeta } from "@/lib/format";

type AdminStore = Store & { ownerName: string; ownerEmail: string };

export function AdminApprovalClient({
  adminEmail,
  initialStores,
  cities,
  emailLogs,
}: {
  adminEmail: string;
  initialStores: AdminStore[];
  cities: City[];
  emailLogs: EmailNotificationLog[];
}) {
  const [stores, setStores] = useState<AdminStore[]>(initialStores);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [tab, setTab] = useState<"PENDING" | "APPROVED" | "EMAILS">("PENDING");

  const pendingStores = stores.filter((s) => s.status === "PENDING");
  const approvedStores = stores.filter((s) => s.status === "APPROVED");
  const rejectedStores = stores.filter((s) => s.status === "REJECTED");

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

  return (
    <div className="space-y-6 px-4 pt-4 md:px-0 md:pt-6">
      {/* Cabeçalho do Administrador */}
      <section className="rounded-3xl bg-[#1E293B] p-6 text-white shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1 font-display text-xs font-bold text-[#F59E0B]">
              <ShieldCheck className="h-3.5 w-3.5" />
              Administração Exclusiva do PedeQuat
            </span>
            <h1 className="mt-2 font-display text-2xl font-extrabold">
              Central de Aprovação de Comércios
            </h1>
            <p className="mt-1 text-xs text-slate-300">
              E-mail autorizado para recebimento de aprovações:{" "}
              <code className="rounded bg-white/10 px-2 py-0.5 font-mono text-emerald-300">
                {adminEmail}
              </code>
            </p>
          </div>
        </div>

        <div className="mt-5 grid grid-cols-3 gap-3 text-center">
          <div className="rounded-2xl bg-white/10 p-3">
            <p className="font-display text-2xl font-extrabold text-[#F59E0B]">
              {pendingStores.length}
            </p>
            <p className="text-[11px] text-slate-300">Aguardando Aceite</p>
          </div>
          <div className="rounded-2xl bg-white/10 p-3">
            <p className="font-display text-2xl font-extrabold text-emerald-400">
              {approvedStores.length}
            </p>
            <p className="text-[11px] text-slate-300">Lojas Ativas</p>
          </div>
          <div className="rounded-2xl bg-white/10 p-3">
            <p className="font-display text-2xl font-extrabold text-white">
              {cities.filter((c) => c.isActive).length}/{cities.length}
            </p>
            <p className="text-[11px] text-slate-300">Cidades Ativas</p>
          </div>
        </div>
      </section>

      {/* Abas */}
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => setTab("PENDING")}
          className={`min-h-10 rounded-full px-4 font-display text-xs font-extrabold ${
            tab === "PENDING"
              ? "bg-[#1B6B44] text-white"
              : "border border-slate-200 bg-white text-slate-700"
          }`}
        >
          Solicitações Pendentes ({pendingStores.length})
        </button>
        <button
          type="button"
          onClick={() => setTab("APPROVED")}
          className={`min-h-10 rounded-full px-4 font-display text-xs font-extrabold ${
            tab === "APPROVED"
              ? "bg-[#1B6B44] text-white"
              : "border border-slate-200 bg-white text-slate-700"
          }`}
        >
          Lojas Aprovadas &amp; Recusadas ({approvedStores.length + rejectedStores.length})
        </button>
        <button
          type="button"
          onClick={() => setTab("EMAILS")}
          className={`inline-flex min-h-10 items-center gap-1.5 rounded-full px-4 font-display text-xs font-extrabold ${
            tab === "EMAILS"
              ? "bg-[#1B6B44] text-white"
              : "border border-slate-200 bg-white text-slate-700"
          }`}
        >
          <Mail className="h-3.5 w-3.5" />
          E-mails de Aprovação ({emailLogs.length})
        </button>
      </div>

      {/* Aba 1: Pendentes */}
      {tab === "PENDING" && (
        <div className="space-y-4">
          {pendingStores.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center">
              <CheckCircle2 className="mx-auto h-10 w-10 text-[#1B6B44]" />
              <p className="mt-2 font-display text-base font-extrabold text-[#1E293B]">
                Tudo em dia!
              </p>
              <p className="text-xs text-slate-500">
                Não há novas solicitações pendentes de comerciantes no momento.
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
                        Aguardando seu aceite • {cat.shortLabel}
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
                      className="flex min-h-12 flex-1 items-center justify-center gap-2 rounded-xl bg-[#1B6B44] font-display text-sm font-extrabold text-white hover:bg-[#145335] disabled:opacity-60"
                    >
                      <CheckCircle2 className="h-4 w-4" />
                      Aprovar e Publicar Loja
                    </button>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => decide(store.id, "REJECTED")}
                      className="flex min-h-12 items-center justify-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-5 font-display text-sm font-bold text-rose-700 hover:bg-rose-100 disabled:opacity-60"
                    >
                      <XCircle className="h-4 w-4" />
                      Recusar
                    </button>
                  </div>
                </article>
              );
            })
          )}
        </div>
      )}

      {/* Aba 2: Aprovadas e Recusadas */}
      {tab === "APPROVED" && (
        <div className="divide-y divide-slate-100 overflow-hidden rounded-2xl border border-slate-200 bg-white">
          {[...approvedStores, ...rejectedStores].map((store) => (
            <div
              key={store.id}
              className="flex flex-wrap items-center justify-between gap-3 p-4"
            >
              <div className="flex items-center gap-3">
                <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-50 text-[#1B6B44]">
                  <StoreIcon className="h-5 w-5" />
                </span>
                <div>
                  <p className="font-display text-sm font-extrabold text-[#1E293B]">
                    {store.name}
                  </p>
                  <p className="text-xs text-slate-500">
                    {store.ownerName} • {store.neighborhood} • {store.whatsapp}
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <span
                  className={`rounded-full px-2.5 py-1 font-display text-[11px] font-bold ${
                    store.status === "APPROVED"
                      ? "bg-emerald-100 text-[#1B6B44]"
                      : "bg-rose-100 text-rose-700"
                  }`}
                >
                  {store.status === "APPROVED" ? "Aprovada" : "Recusada"}
                </span>
                {store.status === "APPROVED" ? (
                  <Link
                    href={`/loja/${store.slug}`}
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-bold text-slate-700 hover:bg-slate-50"
                  >
                    Abrir
                    <ExternalLink className="h-3 w-3" />
                  </Link>
                ) : (
                  <button
                    type="button"
                    onClick={() => decide(store.id, "APPROVED")}
                    className="rounded-lg bg-[#1B6B44] px-3 py-1.5 text-xs font-bold text-white"
                  >
                    Reaprovar
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Aba 3: Prévia dos E-mails enviados para ADMIN_APPROVAL_EMAIL */}
      {tab === "EMAILS" && (
        <div className="space-y-3">
          <div className="rounded-2xl border border-emerald-200 bg-emerald-50/70 p-4 text-xs text-emerald-900">
            <strong>Como funciona com a Hostinger:</strong> Assim que você
            preencher as credenciais <code>SMTP_*</code> do domínio{" "}
            <code>pedequat.com.br</code> no painel da Hostinger, estes e-mails
            chegam automaticamente na sua caixa <code>{adminEmail}</code> com os
            botões de aprovação em 1 clique. Enquanto estamos em modo local,
            cada disparo fica registrado aqui para você testar!
          </div>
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
                    : "Prévia Local (Dev)"}
                </span>
              </div>
              <p className="mt-1 text-slate-500">
                Para: <strong>{log.to}</strong> • {formatDateTimeBR(log.sentAt)}
              </p>
              <pre className="mt-3 overflow-x-auto whitespace-pre-wrap rounded-xl bg-[#F9FAF8] p-3 font-sans text-xs text-slate-700">
                {log.textBody}
              </pre>
              {log.approveUrl && (
                <div className="mt-3 flex flex-wrap gap-2">
                  <a
                    href={log.approveUrl}
                    className="inline-flex items-center gap-1 rounded-xl bg-[#1B6B44] px-3.5 py-2 font-display text-xs font-bold text-white"
                  >
                    Testar link assinado de Aprovação
                  </a>
                  {log.rejectUrl && (
                    <a
                      href={log.rejectUrl}
                      className="inline-flex items-center gap-1 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2 font-display text-xs font-bold text-rose-700"
                    >
                      Testar link assinado de Recusa
                    </a>
                  )}
                </div>
              )}
            </article>
          ))}
        </div>
      )}

      {/* Municípios cadastrados */}
      <section className="rounded-2xl border border-slate-200 bg-white p-4">
        <h2 className="mb-3 flex items-center gap-2 font-display text-sm font-extrabold text-[#1E293B]">
          <MapPin className="h-4 w-4 text-[#1B6B44]" />
          Municípios de Pequeno Porte na Rede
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
