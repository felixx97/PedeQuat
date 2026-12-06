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

import React, { useState } from "react";
import {
  Bike,
  CheckCircle2,
  FolderTree,
  Plus,
  Save,
  Tag,
  Trash2,
} from "lucide-react";
import type {
  Coupon,
  Courier,
  Store,
  StoreSectionCategory,
} from "@/types/domain";
import { formatBRL } from "@/lib/format";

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

export function StoreSettingsManager({ initialStore }: { initialStore: Store }) {
  const [form, setForm] = useState({
    name: initialStore.name,
    description: initialStore.description,
    address: initialStore.address,
    neighborhood: initialStore.neighborhood,
    whatsapp: initialStore.whatsapp,
    pixKey: initialStore.pixKey,
    openingHours: initialStore.openingHours,
    deliveryFeeReais: (initialStore.deliveryFeeCents / 100)
      .toFixed(2)
      .replace(".", ","),
    estimatedTimeMin: initialStore.estimatedTimeMin,
    estimatedTimeMax: initialStore.estimatedTimeMax,
    acceptsDelivery: initialStore.acceptsDelivery,
    acceptsPickup: initialStore.acceptsPickup,
    isOpen: initialStore.isOpen,
  });
  const [saved, setSaved] = useState(false);
  const [saving, setSaving] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setSaved(false);
    try {
      const feeNum = Number(
        form.deliveryFeeReais.replace(/[^\d,.-]/g, "").replace(",", ".")
      );
      const deliveryFeeCents =
        Number.isNaN(feeNum) || feeNum < 0 ? 0 : Math.round(feeNum * 100);

      const res = await fetch("/api/merchant/store", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: form.name,
          description: form.description,
          address: form.address,
          neighborhood: form.neighborhood,
          whatsapp: form.whatsapp,
          pixKey: form.pixKey,
          openingHours: form.openingHours,
          deliveryFeeCents,
          estimatedTimeMin: Number(form.estimatedTimeMin) || 20,
          estimatedTimeMax: Number(form.estimatedTimeMax) || 35,
          acceptsDelivery: form.acceptsDelivery,
          acceptsPickup: form.acceptsPickup,
          isOpen: form.isOpen,
        }),
      });
      if (res.ok) setSaved(true);
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="mx-auto max-w-2xl space-y-5">
      <div>
        <h1 className="font-display text-2xl font-extrabold text-[#1E293B]">
          Dados, Horários &amp; Entrega
        </h1>
        <p className="text-xs text-slate-500">
          Informações exibidas para os clientes da sua loja em Quatipuru.
        </p>
      </div>

      {saved && (
        <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-xs font-bold text-[#1B6B44]">
          <CheckCircle2 className="h-4 w-4" />
          Alterações salvas com sucesso!
        </div>
      )}

      <div className="grid gap-4 rounded-2xl border border-slate-200 bg-white p-5 sm:grid-cols-2">
        <div className="sm:col-span-2">
          <label className="text-xs font-bold text-slate-600">Nome da Loja</label>
          <input
            type="text"
            required
            value={form.name}
            onChange={(e) => setForm({ ...form, name: e.target.value })}
            className="mt-1 h-11 w-full rounded-xl border border-slate-200 bg-[#F9FAF8] px-3.5 text-sm outline-none focus:border-[#1B6B44]"
          />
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
        <div>
          <label className="text-xs font-bold text-slate-600">
            Horário de Funcionamento
          </label>
          <input
            type="text"
            required
            value={form.openingHours}
            onChange={(e) => setForm({ ...form, openingHours: e.target.value })}
            className="mt-1 h-11 w-full rounded-xl border border-slate-200 bg-[#F9FAF8] px-3.5 text-sm outline-none focus:border-[#1B6B44]"
          />
        </div>
        <div>
          <label className="text-xs font-bold text-slate-600">
            Taxa de Entrega (R$ — 0,00 para grátis)
          </label>
          <input
            type="text"
            value={form.deliveryFeeReais}
            onChange={(e) =>
              setForm({ ...form, deliveryFeeReais: e.target.value })
            }
            className="mt-1 h-11 w-full rounded-xl border border-slate-200 bg-[#F9FAF8] px-3.5 font-mono text-sm outline-none focus:border-[#1B6B44]"
          />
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
  const [minOrderReais, setMinOrderReais] = useState("20");

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    const minCents = Math.max(
      0,
      Math.round(Number(minOrderReais.replace(",", ".")) * 100) || 0
    );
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
          <input
            type="text"
            value={minOrderReais}
            onChange={(e) => setMinOrderReais(e.target.value)}
            placeholder="Mínimo R$"
            className="h-11 flex-1 rounded-xl border border-slate-200 bg-[#F9FAF8] px-3 text-sm outline-none focus:border-[#1B6B44]"
          />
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
