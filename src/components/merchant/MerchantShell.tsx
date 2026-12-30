"use client";

/**
 * =============================================================================
 * src/components/merchant/MerchantShell.tsx — Layout do Painel do Comerciante
 * =============================================================================
 * Experiência fluida mobile-first e desktop:
 * - No CELULAR: mantém SEMPRE a mesma barra inferior unificada do app
 *   (Início | Busca | Pedidos | Admin | Perfil) para o lojista nunca perder
 *   referência de navegação.
 * - Ao abrir qualquer subação (Atender Pedidos, Cadastrar Produto, Catálogo,
 *   Categorias, Entregadores, Cupons, Configurações, Financeiro), a tela sobe
 *   como um painel/sheet fluido (`animate-sheet-up`) com botão claro de
 *   "← Voltar" e "X" de fechar no topo.
 */

import React, { useEffect } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  ArrowLeft,
  Bike,
  ClipboardList,
  ExternalLink,
  FolderTree,
  Home,
  LayoutDashboard,
  LogOut,
  Package,
  PlusCircle,
  Search,
  Settings,
  Store as StoreIcon,
  Tag,
  User,
  Wallet,
  X,
} from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import {
  getPreviousVisitedRoute,
  getTabLastPath,
  popVisitedRoute,
  pushVisitedRoute,
  saveRouteScroll,
  saveTabLastPath,
} from "@/lib/nav-state";
import { NotificationBell } from "@/components/ui/NotificationBell";

const NAV_LINKS = [
  { href: "/lojista", label: "Visão Geral", icon: LayoutDashboard },
  { href: "/lojista/pedidos", label: "Pedidos", icon: ClipboardList },
  { href: "/lojista/produtos", label: "Catálogo", icon: Package },
  { href: "/lojista/produtos/novo", label: "Novo Produto", icon: PlusCircle },
  { href: "/lojista/categorias", label: "Categorias", icon: FolderTree },
  { href: "/lojista/entregadores", label: "Entregadores", icon: Bike },
  { href: "/lojista/cupons", label: "Cupons", icon: Tag },
  { href: "/lojista/configuracoes", label: "Perfil, Logo & Cores", icon: Settings },
  { href: "/lojista/financeiro", label: "Financeiro", icon: Wallet },
];

function getSubpageMeta(pathname: string): {
  title: string;
  backHref: string;
} {
  if (pathname === "/lojista/produtos/novo") {
    return { title: "Cadastrar Produto", backHref: "/lojista/produtos" };
  }
  if (pathname.startsWith("/lojista/produtos/") && pathname.endsWith("/editar")) {
    return { title: "Editar Produto", backHref: "/lojista/produtos" };
  }
  if (pathname.startsWith("/lojista/produtos")) {
    return { title: "Catálogo & Preços", backHref: "/lojista" };
  }
  if (pathname.startsWith("/lojista/pedidos")) {
    return { title: "Atender Pedidos", backHref: "/lojista" };
  }
  if (pathname.startsWith("/lojista/categorias")) {
    return { title: "Categorias da Loja", backHref: "/lojista" };
  }
  if (pathname.startsWith("/lojista/entregadores")) {
    return { title: "Entregadores Parceiros", backHref: "/lojista" };
  }
  if (pathname.startsWith("/lojista/cupons")) {
    return { title: "Promoções & Cupons", backHref: "/lojista" };
  }
  if (pathname.startsWith("/lojista/configuracoes")) {
    return { title: "Perfil, Logo, Cores & Horários", backHref: "/lojista" };
  }
  if (pathname.startsWith("/lojista/financeiro")) {
    return { title: "Extrato & Financeiro", backHref: "/lojista" };
  }
  return { title: "Painel Lojista", backHref: "/lojista" };
}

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

  const isSubpage = pathname !== "/lojista";
  const subpageMeta = getSubpageMeta(pathname);

  // Mantém pilha real de rotas do lojista e última rota da aba Admin
  useEffect(() => {
    pushVisitedRoute(pathname);
    saveTabLastPath("merchant", pathname);

    let scrollTimer: number | null = null;
    const onScroll = () => {
      if (scrollTimer !== null) return;
      scrollTimer = window.setTimeout(() => {
        scrollTimer = null;
        saveRouteScroll(pathname);
      }, 120);
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      window.removeEventListener("scroll", onScroll);
      if (scrollTimer !== null) window.clearTimeout(scrollTimer);
      saveRouteScroll(pathname);
    };
  }, [pathname]);

  /**
   * Botão "← Voltar" inteligente: retorna EXATAMENTE para a tela anterior de onde
   * o lojista veio (ex.: veio de `/lojista` para `/lojista/produtos/novo` -> volta
   * para `/lojista` na mesma posição de scroll; veio de `/lojista/produtos` ->
   * volta para `/lojista/produtos` no mesmo scroll e filtro).
   */
  const handleSubpageBack = () => {
    saveRouteScroll(pathname);
    const prev = getPreviousVisitedRoute(pathname);
    popVisitedRoute(pathname);
    const target =
      prev && prev.startsWith("/lojista") ? prev : subpageMeta.backHref;
    router.push(target, { scroll: false });
  };

  const handleCloseToDashboard = () => {
    saveRouteScroll(pathname);
    saveTabLastPath("merchant", "/lojista");
    router.push("/lojista", { scroll: false });
  };

  const handleGoToExploreTab = () => {
    saveRouteScroll(pathname);
    const remembered = getTabLastPath("explore");
    const target = remembered && remembered.startsWith("/") ? remembered : "/";
    router.push(target, { scroll: false });
  };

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
          <div className="flex items-center justify-between gap-2 px-2 pb-4">
            <Link href="/" className="flex items-center gap-2">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/brand/logo-pedequat.jpg?v=4"
                alt="PedeQuat"
                className="h-9 w-auto rounded-lg object-contain"
              />
            </Link>
            <NotificationBell compact />
          </div>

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
        {/* Topo Mobile limpo */}
        <header className="sticky top-0 z-30 flex items-center justify-between border-b border-slate-200 bg-white/95 px-4 py-3 backdrop-blur-md md:hidden">
          <div className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-50 text-[#1B6B44]">
              <StoreIcon className="h-5 w-5" />
            </span>
            <div className="min-w-0">
              <p className="font-display text-[10px] font-bold uppercase tracking-wider text-slate-400">
                PedeQuat Delivery
              </p>
              <p className="font-display text-sm font-extrabold text-[#1E293B]">
                Painel Lojista
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <NotificationBell compact />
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

        {/* Área de conteúdo: dashboard direto OU sheet/popup fluido com Voltar + X */}
        {isSubpage ? (
          <main className="mx-auto w-full max-w-4xl flex-1 pb-24 pt-2 md:px-8 md:py-8">
            <div className="animate-sheet-up min-h-[calc(100dvh-130px)] rounded-t-3xl border border-slate-200/80 bg-white shadow-[0_-10px_30px_rgba(15,23,42,0.07)] md:min-h-0 md:rounded-3xl md:shadow-sm">
              {/* Barra superior do sheet com alça visual, botão Voltar e X de fechar */}
              <div className="sticky top-[53px] z-20 rounded-t-3xl border-b border-slate-100 bg-white/95 px-4 pb-3 pt-2.5 backdrop-blur-md md:top-0">
                <div className="mx-auto mb-2.5 h-1.5 w-11 rounded-full bg-slate-200 md:hidden" />
                <div className="flex items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={handleSubpageBack}
                    className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-slate-200 bg-[#F9FAF8] px-3 font-display text-xs font-extrabold text-[#1E293B] transition hover:border-emerald-300 hover:bg-emerald-50 hover:text-[#1B6B44]"
                  >
                    <ArrowLeft className="h-4 w-4" />
                    Voltar
                  </button>

                  <span className="truncate font-display text-xs font-extrabold uppercase tracking-wider text-slate-500">
                    {subpageMeta.title}
                  </span>

                  <button
                    type="button"
                    onClick={handleCloseToDashboard}
                    aria-label="Fechar e voltar ao painel"
                    className="flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 bg-[#F9FAF8] text-slate-600 transition hover:bg-rose-50 hover:text-rose-700"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
              </div>

              <div className="p-4 md:p-6">{children}</div>
            </div>
          </main>
        ) : (
          <main className="mx-auto w-full max-w-4xl flex-1 px-4 pb-24 pt-4 md:px-8 md:py-8">
            {children}
          </main>
        )}
      </div>

      {/* Bottom Nav Mobile FLUTUANTE UNIFICADO (com memória de abas) */}
      <nav
        aria-label="Navegação principal"
        className="pointer-events-none fixed inset-x-0 bottom-0 z-40 px-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-1 md:hidden"
      >
        <div className="pointer-events-auto mx-auto flex max-w-md items-center justify-around rounded-2xl border border-slate-200/90 bg-white/95 px-1.5 py-1.5 shadow-[0_10px_32px_rgba(15,23,42,0.16)] backdrop-blur-xl">
          <button
            type="button"
            onClick={handleGoToExploreTab}
            className="flex min-h-12 min-w-14 flex-col items-center justify-center gap-0.5 rounded-xl px-2.5 py-1 text-[11px] font-extrabold text-slate-600 transition hover:bg-slate-100/80 hover:text-slate-900 active:scale-95"
          >
            <span className="flex h-5 w-5 items-center justify-center">
              <Home className="h-[19px] w-[19px]" />
            </span>
            <span className="font-display leading-none">Início</span>
          </button>

          {[
            { href: "/busca", label: "Busca", icon: Search },
            { href: "/pedidos", label: "Pedidos", icon: ClipboardList },
          ].map((item) => {
            const Icon = item.icon;
            return (
              <Link
                key={item.href}
                href={item.href}
                scroll={false}
                className="flex min-h-12 min-w-14 flex-col items-center justify-center gap-0.5 rounded-xl px-2.5 py-1 text-[11px] font-extrabold text-slate-600 transition hover:bg-slate-100/80 hover:text-slate-900 active:scale-95"
              >
                <span className="flex h-5 w-5 items-center justify-center">
                  <Icon className="h-[19px] w-[19px]" />
                </span>
                <span className="font-display leading-none">{item.label}</span>
              </Link>
            );
          })}

          <button
            type="button"
            onClick={handleCloseToDashboard}
            className="flex min-h-12 min-w-14 flex-col items-center justify-center gap-0.5 rounded-xl bg-[#1B6B44] px-2.5 py-1 text-[11px] font-extrabold text-white shadow-xs transition active:scale-95"
          >
            <span className="flex h-5 w-5 items-center justify-center">
              <StoreIcon className="h-[19px] w-[19px]" />
            </span>
            <span className="font-display leading-none">Admin</span>
          </button>

          <Link
            href="/perfil"
            scroll={false}
            className="flex min-h-12 min-w-14 flex-col items-center justify-center gap-0.5 rounded-xl px-2.5 py-1 text-[11px] font-extrabold text-slate-600 transition hover:bg-slate-100/80 hover:text-slate-900 active:scale-95"
          >
            <span className="flex h-5 w-5 items-center justify-center">
              <User className="h-[19px] w-[19px]" />
            </span>
            <span className="font-display leading-none">Perfil</span>
          </Link>
        </div>
      </nav>
    </div>
  );
}
