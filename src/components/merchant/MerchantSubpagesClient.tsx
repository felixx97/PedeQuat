"use client";

/**
 * =============================================================================
 * src/components/merchant/MerchantSubpagesClient.tsx
 * =============================================================================
 * Componentes enxutos e didáticos para as telas complementares do lojista:
 * 1. CategoriesManager (organizar seções da loja — RF02)
 * 2. StoreSettingsManager (endereço, WhatsApp, chave Pix, horários e frete)
 * 3. CouriersManager (entregadores parceiros de bike/moto da vila)
 * 4. CouponsManager (cupons de desconto para vizinhos)
 */

import React, { useRef, useState } from "react";
import {
  Bike,
  CheckCircle2,
  Clock,
  FolderTree,
  Image as ImageIcon,
  Loader2,
  Palette,
  Plus,
  Save,
  Tag,
  Trash2,
  Upload,
} from "lucide-react";
import type {
  Coupon,
  Courier,
  Store,
  StoreCategorySlug,
  StoreSectionCategory,
  StorefrontLayoutMode,
} from "@/types/domain";
import {
  STORE_CATEGORIES,
  centsToCurrencyMask,
  formatBRL,
  formatCurrencyMask,
  formatOpeningHoursRange,
  getDefaultLayoutModeForCategory,
  getStoreLogoUrl,
  parseCurrencyMaskToCents,
  parseOpeningHours,
  resolveStoreLayoutMode,
} from "@/lib/format";
import { compressClientImage } from "@/lib/client-image";

export function CategoriesManager({
  initialCategories,
}: {
  initialCategories: StoreSectionCategory[];
}) {
  const [categories, setCategories] = useState(initialCategories);
  const [name, setName] = useState("");
  const [saving, setSaving] = useState(false);

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    setSaving(true);
    try {
      const res = await fetch("/api/merchant/categories", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name }),
      });
      if (res.ok) {
        const data = await res.json();
        setCategories((prev) => [...prev, data.category]);
        setName("");
      }
    } finally {
      setSaving(false);
    }
  };

  const handleRemove = async (id: string) => {
    const res = await fetch(`/api/merchant/categories?id=${encodeURIComponent(id)}`, {
      method: "DELETE",
    });
    if (res.ok) {
      setCategories((prev) => prev.filter((c) => c.id !== id));
    }
  };

  return (
    <div className="mx-auto max-w-xl space-y-5">
      <div>
        <h1 className="font-display text-2xl font-extrabold text-[#1E293B]">
          Categorias da Loja
        </h1>
        <p className="text-xs text-slate-500">
          Organize as abas exibidas dentro da sua vitrine (ex.: Hortifrúti, Padaria, Frios).
        </p>
      </div>

      <form onSubmit={handleAdd} className="flex gap-2">
        <input
          type="text"
          required
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="Nova seção (ex.: Bebidas Geladas)"
          className="h-12 flex-1 rounded-xl border border-slate-200 bg-white px-4 text-sm outline-none focus:border-[#1B6B44]"
        />
        <button
          type="submit"
          disabled={saving}
          className="inline-flex h-12 items-center gap-1.5 rounded-xl bg-[#1B6B44] px-5 font-display text-xs font-extrabold text-white hover:bg-[#145335]"
        >
          <Plus className="h-4 w-4" />
          Adicionar
        </button>
      </form>

      <div className="divide-y divide-slate-100 overflow-hidden rounded-2xl border border-slate-200 bg-white">
        {categories.map((cat) => (
          <div
            key={cat.id}
            className="flex items-center justify-between px-4 py-3.5"
          >
            <div className="flex items-center gap-2.5">
              <FolderTree className="h-4 w-4 text-[#1B6B44]" />
              <span className="font-display text-sm font-bold text-[#1E293B]">
                {cat.name}
              </span>
            </div>
            <button
              type="button"
              onClick={() => handleRemove(cat.id)}
              className="rounded-lg p-2 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
            >
              <Trash2 className="h-4 w-4" />
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}

const BRAND_COLOR_PRESETS = [
  { label: "Verde Mercado", hex: "#1B6B44" },
  { label: "Laranja Padaria", hex: "#D97706" },
  { label: "Vermelho Lanchonete", hex: "#DC2626" },
  { label: "Azul Farmácia", hex: "#0369A1" },
  { label: "Roxo Açaí", hex: "#7C3AED" },
  { label: "Grafite Construção", hex: "#1E293B" },
];

export function StoreSettingsManager({ initialStore }: { initialStore: Store }) {
  const initialParsedHours = parseOpeningHours(initialStore.openingHours);
  const [form, setForm] = useState({
    name: initialStore.name,
    category: initialStore.category,
    layoutMode: resolveStoreLayoutMode(initialStore) as StorefrontLayoutMode,
    description: initialStore.description,
    address: initialStore.address,
    neighborhood: initialStore.neighborhood,
    whatsapp: initialStore.whatsapp,
    pixKey: initialStore.pixKey,
    openingHours: initialStore.openingHours,
    openTime: initialParsedHours?.openTime ?? "07:00",
    closeTime: initialParsedHours?.closeTime ?? "20:00",
    is24h: initialParsedHours?.is24h ?? false,
    deliveryFeeReais: centsToCurrencyMask(initialStore.deliveryFeeCents),
    estimatedTimeMin: initialStore.estimatedTimeMin,
    estimatedTimeMax: initialStore.estimatedTimeMax,
    acceptsDelivery: initialStore.acceptsDelivery,
    acceptsPickup: initialStore.acceptsPickup,
    isOpen: initialStore.isOpen,
    logoUrl: initialStore.logoUrl ?? "",
    bannerUrl: initialStore.bannerUrl ?? "",
    brandColor: initialStore.brandColor ?? "#1B6B44",
    deliveryScheduleNote:
      initialStore.deliveryScheduleNote ??
      "Faça seu pedido 24h • Entregas realizadas em horário comercial",
  });
  const [saved, setSaved] = useState(false);
  const [saving, setSaving] = useState(false);
  const [uploadingField, setUploadingField] = useState<"logo" | "banner" | null>(
    null
  );
  const [uploadError, setUploadError] = useState<string | null>(null);
  const logoInputRef = useRef<HTMLInputElement | null>(null);
  const bannerInputRef = useRef<HTMLInputElement | null>(null);

  const handleImageUpload = async (
    target: "logo" | "banner",
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadError(null);
    setUploadingField(target);
    try {
      const compressed = await compressClientImage(
        file,
        target === "logo" ? 360 : 960
      );
      const ext = compressed.type === "image/webp" ? "webp" : "jpg";
      const formData = new FormData();
      formData.append(
        "file",
        new File([compressed], `${target}.${ext}`, { type: compressed.type })
      );
      const res = await fetch("/api/merchant/upload-image", {
        method: "POST",
        body: formData,
      });
      const data = await res.json();
      if (!res.ok) {
        setUploadError(data.error ?? "Não foi possível enviar a imagem.");
        return;
      }
      setForm((prev) => ({
        ...prev,
        [target === "logo" ? "logoUrl" : "bannerUrl"]: data.url,
      }));
    } catch {
      setUploadError("Falha ao processar a imagem. Tente outro arquivo.");
    } finally {
      setUploadingField(null);
      if (target === "logo" && logoInputRef.current) logoInputRef.current.value = "";
      if (target === "banner" && bannerInputRef.current)
        bannerInputRef.current.value = "";
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setSaved(false);
    try {
      const deliveryFeeCents = parseCurrencyMaskToCents(form.deliveryFeeReais);

      const res = await fetch("/api/merchant/store", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: form.name,
          category: form.category,
          layoutMode: form.layoutMode,
          description: form.description,
          address: form.address,
          neighborhood: form.neighborhood,
          whatsapp: form.whatsapp,
          pixKey: form.pixKey,
          openingHours: formatOpeningHoursRange(
            form.openTime,
            form.closeTime,
            form.is24h
          ),
          deliveryFeeCents,
          estimatedTimeMin: Number(form.estimatedTimeMin) || 20,
          estimatedTimeMax: Number(form.estimatedTimeMax) || 35,
          acceptsDelivery: form.acceptsDelivery,
          acceptsPickup: form.acceptsPickup,
          isOpen: form.isOpen,
          logoUrl: form.logoUrl,
          bannerUrl: form.bannerUrl,
          brandColor: form.brandColor,
          deliveryScheduleNote: form.deliveryScheduleNote,
        }),
      });
      if (res.ok) {
        setSaved(true);
        setTimeout(() => setSaved(false), 4500);
      }
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="mx-auto max-w-2xl space-y-5">
      <div>
        <h1 className="font-display text-xl font-extrabold text-[#1E293B]">
          Perfil da Loja, Logo, Banner &amp; Horários
        </h1>
        <p className="text-xs text-slate-500">
          Personalize a identidade visual da sua loja — as cores, a logo e a capa
          aparecem para os clientes quando entram no seu perfil.
        </p>
      </div>

      {saved && (
        <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-xs font-bold text-[#1B6B44]">
          <CheckCircle2 className="h-4 w-4" />
          Alterações salvas com sucesso! Sua vitrine já foi atualizada.
        </div>
      )}

      {uploadError && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs font-bold text-rose-700">
          {uploadError}
        </div>
      )}

      {/* BLOCO VISUAL — Identidade da Loja (Logo, Banner e Cor Dinâmica) */}
      <section className="space-y-4 rounded-2xl border border-slate-200 bg-white p-4">
        <h2 className="flex items-center gap-2 font-display text-sm font-extrabold text-[#1E293B]">
          <Palette className="h-4 w-4" style={{ color: form.brandColor }} />
          Identidade Visual da Loja
        </h2>

        {/* Prévia ao vivo do perfil da loja */}
        <div className="overflow-hidden rounded-2xl border border-slate-200 shadow-xs">
          <div
            className="relative h-28 w-full overflow-hidden p-4 text-white"
            style={{
              backgroundColor: form.brandColor,
              backgroundImage: form.bannerUrl
                ? `linear-gradient(120deg, ${form.brandColor}dd, ${form.brandColor}88), url(${form.bannerUrl})`
                : `linear-gradient(135deg, ${form.brandColor}, #0F172A)`,
              backgroundSize: "cover",
              backgroundPosition: "center",
            }}
          >
            <div className="flex h-full items-end gap-3">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={getStoreLogoUrl({
                  logoUrl: form.logoUrl,
                  category: initialStore.category,
                })}
                alt={form.name}
                className="h-14 w-14 shrink-0 rounded-2xl border-2 border-white bg-white object-cover shadow"
              />
              <div className="min-w-0">
                <p className="truncate font-display text-base font-extrabold text-white drop-shadow-xs">
                  {form.name || "Sua Loja"}
                </p>
                <p className="truncate text-[11px] text-white/90">
                  {form.deliveryScheduleNote || form.openingHours}
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* Botões de Upload (Logo + Banner) */}
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="rounded-xl border border-slate-200 bg-[#F9FAF8] p-3">
            <input
              ref={logoInputRef}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              onChange={(e) => handleImageUpload("logo", e)}
              className="hidden"
            />
            <p className="text-xs font-bold text-slate-700">Logo da Loja</p>
            <p className="text-[11px] text-slate-500">
              Aparece no perfil e nos banners
            </p>
            <button
              type="button"
              disabled={uploadingField === "logo"}
              onClick={() => logoInputRef.current?.click()}
              className="mt-2.5 inline-flex h-10 w-full items-center justify-center gap-1.5 rounded-xl bg-[#1B6B44] px-3 font-display text-xs font-bold text-white hover:bg-[#145335] disabled:opacity-60"
            >
              {uploadingField === "logo" ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Upload className="h-4 w-4" />
              )}
              {uploadingField === "logo"
                ? "Enviando logo..."
                : form.logoUrl
                ? "Trocar logo"
                : "Enviar logo"}
            </button>
          </div>

          <div className="rounded-xl border border-slate-200 bg-[#F9FAF8] p-3">
            <input
              ref={bannerInputRef}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              onChange={(e) => handleImageUpload("banner", e)}
              className="hidden"
            />
            <p className="text-xs font-bold text-slate-700">Banner de Capa</p>
            <p className="text-[11px] text-slate-500">
              Foto horizontal da fachada ou destaque
            </p>
            <button
              type="button"
              disabled={uploadingField === "banner"}
              onClick={() => bannerInputRef.current?.click()}
              className="mt-2.5 inline-flex h-10 w-full items-center justify-center gap-1.5 rounded-xl border border-emerald-200 bg-white px-3 font-display text-xs font-bold text-[#1B6B44] hover:bg-emerald-50 disabled:opacity-60"
            >
              {uploadingField === "banner" ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <ImageIcon className="h-4 w-4" />
              )}
              {uploadingField === "banner"
                ? "Enviando banner..."
                : form.bannerUrl
                ? "Trocar banner"
                : "Enviar banner"}
            </button>
          </div>
        </div>

        {/* Seletor de Cor da Marca */}
        <div>
          <label className="text-xs font-bold text-slate-600">
            Cor principal da empresa (muda as cores do perfil da sua loja)
          </label>
          <div className="mt-2 flex flex-wrap items-center gap-2">
            {BRAND_COLOR_PRESETS.map((preset) => {
              const selected =
                form.brandColor.toLowerCase() === preset.hex.toLowerCase();
              return (
                <button
                  key={preset.hex}
                  type="button"
                  onClick={() => setForm({ ...form, brandColor: preset.hex })}
                  className={`flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-bold transition ${
                    selected
                      ? "border-slate-900 bg-slate-900 text-white"
                      : "border-slate-200 bg-white text-slate-700 hover:border-slate-400"
                  }`}
                >
                  <span
                    className="h-3.5 w-3.5 rounded-full border border-white/50"
                    style={{ backgroundColor: preset.hex }}
                  />
                  {preset.label}
                </button>
              );
            })}
            <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-bold text-slate-700">
              <input
                type="color"
                value={form.brandColor}
                onChange={(e) =>
                  setForm({ ...form, brandColor: e.target.value })
                }
                className="h-4 w-4 cursor-pointer rounded border-0 bg-transparent p-0"
              />
              Outra cor
            </label>
          </div>
        </div>
      </section>

      <div className="grid gap-4 rounded-2xl border border-slate-200 bg-white p-5 sm:grid-cols-2">
        <div>
          <label className="text-xs font-bold text-slate-600">Nome da Loja</label>
          <input
            type="text"
            required
            value={form.name}
            onChange={(e) => setForm({ ...form, name: e.target.value })}
            className="mt-1 h-11 w-full rounded-xl border border-slate-200 bg-[#F9FAF8] px-3.5 text-sm outline-none focus:border-[#1B6B44]"
          />
        </div>
        <div>
          <label className="text-xs font-bold text-slate-600">
            Segmento / Ramo de Atividade
          </label>
          <select
            value={form.category}
            onChange={(e) => {
              const nextCat = e.target.value as StoreCategorySlug;
              setForm({
                ...form,
                category: nextCat,
                layoutMode: getDefaultLayoutModeForCategory(nextCat),
              });
            }}
            className="mt-1 h-11 w-full rounded-xl border border-slate-200 bg-[#F9FAF8] px-3 text-sm font-semibold outline-none focus:border-[#1B6B44]"
          >
            {STORE_CATEGORIES.map((c) => (
              <option key={c.slug} value={c.slug}>
                {c.label}
              </option>
            ))}
          </select>
        </div>
        <div className="sm:col-span-2">
          <label className="text-xs font-bold text-slate-600">
            Modelo Visual da Vitrine Pública
          </label>
          <div className="mt-1.5 grid gap-2.5 sm:grid-cols-2">
            {[
              {
                id: "MARKET" as const,
                title: "Mercado / Mercearia / Farmácia",
                desc: "Atalhos circulares, prateleiras horizontais com 'Ver mais' e botão rápido '+'.",
              },
              {
                id: "FOOD" as const,
                title: "Lanchonete / Pizzaria / Restaurante",
                desc: "Banner de capa em destaque, grade de Destaques e cardápio em lista vertical.",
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
                      ? "border-[#1B6B44] bg-emerald-50/70 ring-2 ring-[#1B6B44]/15"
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
          <label className="text-xs font-bold text-slate-600">Descrição</label>
          <textarea
            rows={2}
            value={form.description}
            onChange={(e) => setForm({ ...form, description: e.target.value })}
            className="mt-1 w-full rounded-xl border border-slate-200 bg-[#F9FAF8] p-3 text-sm outline-none focus:border-[#1B6B44]"
          />
        </div>
        <div className="sm:col-span-2">
          <label className="flex items-center gap-1.5 text-xs font-bold text-slate-600">
            <Clock className="h-3.5 w-3.5 text-[#1B6B44]" />
            Aviso de Pedidos 24h / Horário de Entrega
          </label>
          <input
            type="text"
            value={form.deliveryScheduleNote}
            onChange={(e) =>
              setForm({ ...form, deliveryScheduleNote: e.target.value })
            }
            placeholder="Ex.: Faça seu pedido 24h • Entregas somente em horário comercial"
            className="mt-1 h-11 w-full rounded-xl border border-slate-200 bg-[#F9FAF8] px-3.5 text-sm outline-none focus:border-[#1B6B44]"
          />
          <div className="mt-1.5 flex flex-wrap gap-1.5">
            {[
              "Faça seu pedido 24h • Entregas em horário comercial",
              "Entregas somente em horário comercial (07h às 20h)",
              "Pedidos agendados à noite entregues logo cedo pela manhã",
            ].map((note) => (
              <button
                key={note}
                type="button"
                onClick={() =>
                  setForm({ ...form, deliveryScheduleNote: note })
                }
                className="rounded-full border border-slate-200 bg-slate-50 px-2.5 py-0.5 text-[10px] font-semibold text-slate-600 hover:border-emerald-300 hover:text-[#1B6B44]"
              >
                {note}
              </button>
            ))}
          </div>
        </div>
        <div>
          <label className="text-xs font-bold text-slate-600">Endereço</label>
          <input
            type="text"
            required
            value={form.address}
            onChange={(e) => setForm({ ...form, address: e.target.value })}
            className="mt-1 h-11 w-full rounded-xl border border-slate-200 bg-[#F9FAF8] px-3.5 text-sm outline-none focus:border-[#1B6B44]"
          />
        </div>
        <div>
          <label className="text-xs font-bold text-slate-600">Bairro</label>
          <input
            type="text"
            required
            value={form.neighborhood}
            onChange={(e) => setForm({ ...form, neighborhood: e.target.value })}
            className="mt-1 h-11 w-full rounded-xl border border-slate-200 bg-[#F9FAF8] px-3.5 text-sm outline-none focus:border-[#1B6B44]"
          />
        </div>
        <div>
          <label className="text-xs font-bold text-slate-600">
            WhatsApp de Pedidos
          </label>
          <input
            type="text"
            required
            value={form.whatsapp}
            onChange={(e) => setForm({ ...form, whatsapp: e.target.value })}
            className="mt-1 h-11 w-full rounded-xl border border-slate-200 bg-[#F9FAF8] px-3.5 text-sm outline-none focus:border-[#1B6B44]"
          />
        </div>
        <div>
          <label className="text-xs font-bold text-slate-600">
            Chave Pix da Loja
          </label>
          <input
            type="text"
            required
            value={form.pixKey}
            onChange={(e) => setForm({ ...form, pixKey: e.target.value })}
            className="mt-1 h-11 w-full rounded-xl border border-slate-200 bg-[#F9FAF8] px-3.5 font-mono text-sm outline-none focus:border-[#1B6B44]"
          />
        </div>
        <div className="sm:col-span-2 rounded-xl border border-slate-200 bg-[#F9FAF8] p-3.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <label className="text-xs font-bold text-slate-700">
                Horário Real de Funcionamento (Fuso Quatipuru - PA)
              </label>
              <p className="text-[11px] text-slate-500">
                Fora deste horário a loja muda automaticamente para &quot;Fechado&quot;.
              </p>
            </div>
            <label className="inline-flex items-center gap-2 text-xs font-bold text-slate-700">
              <input
                type="checkbox"
                checked={form.is24h}
                onChange={(e) =>
                  setForm({ ...form, is24h: e.target.checked })
                }
                className="h-4 w-4 accent-[#1B6B44]"
              />
              Funciona 24h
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
                  className="mt-1 h-10 w-full rounded-xl border border-slate-200 bg-white px-3 font-mono text-sm outline-none focus:border-[#1B6B44]"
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
                  className="mt-1 h-10 w-full rounded-xl border border-slate-200 bg-white px-3 font-mono text-sm outline-none focus:border-[#1B6B44]"
                />
              </div>
            </div>
          )}
        </div>
        <div>
          <label className="text-xs font-bold text-slate-600">
            Taxa de Entrega (R$ — 0,00 para grátis)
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
          Aceita entrega em domicílio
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
          Aceita retirada no balcão
        </label>
      </div>

      {saved && (
        <>
          <div className="flex items-center gap-2 rounded-xl border border-emerald-300 bg-emerald-50 p-3.5 text-xs font-extrabold text-[#1B6B44]">
            <CheckCircle2 className="h-4 w-4 shrink-0" />
            Informações da loja salvas com sucesso!
          </div>
          <div className="fixed bottom-20 left-1/2 z-[80] flex -translate-x-1/2 items-center gap-2 rounded-2xl bg-[#1B6B44] px-4 py-3 font-display text-xs font-extrabold text-white shadow-xl md:bottom-6">
            <CheckCircle2 className="h-4 w-4 shrink-0" />
            Informações salvas com sucesso!
          </div>
        </>
      )}

      <button
        type="submit"
        disabled={saving}
        className="flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-[#1B6B44] font-display text-sm font-extrabold text-white hover:bg-[#145335]"
      >
        <Save className="h-4 w-4" />
        {saving ? "Salvando..." : "Salvar Configurações"}
      </button>
    </form>
  );
}

export function CouriersManager({
  initialCouriers,
}: {
  initialCouriers: Courier[];
}) {
  const [couriers, setCouriers] = useState(initialCouriers);
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [vehicle, setVehicle] = useState<"BIKE" | "MOTO">("BIKE");

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch("/api/merchant/couriers", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name, phone, vehicle }),
    });
    if (res.ok) {
      const data = await res.json();
      setCouriers((prev) => [...prev, data.courier]);
      setName("");
      setPhone("");
    }
  };

  const toggle = async (courierId: string) => {
    const res = await fetch("/api/merchant/couriers", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ courierId }),
    });
    if (res.ok) {
      const data = await res.json();
      setCouriers((prev) =>
        prev.map((c) => (c.id === courierId ? data.courier : c))
      );
    }
  };

  return (
    <div className="mx-auto max-w-xl space-y-5">
      <div>
        <h1 className="font-display text-2xl font-extrabold text-[#1E293B]">
          Entregadores Parceiros
        </h1>
        <p className="text-xs text-slate-500">
          Cadastre entregadores da vila (bike ou moto) para vincular nos pedidos.
        </p>
      </div>

      <form
        onSubmit={handleAdd}
        className="grid gap-3 rounded-2xl border border-slate-200 bg-white p-4 sm:grid-cols-3"
      >
        <input
          type="text"
          required
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="Nome completo"
          className="h-11 rounded-xl border border-slate-200 bg-[#F9FAF8] px-3 text-sm outline-none focus:border-[#1B6B44]"
        />
        <input
          type="tel"
          required
          value={phone}
          onChange={(e) => setPhone(e.target.value)}
          placeholder="(91) 98800-0000"
          className="h-11 rounded-xl border border-slate-200 bg-[#F9FAF8] px-3 text-sm outline-none focus:border-[#1B6B44]"
        />
        <div className="flex gap-2">
          <select
            value={vehicle}
            onChange={(e) => setVehicle(e.target.value as "BIKE" | "MOTO")}
            className="h-11 flex-1 rounded-xl border border-slate-200 bg-[#F9FAF8] px-2 text-xs font-bold"
          >
            <option value="BIKE">Bike</option>
            <option value="MOTO">Moto</option>
          </select>
          <button
            type="submit"
            className="h-11 rounded-xl bg-[#1B6B44] px-4 font-display text-xs font-extrabold text-white"
          >
            Salvar
          </button>
        </div>
      </form>

      <div className="space-y-2.5">
        {couriers.map((c) => (
          <div
            key={c.id}
            className="flex items-center justify-between rounded-2xl border border-slate-200 bg-white p-4"
          >
            <div className="flex items-center gap-3">
              <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-50 text-[#1B6B44]">
                <Bike className="h-5 w-5" />
              </span>
              <div>
                <p className="font-display text-sm font-extrabold text-[#1E293B]">
                  {c.name}
                </p>
                <p className="text-xs text-slate-500">
                  {c.vehicle === "BIKE" ? "Bicicleta" : "Moto"} • {c.phone} •{" "}
                  {c.completedCount} entregas
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => toggle(c.id)}
              className={`rounded-full px-3 py-1 font-display text-xs font-bold ${
                c.isActive
                  ? "bg-emerald-100 text-[#1B6B44]"
                  : "bg-slate-100 text-slate-500"
              }`}
            >
              {c.isActive ? "Ativo" : "Inativo"}
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}

export function CouponsManager({
  initialCoupons,
}: {
  initialCoupons: Coupon[];
}) {
  const [coupons, setCoupons] = useState(initialCoupons);
  const [code, setCode] = useState("");
  const [description, setDescription] = useState("");
  const [discountPercent, setDiscountPercent] = useState(10);
  const [minOrderReais, setMinOrderReais] = useState("20,00");

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    const minCents = parseCurrencyMaskToCents(minOrderReais);
    const res = await fetch("/api/merchant/coupons", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        code,
        description,
        discountPercent: Number(discountPercent),
        minOrderCents: minCents,
      }),
    });
    if (res.ok) {
      const data = await res.json();
      setCoupons((prev) => [...prev, data.coupon]);
      setCode("");
      setDescription("");
    }
  };

  const toggle = async (couponId: string) => {
    const res = await fetch("/api/merchant/coupons", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ couponId }),
    });
    if (res.ok) {
      const data = await res.json();
      setCoupons((prev) =>
        prev.map((c) => (c.id === couponId ? data.coupon : c))
      );
    }
  };

  return (
    <div className="mx-auto max-w-xl space-y-5">
      <div>
        <h1 className="font-display text-2xl font-extrabold text-[#1E293B]">
          Promoções &amp; Cupons da Vila
        </h1>
        <p className="text-xs text-slate-500">
          Crie cupons simples para fidelizar os moradores do bairro.
        </p>
      </div>

      <form
        onSubmit={handleAdd}
        className="grid gap-3 rounded-2xl border border-slate-200 bg-white p-4 sm:grid-cols-2"
      >
        <input
          type="text"
          required
          value={code}
          onChange={(e) => setCode(e.target.value.toUpperCase())}
          placeholder="Código (ex.: QUATIPURU15)"
          className="h-11 rounded-xl border border-slate-200 bg-[#F9FAF8] px-3 font-mono text-sm uppercase outline-none focus:border-[#1B6B44]"
        />
        <input
          type="number"
          min={1}
          max={80}
          required
          value={discountPercent}
          onChange={(e) => setDiscountPercent(Number(e.target.value))}
          placeholder="% Desconto"
          className="h-11 rounded-xl border border-slate-200 bg-[#F9FAF8] px-3 text-sm outline-none focus:border-[#1B6B44]"
        />
        <input
          type="text"
          required
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          placeholder="Descrição (ex.: 15% OFF no Hortifrúti)"
          className="h-11 rounded-xl border border-slate-200 bg-[#F9FAF8] px-3 text-sm outline-none focus:border-[#1B6B44]"
        />
        <div className="flex gap-2">
          <div className="relative flex-1">
            <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 font-mono text-xs font-bold text-slate-400">
              R$
            </span>
            <input
              type="text"
              inputMode="numeric"
              value={minOrderReais}
              onChange={(e) =>
                setMinOrderReais(formatCurrencyMask(e.target.value))
              }
              placeholder="0,00"
              className="h-11 w-full rounded-xl border border-slate-200 bg-[#F9FAF8] pl-9 pr-3 font-mono text-sm font-bold outline-none focus:border-[#1B6B44]"
            />
          </div>
          <button
            type="submit"
            className="h-11 rounded-xl bg-[#1B6B44] px-4 font-display text-xs font-extrabold text-white"
          >
            Criar
          </button>
        </div>
      </form>

      <div className="space-y-2.5">
        {coupons.map((c) => (
          <div
            key={c.id}
            className="flex items-center justify-between rounded-2xl border border-slate-200 bg-white p-4"
          >
            <div className="flex items-center gap-3">
              <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-50 text-[#F59E0B]">
                <Tag className="h-5 w-5" />
              </span>
              <div>
                <p className="font-mono text-sm font-extrabold text-[#1E293B]">
                  {c.code}{" "}
                  <span className="font-display text-xs text-[#1B6B44]">
                    (-{c.discountPercent}%)
                  </span>
                </p>
                <p className="text-xs text-slate-500">
                  {c.description} • Mín. {formatBRL(c.minOrderCents)}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => toggle(c.id)}
              className={`rounded-full px-3 py-1 font-display text-xs font-bold ${
                c.isActive
                  ? "bg-emerald-100 text-[#1B6B44]"
                  : "bg-slate-100 text-slate-500"
              }`}
            >
              {c.isActive ? "Ativo" : "Pausado"}
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}
