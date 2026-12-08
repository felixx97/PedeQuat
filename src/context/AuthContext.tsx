"use client";

/**
 * =============================================================================
 * src/context/AuthContext.tsx — Estado do Usuário Logado no Front-End
 * =============================================================================
 * IMPORTANTE DE SEGURANÇA:
 * Este contexto NUNCA guarda senhas nem tokens secretos no navegador.
 * Ele apenas pergunta ao servidor (`GET /api/auth/me`) quem está autenticado
 * pelo cookie HttpOnly, recebendo apenas os dados públicos (`PublicUser`).
 */

import React, { createContext, useCallback, useContext, useEffect, useState } from "react";
import type { PublicUser } from "@/types/domain";

interface AuthContextValue {
  user: PublicUser | null;
  loading: boolean;
  refreshUser: () => Promise<void>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({
  children,
  initialUser = null,
}: {
  children: React.ReactNode;
  initialUser?: PublicUser | null;
}) {
  const [user, setUser] = useState<PublicUser | null>(initialUser);
  const [loading, setLoading] = useState(!initialUser);

  const refreshUser = useCallback(async () => {
    try {
      const res = await fetch("/api/auth/me", { cache: "no-store" });
      if (res.ok) {
        const data = await res.json();
        setUser(data.user ?? null);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshUser();
  }, [refreshUser]);

  const logout = useCallback(async () => {
    await fetch("/api/auth/logout", { method: "POST" });
    // Limpa sacola, histórico local e dados salvos de checkout ao sair da conta
    // (boa prática de privacidade: impede vazamento de sacola entre contas)
    try {
      localStorage.removeItem("pedequat_cart_v1");
      localStorage.removeItem("pedequat_recent_orders_v1");
      localStorage.removeItem("pedequat_quick_customer_v1");
    } catch {
      // Ignora caso localStorage esteja indisponível
    }
    window.dispatchEvent(new Event("pedequat:session-reset"));
    setUser(null);
  }, []);

  return (
    <AuthContext.Provider value={{ user, loading, refreshUser, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error("useAuth deve ser usado dentro de <AuthProvider>");
  }
  return ctx;
}
