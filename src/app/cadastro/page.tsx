"use client";

/**
 * =============================================================================
 * src/app/cadastro/page.tsx — Cadastro Livre de Moradores / Clientes
 * =============================================================================
 * Moradores podem comprar sem conta (RNF01) ou criar uma conta gratuita aqui
 * com liberação imediata para salvar endereço e histórico de pedidos.
 * Comerciantes têm um fluxo próprio em `/seja-parceiro` que exige aprovação.
 */

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight, Eye, EyeOff, Loader2, UserPlus } from "lucide-react";
import { AppShell } from "@/components/layout/AppShell";
import { useAuth } from "@/context/AuthContext";

export default function CustomerRegisterPage() {
  const router = useRouter();
  const { refreshUser } = useAuth();

  const [form, setForm] = useState({
    name: "",
    email: "",
    phone: "",
    password: "",
    defaultAddress: "",
    neighborhood: "",
  });
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setLoading(true);
    try {
      const res = await fetch("/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error ?? "Não foi possível criar sua conta.");
        return;
      }
      await refreshUser();
      router.push("/perfil");
      router.refresh();
    } finally {
      setLoading(false);
    }
  };

  return (
    <AppShell hideFloatingCart>
      <div className="mx-auto max-w-md px-4 py-8">
        <div className="rounded-3xl border border-slate-200/80 bg-white p-6 shadow-sm">
          <div className="flex items-center gap-3">
            <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-emerald-50 text-[#1B6B44]">
              <UserPlus className="h-5 w-5" />
            </span>
            <div>
              <h1 className="font-display text-xl font-extrabold text-[#1E293B]">
                Criar conta de morador
              </h1>
              <p className="text-xs text-slate-500">
                Acesso imediato para salvar seu endereço e pedidos em Quatipuru.
              </p>
            </div>
          </div>

          <form onSubmit={handleSubmit} className="mt-5 space-y-3.5">
            <div>
              <label className="text-xs font-bold text-slate-600">
                Nome Completo *
              </label>
              <input
                type="text"
                required
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                placeholder="Ex.: Maria Oliveira"
                className="mt-1 h-11 w-full rounded-xl border border-slate-200 bg-[#F9FAF8] px-3.5 text-sm outline-none focus:border-[#1B6B44] focus:bg-white"
              />
            </div>

            <div>
              <label className="text-xs font-bold text-slate-600">
                WhatsApp / Celular *
              </label>
              <input
                type="tel"
                required
                value={form.phone}
                onChange={(e) => setForm({ ...form, phone: e.target.value })}
                placeholder="(91) 98765-4321"
                className="mt-1 h-11 w-full rounded-xl border border-slate-200 bg-[#F9FAF8] px-3.5 text-sm outline-none focus:border-[#1B6B44] focus:bg-white"
              />
            </div>

            <div>
              <label className="text-xs font-bold text-slate-600">
                E-mail *
              </label>
              <input
                type="email"
                required
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
                placeholder="voce@exemplo.com"
                className="mt-1 h-11 w-full rounded-xl border border-slate-200 bg-[#F9FAF8] px-3.5 text-sm outline-none focus:border-[#1B6B44] focus:bg-white"
              />
            </div>

            <div>
              <label className="text-xs font-bold text-slate-600">
                Senha (mín. 6 caracteres) *
              </label>
              <div className="relative mt-1">
                <input
                  type={showPassword ? "text" : "password"}
                  required
                  minLength={6}
                  value={form.password}
                  onChange={(e) => setForm({ ...form, password: e.target.value })}
                  placeholder="Crie uma senha segura"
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

            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="text-xs font-bold text-slate-600">
                  Rua e número
                </label>
                <input
                  type="text"
                  value={form.defaultAddress}
                  onChange={(e) =>
                    setForm({ ...form, defaultAddress: e.target.value })
                  }
                  placeholder="Rua das Flores, 120"
                  className="mt-1 h-11 w-full rounded-xl border border-slate-200 bg-[#F9FAF8] px-3 text-sm outline-none focus:border-[#1B6B44]"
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
                  placeholder="Centro / Taperinha"
                  className="mt-1 h-11 w-full rounded-xl border border-slate-200 bg-[#F9FAF8] px-3 text-sm outline-none focus:border-[#1B6B44]"
                />
              </div>
            </div>

            {errorMsg && (
              <div className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs font-bold text-rose-700">
                {errorMsg}
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-[#1B6B44] font-display text-sm font-extrabold text-white shadow-sm hover:bg-[#145335] disabled:opacity-60"
            >
              {loading ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Criando conta...
                </>
              ) : (
                <>
                  Criar minha conta
                  <ArrowRight className="h-4 w-4" />
                </>
              )}
            </button>
          </form>

          <div className="mt-5 border-t border-slate-100 pt-4 text-center text-xs">
            <p className="text-slate-500">
              Já tem conta?{" "}
              <Link href="/entrar" className="font-bold text-[#1B6B44] hover:underline">
                Entrar agora
              </Link>
            </p>
          </div>
        </div>
      </div>
    </AppShell>
  );
}
