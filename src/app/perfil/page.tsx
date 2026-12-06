"use client";

/**
 * =============================================================================
 * src/app/perfil/page.tsx — Perfil do Usuário (Morador / Atalhos de Conta)
 * =============================================================================
 */

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  CheckCircle2,
  ClipboardList,
  LogOut,
  Save,
  ShieldCheck,
  Store,
  User,
} from "lucide-react";
import { AppShell } from "@/components/layout/AppShell";
import { useAuth } from "@/context/AuthContext";

export default function ProfilePage() {
  const router = useRouter();
  const { user, loading, refreshUser, logout } = useAuth();

  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [defaultAddress, setDefaultAddress] = useState("");
  const [neighborhood, setNeighborhood] = useState("");
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    if (user) {
      setName(user.name);
      setPhone(user.phone);
      setDefaultAddress(user.defaultAddress ?? "");
      setNeighborhood(user.neighborhood ?? "");
    }
  }, [user]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaved(false);
    const res = await fetch("/api/auth/me", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name, phone, defaultAddress, neighborhood }),
    });
    if (res.ok) {
      await refreshUser();
      setSaved(true);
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
            Você pode fazer compras sem conta, mas entrando fica mais fácil
            salvar seu endereço e histórico.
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
          </div>
        </div>
      </AppShell>
    );
  }

  return (
    <AppShell>
      <div className="mx-auto max-w-xl space-y-5 px-4 pt-4 md:px-0 md:pt-6">
        <div className="flex items-center justify-between rounded-2xl border border-slate-200 bg-white p-4">
          <div className="flex items-center gap-3">
            <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-emerald-50 font-display text-base font-extrabold text-[#1B6B44]">
              {user.name.slice(0, 2).toUpperCase()}
            </span>
            <div>
              <h1 className="font-display text-lg font-extrabold text-[#1E293B]">
                {user.name}
              </h1>
              <p className="text-xs text-slate-500">{user.email}</p>
            </div>
          </div>

          <button
            type="button"
            onClick={handleLogout}
            className="inline-flex min-h-10 items-center gap-1.5 rounded-xl border border-slate-200 px-3 font-display text-xs font-bold text-slate-600 hover:bg-rose-50 hover:text-rose-700"
          >
            <LogOut className="h-4 w-4" />
            Sair
          </button>
        </div>

        {/* Atalhos conforme o papel da conta */}
        <div className="grid gap-3 sm:grid-cols-2">
          <Link
            href="/pedidos"
            className="flex items-center gap-3 rounded-2xl border border-slate-200 bg-white p-4 hover:border-emerald-300"
          >
            <ClipboardList className="h-5 w-5 text-[#1B6B44]" />
            <div>
              <p className="font-display text-sm font-extrabold text-[#1E293B]">
                Meus Pedidos
              </p>
              <p className="text-xs text-slate-500">Acompanhar compras</p>
            </div>
          </Link>

          {user.role === "MERCHANT" ? (
            <Link
              href={
                user.storeStatus === "APPROVED"
                  ? "/lojista"
                  : "/lojista/aguardando-aprovacao"
              }
              className="flex items-center gap-3 rounded-2xl border border-emerald-200 bg-emerald-50/70 p-4"
            >
              <Store className="h-5 w-5 text-[#1B6B44]" />
              <div>
                <p className="font-display text-sm font-extrabold text-[#1B6B44]">
                  Painel do Comerciante
                </p>
                <p className="text-xs text-emerald-800">
                  {user.storeStatus === "APPROVED"
                    ? "Gerenciar pedidos e catálogo"
                    : "Ver status da aprovação"}
                </p>
              </div>
            </Link>
          ) : user.role === "ADMIN" ? (
            <Link
              href="/admin"
              className="flex items-center gap-3 rounded-2xl border border-amber-300 bg-amber-50 p-4"
            >
              <ShieldCheck className="h-5 w-5 text-amber-800" />
              <div>
                <p className="font-display text-sm font-extrabold text-amber-900">
                  Painel Administrador
                </p>
                <p className="text-xs text-amber-800">
                  Aprovar solicitações de lojas
                </p>
              </div>
            </Link>
          ) : (
            <Link
              href="/seja-parceiro"
              className="flex items-center gap-3 rounded-2xl border border-emerald-200 bg-emerald-50/70 p-4"
            >
              <Store className="h-5 w-5 text-[#1B6B44]" />
              <div>
                <p className="font-display text-sm font-extrabold text-[#1B6B44]">
                  Cadastrar meu comércio
                </p>
                <p className="text-xs text-emerald-800">
                  Solicitar entrada no PedeQuat
                </p>
              </div>
            </Link>
          )}
        </div>

        {/* Edição de dados e endereço padrão */}
        <form
          onSubmit={handleSave}
          className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5"
        >
          <h2 className="font-display text-base font-extrabold text-[#1E293B]">
            Meus Dados e Endereço em Quatipuru
          </h2>

          {saved && (
            <p className="flex items-center gap-1.5 rounded-xl bg-emerald-50 p-3 text-xs font-bold text-[#1B6B44]">
              <CheckCircle2 className="h-4 w-4" />
              Dados atualizados com sucesso!
            </p>
          )}

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="text-xs font-bold text-slate-600">Nome</label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="mt-1 h-11 w-full rounded-xl border border-slate-200 bg-[#F9FAF8] px-3 text-sm outline-none focus:border-[#1B6B44]"
              />
            </div>
            <div>
              <label className="text-xs font-bold text-slate-600">WhatsApp</label>
              <input
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                className="mt-1 h-11 w-full rounded-xl border border-slate-200 bg-[#F9FAF8] px-3 text-sm outline-none focus:border-[#1B6B44]"
              />
            </div>
            <div>
              <label className="text-xs font-bold text-slate-600">
                Endereço padrão
              </label>
              <input
                type="text"
                value={defaultAddress}
                onChange={(e) => setDefaultAddress(e.target.value)}
                placeholder="Rua das Flores, 120"
                className="mt-1 h-11 w-full rounded-xl border border-slate-200 bg-[#F9FAF8] px-3 text-sm outline-none focus:border-[#1B6B44]"
              />
            </div>
            <div>
              <label className="text-xs font-bold text-slate-600">Bairro</label>
              <input
                type="text"
                value={neighborhood}
                onChange={(e) => setNeighborhood(e.target.value)}
                placeholder="Taperinha / Centro"
                className="mt-1 h-11 w-full rounded-xl border border-slate-200 bg-[#F9FAF8] px-3 text-sm outline-none focus:border-[#1B6B44]"
              />
            </div>
          </div>

          <button
            type="submit"
            className="flex min-h-11 w-full items-center justify-center gap-2 rounded-xl bg-[#1B6B44] font-display text-sm font-bold text-white hover:bg-[#145335]"
          >
            <Save className="h-4 w-4" />
            Salvar dados
          </button>
        </form>
      </div>
    </AppShell>
  );
}
