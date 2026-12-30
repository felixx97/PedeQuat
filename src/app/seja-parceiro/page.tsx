"use client";

/**
 * =============================================================================
 * src/app/seja-parceiro/page.tsx — Solicitação de Cadastro de Comerciante
 * =============================================================================
 * Qualquer comerciante da cidade (mercadinho, padaria, farmácia, lanchonete,
 * material de construção, produtor rural) pode solicitar entrada aqui.
 *
 * REGRA DE GOVERNANÇA:
 * - O comércio NÃO entra no ar imediatamente!
 * - A loja nasce com status `PENDING` e dispara um aviso de aprovação para o
 *   e-mail do administrador configurado no servidor (`ADMIN_APPROVAL_EMAIL`).
 * - Somente após o aceite do administrador a loja aparece na vitrine pública
 *   e o comerciante ganha acesso ao painel `/lojista`.
 */

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  CheckCircle2,
  Eye,
  EyeOff,
  Loader2,
  ShieldCheck,
  Store,
} from "lucide-react";
import { AppShell } from "@/components/layout/AppShell";
import { useAuth } from "@/context/AuthContext";
import {
  STORE_CATEGORIES,
  formatCurrencyMask,
  formatOpeningHoursRange,
  getDefaultLayoutModeForCategory,
  parseCurrencyMaskToCents,
} from "@/lib/format";
import type { StoreCategorySlug, StorefrontLayoutMode } from "@/types/domain";

export default function BecomePartnerPage() {
  const router = useRouter();
  const { refreshUser } = useAuth();

  const [form, setForm] = useState({
    ownerName: "",
    ownerEmail: "",
    ownerPhone: "",
    password: "",
    storeName: "",
    category: "mercados" as StoreCategorySlug,
    layoutMode: "MARKET" as StorefrontLayoutMode,
    description: "",
    address: "",
    neighborhood: "",
    whatsapp: "",
    pixKey: "",
    openTime: "07:00",
    closeTime: "19:00",
    is24h: false,
    acceptsDelivery: true,
    acceptsPickup: true,
    deliveryFeeReais: "0,00",
  });

  const [showPassword, setShowPassword] = useState(false);
  const [acceptedTerms, setAcceptedTerms] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    if (!acceptedTerms) {
      setErrorMsg(
        "Aceite os termos de adesão e aprovação do PedeQuat antes de enviar a solicitação."
      );
      return;
    }
    setSubmitting(true);

    try {
      const deliveryFeeCents = parseCurrencyMaskToCents(form.deliveryFeeReais);

      const res = await fetch("/api/merchant-applications", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ownerName: form.ownerName,
          ownerEmail: form.ownerEmail,
          ownerPhone: form.ownerPhone,
          password: form.password,
          storeName: form.storeName,
          category: form.category,
          layoutMode: form.layoutMode,
          description: form.description,
          address: form.address,
          neighborhood: form.neighborhood,
          whatsapp: form.whatsapp || form.ownerPhone,
          pixKey: form.pixKey,
          openingHours: formatOpeningHoursRange(
            form.openTime,
            form.closeTime,
            form.is24h
          ),
          acceptsDelivery: form.acceptsDelivery,
          acceptsPickup: form.acceptsPickup,
          deliveryFeeCents,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error ?? "Não foi possível enviar sua solicitação.");
        return;
      }

      await refreshUser();
      router.push("/lojista/aguardando-aprovacao");
      router.refresh();
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AppShell hideFloatingCart>
      <div className="mx-auto max-w-2xl space-y-6 px-4 py-6 md:px-0">
        {/* Banner explicativo */}
        <section className="rounded-3xl bg-gradient-to-br from-[#1B6B44] to-[#145335] p-6 text-white shadow-sm">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 font-display text-xs font-bold">
            <Store className="h-3.5 w-3.5 text-[#F59E0B]" />
            PedeQuat para Comerciantes • Quatipuru - PA
          </span>
          <h1 className="mt-3 font-display text-2xl font-extrabold">
            Cadastre seu comércio e saia da correria no WhatsApp
          </h1>
          <p className="mt-2 text-sm text-emerald-100">
            Mercadinhos, padarias, farmácias, lanchonetes, açougues, materiais
            de construção e produtores locais. Sem taxas abusivas por pedido.
          </p>
          <div className="mt-4 flex flex-wrap gap-3 text-xs font-semibold text-emerald-50">
            <span className="inline-flex items-center gap-1">
              <CheckCircle2 className="h-4 w-4 text-[#F59E0B]" />
              Catálogo organizado com fotos e preços
            </span>
            <span className="inline-flex items-center gap-1">
              <CheckCircle2 className="h-4 w-4 text-[#F59E0B]" />
              Checklist de separação no balcão
            </span>
            <span className="inline-flex items-center gap-1">
              <ShieldCheck className="h-4 w-4 text-[#F59E0B]" />
              Entrada validada pela coordenação
            </span>
          </div>
        </section>

        {/* Aviso claro sobre o processo de aceite */}
        <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4 text-xs text-amber-900">
          <strong>Importante sobre a aprovação:</strong> Para garantir a
          segurança dos moradores, todo cadastro de comerciante passa pela
          análise da administração do PedeQuat. Ao enviar este formulário, um
          aviso de aprovação é encaminhado imediatamente para validação.
        </div>

        <form onSubmit={handleSubmit} className="space-y-5">
          {/* Dados do Responsável */}
          <section className="space-y-3 rounded-2xl border border-slate-200 bg-white p-5">
            <h2 className="font-display text-base font-extrabold text-[#1E293B]">
              1. Dados do Responsável (Acesso ao Painel)
            </h2>
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="text-xs font-bold text-slate-600">
                  Nome Completo *
                </label>
                <input
                  type="text"
                  required
                  value={form.ownerName}
                  onChange={(e) =>
                    setForm({ ...form, ownerName: e.target.value })
                  }
                  placeholder="Ex.: Dona Rosa Félix"
                  className="mt-1 h-11 w-full rounded-xl border border-slate-200 bg-[#F9FAF8] px-3.5 text-sm outline-none focus:border-[#1B6B44] focus:bg-white"
                />
              </div>
              <div>
                <label className="text-xs font-bold text-slate-600">
                  WhatsApp Pessoal *
                </label>
                <input
                  type="tel"
                  required
                  value={form.ownerPhone}
                  onChange={(e) =>
                    setForm({ ...form, ownerPhone: e.target.value })
                  }
                  placeholder="(91) 98765-1100"
                  className="mt-1 h-11 w-full rounded-xl border border-slate-200 bg-[#F9FAF8] px-3.5 text-sm outline-none focus:border-[#1B6B44] focus:bg-white"
                />
              </div>
              <div>
                <label className="text-xs font-bold text-slate-600">
                  E-mail de Login *
                </label>
                <input
                  type="email"
                  required
                  value={form.ownerEmail}
                  onChange={(e) =>
                    setForm({ ...form, ownerEmail: e.target.value })
                  }
                  placeholder="contato@sualoja.com.br"
                  className="mt-1 h-11 w-full rounded-xl border border-slate-200 bg-[#F9FAF8] px-3.5 text-sm outline-none focus:border-[#1B6B44] focus:bg-white"
                />
              </div>
              <div>
                <label className="text-xs font-bold text-slate-600">
                  Senha de Acesso (mín. 6) *
                </label>
                <div className="relative mt-1">
                  <input
                    type={showPassword ? "text" : "password"}
                    required
                    minLength={6}
                    value={form.password}
                    onChange={(e) =>
                      setForm({ ...form, password: e.target.value })
                    }
                    placeholder="Crie sua senha"
                    className="h-11 w-full rounded-xl border border-slate-200 bg-[#F9FAF8] pl-3.5 pr-11 text-sm outline-none focus:border-[#1B6B44] focus:bg-white"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((v) => !v)}
                    aria-label={showPassword ? "Ocultar senha" : "Mostrar senha"}
                    className="absolute right-2 top-1/2 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-200/60 hover:text-slate-700"
                  >
                    {showPassword ? (
                      <EyeOff className="h-4 w-4" />
                    ) : (
                      <Eye className="h-4 w-4" />
                    )}
                  </button>
                </div>
              </div>
            </div>
          </section>

          {/* Dados do Comércio */}
          <section className="space-y-3 rounded-2xl border border-slate-200 bg-white p-5">
            <h2 className="font-display text-base font-extrabold text-[#1E293B]">
              2. Dados do Comércio em Quatipuru
            </h2>
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="text-xs font-bold text-slate-600">
                  Nome do Estabelecimento *
                </label>
                <input
                  type="text"
                  required
                  value={form.storeName}
                  onChange={(e) =>
                    setForm({ ...form, storeName: e.target.value })
                  }
                  placeholder="Ex.: Mercadinho São José"
                  className="mt-1 h-11 w-full rounded-xl border border-slate-200 bg-[#F9FAF8] px-3.5 text-sm outline-none focus:border-[#1B6B44] focus:bg-white"
                />
              </div>
              <div>
                <label className="text-xs font-bold text-slate-600">
                  Segmento / Ramo de Atividade *
                </label>
                <select
                  value={form.category}
                  onChange={(e) => {
                    const nextCategory = e.target.value as StoreCategorySlug;
                    setForm({
                      ...form,
                      category: nextCategory,
                      layoutMode: getDefaultLayoutModeForCategory(nextCategory),
                    });
                  }}
                  className="mt-1 h-11 w-full rounded-xl border border-slate-200 bg-[#F9FAF8] px-3 text-sm font-semibold outline-none focus:border-[#1B6B44]"
                >
                  {STORE_CATEGORIES.map((cat) => (
                    <option key={cat.slug} value={cat.slug}>
                      {cat.label}
                    </option>
                  ))}
                </select>
              </div>
              <div className="sm:col-span-2">
                <label className="text-xs font-bold text-slate-600">
                  Modelo de Vitrine da sua Loja *
                </label>
                <p className="text-[11px] text-slate-500">
                  Escolhido automaticamente pelo seu segmento — você pode ajustar
                  se preferir.
                </p>
                <div className="mt-2 grid gap-2.5 sm:grid-cols-2">
                  {[
                    {
                      id: "MARKET" as const,
                      title: "Mercado, Mercearia ou Farmácia",
                      desc: "Atalhos circulares, prateleiras horizontais por seção com 'Ver mais' e botão rápido '+'.",
                    },
                    {
                      id: "FOOD" as const,
                      title: "Lanchonete, Pizzaria ou Restaurante",
                      desc: "Foto de capa em destaque, grade de Destaques e cardápio em lista com foto lateral.",
                    },
                  ].map((opt) => {
                    const active = form.layoutMode === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => setForm({ ...form, layoutMode: opt.id })}
                        className={`rounded-xl border p-3 text-left transition ${
                          active
                            ? "border-[#1B6B44] bg-emerald-50/80 ring-2 ring-[#1B6B44]/15"
                            : "border-slate-200 bg-[#F9FAF8] hover:border-slate-300"
                        }`}
                      >
                        <p className="font-display text-xs font-extrabold text-[#1E293B]">
                          {opt.title}
                        </p>
                        <p className="mt-1 text-[11px] leading-snug text-slate-500">
                          {opt.desc}
                        </p>
                      </button>
                    );
                  })}
                </div>
              </div>
              <div className="sm:col-span-2">
                <label className="text-xs font-bold text-slate-600">
                  O que sua loja vende? *
                </label>
                <textarea
                  rows={2}
                  required
                  value={form.description}
                  onChange={(e) =>
                    setForm({ ...form, description: e.target.value })
                  }
                  placeholder="Ex.: Alimentos básicos, hortifrúti fresco, bebidas geladas e entrega rápida no centro e vilas."
                  className="mt-1 w-full rounded-xl border border-slate-200 bg-[#F9FAF8] p-3 text-sm outline-none focus:border-[#1B6B44] focus:bg-white"
                />
              </div>
              <div>
                <label className="text-xs font-bold text-slate-600">
                  Endereço *
                </label>
                <input
                  type="text"
                  required
                  value={form.address}
                  onChange={(e) =>
                    setForm({ ...form, address: e.target.value })
                  }
                  placeholder="Av. Principal, 100"
                  className="mt-1 h-11 w-full rounded-xl border border-slate-200 bg-[#F9FAF8] px-3.5 text-sm outline-none focus:border-[#1B6B44]"
                />
              </div>
              <div>
                <label className="text-xs font-bold text-slate-600">
                  Bairro / Localidade *
                </label>
                <input
                  type="text"
                  required
                  value={form.neighborhood}
                  onChange={(e) =>
                    setForm({ ...form, neighborhood: e.target.value })
                  }
                  placeholder="Centro / Taperinha / Vila Nova"
                  className="mt-1 h-11 w-full rounded-xl border border-slate-200 bg-[#F9FAF8] px-3.5 text-sm outline-none focus:border-[#1B6B44]"
                />
              </div>
              <div>
                <label className="text-xs font-bold text-slate-600">
                  WhatsApp para Pedidos *
                </label>
                <input
                  type="tel"
                  required
                  value={form.whatsapp}
                  onChange={(e) =>
                    setForm({ ...form, whatsapp: e.target.value })
                  }
                  placeholder="(91) 98765-1100"
                  className="mt-1 h-11 w-full rounded-xl border border-slate-200 bg-[#F9FAF8] px-3.5 text-sm outline-none focus:border-[#1B6B44]"
                />
              </div>
              <div>
                <label className="text-xs font-bold text-slate-600">
                  Chave Pix da Loja *
                </label>
                <input
                  type="text"
                  required
                  value={form.pixKey}
                  onChange={(e) => setForm({ ...form, pixKey: e.target.value })}
                  placeholder="CPF, CNPJ, celular ou e-mail Pix"
                  className="mt-1 h-11 w-full rounded-xl border border-slate-200 bg-[#F9FAF8] px-3.5 font-mono text-sm outline-none focus:border-[#1B6B44]"
                />
              </div>
              <div className="sm:col-span-2 rounded-xl border border-slate-200 bg-[#F9FAF8] p-3.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <label className="text-xs font-bold text-slate-700">
                      Horário de Funcionamento *
                    </label>
                    <p className="text-[11px] text-slate-500">
                      Selecione no relógio — controla Aberto/Fechado automaticamente.
                    </p>
                  </div>
                  <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-bold text-slate-700">
                    <input
                      type="checkbox"
                      checked={form.is24h}
                      onChange={(e) =>
                        setForm({ ...form, is24h: e.target.checked })
                      }
                      className="h-4 w-4 accent-[#1B6B44]"
                    />
                    Funciona 24 horas
                  </label>
                </div>

                {!form.is24h && (
                  <div className="mt-3 grid grid-cols-2 gap-3">
                    <div>
                      <label className="text-[11px] font-bold text-slate-500">
                        Abre às
                      </label>
                      <input
                        type="time"
                        required
                        value={form.openTime}
                        onChange={(e) =>
                          setForm({ ...form, openTime: e.target.value })
                        }
                        className="mt-1 h-11 w-full rounded-xl border border-slate-200 bg-white px-3 font-mono text-sm outline-none focus:border-[#1B6B44]"
                      />
                    </div>
                    <div>
                      <label className="text-[11px] font-bold text-slate-500">
                        Fecha às
                      </label>
                      <input
                        type="time"
                        required
                        value={form.closeTime}
                        onChange={(e) =>
                          setForm({ ...form, closeTime: e.target.value })
                        }
                        className="mt-1 h-11 w-full rounded-xl border border-slate-200 bg-white px-3 font-mono text-sm outline-none focus:border-[#1B6B44]"
                      />
                    </div>
                  </div>
                )}
              </div>

              <div className="sm:col-span-2">
                <label className="text-xs font-bold text-slate-600">
                  Taxa de Entrega (R$ — deixe 0,00 para grátis)
                </label>
                <div className="relative mt-1">
                  <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 font-mono text-xs font-bold text-slate-400">
                    R$
                  </span>
                  <input
                    type="text"
                    inputMode="numeric"
                    value={form.deliveryFeeReais}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        deliveryFeeReais: formatCurrencyMask(e.target.value),
                      })
                    }
                    className="h-11 w-full rounded-xl border border-slate-200 bg-[#F9FAF8] pl-10 pr-3.5 font-mono text-sm font-bold outline-none focus:border-[#1B6B44] focus:bg-white"
                  />
                </div>
              </div>
              <label className="flex items-center gap-2.5 rounded-xl border border-slate-200 bg-[#F9FAF8] p-3 text-xs font-bold">
                <input
                  type="checkbox"
                  checked={form.acceptsDelivery}
                  onChange={(e) =>
                    setForm({ ...form, acceptsDelivery: e.target.checked })
                  }
                  className="h-4 w-4 accent-[#1B6B44]"
                />
                Fazemos entrega em domicílio
              </label>
              <label className="flex items-center gap-2.5 rounded-xl border border-slate-200 bg-[#F9FAF8] p-3 text-xs font-bold">
                <input
                  type="checkbox"
                  checked={form.acceptsPickup}
                  onChange={(e) =>
                    setForm({ ...form, acceptsPickup: e.target.checked })
                  }
                  className="h-4 w-4 accent-[#1B6B44]"
                />
                Cliente pode retirar no balcão
              </label>
            </div>
          </section>

          {/* Termo de Adesão e Governança (como um contrato de entrada) */}
          <section className="rounded-2xl border border-emerald-200 bg-emerald-50/60 p-4">
            <label className="flex cursor-pointer items-start gap-3 text-xs leading-relaxed text-slate-700">
              <input
                type="checkbox"
                checked={acceptedTerms}
                onChange={(e) => setAcceptedTerms(e.target.checked)}
                className="mt-0.5 h-4 w-4 shrink-0 accent-[#1B6B44]"
              />
              <span>
                <strong className="text-[#1E293B]">
                  Termo de Adesão e Aprovação de Parceria PedeQuat:
                </strong>{" "}
                declaro que os dados informados são verdadeiros e estou ciente
                de que minha loja <strong>não entra no ar automaticamente</strong>{" "}
                — ela passará por análise e aprovação da administração do
                PedeQuat. Comprometo-me a manter preços, horários e estoque
                atualizados para os moradores da cidade (adesão gratuita e sem
                comissão sobre vendas nesta fase).
              </span>
            </label>
          </section>

          {errorMsg && (
            <div className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs font-bold text-rose-700">
              {errorMsg}
            </div>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="flex min-h-14 w-full items-center justify-center gap-2 rounded-2xl bg-[#1B6B44] font-display text-base font-extrabold text-white shadow-md hover:bg-[#145335] disabled:opacity-60"
          >
            {submitting ? (
              <>
                <Loader2 className="h-5 w-5 animate-spin" />
                Enviando solicitação para análise...
              </>
            ) : (
              <>
                Enviar Solicitação para Aprovação
                <ArrowRight className="h-5 w-5" />
              </>
            )}
          </button>
        </form>
      </div>
    </AppShell>
  );
}
