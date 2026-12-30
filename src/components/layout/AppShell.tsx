"use client";

/**
 * =============================================================================
 * src/components/layout/AppShell.tsx — Estrutura Mobile-First + Web Desktop
 * =============================================================================
 * Adapta automaticamente a experiência conforme o dispositivo:
 * - CELULAR: Topbar compacta com "Quatipuru - PA" + barra flutuante da sacola +
 *   barra de navegação inferior fixa (Início, Busca, Pedidos, Entrar/Perfil e
 *   atalho Painel se o usuário for Lojista/Admin).
 * - COMPUTADOR (Desktop): Cabeçalho horizontal amplo com a logo PedeQuat,
 *   busca centralizada, links rápidos, botão de sacola e rodapé informativo.
 */

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  ArrowRight,
  ChevronDown,
  ClipboardList,
  Home,
  LogIn,
  MapPin,
  Search,
  ShieldCheck,
  ShoppingBag,
  Store,
  User,
} from "lucide-react";
import { useCart } from "@/context/CartContext";
import { useAuth } from "@/context/AuthContext";
import { formatBRL } from "@/lib/format";
import {
  getTabLastPath,
  pushVisitedRoute,
  readRouteScroll,
  restoreWindowScroll,
  saveRouteScroll,
  saveTabLastPath,
} from "@/lib/nav-state";
import { NotificationBell } from "@/components/ui/NotificationBell";

export function AppShell({
  children,
  hideFloatingCart = false,
  brandColor,
}: {
  children: React.ReactNode;
  hideFloatingCart?: boolean;
  brandColor?: string;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const { cart, totalItems, subtotalCents } = useCart();
  const { user } = useAuth();
  const [cityModalOpen, setCityModalOpen] = useState(false);
  const [desktopQuery, setDesktopQuery] = useState("");
  const [cartBumping, setCartBumping] = useState(false);

  // Animação de pulo suave na sacola quando um produto "voa" até ela
  useEffect(() => {
    const onBump = () => {
      setCartBumping(true);
      setTimeout(() => setCartBumping(false), 420);
    };
    window.addEventListener("pedequat:cart-bump", onBump);
    return () => window.removeEventListener("pedequat:cart-bump", onBump);
  }, []);

  const handleDesktopSearch = (e: React.FormEvent) => {
    e.preventDefault();
    const q = desktopQuery.trim();
    router.push(q ? `/busca?q=${encodeURIComponent(q)}` : "/busca");
  };

  const isMerchant = user?.role === "MERCHANT";
  const isAdmin = user?.role === "ADMIN";
  const isExploreRoute =
    pathname === "/" ||
    pathname.startsWith("/loja/") ||
    pathname.startsWith("/categorias/") ||
    pathname === "/lojas";

  // Registra pilha de rotas, última tela da aba e salva/restaura scroll automaticamente
  useEffect(() => {
    pushVisitedRoute(pathname);
    if (isExploreRoute) {
      saveTabLastPath("explore", pathname);
    } else if (pathname.startsWith("/admin")) {
      saveTabLastPath("admin", pathname);
    }

    // Restaura scroll salvo em páginas gerais (StoreDetailClient gerencia o seu próprio estado)
    let cancelRestore = () => {};
    if (!pathname.startsWith("/loja/")) {
      const savedY = readRouteScroll(pathname);
      if (savedY && savedY > 0) {
        cancelRestore = restoreWindowScroll(savedY);
      }
    }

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
      cancelRestore();
      window.removeEventListener("scroll", onScroll);
      if (scrollTimer !== null) window.clearTimeout(scrollTimer);
      saveRouteScroll(pathname);
    };
  }, [pathname, isExploreRoute]);

  /**
   * Navegação inteligente das abas flutuantes (padrão app nativo):
   * - Se estiver em outra aba (ex.: Busca/Perfil) e tocar em "Início", retoma a
   *   última loja/tela onde o cliente estava comprando (na mesma posição de scroll!).
   * - Se já estiver na aba "Início" (ex.: dentro de uma loja) e tocar novamente
   *   em "Início", volta para a Home (`/`).
   */
  const handleSmartTabClick = (
    tab: "explore" | "merchant" | "admin",
    rootHref: string,
    isCurrentlyOnTab: boolean
  ) => {
    saveRouteScroll(pathname);
    if (isCurrentlyOnTab) {
      saveTabLastPath(tab, rootHref);
      if (pathname !== rootHref) {
        router.push(rootHref, { scroll: false });
      } else {
        window.scrollTo({ top: 0, behavior: "smooth" });
      }
      return;
    }

    const remembered = getTabLastPath(tab);
    const target = remembered && remembered.startsWith("/") ? remembered : rootHref;
    router.push(target, { scroll: false });
  };

  return (
    <div className="flex min-h-dvh flex-col bg-[#F9FAF8] text-[#1E293B]">
      {/* =====================================================================
          HEADER MOBILE (Fiel ao protótipo original — barra única limpa)
      ====================================================================== */}
      <header className="sticky top-0 z-30 border-b border-slate-200/70 bg-white/95 backdrop-blur-md md:hidden">
        <div className="mx-auto flex max-w-lg items-center justify-between px-4 py-3">
          <button
            type="button"
            onClick={() => setCityModalOpen(true)}
            className="flex items-center gap-2 text-left"
          >
            <span
              className="flex h-9 w-9 items-center justify-center rounded-full bg-emerald-50 text-[#1B6B44]"
              style={
                brandColor
                  ? { backgroundColor: `${brandColor}15`, color: brandColor }
                  : undefined
              }
            >
              <MapPin className="h-4 w-4" />
            </span>
            <div>
              <p className="font-display text-[10px] font-bold uppercase tracking-wider text-slate-400">
                Localização atual
              </p>
              <p className="flex items-center gap-1 font-display text-sm font-extrabold text-[#1E293B]">
                Quatipuru - PA
                <ChevronDown
                  className="h-3.5 w-3.5"
                  style={{ color: brandColor || "#1B6B44" }}
                />
              </p>
            </div>
          </button>

          <div className="flex items-center gap-2">
            <NotificationBell />

            {user ? (
              <Link
                href={
                  isAdmin
                    ? "/admin"
                    : isMerchant
                    ? "/lojista"
                    : "/perfil"
                }
                className="flex h-10 items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-3 font-display text-xs font-bold text-[#1B6B44]"
              >
                {isAdmin ? (
                  <ShieldCheck className="h-4 w-4" />
                ) : isMerchant ? (
                  <Store className="h-4 w-4" />
                ) : user.avatarUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={user.avatarUrl}
                    alt={user.name}
                    className="h-5 w-5 rounded-full object-cover"
                  />
                ) : (
                  <User className="h-4 w-4" />
                )}
                <span className="max-w-[78px] truncate">
                  {user.name.split(" ")[0]}
                </span>
              </Link>
            ) : (
              <Link
                href="/entrar"
                className="flex h-10 items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-3.5 font-display text-xs font-bold text-[#1B6B44]"
              >
                <LogIn className="h-3.5 w-3.5" />
                Entrar
              </Link>
            )}
          </div>
        </div>
      </header>

      {/* =====================================================================
          HEADER WEB DESKTOP (Responsivo para telas médias e grandes)
      ====================================================================== */}
      <header className="sticky top-0 z-30 hidden border-b border-slate-200/80 bg-white/95 backdrop-blur-md md:block">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-6 px-6 py-3">
          <div className="flex items-center gap-5">
            <Link href="/" className="flex items-center gap-2">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/brand/logo-pedequat.jpg?v=4"
                alt="PedeQuat — Marketplace Comunitário"
                className="h-10 w-auto rounded-lg object-contain"
              />
            </Link>

            <button
              type="button"
              onClick={() => setCityModalOpen(true)}
              className="flex items-center gap-1.5 rounded-full border border-slate-200 bg-[#F9FAF8] px-3 py-1.5 text-xs font-bold text-[#1E293B] hover:border-emerald-300"
            >
              <MapPin className="h-3.5 w-3.5 text-[#1B6B44]" />
              Quatipuru - PA
              <ChevronDown className="h-3.5 w-3.5 text-slate-400" />
            </button>
          </div>

          {/* Barra de busca global desktop */}
          <form onSubmit={handleDesktopSearch} className="relative flex-1 max-w-md">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="search"
              value={desktopQuery}
              onChange={(e) => setDesktopQuery(e.target.value)}
              placeholder="Buscar produtos, hortifrúti ou lojas..."
              className="h-11 w-full rounded-xl border border-slate-200 bg-[#F9FAF8] pl-10 pr-4 text-sm text-[#1E293B] outline-none transition focus:border-[#1B6B44] focus:bg-white"
            />
          </form>

          {/* Links de navegação desktop */}
          <nav className="flex items-center gap-2">
            <Link
              href="/lojas"
              className={`rounded-xl px-3 py-2 font-display text-sm font-bold transition ${
                pathname.startsWith("/lojas")
                  ? "bg-emerald-50 text-[#1B6B44]"
                  : "text-slate-600 hover:bg-slate-100"
              }`}
            >
              Lojas
            </Link>
            <Link
              href="/pedidos"
              className={`rounded-xl px-3 py-2 font-display text-sm font-bold transition ${
                pathname.startsWith("/pedidos")
                  ? "bg-emerald-50 text-[#1B6B44]"
                  : "text-slate-600 hover:bg-slate-100"
              }`}
            >
              Pedidos
            </Link>

            {isMerchant && (
              <Link
                href="/lojista"
                className="rounded-xl bg-emerald-50 px-3 py-2 font-display text-sm font-extrabold text-[#1B6B44] hover:bg-emerald-100"
              >
                Painel Lojista
              </Link>
            )}
            {isAdmin && (
              <Link
                href="/admin"
                className="rounded-xl bg-amber-100 px-3 py-2 font-display text-sm font-extrabold text-amber-900 hover:bg-amber-200"
              >
                Admin
              </Link>
            )}

            <NotificationBell />

            <Link
              href="/sacola"
              data-cart-target="desktop"
              className={`flex h-11 items-center gap-2 rounded-xl bg-[#1B6B44] px-4 font-display text-sm font-bold text-white shadow-sm hover:bg-[#145335] ${
                cartBumping ? "animate-cart-bump" : ""
              }`}
            >
              <ShoppingBag className="h-4 w-4" />
              <span>{totalItems > 0 ? formatBRL(subtotalCents) : "Sacola"}</span>
              {totalItems > 0 && (
                <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-[#F59E0B] px-1 text-[11px] font-extrabold text-slate-900">
                  {totalItems}
                </span>
              )}
            </Link>

            <Link
              href={user ? "/perfil" : "/entrar"}
              className="flex h-11 items-center gap-2 rounded-xl border border-slate-200 bg-white px-3.5 font-display text-sm font-bold text-[#1E293B] hover:bg-slate-50"
            >
              {user?.avatarUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={user.avatarUrl}
                  alt={user.name}
                  className="h-6 w-6 rounded-full object-cover"
                />
              ) : (
                <User className="h-4 w-4 text-[#1B6B44]" />
              )}
              {user ? user.name.split(" ")[0] : "Entrar"}
            </Link>
          </nav>
        </div>
      </header>

      {/* Conteúdo principal (com espaço inferior no mobile para dock flutuante + sacola) */}
      <main className="animate-page-enter mx-auto w-full max-w-6xl flex-1 pb-40 md:px-6 md:pb-12">
        {children}
      </main>

      {/* Rodapé Web (Desktop e final da página) */}
      <footer className="hidden border-t border-slate-200 bg-white md:block">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-6 py-6 text-xs text-slate-500">
          <div className="flex items-center gap-3">
            <span className="font-display text-sm font-extrabold text-[#1B6B44]">
              PedeQuat
            </span>
            <span>•</span>
            <span>
              Marketplace comunitário aberto para municípios de pequeno porte —
              Piloto em Quatipuru (PA)
            </span>
          </div>
          <div className="flex items-center gap-4 font-semibold">
            <Link href="/lojas" className="hover:text-[#1E293B]">
              Lojas em Quatipuru
            </Link>
            <Link href="/entrar" className="hover:text-[#1E293B]">
              Entrar na conta
            </Link>
          </div>
        </div>
      </footer>

      {/* =====================================================================
          BARRA FLUTUANTE DA SACOLA (Mobile — acima do dock flutuante)
      ====================================================================== */}
      {!hideFloatingCart && totalItems > 0 && pathname !== "/sacola" && (
        <div className="fixed bottom-[88px] left-0 right-0 z-30 px-4 md:hidden">
          <Link
            href="/sacola"
            data-cart-target="mobile"
            className={`mx-auto flex max-w-md items-center justify-between rounded-2xl bg-[#1E293B] px-3.5 py-2.5 text-white shadow-xl ${
              cartBumping ? "animate-cart-bump" : ""
            }`}
          >
            <div className="flex items-center gap-3">
              <div className="relative flex h-10 w-10 items-center justify-center rounded-xl bg-white/10">
                <ShoppingBag className="h-5 w-5 text-white" />
                <span className="absolute -right-1.5 -top-1.5 flex h-5 min-w-5 items-center justify-center rounded-full bg-[#1B6B44] px-1 font-display text-[11px] font-extrabold text-white ring-2 ring-[#1E293B]">
                  {totalItems}
                </span>
              </div>
              <div className="min-w-0">
                <p className="truncate font-display text-[10px] font-bold uppercase tracking-wider text-emerald-300">
                  Sacola • {cart.storeName}
                </p>
                <p className="font-display text-sm font-extrabold">
                  {formatBRL(subtotalCents)}{" "}
                  <span className="text-xs font-normal text-slate-300">
                    ({totalItems} {totalItems === 1 ? "item" : "itens"})
                  </span>
                </p>
              </div>
            </div>
            <span
              className="flex shrink-0 items-center gap-1 rounded-xl px-3.5 py-2 font-display text-xs font-extrabold text-white"
              style={{ backgroundColor: brandColor || "#1B6B44" }}
            >
              Ver Sacola
              <ArrowRight className="h-3.5 w-3.5" />
            </span>
          </Link>
        </div>
      )}

      {/* =====================================================================
          BOTTOM NAVIGATION BAR FLUTUANTE (Mobile — destaque estilo Instagram)
      ====================================================================== */}
      <nav
        aria-label="Navegação principal"
        className="pointer-events-none fixed inset-x-0 bottom-0 z-40 px-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-1 md:hidden"
      >
        <div className="pointer-events-auto mx-auto flex max-w-md items-center justify-around rounded-2xl border border-slate-200/90 bg-white/95 px-1.5 py-1.5 shadow-[0_10px_32px_rgba(15,23,42,0.16)] backdrop-blur-xl">
          <MobileNavButton
            label="Início"
            active={isExploreRoute}
            onClick={() => handleSmartTabClick("explore", "/", isExploreRoute)}
            icon={<Home className="h-[19px] w-[19px]" />}
          />
          <MobileNavItem
            href="/busca"
            label="Busca"
            active={pathname.startsWith("/busca")}
            icon={<Search className="h-[19px] w-[19px]" />}
          />
          <MobileNavItem
            href="/pedidos"
            label="Pedidos"
            active={pathname.startsWith("/pedidos")}
            icon={<ClipboardList className="h-[19px] w-[19px]" />}
          />
          {isMerchant && (
            <MobileNavButton
              label="Admin"
              active={pathname.startsWith("/lojista")}
              onClick={() =>
                handleSmartTabClick(
                  "merchant",
                  "/lojista",
                  pathname.startsWith("/lojista")
                )
              }
              icon={<Store className="h-[19px] w-[19px]" />}
            />
          )}
          {isAdmin && (
            <MobileNavButton
              label="Admin"
              active={pathname.startsWith("/admin")}
              onClick={() =>
                handleSmartTabClick(
                  "admin",
                  "/admin",
                  pathname.startsWith("/admin")
                )
              }
              icon={<ShieldCheck className="h-[19px] w-[19px]" />}
            />
          )}
          <MobileNavItem
            href={user ? "/perfil" : "/entrar"}
            label={user ? "Perfil" : "Entrar"}
            active={
              pathname.startsWith("/perfil") || pathname.startsWith("/entrar")
            }
            icon={<User className="h-[19px] w-[19px]" />}
          />
        </div>
      </nav>

      {/* Modal de Seleção de Cidade (preparado para expansão em cidades de até 50k hab.) */}
      {cityModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-slate-900/50 sm:items-center sm:p-4"
          role="dialog"
          aria-modal="true"
          onClick={() => setCityModalOpen(false)}
        >
          <div
            className="w-full max-w-md rounded-t-3xl bg-white p-6 shadow-2xl sm:rounded-3xl"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 className="font-display text-lg font-extrabold text-[#1E293B]">
              Escolha sua cidade
            </h3>
            <p className="mt-1 text-xs text-slate-500">
              O PedeQuat nasceu em Quatipuru (PA) e foi projetado para fortalecer
              o comércio de municípios de até 50 mil habitantes.
            </p>
            <div className="mt-4 space-y-2.5">
              <button
                type="button"
                onClick={() => setCityModalOpen(false)}
                className="flex w-full items-center justify-between rounded-2xl border-2 border-[#1B6B44] bg-emerald-50/70 p-4 text-left"
              >
                <div>
                  <p className="font-display text-sm font-extrabold text-[#1B6B44]">
                    Quatipuru - PA
                  </p>
                  <p className="text-xs text-slate-600">
                    Município piloto ativo • ~11,5 mil habitantes
                  </p>
                </div>
                <span className="rounded-full bg-[#1B6B44] px-2.5 py-0.5 font-display text-[11px] font-bold text-white">
                  Ativa
                </span>
              </button>

              {[
                { name: "Primavera - PA", info: "Em breve • ~10,8 mil hab." },
                {
                  name: "São João de Pirabas - PA",
                  info: "Em breve • ~20,6 mil hab.",
                },
              ].map((city) => (
                <div
                  key={city.name}
                  className="flex items-center justify-between rounded-2xl border border-slate-200 bg-slate-50 p-4 opacity-70"
                >
                  <div>
                    <p className="font-display text-sm font-bold text-slate-700">
                      {city.name}
                    </p>
                    <p className="text-xs text-slate-500">{city.info}</p>
                  </div>
                  <span className="rounded-full bg-slate-200 px-2.5 py-0.5 text-[11px] font-semibold text-slate-600">
                    Em breve
                  </span>
                </div>
              ))}
            </div>
            <button
              type="button"
              onClick={() => setCityModalOpen(false)}
              className="mt-5 min-h-12 w-full rounded-xl bg-[#1B6B44] font-display text-sm font-bold text-white"
            >
              Continuar em Quatipuru - PA
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

function MobileNavItem({
  href,
  label,
  active,
  icon,
}: {
  href: string;
  label: string;
  active: boolean;
  icon: React.ReactNode;
}) {
  return (
    <Link
      href={href}
      scroll={false}
      className={`flex min-h-12 min-w-14 flex-col items-center justify-center gap-0.5 rounded-xl px-2.5 py-1 text-[11px] font-extrabold transition active:scale-95 ${
        active
          ? "bg-[#1B6B44] text-white shadow-xs"
          : "text-slate-600 hover:bg-slate-100/80 hover:text-slate-900"
      }`}
    >
      <span className="flex h-5 w-5 items-center justify-center">{icon}</span>
      <span className="font-display leading-none">{label}</span>
    </Link>
  );
}

function MobileNavButton({
  onClick,
  label,
  active,
  icon,
}: {
  onClick: () => void;
  label: string;
  active: boolean;
  icon: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`flex min-h-12 min-w-14 flex-col items-center justify-center gap-0.5 rounded-xl px-2.5 py-1 text-[11px] font-extrabold transition active:scale-95 ${
        active
          ? "bg-[#1B6B44] text-white shadow-xs"
          : "text-slate-600 hover:bg-slate-100/80 hover:text-slate-900"
      }`}
    >
      <span className="flex h-5 w-5 items-center justify-center">{icon}</span>
      <span className="font-display leading-none">{label}</span>
    </button>
  );
}
