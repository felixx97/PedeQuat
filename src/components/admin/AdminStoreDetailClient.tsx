"use client";

/**
 * =============================================================================
 * src/components/admin/AdminStoreDetailClient.tsx — Controle Total da Loja (/admin/lojas/[id])
 * =============================================================================
 * Permite ao Administrador editar TUDO de qualquer comércio:
 * - Perfil, Logo, Banner, Cor da marca, Segmento, Horários, Aviso 24h, Pix, Status
 * - Produtos (criar, editar preço/estoque, ocultar/exibir, apagar)
 * - Pedidos (avançar status, conferir itens)
 * - Categorias, Cupons e Entregadores
 * - Apagar a loja por completo com segurança
 */

import React, { useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  Bike,
  CheckCircle2,
  ClipboardList,
  ExternalLink,
  Eye,
  EyeOff,
  FolderTree,
  Image as ImageIcon,
  Loader2,
  Package,
  Palette,
  PauseCircle,
  PlayCircle,
  Plus,
  Save,
  Settings,
  Star,
  Tag,
  Trash2,
  Upload,
} from "lucide-react";
import type {
  Coupon,
  Courier,
  Order,
  OrderStatus,
  Product,
  PublicUser,
  Store,
  StoreCategorySlug,
  StoreSectionCategory,
  StorefrontLayoutMode,
} from "@/types/domain";
import {
  ORDER_STATUS_META,
  STORE_CATEGORIES,
  centsToCurrencyMask,
  formatBRL,
  formatCurrencyMask,
  formatDateTimeBR,
  formatOpeningHoursRange,
  getDefaultLayoutModeForCategory,
  getStoreLogoUrl,
  parseCurrencyMaskToCents,
  parseOpeningHours,
  resolveStoreLayoutMode,
} from "@/lib/format";
import { compressClientImage } from "@/lib/client-image";
import { ProductImage } from "@/components/ui/ProductImage";

const BRAND_PRESETS = [
  "#1B6B44",
  "#D97706",
  "#DC2626",
  "#0369A1",
  "#7C3AED",
  "#1E293B",
];

export function AdminStoreDetailClient({
  initialStore,
  owner,
  initialProducts,
  initialCategories,
  initialOrders,
  initialCouriers,
  initialCoupons,
}: {
  initialStore: Store;
  owner: PublicUser | null;
  initialProducts: Product[];
  initialCategories: StoreSectionCategory[];
  initialOrders: Order[];
  initialCouriers: Courier[];
  initialCoupons: Coupon[];
}) {
  const router = useRouter();
  const [tab, setTab] = useState<"SETTINGS" | "PRODUCTS" | "ORDERS" | "EXTRAS">(
    "SETTINGS"
  );

  const [store, setStore] = useState<Store>(initialStore);
  const [products, setProducts] = useState<Product[]>(initialProducts);
  const [categories, setCategories] =
    useState<StoreSectionCategory[]>(initialCategories);
  const [orders, setOrders] = useState<Order[]>(initialOrders);
  const [couriers, setCouriers] = useState<Courier[]>(initialCouriers);
  const [coupons, setCoupons] = useState<Coupon[]>(initialCoupons);

  // Form de configurações da loja (com seletor estruturado de horário)
  const parsedHours = parseOpeningHours(initialStore.openingHours);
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
    openTime: parsedHours?.openTime ?? "07:00",
    closeTime: parsedHours?.closeTime ?? "20:00",
    is24h: parsedHours?.is24h ?? false,
    deliveryFeeReais: centsToCurrencyMask(initialStore.deliveryFeeCents),
    isOpen: initialStore.isOpen,
    status: initialStore.status,
    featuredPromoTitle: initialStore.featuredPromoTitle ?? "",
    featuredPromoBadge: initialStore.featuredPromoBadge ?? "",
    logoUrl: initialStore.logoUrl ?? "",
    bannerUrl: initialStore.bannerUrl ?? "",
    brandColor: initialStore.brandColor ?? "#1B6B44",
    deliveryScheduleNote:
      initialStore.deliveryScheduleNote ??
      "Faça seu pedido 24h • Entregas realizadas em horário comercial",
  });
  const [savingStore, setSavingStore] = useState(false);
  const [storeSaved, setStoreSaved] = useState(false);
  const [uploading, setUploading] = useState<"logo" | "banner" | "prod" | null>(
    null
  );
  const logoRef = useRef<HTMLInputElement | null>(null);
  const bannerRef = useRef<HTMLInputElement | null>(null);
  const newProdImgRef = useRef<HTMLInputElement | null>(null);

  // Form rápido de novo produto pelo Admin
  const [showAddProduct, setShowAddProduct] = useState(false);
  const [newProd, setNewProd] = useState({
    name: "",
    brandOrigin: initialStore.name,
    storeCategoryId: initialCategories[0]?.id ?? "",
    unitLabel: "Unidade",
    priceReais: "",
    stock: 15,
    imageUrl: "/brand/product-fallback.svg",
    isFeatured: false,
  });
  const [savingProd, setSavingProd] = useState(false);

  // Nova categoria
  const [newCatName, setNewCatName] = useState("");

  const uploadAdminImage = async (
    kind: "logo" | "banner" | "prod",
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(kind);
    try {
      const compressed = await compressClientImage(
        file,
        kind === "banner" ? 960 : 480
      );
      const ext = compressed.type === "image/webp" ? "webp" : "jpg";
      const fd = new FormData();
      fd.append(
        "file",
        new File([compressed], `${kind}.${ext}`, { type: compressed.type })
      );
      fd.append("storeId", store.id);
      const res = await fetch("/api/admin/upload-image", {
        method: "POST",
        body: fd,
      });
      const data = await res.json();
      if (res.ok && data.url) {
        if (kind === "logo") setForm((f) => ({ ...f, logoUrl: data.url }));
        if (kind === "banner") setForm((f) => ({ ...f, bannerUrl: data.url }));
        if (kind === "prod") setNewProd((p) => ({ ...p, imageUrl: data.url }));
      }
    } finally {
      setUploading(null);
      e.target.value = "";
    }
  };

  const handleSaveStore = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingStore(true);
    setStoreSaved(false);
    try {
      const deliveryFeeCents = parseCurrencyMaskToCents(form.deliveryFeeReais);

      const res = await fetch(`/api/admin/stores/${store.id}`, {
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
          isOpen: form.isOpen,
          status: form.status,
          featuredPromoTitle: form.featuredPromoTitle,
          featuredPromoBadge: form.featuredPromoBadge,
          logoUrl: form.logoUrl,
          bannerUrl: form.bannerUrl,
          brandColor: form.brandColor,
          deliveryScheduleNote: form.deliveryScheduleNote,
        }),
      });
      if (res.ok) {
        const data = await res.json();
        setStore(data.store);
        setStoreSaved(true);
        setTimeout(() => setStoreSaved(false), 4500);
      }
    } finally {
      setSavingStore(false);
    }
  };

  const handleQuickToggleStatus = async () => {
    const nextStatus = store.status === "APPROVED" ? "DISABLED" : "APPROVED";
    setSavingStore(true);
    try {
      const res = await fetch(`/api/admin/stores/${store.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: nextStatus }),
      });
      if (res.ok) {
        const data = await res.json();
        setStore(data.store);
        setForm((prev) => ({
          ...prev,
          status: data.store.status,
          isOpen: data.store.isOpen,
        }));
        setStoreSaved(true);
      }
    } finally {
      setSavingStore(false);
    }
  };

  const handleDeleteStore = async () => {
    const ok = window.confirm(
      `APAGAR COMPLETAMENTE a loja "${store.name}" e todos os seus produtos, categorias e pedidos?`
    );
    if (!ok) return;
    const res = await fetch(`/api/admin/stores/${store.id}`, {
      method: "DELETE",
    });
    if (res.ok) {
      router.push("/admin");
      router.refresh();
    }
  };

  const handleCreateProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    const priceCents = parseCurrencyMaskToCents(newProd.priceReais);
    if (priceCents <= 0) return;

    setSavingProd(true);
    try {
      const res = await fetch(`/api/admin/stores/${store.id}/products`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: newProd.name,
          brandOrigin: newProd.brandOrigin || store.name,
          storeCategoryId: newProd.storeCategoryId || categories[0]?.id || "cat-geral",
          description: "",
          imageUrl: newProd.imageUrl || "/brand/product-fallback.svg",
          unitType: "UNIT",
          unitLabel: newProd.unitLabel || "Unidade",
          priceCents,
          stock: newProd.stock,
          lowStockAlert: 5,
          isCommunitySeal: false,
          isActive: true,
          isFeatured: newProd.isFeatured,
        }),
      });
      if (res.ok) {
        const data = await res.json();
        setProducts((prev) => [data.product, ...prev]);
        setNewProd({
          name: "",
          brandOrigin: store.name,
          storeCategoryId: categories[0]?.id ?? "",
          unitLabel: "Unidade",
          priceReais: "",
          stock: 15,
          imageUrl: "/brand/product-fallback.svg",
          isFeatured: false,
        });
        setShowAddProduct(false);
        setStoreSaved(true);
        setTimeout(() => setStoreSaved(false), 4000);
      }
    } finally {
      setSavingProd(false);
    }
  };

  const patchProduct = async (
    productId: string,
    patch: Partial<{
      stock: number;
      isActive: boolean;
      isFeatured: boolean;
      priceCents: number;
    }>
  ) => {
    const res = await fetch(`/api/admin/stores/${store.id}/products`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ productId, ...patch }),
    });
    if (res.ok) {
      const data = await res.json();
      setProducts((prev) =>
        prev.map((p) => (p.id === productId ? data.product : p))
      );
    }
  };

  const deleteProduct = async (productId: string, name: string) => {
    if (!window.confirm(`Excluir o produto "${name}" desta loja?`)) return;
    const res = await fetch(
      `/api/admin/stores/${store.id}/products?productId=${encodeURIComponent(
        productId
      )}`,
      { method: "DELETE" }
    );
    if (res.ok) {
      setProducts((prev) => prev.filter((p) => p.id !== productId));
    }
  };

  const updateOrderStatus = async (orderId: string, status: OrderStatus) => {
    const res = await fetch(`/api/admin/stores/${store.id}/manage`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "UPDATE_ORDER", orderId, status }),
    });
    if (res.ok) {
      const data = await res.json();
      if (data.order) {
        setOrders((prev) =>
          prev.map((o) => (o.id === orderId ? data.order : o))
        );
      }
    }
  };

  const addCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCatName.trim()) return;
    const res = await fetch(`/api/admin/stores/${store.id}/manage`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "CREATE_CATEGORY", name: newCatName }),
    });
    if (res.ok) {
      const data = await res.json();
      setCategories((prev) => [...prev, data.category]);
      setNewCatName("");
    }
  };

  const removeCategory = async (categoryId: string) => {
    const res = await fetch(`/api/admin/stores/${store.id}/manage`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "DELETE_CATEGORY", categoryId }),
    });
    if (res.ok) {
      setCategories((prev) => prev.filter((c) => c.id !== categoryId));
    }
  };

  const toggleCoupon = async (couponId: string) => {
    const res = await fetch(`/api/admin/stores/${store.id}/manage`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "TOGGLE_COUPON", couponId }),
    });
    if (res.ok) {
      const data = await res.json();
      setCoupons((prev) =>
        prev.map((c) => (c.id === couponId ? data.coupon : c))
      );
    }
  };

  const toggleCourier = async (courierId: string) => {
    const res = await fetch(`/api/admin/stores/${store.id}/manage`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "TOGGLE_COURIER", courierId }),
    });
    if (res.ok) {
      const data = await res.json();
      setCouriers((prev) =>
        prev.map((c) => (c.id === courierId ? data.courier : c))
      );
    }
  };

  const previewLogo = getStoreLogoUrl({
    logoUrl: form.logoUrl,
    category: form.category as StoreCategorySlug,
  });

  return (
    <div className="animate-sheet-up mx-auto max-w-4xl space-y-5 px-4 pt-4 md:px-0 md:pt-6">
      {/* Barra superior com Voltar ao Admin */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Link
          href="/admin"
          className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 font-display text-xs font-extrabold text-[#1E293B] hover:border-emerald-300 hover:text-[#1B6B44]"
        >
          <ArrowLeft className="h-4 w-4" />
          Voltar ao Painel Mestre
        </Link>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={savingStore}
            onClick={handleQuickToggleStatus}
            className={`inline-flex h-10 items-center gap-1.5 rounded-xl border px-3.5 text-xs font-bold transition ${
              store.status === "APPROVED"
                ? "border-slate-200 bg-white text-slate-700 hover:bg-slate-100"
                : "border-emerald-200 bg-emerald-50 text-[#1B6B44] hover:bg-emerald-100"
            }`}
          >
            {store.status === "APPROVED" ? (
              <>
                <PauseCircle className="h-3.5 w-3.5" />
                Desativar loja
              </>
            ) : (
              <>
                <PlayCircle className="h-3.5 w-3.5" />
                Reativar loja
              </>
            )}
          </button>
          <Link
            href={`/loja/${store.slug}`}
            target="_blank"
            className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 text-xs font-bold text-slate-700 hover:bg-slate-50"
          >
            Ver vitrine
            <ExternalLink className="h-3.5 w-3.5" />
          </Link>
          <button
            type="button"
            onClick={handleDeleteStore}
            className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-rose-200 bg-white px-3.5 text-xs font-bold text-rose-700 hover:bg-rose-50"
          >
            <Trash2 className="h-3.5 w-3.5" />
            Excluir
          </button>
        </div>
      </div>

      {/* Cabeçalho da Loja sendo administrada */}
      <section
        className="overflow-hidden rounded-3xl p-5 text-white shadow-sm"
        style={{
          backgroundColor: form.brandColor,
          backgroundImage: form.bannerUrl
            ? `linear-gradient(120deg, ${form.brandColor}eb, rgba(15,23,42,0.82)), url(${form.bannerUrl})`
            : `linear-gradient(125deg, ${form.brandColor}, #0F172A)`,
          backgroundSize: "cover",
          backgroundPosition: "center",
        }}
      >
        <div className="flex items-center gap-3.5">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={previewLogo}
            alt={store.name}
            className="h-14 w-14 shrink-0 rounded-2xl border-2 border-white bg-white object-cover shadow"
          />
          <div className="min-w-0">
            <p className="font-display text-[10px] font-bold uppercase tracking-wider text-white/80">
              Gerenciando Loja como Super-Admin
            </p>
            <h1 className="truncate font-display text-xl font-extrabold">
              {store.name}
            </h1>
            {owner && (
              <p className="truncate text-xs text-white/85">
                Responsável: {owner.name} ({owner.email}) • {owner.phone}
              </p>
            )}
          </div>
        </div>
      </section>

      {/* Abas de Controle da Loja */}
      <div className="no-scrollbar flex gap-2 overflow-x-auto pb-1">
        {[
          { id: "SETTINGS" as const, label: "Perfil, Logo & Dados", icon: Settings },
          {
            id: "PRODUCTS" as const,
            label: `Produtos (${products.length})`,
            icon: Package,
          },
          {
            id: "ORDERS" as const,
            label: `Pedidos (${orders.length})`,
            icon: ClipboardList,
          },
          {
            id: "EXTRAS" as const,
            label: "Categorias, Cupons & Entregadores",
            icon: FolderTree,
          },
        ].map((item) => {
          const Icon = item.icon;
          const active = tab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id)}
              className={`inline-flex min-h-10 shrink-0 items-center gap-1.5 rounded-full px-4 font-display text-xs font-extrabold ${
                active
                  ? "bg-[#1E293B] text-white"
                  : "border border-slate-200 bg-white text-slate-700"
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              {item.label}
            </button>
          );
        })}
      </div>

      {/* ABA 1: CONFIGURAÇÕES COMPLETAS */}
      {tab === "SETTINGS" && (
        <form onSubmit={handleSaveStore} className="space-y-4">
          {storeSaved && (
            <p className="flex items-center gap-1.5 rounded-xl bg-emerald-50 p-3 text-xs font-bold text-[#1B6B44]">
              <CheckCircle2 className="h-4 w-4" />
              Dados da loja atualizados no MySQL!
            </p>
          )}

          {/* Logo, Banner e Cor */}
          <div className="space-y-3 rounded-2xl border border-slate-200 bg-white p-4">
            <p className="flex items-center gap-2 font-display text-sm font-extrabold text-[#1E293B]">
              <Palette className="h-4 w-4" style={{ color: form.brandColor }} />
              Logo, Capa e Cor da Marca
            </p>
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <input
                  ref={logoRef}
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  onChange={(e) => uploadAdminImage("logo", e)}
                  className="hidden"
                />
                <button
                  type="button"
                  disabled={uploading === "logo"}
                  onClick={() => logoRef.current?.click()}
                  className="flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-[#1B6B44] font-display text-xs font-bold text-white"
                >
                  {uploading === "logo" ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Upload className="h-4 w-4" />
                  )}
                  {form.logoUrl ? "Trocar Logo da Loja" : "Enviar Logo da Loja"}
                </button>
              </div>
              <div>
                <input
                  ref={bannerRef}
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  onChange={(e) => uploadAdminImage("banner", e)}
                  className="hidden"
                />
                <button
                  type="button"
                  disabled={uploading === "banner"}
                  onClick={() => bannerRef.current?.click()}
                  className="flex h-11 w-full items-center justify-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 font-display text-xs font-bold text-[#1B6B44]"
                >
                  {uploading === "banner" ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <ImageIcon className="h-4 w-4" />
                  )}
                  {form.bannerUrl ? "Trocar Banner de Capa" : "Enviar Banner"}
                </button>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 pt-1">
              {BRAND_PRESETS.map((hex) => (
                <button
                  key={hex}
                  type="button"
                  onClick={() => setForm({ ...form, brandColor: hex })}
                  className={`h-8 w-8 rounded-full border-2 ${
                    form.brandColor.toLowerCase() === hex.toLowerCase()
                      ? "scale-110 border-slate-900"
                      : "border-white shadow"
                  }`}
                  style={{ backgroundColor: hex }}
                />
              ))}
              <input
                type="color"
                value={form.brandColor}
                onChange={(e) =>
                  setForm({ ...form, brandColor: e.target.value })
                }
                className="h-8 w-10 cursor-pointer rounded-lg border border-slate-200"
              />
            </div>
          </div>

          {/* Campos cadastrais */}
          <div className="grid gap-3 rounded-2xl border border-slate-200 bg-white p-4 sm:grid-cols-2">
            <div>
              <label className="text-xs font-bold text-slate-600">Nome</label>
              <input
                type="text"
                required
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                className="mt-1 h-11 w-full rounded-xl border border-slate-200 bg-[#F9FAF8] px-3 text-sm"
              />
            </div>
            <div>
              <label className="text-xs font-bold text-slate-600">
                Segmento / Categoria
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
                className="mt-1 h-11 w-full rounded-xl border border-slate-200 bg-[#F9FAF8] px-3 text-sm"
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
                Modelo da Vitrine Pública
              </label>
              <div className="mt-1.5 grid gap-2 sm:grid-cols-2">
                {[
                  {
                    id: "MARKET" as const,
                    label: "Mercado / Mercearia / Farmácia (Prateleiras)",
                  },
                  {
                    id: "FOOD" as const,
                    label: "Lanchonete / Pizzaria / Restaurante (Cardápio)",
                  },
                ].map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setForm({ ...form, layoutMode: opt.id })}
                    className={`rounded-xl border px-3 py-2.5 text-left text-xs font-bold transition ${
                      form.layoutMode === opt.id
                        ? "border-[#1B6B44] bg-emerald-50 text-[#1B6B44]"
                        : "border-slate-200 bg-[#F9FAF8] text-slate-600"
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>
            <div className="sm:col-span-2">
              <label className="text-xs font-bold text-slate-600">
                Descrição
              </label>
              <textarea
                rows={2}
                value={form.description}
                onChange={(e) =>
                  setForm({ ...form, description: e.target.value })
                }
                className="mt-1 w-full rounded-xl border border-slate-200 bg-[#F9FAF8] p-3 text-sm"
              />
            </div>
            <div>
              <label className="text-xs font-bold text-slate-600">
                Endereço
              </label>
              <input
                type="text"
                value={form.address}
                onChange={(e) => setForm({ ...form, address: e.target.value })}
                className="mt-1 h-11 w-full rounded-xl border border-slate-200 bg-[#F9FAF8] px-3 text-sm"
              />
            </div>
            <div>
              <label className="text-xs font-bold text-slate-600">Bairro</label>
              <input
                type="text"
                value={form.neighborhood}
                onChange={(e) =>
                  setForm({ ...form, neighborhood: e.target.value })
                }
                className="mt-1 h-11 w-full rounded-xl border border-slate-200 bg-[#F9FAF8] px-3 text-sm"
              />
            </div>
            <div>
              <label className="text-xs font-bold text-slate-600">
                WhatsApp
              </label>
              <input
                type="text"
                value={form.whatsapp}
                onChange={(e) => setForm({ ...form, whatsapp: e.target.value })}
                className="mt-1 h-11 w-full rounded-xl border border-slate-200 bg-[#F9FAF8] px-3 text-sm"
              />
            </div>
            <div>
              <label className="text-xs font-bold text-slate-600">
                Chave Pix
              </label>
              <input
                type="text"
                value={form.pixKey}
                onChange={(e) => setForm({ ...form, pixKey: e.target.value })}
                className="mt-1 h-11 w-full rounded-xl border border-slate-200 bg-[#F9FAF8] px-3 font-mono text-sm"
              />
            </div>
            <div className="sm:col-span-2 rounded-xl border border-slate-200 bg-[#F9FAF8] p-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label className="text-xs font-bold text-slate-700">
                  Horário de Funcionamento (controla Aberto/Fechado automático)
                </label>
                <label className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-700">
                  <input
                    type="checkbox"
                    checked={form.is24h}
                    onChange={(e) =>
                      setForm({ ...form, is24h: e.target.checked })
                    }
                    className="h-4 w-4 accent-[#1B6B44]"
                  />
                  24 horas
                </label>
              </div>
              {!form.is24h && (
                <div className="mt-2.5 grid grid-cols-2 gap-3">
                  <div>
                    <label className="text-[11px] font-bold text-slate-500">
                      Abre às
                    </label>
                    <input
                      type="time"
                      value={form.openTime}
                      onChange={(e) =>
                        setForm({ ...form, openTime: e.target.value })
                      }
                      className="mt-1 h-10 w-full rounded-xl border border-slate-200 bg-white px-3 font-mono text-sm"
                    />
                  </div>
                  <div>
                    <label className="text-[11px] font-bold text-slate-500">
                      Fecha às
                    </label>
                    <input
                      type="time"
                      value={form.closeTime}
                      onChange={(e) =>
                        setForm({ ...form, closeTime: e.target.value })
                      }
                      className="mt-1 h-10 w-full rounded-xl border border-slate-200 bg-white px-3 font-mono text-sm"
                    />
                  </div>
                </div>
              )}
            </div>
            <div>
              <label className="text-xs font-bold text-slate-600">
                Taxa de Entrega (R$)
              </label>
              <div className="relative mt-1">
                <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 font-mono text-xs font-bold text-slate-400">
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
                  className="h-11 w-full rounded-xl border border-slate-200 bg-[#F9FAF8] pl-9 pr-3 font-mono text-sm font-bold"
                />
              </div>
            </div>
            <div className="sm:col-span-2">
              <label className="text-xs font-bold text-slate-600">
                Aviso de Pedidos 24h / Horário Comercial
              </label>
              <input
                type="text"
                value={form.deliveryScheduleNote}
                onChange={(e) =>
                  setForm({ ...form, deliveryScheduleNote: e.target.value })
                }
                className="mt-1 h-11 w-full rounded-xl border border-slate-200 bg-[#F9FAF8] px-3 text-sm"
              />
            </div>
            <div>
              <label className="text-xs font-bold text-slate-600">
                Texto de Oferta no Banner
              </label>
              <input
                type="text"
                value={form.featuredPromoTitle}
                onChange={(e) =>
                  setForm({ ...form, featuredPromoTitle: e.target.value })
                }
                placeholder="Ex.: 15% OFF no Hortifrúti"
                className="mt-1 h-11 w-full rounded-xl border border-slate-200 bg-[#F9FAF8] px-3 text-sm"
              />
            </div>
            <div>
              <label className="text-xs font-bold text-slate-600">
                Selo do Banner
              </label>
              <input
                type="text"
                value={form.featuredPromoBadge}
                onChange={(e) =>
                  setForm({ ...form, featuredPromoBadge: e.target.value })
                }
                placeholder="Ex.: Frete Grátis"
                className="mt-1 h-11 w-full rounded-xl border border-slate-200 bg-[#F9FAF8] px-3 text-sm"
              />
            </div>
            <div>
              <label className="text-xs font-bold text-slate-600">
                Status de Aprovação
              </label>
              <select
                value={form.status}
                onChange={(e) =>
                  setForm({
                    ...form,
                    status: e.target.value as Store["status"],
                  })
                }
                className="mt-1 h-11 w-full rounded-xl border border-slate-200 bg-[#F9FAF8] px-3 text-sm"
              >
                <option value="APPROVED">Ativa (visível na vitrine)</option>
                <option value="DISABLED">Desativada (pausada pelo admin)</option>
                <option value="PENDING">Pendente de aprovação</option>
                <option value="REJECTED">Recusada (oculta)</option>
              </select>
            </div>
            <label className="flex items-center gap-2.5 self-end rounded-xl border border-slate-200 bg-[#F9FAF8] px-3 py-3 text-xs font-bold">
              <input
                type="checkbox"
                checked={form.isOpen}
                onChange={(e) => setForm({ ...form, isOpen: e.target.checked })}
                className="h-4 w-4 accent-[#1B6B44]"
              />
              Loja aberta para novos pedidos
            </label>
          </div>

          {storeSaved && (
            <>
              <div className="flex items-center gap-2 rounded-xl border border-emerald-300 bg-emerald-50 p-3 text-xs font-extrabold text-[#1B6B44]">
                <CheckCircle2 className="h-4 w-4 shrink-0" />
                Todas as alterações foram salvas com sucesso!
              </div>
              <div className="fixed bottom-20 left-1/2 z-[80] flex -translate-x-1/2 items-center gap-2 rounded-2xl bg-[#1B6B44] px-4 py-3 font-display text-xs font-extrabold text-white shadow-xl md:bottom-6">
                <CheckCircle2 className="h-4 w-4 shrink-0" />
                Informações salvas com sucesso!
              </div>
            </>
          )}

          <button
            type="submit"
            disabled={savingStore}
            className="flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-[#1B6B44] font-display text-sm font-extrabold text-white hover:bg-[#145335] disabled:opacity-60"
          >
            <Save className="h-4 w-4" />
            {savingStore ? "Salvando..." : "Salvar Todas as Alterações"}
          </button>
        </form>
      )}

      {/* ABA 2: PRODUTOS DA LOJA */}
      {tab === "PRODUCTS" && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-base font-extrabold text-[#1E293B]">
              Catálogo de {store.name} ({products.length})
            </h2>
            <button
              type="button"
              onClick={() => setShowAddProduct((v) => !v)}
              className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-[#1B6B44] px-4 font-display text-xs font-extrabold text-white"
            >
              <Plus className="h-4 w-4" />
              {showAddProduct ? "Fechar formulário" : "Novo produto"}
            </button>
          </div>

          {showAddProduct && (
            <form
              onSubmit={handleCreateProduct}
              className="grid gap-3 rounded-2xl border border-emerald-200 bg-emerald-50/40 p-4 sm:grid-cols-2"
            >
              <input
                type="text"
                required
                placeholder="Nome do produto *"
                value={newProd.name}
                onChange={(e) =>
                  setNewProd({ ...newProd, name: e.target.value })
                }
                className="h-10 rounded-xl border border-slate-200 bg-white px-3 text-sm"
              />
              <div className="relative">
                <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 font-mono text-xs font-bold text-slate-400">
                  R$
                </span>
                <input
                  type="text"
                  inputMode="numeric"
                  required
                  placeholder="0,00 *"
                  value={newProd.priceReais}
                  onChange={(e) =>
                    setNewProd({
                      ...newProd,
                      priceReais: formatCurrencyMask(e.target.value, true),
                    })
                  }
                  className="h-10 w-full rounded-xl border border-slate-200 bg-white pl-9 pr-3 font-mono text-sm font-bold"
                />
              </div>
              <input
                type="text"
                placeholder="Unidade (ex.: 500g, 1kg, Un)"
                value={newProd.unitLabel}
                onChange={(e) =>
                  setNewProd({ ...newProd, unitLabel: e.target.value })
                }
                className="h-10 rounded-xl border border-slate-200 bg-white px-3 text-sm"
              />
              <select
                value={newProd.storeCategoryId}
                onChange={(e) =>
                  setNewProd({ ...newProd, storeCategoryId: e.target.value })
                }
                className="h-10 rounded-xl border border-slate-200 bg-white px-3 text-sm"
              >
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
              <label className="flex items-center gap-2 rounded-xl border border-amber-200 bg-white px-3 py-2 text-xs font-bold text-slate-700 sm:col-span-2">
                <input
                  type="checkbox"
                  checked={newProd.isFeatured}
                  onChange={(e) =>
                    setNewProd({ ...newProd, isFeatured: e.target.checked })
                  }
                  className="h-4 w-4 accent-[#1B6B44]"
                />
                <Star className="h-3.5 w-3.5 text-amber-500" />
                Destacar na vitrine inicial (Destaques da semana)
              </label>
              <div className="flex items-center gap-2 sm:col-span-2">
                <input
                  ref={newProdImgRef}
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  onChange={(e) => uploadAdminImage("prod", e)}
                  className="hidden"
                />
                <button
                  type="button"
                  onClick={() => newProdImgRef.current?.click()}
                  className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-emerald-200 bg-white px-3 text-xs font-bold text-[#1B6B44]"
                >
                  <Upload className="h-3.5 w-3.5" />
                  {uploading === "prod" ? "Enviando..." : "Enviar foto"}
                </button>
                <button
                  type="submit"
                  disabled={savingProd}
                  className="ml-auto inline-flex h-10 items-center gap-1.5 rounded-xl bg-[#1B6B44] px-5 font-display text-xs font-extrabold text-white"
                >
                  {savingProd ? "Salvando..." : "Adicionar Produto"}
                </button>
              </div>
            </form>
          )}

          <div className="space-y-2.5">
            {products.map((p) => (
              <div
                key={p.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-3.5"
              >
                <div className="flex items-center gap-3">
                  <ProductImage
                    src={p.imageUrl}
                    alt={p.name}
                    className="h-14 w-14 rounded-xl object-cover"
                  />
                  <div>
                    <p className="font-display text-sm font-extrabold text-[#1E293B]">
                      {p.name}
                    </p>
                    <p className="text-xs text-slate-500">
                      {p.categoryName} • {p.unitLabel} • Estoque:{" "}
                      <strong>{p.stock}</strong>
                    </p>
                    <p className="font-mono text-xs font-extrabold text-[#1B6B44]">
                      {formatBRL(p.priceCents)}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      patchProduct(p.id, { stock: Math.max(0, p.stock - 1) })
                    }
                    className="h-8 w-8 rounded-lg border border-slate-200 font-bold"
                  >
                    -
                  </button>
                  <span className="min-w-6 text-center font-mono text-xs font-bold">
                    {p.stock}
                  </span>
                  <button
                    type="button"
                    onClick={() => patchProduct(p.id, { stock: p.stock + 1 })}
                    className="h-8 w-8 rounded-lg bg-[#1B6B44] font-bold text-white"
                  >
                    +
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      patchProduct(p.id, { isFeatured: !p.isFeatured })
                    }
                    title={
                      p.isFeatured
                        ? "Remover dos Destaques da semana"
                        : "Colocar nos Destaques da semana"
                    }
                    className={`flex h-8 w-8 items-center justify-center rounded-lg border ${
                      p.isFeatured
                        ? "border-amber-300 bg-amber-50 text-amber-600"
                        : "border-slate-200 bg-white text-slate-400"
                    }`}
                  >
                    <Star
                      className={`h-4 w-4 ${p.isFeatured ? "fill-amber-500" : ""}`}
                    />
                  </button>
                  <button
                    type="button"
                    onClick={() => patchProduct(p.id, { isActive: !p.isActive })}
                    title={p.isActive ? "Ocultar produto" : "Reativar produto"}
                    className={`flex h-8 w-8 items-center justify-center rounded-lg border ${
                      p.isActive
                        ? "border-emerald-200 bg-emerald-50 text-[#1B6B44]"
                        : "border-slate-200 bg-slate-100 text-slate-400"
                    }`}
                  >
                    {p.isActive ? (
                      <Eye className="h-4 w-4" />
                    ) : (
                      <EyeOff className="h-4 w-4" />
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => deleteProduct(p.id, p.name)}
                    className="flex h-8 w-8 items-center justify-center rounded-lg border border-rose-200 bg-rose-50 text-rose-700"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* ABA 3: PEDIDOS DA LOJA */}
      {tab === "ORDERS" && (
        <div className="space-y-3">
          {orders.length === 0 ? (
            <p className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
              Nenhum pedido nesta loja ainda.
            </p>
          ) : (
            orders.map((order) => {
              const meta = ORDER_STATUS_META[order.status];
              return (
                <div
                  key={order.id}
                  className="rounded-2xl border border-slate-200 bg-white p-4 text-xs"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <p className="font-display text-sm font-extrabold text-[#1E293B]">
                        {order.code} • {order.customerName} (
                        {order.customerPhone})
                      </p>
                      <p className="text-slate-500">
                        {formatDateTimeBR(order.createdAt)} •{" "}
                        {order.items.length} itens •{" "}
                        <strong className="text-[#1B6B44]">
                          {formatBRL(order.totalCents)}
                        </strong>
                      </p>
                    </div>
                    <select
                      value={order.status}
                      onChange={(e) =>
                        updateOrderStatus(
                          order.id,
                          e.target.value as OrderStatus
                        )
                      }
                      className={`rounded-xl border border-slate-200 px-3 py-1.5 font-display text-xs font-bold ${meta.badgeClass}`}
                    >
                      <option value="RECEIVED">Pedido Recebido</option>
                      <option value="PREPARING">Em Separação</option>
                      <option value="OUT_FOR_DELIVERY">Saiu para Entrega</option>
                      <option value="READY_FOR_PICKUP">
                        Pronto p/ Retirada
                      </option>
                      <option value="DELIVERED">Entregue</option>
                      <option value="CANCELLED">Cancelado</option>
                    </select>
                  </div>
                </div>
              );
            })
          )}
        </div>
      )}

      {/* ABA 4: CATEGORIAS, CUPONS E ENTREGADORES */}
      {tab === "EXTRAS" && (
        <div className="grid gap-4 md:grid-cols-2">
          {/* Categorias */}
          <div className="space-y-3 rounded-2xl border border-slate-200 bg-white p-4">
            <h3 className="flex items-center gap-1.5 font-display text-sm font-extrabold text-[#1E293B]">
              <FolderTree className="h-4 w-4 text-[#1B6B44]" />
              Categorias Internas ({categories.length})
            </h3>
            <form onSubmit={addCategory} className="flex gap-2">
              <input
                type="text"
                value={newCatName}
                onChange={(e) => setNewCatName(e.target.value)}
                placeholder="Nova seção..."
                className="h-10 flex-1 rounded-xl border border-slate-200 bg-[#F9FAF8] px-3 text-xs"
              />
              <button
                type="submit"
                className="rounded-xl bg-[#1B6B44] px-3 font-display text-xs font-bold text-white"
              >
                Adicionar
              </button>
            </form>
            <div className="divide-y divide-slate-100">
              {categories.map((c) => (
                <div
                  key={c.id}
                  className="flex items-center justify-between py-2 text-xs"
                >
                  <span className="font-bold text-slate-700">{c.name}</span>
                  <button
                    type="button"
                    onClick={() => removeCategory(c.id)}
                    className="text-rose-600 hover:underline"
                  >
                    Remover
                  </button>
                </div>
              ))}
            </div>
          </div>

          {/* Cupons & Entregadores */}
          <div className="space-y-4">
            <div className="space-y-2 rounded-2xl border border-slate-200 bg-white p-4">
              <h3 className="flex items-center gap-1.5 font-display text-sm font-extrabold text-[#1E293B]">
                <Tag className="h-4 w-4 text-amber-600" />
                Cupons ({coupons.length})
              </h3>
              {coupons.length === 0 ? (
                <p className="text-xs text-slate-400">Nenhum cupom.</p>
              ) : (
                coupons.map((cp) => (
                  <div
                    key={cp.id}
                    className="flex items-center justify-between rounded-xl bg-[#F9FAF8] p-2.5 text-xs"
                  >
                    <span>
                      <strong className="font-mono">{cp.code}</strong> (
                      {cp.discountPercent}% OFF)
                    </span>
                    <button
                      type="button"
                      onClick={() => toggleCoupon(cp.id)}
                      className={`rounded-full px-2.5 py-0.5 font-bold ${
                        cp.isActive
                          ? "bg-emerald-100 text-[#1B6B44]"
                          : "bg-slate-200 text-slate-600"
                      }`}
                    >
                      {cp.isActive ? "Ativo" : "Pausado"}
                    </button>
                  </div>
                ))
              )}
            </div>

            <div className="space-y-2 rounded-2xl border border-slate-200 bg-white p-4">
              <h3 className="flex items-center gap-1.5 font-display text-sm font-extrabold text-[#1E293B]">
                <Bike className="h-4 w-4 text-[#1B6B44]" />
                Entregadores ({couriers.length})
              </h3>
              {couriers.length === 0 ? (
                <p className="text-xs text-slate-400">Nenhum entregador.</p>
              ) : (
                couriers.map((cr) => (
                  <div
                    key={cr.id}
                    className="flex items-center justify-between rounded-xl bg-[#F9FAF8] p-2.5 text-xs"
                  >
                    <span>
                      <strong>{cr.name}</strong> ({cr.vehicle})
                    </span>
                    <button
                      type="button"
                      onClick={() => toggleCourier(cr.id)}
                      className={`rounded-full px-2.5 py-0.5 font-bold ${
                        cr.isActive
                          ? "bg-emerald-100 text-[#1B6B44]"
                          : "bg-slate-200 text-slate-600"
                      }`}
                    >
                      {cr.isActive ? "Ativo" : "Inativo"}
                    </button>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
