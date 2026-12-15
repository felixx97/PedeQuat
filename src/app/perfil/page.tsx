"use client";

/**
 * =============================================================================
 * src/app/perfil/page.tsx — Perfil do Cliente (Foto, Meus Pedidos e Dados Extras)
 * =============================================================================
 * Experiência focada no morador:
 * - Cartão visual de destaque para "Meus Pedidos" com acesso rápido ao histórico
 * - Upload de foto de perfil (celular ou PC, comprimida e salva no MySQL)
 * - Barra visual de progresso para complementar o cadastro após a compra
 * - Campos extras: endereço padrão, bairro, ponto de referência e observações
 */

import React, { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  Camera,
  CheckCircle2,
  ClipboardList,
  Loader2,
  LogOut,
  MapPin,
  Save,
  ShieldCheck,
  Sparkles,
  Store,
  User,
} from "lucide-react";
import { AppShell } from "@/components/layout/AppShell";
import { useAuth } from "@/context/AuthContext";
import { useCart } from "@/context/CartContext";
import type { Order } from "@/types/domain";
import { ORDER_STATUS_META, formatBRL } from "@/lib/format";

/** Comprime a foto de perfil no navegador (máx. 400px, WebP/JPEG leve). */
async function compressAvatarFile(file: File): Promise<Blob> {
  const bitmap = await createImageBitmap(file);
  const maxDim = 400;
  const scale = Math.min(1, maxDim / Math.max(bitmap.width, bitmap.height));
  const width = Math.max(1, Math.round(bitmap.width * scale));
  const height = Math.max(1, Math.round(bitmap.height * scale));

  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Falha ao preparar imagem.");
  ctx.drawImage(bitmap, 0, 0, width, height);
  bitmap.close();

  const tryEncode = (type: string, quality: number) =>
    new Promise<Blob | null>((resolve) =>
      canvas.toBlob((blob) => resolve(blob), type, quality)
    );

  const webp = await tryEncode("image/webp", 0.82);
  if (webp && webp.type === "image/webp" && webp.size <= 400 * 1024) {
    return webp;
  }
  const jpeg = await tryEncode("image/jpeg", 0.84);
  if (jpeg) return jpeg;
  throw new Error("Não foi possível comprimir a foto.");
}

export default function ProfilePage() {
  const router = useRouter();
  const { user, loading, refreshUser, logout } = useAuth();
  const { recentOrderCodes } = useCart();

  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [avatarUrl, setAvatarUrl] = useState("");
  const [defaultAddress, setDefaultAddress] = useState("");
  const [neighborhood, setNeighborhood] = useState("");
  const [addressReference, setAddressReference] = useState("");
  const [deliveryNotes, setDeliveryNotes] = useState("");

  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  const [avatarMsg, setAvatarMsg] = useState<string | null>(null);
  const avatarInputRef = useRef<HTMLInputElement | null>(null);

  const [recentOrders, setRecentOrders] = useState<Order[]>([]);

  // 1) Sincroniza os campos do formulário assim que a sessão do usuário é carregada
  useEffect(() => {
    if (user) {
      setName(user.name);
      setPhone(user.phone);
      setAvatarUrl(user.avatarUrl ?? "");
      setDefaultAddress(user.defaultAddress ?? "");
      setNeighborhood(user.neighborhood ?? "");
      setAddressReference(user.addressReference ?? "");
      setDeliveryNotes(user.deliveryNotes ?? "");
    }
  }, [user]);

  // 2) Busca os 2 pedidos mais recentes para exibir no cartão de destaque "Meus Pedidos"
  useEffect(() => {
    if (!user) return;
    const codes = recentOrderCodes.map((c) => c.replace(/^#/, "")).join(",");
    fetch(`/api/orders?codes=${encodeURIComponent(codes)}`, {
      cache: "no-store",
    })
      .then((res) => (res.ok ? res.json() : { orders: [] }))
      .then((data) => setRecentOrders((data.orders ?? []).slice(0, 2)))
      .catch(() => setRecentOrders([]));
  }, [user, recentOrderCodes]);

  // 3) Calcula a porcentagem de preenchimento do perfil para incentivar o cliente a completar endereço/foto
  const profileCompletion = useMemo(() => {
    const checks = [
      { label: "Foto de perfil", ok: Boolean(avatarUrl.trim()) },
      { label: "WhatsApp", ok: phone.trim().length >= 8 },
      { label: "Endereço padrão", ok: defaultAddress.trim().length >= 4 },
      { label: "Bairro", ok: neighborhood.trim().length >= 2 },
      { label: "Ponto de referência", ok: addressReference.trim().length >= 3 },
      { label: "Obs. de entrega", ok: deliveryNotes.trim().length >= 3 },
    ];
    const done = checks.filter((c) => c.ok).length;
    return {
      percent: Math.round((done / checks.length) * 100),
      missing: checks.filter((c) => !c.ok).map((c) => c.label),
    };
  }, [
    avatarUrl,
    phone,
    defaultAddress,
    neighborhood,
    addressReference,
    deliveryNotes,
  ]);

  const handleAvatarChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setAvatarMsg(null);
    setErrorMsg(null);
    setUploadingAvatar(true);
    try {
      const compressed = await compressAvatarFile(file);
      const ext = compressed.type === "image/webp" ? "webp" : "jpg";
      const formData = new FormData();
      formData.append(
        "file",
        new File([compressed], `avatar.${ext}`, { type: compressed.type })
      );

      const res = await fetch("/api/profile/avatar", {
        method: "POST",
        body: formData,
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error ?? "Não foi possível enviar sua foto.");
        return;
      }
      setAvatarUrl(data.url);
      await refreshUser();
      setAvatarMsg("Foto de perfil atualizada!");
    } catch {
      setErrorMsg("Falha ao processar a foto. Tente outra imagem.");
    } finally {
      setUploadingAvatar(false);
      if (avatarInputRef.current) avatarInputRef.current.value = "";
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaved(false);
    setErrorMsg(null);
    setSaving(true);
    try {
      const res = await fetch("/api/auth/me", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name,
          phone,
          defaultAddress,
          neighborhood,
          addressReference,
          deliveryNotes,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error ?? "Não foi possível salvar suas informações.");
        return;
      }
      await refreshUser();
      setSaved(true);
    } finally {
      setSaving(false);
    }
  };

  const handleLogout = async () => {
    await logout();
    router.push("/");
    router.refresh();
  };

  if (loading) {
    return (
      <AppShell>
        <div className="p-10 text-center text-sm text-slate-500">
          Carregando perfil...
        </div>
      </AppShell>
    );
  }

  if (!user) {
    return (
      <AppShell>
        <div className="mx-auto max-w-md px-4 py-12 text-center">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-emerald-50 text-[#1B6B44]">
            <User className="h-7 w-7" />
          </div>
          <h1 className="mt-4 font-display text-xl font-extrabold text-[#1E293B]">
            Acesse sua conta
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Você pode fazer compras sem conta, mas criando seu perfil você salva
            sua foto, endereço, ponto de referência e acompanha todos os seus
            pedidos.
          </p>
          <div className="mt-5 flex flex-col gap-2.5">
            <Link
              href="/entrar"
              className="flex min-h-12 items-center justify-center rounded-xl bg-[#1B6B44] font-display text-sm font-bold text-white"
            >
              Entrar
            </Link>
            <Link
              href="/cadastro"
              className="flex min-h-12 items-center justify-center rounded-xl border border-slate-200 bg-white font-display text-sm font-bold text-[#1E293B]"
            >
              Criar conta de morador
            </Link>
            <Link
              href="/pedidos"
              className="mt-2 inline-flex items-center justify-center gap-1.5 font-display text-xs font-bold text-[#1B6B44] hover:underline"
            >
              <ClipboardList className="h-4 w-4" />
              Acompanhar pedido pelo número
            </Link>
          </div>
        </div>
      </AppShell>
    );
  }

  return (
    <AppShell>
      <div className="mx-auto max-w-2xl space-y-5 px-4 pt-4 md:px-0 md:pt-6">
        {/* Cabeçalho do Perfil com Foto + Upload */}
        <section className="rounded-3xl border border-slate-200/80 bg-white p-5 shadow-xs">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-4">
              <div className="relative">
                <input
                  ref={avatarInputRef}
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  onChange={handleAvatarChange}
                  className="hidden"
                />
                {avatarUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={avatarUrl}
                    alt={user.name}
                    className="h-16 w-16 rounded-2xl border-2 border-emerald-200 object-cover shadow-xs"
                  />
                ) : (
                  <span className="flex h-16 w-16 items-center justify-center rounded-2xl bg-emerald-50 font-display text-lg font-extrabold text-[#1B6B44]">
                    {user.name.slice(0, 2).toUpperCase()}
                  </span>
                )}
                <button
                  type="button"
                  disabled={uploadingAvatar}
                  onClick={() => avatarInputRef.current?.click()}
                  aria-label="Alterar foto de perfil"
                  className="absolute -bottom-1.5 -right-1.5 flex h-8 w-8 items-center justify-center rounded-full border-2 border-white bg-[#1B6B44] text-white shadow-sm hover:bg-[#145335] disabled:opacity-60"
                >
                  {uploadingAvatar ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Camera className="h-3.5 w-3.5" />
                  )}
                </button>
              </div>

              <div>
                <h1 className="font-display text-lg font-extrabold text-[#1E293B]">
                  {user.name}
                </h1>
                <p className="text-xs text-slate-500">{user.email}</p>
                <button
                  type="button"
                  disabled={uploadingAvatar}
                  onClick={() => avatarInputRef.current?.click()}
                  className="mt-1 inline-flex items-center gap-1 font-display text-xs font-bold text-[#1B6B44] hover:underline"
                >
                  <Camera className="h-3.5 w-3.5" />
                  {avatarUrl ? "Trocar foto do perfil" : "Adicionar foto de perfil"}
                </button>
              </div>
            </div>

            <button
              type="button"
              onClick={handleLogout}
              className="inline-flex min-h-10 items-center gap-1.5 rounded-xl border border-slate-200 px-3.5 font-display text-xs font-bold text-slate-600 hover:bg-rose-50 hover:text-rose-700"
            >
              <LogOut className="h-4 w-4" />
              Sair
            </button>
          </div>

          {avatarMsg && (
            <p className="mt-3 flex items-center gap-1.5 rounded-xl bg-emerald-50 px-3 py-2 text-xs font-bold text-[#1B6B44]">
              <CheckCircle2 className="h-4 w-4" />
              {avatarMsg}
            </p>
          )}

          {/* Barra visual de complemento do cadastro */}
          <div className="mt-4 rounded-2xl border border-emerald-100 bg-emerald-50/50 p-3.5">
            <div className="flex items-center justify-between text-xs">
              <span className="flex items-center gap-1.5 font-display font-extrabold text-[#1B6B44]">
                <Sparkles className="h-3.5 w-3.5 text-[#F59E0B]" />
                Cadastro {profileCompletion.percent}% completo
              </span>
              <span className="font-semibold text-slate-500">
                {profileCompletion.percent === 100
                  ? "Tudo pronto para entregas rápidas!"
                  : "Complemente para agilizar suas compras"}
              </span>
            </div>
            <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-emerald-100">
              <div
                className="h-full rounded-full bg-[#1B6B44] transition-all duration-300"
                style={{ width: `${profileCompletion.percent}%` }}
              />
            </div>
            {profileCompletion.missing.length > 0 && (
              <div className="mt-2 flex flex-wrap gap-1.5">
                {profileCompletion.missing.map((item) => (
                  <span
                    key={item}
                    className="rounded-full border border-emerald-200 bg-white px-2.5 py-0.5 text-[11px] font-semibold text-slate-600"
                  >
                    + {item}
                  </span>
                ))}
              </div>
            )}
          </div>
        </section>

        {/* Cartão Visual de Destaque — MEUS PEDIDOS */}
        <section className="overflow-hidden rounded-3xl border border-emerald-200/80 bg-gradient-to-br from-[#1B6B44] to-[#145335] p-5 text-white shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-white/15">
                <ClipboardList className="h-6 w-6 text-white" />
              </span>
              <div>
                <h2 className="font-display text-lg font-extrabold">
                  Meus Pedidos
                </h2>
                <p className="text-xs text-emerald-100">
                  Acompanhe entregas em tempo real, comprovantes e histórico
                </p>
              </div>
            </div>
            <Link
              href="/pedidos"
              className="inline-flex min-h-11 items-center gap-1.5 rounded-xl bg-white px-4 font-display text-xs font-extrabold text-[#1B6B44] shadow-xs hover:bg-emerald-50"
            >
              Ver todos os pedidos
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>

          {recentOrders.length > 0 && (
            <div className="mt-4 space-y-2 border-t border-white/15 pt-3.5">
              <p className="font-display text-[11px] font-bold uppercase tracking-wider text-emerald-200">
                Pedidos recentes
              </p>
              {recentOrders.map((order) => {
                const meta = ORDER_STATUS_META[order.status];
                return (
                  <Link
                    key={order.id}
                    href={`/pedidos/${encodeURIComponent(
                      order.code.replace(/^#/, "")
                    )}`}
                    className="flex items-center justify-between rounded-2xl bg-white/10 px-3.5 py-2.5 text-xs transition hover:bg-white/15"
                  >
                    <div>
                      <p className="font-display font-extrabold text-white">
                        {order.code} • {order.storeName}
                      </p>
                      <p className="text-emerald-100">
                        {meta.label} • {formatBRL(order.totalCents)}
                      </p>
                    </div>
                    <ArrowRight className="h-4 w-4 text-emerald-200" />
                  </Link>
                );
              })}
            </div>
          )}
        </section>

        {/* Atalho exclusivo caso a conta já seja Lojista ou Admin */}
        {user.role === "MERCHANT" && (
          <Link
            href={
              user.storeStatus === "APPROVED"
                ? "/lojista"
                : "/lojista/aguardando-aprovacao"
            }
            className="flex items-center justify-between rounded-2xl border border-emerald-200 bg-emerald-50/70 p-4 hover:bg-emerald-100/70"
          >
            <div className="flex items-center gap-3">
              <Store className="h-5 w-5 text-[#1B6B44]" />
              <div>
                <p className="font-display text-sm font-extrabold text-[#1B6B44]">
                  Painel do Comerciante
                </p>
                <p className="text-xs text-emerald-800">
                  {user.storeStatus === "APPROVED"
                    ? "Gerenciar pedidos, estoque e catálogo"
                    : "Ver status da aprovação"}
                </p>
              </div>
            </div>
            <ArrowRight className="h-4 w-4 text-[#1B6B44]" />
          </Link>
        )}

        {user.role === "ADMIN" && (
          <Link
            href="/admin"
            className="flex items-center justify-between rounded-2xl border border-amber-300 bg-amber-50 p-4 hover:bg-amber-100/70"
          >
            <div className="flex items-center gap-3">
              <ShieldCheck className="h-5 w-5 text-amber-800" />
              <div>
                <p className="font-display text-sm font-extrabold text-amber-900">
                  Painel Administrador
                </p>
                <p className="text-xs text-amber-800">
                  Gerenciar lojas, cidades e aprovações
                </p>
              </div>
            </div>
            <ArrowRight className="h-4 w-4 text-amber-800" />
          </Link>
        )}

        {/* Formulário de Complemento de Cadastro e Endereço */}
        <form
          onSubmit={handleSave}
          className="space-y-4 rounded-3xl border border-slate-200/80 bg-white p-5 shadow-xs"
        >
          <div className="flex items-center gap-2">
            <MapPin className="h-4 w-4 text-[#1B6B44]" />
            <div>
              <h2 className="font-display text-base font-extrabold text-[#1E293B]">
                Meus Dados e Informações de Entrega
              </h2>
              <p className="text-xs text-slate-500">
                Salve seus detalhes extras para preencher o checkout
                automaticamente na próxima compra.
              </p>
            </div>
          </div>

          {saved && (
            <p className="flex items-center gap-1.5 rounded-xl bg-emerald-50 p-3 text-xs font-bold text-[#1B6B44]">
              <CheckCircle2 className="h-4 w-4" />
              Cadastro atualizado com sucesso!
            </p>
          )}

          {errorMsg && (
            <p className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs font-bold text-rose-700">
              {errorMsg}
            </p>
          )}

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="text-xs font-bold text-slate-600">
                Nome completo
              </label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="mt-1 h-11 w-full rounded-xl border border-slate-200 bg-[#F9FAF8] px-3 text-sm outline-none focus:border-[#1B6B44] focus:bg-white"
              />
            </div>
            <div>
              <label className="text-xs font-bold text-slate-600">
                WhatsApp
              </label>
              <input
                type="tel"
                required
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                className="mt-1 h-11 w-full rounded-xl border border-slate-200 bg-[#F9FAF8] px-3 text-sm outline-none focus:border-[#1B6B44] focus:bg-white"
              />
            </div>
            <div>
              <label className="text-xs font-bold text-slate-600">
                Endereço padrão (rua e número)
              </label>
              <input
                type="text"
                value={defaultAddress}
                onChange={(e) => setDefaultAddress(e.target.value)}
                placeholder="Ex.: Rua das Flores, 120"
                className="mt-1 h-11 w-full rounded-xl border border-slate-200 bg-[#F9FAF8] px-3 text-sm outline-none focus:border-[#1B6B44] focus:bg-white"
              />
            </div>
            <div>
              <label className="text-xs font-bold text-slate-600">Bairro</label>
              <input
                type="text"
                value={neighborhood}
                onChange={(e) => setNeighborhood(e.target.value)}
                placeholder="Ex.: Taperinha / Centro"
                className="mt-1 h-11 w-full rounded-xl border border-slate-200 bg-[#F9FAF8] px-3 text-sm outline-none focus:border-[#1B6B44] focus:bg-white"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="text-xs font-bold text-slate-600">
                Ponto de referência
              </label>
              <input
                type="text"
                value={addressReference}
                onChange={(e) => setAddressReference(e.target.value)}
                placeholder="Ex.: Casa de muro azul, próximo à praça principal"
                className="mt-1 h-11 w-full rounded-xl border border-slate-200 bg-[#F9FAF8] px-3 text-sm outline-none focus:border-[#1B6B44] focus:bg-white"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="text-xs font-bold text-slate-600">
                Observações extras para o entregador
              </label>
              <textarea
                rows={2}
                value={deliveryNotes}
                onChange={(e) => setDeliveryNotes(e.target.value)}
                placeholder="Ex.: Mandar mensagem no WhatsApp quando chegar, ou chamar no portão lateral"
                className="mt-1 w-full rounded-xl border border-slate-200 bg-[#F9FAF8] p-3 text-sm outline-none focus:border-[#1B6B44] focus:bg-white"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={saving}
            className="flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-[#1B6B44] font-display text-sm font-extrabold text-white shadow-sm hover:bg-[#145335] disabled:opacity-60"
          >
            {saving ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Salvando...
              </>
            ) : (
              <>
                <Save className="h-4 w-4" />
                Salvar informações do perfil
              </>
            )}
          </button>
        </form>
      </div>
    </AppShell>
  );
}
