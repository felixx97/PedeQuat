"use client";

/**
 * =============================================================================
 * src/components/merchant/MerchantShell.tsx — Layout do Painel do Comerciante
 * =============================================================================
 * Responsivo para os dois cenários reais de uso:
 * - No CELULAR (balcão do mercadinho): cabeçalho enxuto + barra inferior fixa.
 * - No COMPUTADOR (caixa da loja): menu lateral fixo com acesso direto a
 *   pedidos, catálogo, cadastro rápido, entregas e financeiro.
 */

import React from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Bike,
  ClipboardList,
  ExternalLink,
  FolderTree,
  LayoutDashboard,
  LogOut,
  Package,
  PlusCircle,
  Settings,
  Store as StoreIcon,
  Tag,
  Wallet,
} from "lucide-react";
import { useAuth } from "@/context/AuthContext";

const NAV_LINKS = [
  { href: "/lojista", label: "Visão Geral", icon: LayoutDashboard },
  { href: "/lojista/pedidos", label: "Pedidos", icon: ClipboardList },
  { href: "/lojista/produtos", label: "Catálogo", icon: Package },
  { href: "/lojista/produtos/novo", label: "Novo Produto", icon: PlusCircle },
  { href: "/lojista/categorias", label: "Categorias", icon: FolderTree },
  { href: "/lojista/entregadores", label: "Entregadores", icon: Bike },
  { href: "/lojista/cupons", label: "Cupons", icon: Tag },
  { href: "/lojista/configuracoes", label: "Dados & Horários", icon: Settings },
  { href: "/lojista/financeiro", label: "Financeiro", icon: Wallet },
];

export function MerchantShell({
  storeName,
  storeSlug,
  children,
}: {
  storeName: string;
  storeSlug: string;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const { logout } = useAuth();

  const handleLogout = async () => {
    await logout();
    router.push("/");
    router.refresh();
  };

  return (
    <div className="min-h-dvh bg-[#F9FAF8] text-[#1E293B] md:flex">
      {/* Sidebar Desktop */}
      <aside className="hidden w-64 shrink-0 flex-col justify-between border-r border-slate-200 bg-white p-4 md:flex">
        <div>
          <Link href="/" className="flex items-center gap-2 px-2 pb-4">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/brand/logo-pedequat.jpg"
              alt="PedeQuat"
              className="h-9 w-auto rounded-lg object-contain"
            />
          </Link>

          <div className="mb-4 rounded-xl border border-emerald-200 bg-emerald-50/70 p-3">
            <p className="font-display text-[10px] font-bold uppercase tracking-wider text-[#1B6B44]">
              Painel Lojista
            </p>
            <p className="truncate font-display text-sm font-extrabold text-[#1E293B]">
              {storeName}
            </p>
            <Link
              href={`/loja/${storeSlug}`}
              className="mt-1 inline-flex items-center gap-1 text-xs font-bold text-[#1B6B44] hover:underline"
            >
              Ver minha vitrine
              <ExternalLink className="h-3 w-3" />
            </Link>
          </div>

          <nav className="space-y-1">
            {NAV_LINKS.map((item) => {
              const Icon = item.icon;
              const active =
                item.href === "/lojista"
                  ? pathname === "/lojista"
                  : pathname.startsWith(item.href);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`flex items-center gap-2.5 rounded-xl px-3 py-2.5 font-display text-sm font-bold transition ${
                    active
                      ? "bg-[#1B6B44] text-white shadow-xs"
                      : "text-slate-600 hover:bg-slate-100 hover:text-[#1E293B]"
                  }`}
                >
                  <Icon className="h-4 w-4 shrink-0" />
                  {item.label}
                </Link>
              );
            })}
          </nav>
        </div>

        <button
          type="button"
          onClick={handleLogout}
          className="mt-6 flex items-center gap-2 rounded-xl border border-slate-200 px-3 py-2.5 font-display text-xs font-bold text-slate-600 hover:bg-rose-50 hover:text-rose-700"
        >
          <LogOut className="h-4 w-4" />
          Sair do painel
        </button>
      </aside>

      {/* Coluna principal */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Topo Mobile */}
        <header className="sticky top-0 z-30 flex items-center justify-between border-b border-slate-200 bg-white/95 px-4 py-3 backdrop-blur-md md:hidden">
          <div className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-50 text-[#1B6B44]">
              <StoreIcon className="h-5 w-5" />
            </span>
            <div>
              <p className="font-display text-[10px] font-bold uppercase tracking-wider text-slate-400">
                PedeQuat Delivery
              </p>
              <p className="font-display text-sm font-extrabold text-[#1E293B]">
                Painel Lojista
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <Link
              href={`/loja/${storeSlug}`}
              className="rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-1.5 font-display text-xs font-bold text-[#1B6B44]"
            >
              Ver loja
            </Link>
            <button
              type="button"
              onClick={handleLogout}
              aria-label="Sair"
              className="flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 text-slate-600"
            >
              <LogOut className="h-4 w-4" />
            </button>
          </div>
        </header>

        <main className="mx-auto w-full max-w-4xl flex-1 px-4 pt-4 pb-24 md:px-8 md:py-8">
          {children}
        </main>
      </div>

      {/* Bottom Nav Mobile do Lojista */}
      <nav className="pb-safe fixed bottom-0 left-0 right-0 z-30 border-t border-slate-200 bg-white/95 backdrop-blur-md md:hidden">
        <div className="mx-auto flex max-w-lg items-center justify-around px-2 pt-2">
          {[
            { href: "/lojista", label: "Painel", icon: LayoutDashboard },
            { href: "/lojista/pedidos", label: "Pedidos", icon: ClipboardList },
            { href: "/lojista/produtos", label: "Catálogo", icon: Package },
            {
              href: "/lojista/produtos/novo",
              label: "Cadastrar",
              icon: PlusCircle,
            },
            { href: "/", label: "Vitrine", icon: StoreIcon },
          ].map((item) => {
            const Icon = item.icon;
            const active =
              item.href === "/lojista" || item.href === "/"
                ? pathname === item.href
                : pathname.startsWith(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`flex min-h-12 min-w-14 flex-col items-center justify-center gap-0.5 text-[11px] font-bold ${
                  active ? "text-[#1B6B44]" : "text-slate-500"
                }`}
              >
                <span
                  className={`flex h-7 w-10 items-center justify-center rounded-full ${
                    active ? "bg-emerald-50 text-[#1B6B44]" : ""
                  }`}
                >
                  <Icon className="h-5 w-5" />
                </span>
                <span className="font-display">{item.label}</span>
              </Link>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
