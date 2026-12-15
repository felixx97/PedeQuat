"use client";

/**
 * =============================================================================
 * src/app/entrar/page.tsx — Login Unificado (Cliente, Comerciante e Admin)
 * =============================================================================
 * SEGURANÇA:
 * - A senha é enviada por HTTPS/POST para `/api/auth/login` e verificada
 *   exclusivamente no servidor com bcryptjs.
 * - O servidor grava um cookie `HttpOnly` assinado e redireciona cada perfil
 *   para sua área (Cliente -> `/`, Comerciante aprovado -> `/lojista`,
 *   Comerciante pendente -> `/lojista/aguardando-aprovacao`, Admin -> `/admin`).
 */

import React, { Suspense, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { ArrowRight, Eye, EyeOff, Loader2, Lock, Mail } from "lucide-react";
import { AppShell } from "@/components/layout/AppShell";
import { useAuth } from "@/context/AuthContext";

function LoginFormContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const nextUrl = searchParams.get("next");
  const { refreshUser } = useAuth();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setLoading(true);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error ?? "Não foi possível entrar.");
        return;
      }

      await refreshUser();
      const target =
        nextUrl && nextUrl.startsWith("/") ? nextUrl : data.redirectTo || "/";
      router.push(target);
      router.refresh();
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="mx-auto max-w-md px-4 py-8 md:py-12">
      <div className="rounded-3xl border border-slate-200/80 bg-white p-6 shadow-sm">
        <div className="text-center">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/brand/logo-pedequat.jpg?v=4"
            alt="PedeQuat"
            className="mx-auto h-14 w-auto rounded-xl object-contain"
          />
          <h1 className="mt-4 font-display text-2xl font-extrabold text-[#1E293B]">
            Entrar no PedeQuat
          </h1>
          <p className="mt-1 text-xs text-slate-500">
            Acesse sua conta de morador, painel do comerciante ou administração.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          <div>
            <label
              htmlFor="login-email"
              className="text-xs font-bold text-slate-600"
            >
              E-mail
            </label>
            <div className="relative mt-1">
              <Mail className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                id="login-email"
                type="email"
                required
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="voce@exemplo.com"
                className="h-12 w-full rounded-xl border border-slate-200 bg-[#F9FAF8] pl-10 pr-4 text-sm outline-none focus:border-[#1B6B44] focus:bg-white"
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="login-password"
              className="text-xs font-bold text-slate-600"
            >
              Senha
            </label>
            <div className="relative mt-1">
              <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                id="login-password"
                type={showPassword ? "text" : "password"}
                required
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Sua senha"
                className="h-12 w-full rounded-xl border border-slate-200 bg-[#F9FAF8] pl-10 pr-11 text-sm outline-none focus:border-[#1B6B44] focus:bg-white"
              />
              <button
                type="button"
                onClick={() => setShowPassword((v) => !v)}
                aria-label={showPassword ? "Ocultar senha" : "Mostrar senha"}
                className="absolute right-2.5 top-1/2 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-200/60 hover:text-slate-700"
              >
                {showPassword ? (
                  <EyeOff className="h-4 w-4" />
                ) : (
                  <Eye className="h-4 w-4" />
                )}
              </button>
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
                Verificando...
              </>
            ) : (
              <>
                Entrar
                <ArrowRight className="h-4 w-4" />
              </>
            )}
          </button>
        </form>

        <div className="mt-6 border-t border-slate-100 pt-5 text-center text-xs">
          <p className="text-slate-600">
            Ainda não tem conta de morador?{" "}
            <Link
              href="/cadastro"
              className="font-display font-extrabold text-[#1B6B44] hover:underline"
            >
              Criar conta grátis
            </Link>
          </p>
        </div>
      </div>

      {/* Aviso didático: apenas em ambiente local de desenvolvimento (nunca vai para produção) */}
      {process.env.NODE_ENV !== "production" && (
        <div className="mt-4 rounded-2xl border border-slate-200 bg-white p-4 text-xs text-slate-600">
          <p className="font-display font-extrabold text-[#1E293B]">
            Contas de teste para demonstração local (TCC):
          </p>
          <ul className="mt-2 space-y-1">
            <li>
              <strong>Lojista aprovado (Mercadinho do Abraão):</strong>{" "}
              <code className="rounded bg-slate-100 px-1">
                lojista@mercadinhodoabraao.com.br
              </code>{" "}
              / <code className="rounded bg-slate-100 px-1">Lojista@2026</code>
            </li>
            <li>
              <strong>Cliente:</strong>{" "}
              <code className="rounded bg-slate-100 px-1">
                carlos.silva@exemplo.com
              </code>{" "}
              / <code className="rounded bg-slate-100 px-1">Cliente@2026</code>
            </li>
            <li>
              <strong>Administrador:</strong> use o e-mail e a senha configurados
              no seu arquivo privado <code className="rounded bg-slate-100 px-1">.env.local</code>.
            </li>
          </ul>
        </div>
      )}
    </div>
  );
}

export default function LoginPage() {
  return (
    <AppShell hideFloatingCart>
      <Suspense fallback={<div className="p-8 text-center text-sm">Carregando...</div>}>
        <LoginFormContent />
      </Suspense>
    </AppShell>
  );
}
