"use client";

/**
 * =============================================================================
 * src/components/ui/NotificationBell.tsx — Sino e Central de Notificações Live
 * =============================================================================
 * Substitui o sino estático por uma central inteligente conectada ao backend:
 * 1. Consulta `/api/notifications` automaticamente a cada 12s (pausando quando a
 *    aba está em segundo plano para economizar bateria e dados móveis).
 * 2. Exibe contador real de alertas não lidos e painel deslizante com links
 *    diretos para a tela exata (Pedidos, Catálogo/Estoque, Admin, etc.).
 * 3. Quando surge um NOVO alerta de prioridade alta (ex.: novo pedido chegando
 *    para o lojista ou status do pedido mudando para "Saiu para Entrega"):
 *    - Toca um aviso sonoro suave via Web Audio API (sem arquivos MP3 externos)
 *    - Dispara notificação nativa do navegador/Android (se autorizada)
 *    - Mostra um banner flutuante no topo do app para nunca passar batido.
 */

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  Bell,
  BellRing,
  CheckCheck,
  Info,
  PackageX,
  ShieldCheck,
  ShoppingBag,
  Volume2,
  VolumeX,
  X,
} from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { useCart } from "@/context/CartContext";
import type { AppNotification } from "@/app/api/notifications/route";

const READ_IDS_KEY = "pedequat_notif_read_v1";
const SOUND_ENABLED_KEY = "pedequat_notif_sound_v1";

/**
 * Emite um toque duplo agradável usando Web Audio API (100% nativo do browser,
 * sem depender de arquivos de áudio externos).
 */
function playAlertChime() {
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext })
        .webkitAudioContext;
    if (!AudioCtx) return;

    const ctx = new AudioCtx();
    const now = ctx.currentTime;

    const playTone = (freq: number, start: number, duration: number) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(freq, start);
      gain.gain.setValueAtTime(0.001, start);
      gain.gain.exponentialRampToValueAtTime(0.14, start + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, start + duration);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(start);
      osc.stop(start + duration);
    };

    playTone(880, now, 0.16);
    playTone(1174.66, now + 0.17, 0.22);
    setTimeout(() => {
      ctx.close().catch(() => {});
    }, 600);
  } catch {
    // Alguns navegadores bloqueiam som antes do primeiro toque do usuário
  }
}

/**
 * Dispara notificação nativa na barra do celular/computador.
 * No Android Chrome (PWA), prioriza `ServiceWorkerRegistration.showNotification`
 * (que suporta vibração e clique direto na tela do pedido); no desktop faz
 * fallback para `new Notification`.
 */
async function dispatchNativeNotification(
  title: string,
  body: string,
  href: string
) {
  if (typeof window === "undefined" || !("Notification" in window)) return;
  if (Notification.permission !== "granted") return;

  try {
    if ("serviceWorker" in navigator) {
      const reg = await navigator.serviceWorker.ready;
      if (reg && typeof reg.showNotification === "function") {
        await reg.showNotification(title, {
          body,
          icon: "/brand/app-icon-192.png?v=4",
          badge: "/brand/app-icon-192.png?v=4",
          data: { url: href },
        });
        return;
      }
    }
  } catch {
    // Segue para fallback padrão
  }

  try {
    new Notification(title, {
      body,
      icon: "/brand/app-icon-192.png?v=4",
    });
  } catch {
    // Silencioso caso o navegador restrinja Notification fora do SW
  }
}

export function NotificationBell({ compact = false }: { compact?: boolean }) {
  const { user } = useAuth();
  const { recentOrderCodes } = useCart();

  const [open, setOpen] = useState(false);
  const [notifications, setNotifications] = useState<AppNotification[]>([]);
  const [readIds, setReadIds] = useState<string[]>([]);
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [browserPerm, setBrowserPerm] = useState<
    "default" | "granted" | "denied" | "unsupported"
  >("default");
  const [liveToast, setLiveToast] = useState<AppNotification | null>(null);

  // Rastreia IDs já vistos nesta sessão para disparar alerta apenas em eventos NOVOS
  const knownIdsRef = useRef<Set<string>>(new Set());
  const firstLoadRef = useRef(true);
  const containerRef = useRef<HTMLDivElement | null>(null);

  // Carrega preferências salvas no aparelho
  useEffect(() => {
    try {
      const rawRead = localStorage.getItem(READ_IDS_KEY);
      if (rawRead) {
        const parsed = JSON.parse(rawRead);
        if (Array.isArray(parsed)) setReadIds(parsed);
      }
      const rawSound = localStorage.getItem(SOUND_ENABLED_KEY);
      if (rawSound === "0") setSoundEnabled(false);
    } catch {
      // Ignora
    }

    if (typeof window !== "undefined" && "Notification" in window) {
      setBrowserPerm(Notification.permission);
    } else {
      setBrowserPerm("unsupported");
    }

    // Registra o Service Worker leve para habilitar notificações reais no Android PWA
    if (typeof window !== "undefined" && "serviceWorker" in navigator) {
      navigator.serviceWorker.register("/sw.js").catch(() => {});
    }
  }, []);

  // Fecha o popover ao clicar fora
  useEffect(() => {
    if (!open) return;
    const handleOutside = (event: MouseEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(event.target as Node)
      ) {
        setOpen(false);
      }
    };
    document.addEventListener("mousedown", handleOutside);
    return () => document.removeEventListener("mousedown", handleOutside);
  }, [open]);

  const fetchNotifications = useCallback(async () => {
    try {
      const codes = recentOrderCodes
        .map((c) => c.replace(/^#/, ""))
        .join(",");
      const url = codes
        ? `/api/notifications?codes=${encodeURIComponent(codes)}`
        : "/api/notifications";
      const res = await fetch(url, { cache: "no-store" });
      if (!res.ok) return;

      const data = await res.json();
      const incoming: AppNotification[] = data.notifications ?? [];
      setNotifications(incoming);

      if (firstLoadRef.current) {
        incoming.forEach((n) => knownIdsRef.current.add(n.id));
        firstLoadRef.current = false;
        return;
      }

      // Detecta notificações realmente novas de alta prioridade (ex.: pedido novo!)
      const brandNewHigh = incoming.filter(
        (n) => !knownIdsRef.current.has(n.id) && n.priority === "high"
      );
      incoming.forEach((n) => knownIdsRef.current.add(n.id));

      if (brandNewHigh.length > 0) {
        const latest = brandNewHigh[0];
        setLiveToast(latest);
        setTimeout(() => {
          setLiveToast((curr) => (curr?.id === latest.id ? null : curr));
        }, 6500);

        if (soundEnabled) {
          playAlertChime();
        }

        void dispatchNativeNotification(
          latest.title,
          latest.message,
          latest.href
        );
      }
    } catch {
      // Rede móvel instável — tenta novamente no próximo ciclo
    }
  }, [recentOrderCodes, soundEnabled]);

  // Busca inicial + polling leve a cada 12s
  useEffect(() => {
    firstLoadRef.current = true;
    knownIdsRef.current = new Set();
    void fetchNotifications();

    const interval = setInterval(() => {
      if (document.visibilityState === "visible") {
        void fetchNotifications();
      }
    }, 12_000);
    return () => clearInterval(interval);
  }, [fetchNotifications, user?.id]);

  const unreadCount = useMemo(
    () => notifications.filter((n) => !readIds.includes(n.id)).length,
    [notifications, readIds]
  );

  const persistReadIds = (ids: string[]) => {
    const trimmed = Array.from(new Set(ids)).slice(-100);
    setReadIds(trimmed);
    try {
      localStorage.setItem(READ_IDS_KEY, JSON.stringify(trimmed));
    } catch {
      // Ignora
    }
  };

  const markAsRead = (id: string) => {
    if (!readIds.includes(id)) {
      persistReadIds([...readIds, id]);
    }
  };

  const markAllAsRead = () => {
    persistReadIds([...readIds, ...notifications.map((n) => n.id)]);
  };

  const toggleSound = () => {
    const next = !soundEnabled;
    setSoundEnabled(next);
    try {
      localStorage.setItem(SOUND_ENABLED_KEY, next ? "1" : "0");
    } catch {
      // Ignora
    }
    if (next) playAlertChime();
  };

  const enableBrowserNotifications = async () => {
    if (typeof window === "undefined" || !("Notification" in window)) return;
    try {
      const result = await Notification.requestPermission();
      setBrowserPerm(result);
      if (result === "granted") {
        playAlertChime();
        void dispatchNativeNotification(
          "Alertas do PedeQuat ativados!",
          "Você será avisado no celular sempre que houver novidades de pedidos ou estoque.",
          user?.role === "MERCHANT" ? "/lojista/pedidos" : "/pedidos"
        );
      }
    } catch {
      // Ignora
    }
  };

  const renderIcon = (kind: AppNotification["kind"]) => {
    switch (kind) {
      case "ORDER":
        return (
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-[#1B6B44]">
            <ShoppingBag className="h-4 w-4" />
          </span>
        );
      case "STOCK_OUT":
        return (
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-rose-50 text-rose-600">
            <PackageX className="h-4 w-4" />
          </span>
        );
      case "STOCK_LOW":
        return (
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-amber-50 text-amber-600">
            <AlertTriangle className="h-4 w-4" />
          </span>
        );
      case "APPROVAL":
        return (
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-blue-600">
            <ShieldCheck className="h-4 w-4" />
          </span>
        );
      default:
        return (
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-slate-600">
            <Info className="h-4 w-4" />
          </span>
        );
    }
  };

  return (
    <div ref={containerRef} className="relative">
      {/* Botão do Sino com contador real */}
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-label="Abrir central de notificações"
        className={`relative flex items-center justify-center rounded-full border border-slate-200 bg-white text-slate-600 transition hover:border-emerald-300 hover:text-[#1B6B44] ${
          compact ? "h-9 w-9 rounded-xl" : "h-10 w-10"
        }`}
      >
        {unreadCount > 0 ? (
          <BellRing className="h-4 w-4 text-[#1B6B44]" />
        ) : (
          <Bell className="h-4 w-4" />
        )}
        {unreadCount > 0 && (
          <span className="absolute -right-1 -top-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-[#F59E0B] px-1 font-display text-[10px] font-extrabold text-white shadow-xs">
            {unreadCount > 9 ? "9+" : unreadCount}
          </span>
        )}
      </button>

      {/* Toast flutuante instantâneo quando chega novo pedido ou alerta crítico */}
      {liveToast && (
        <div className="fixed left-1/2 top-4 z-[90] w-[calc(100%-2rem)] max-w-md -translate-x-1/2 rounded-2xl border border-emerald-300 bg-white p-3.5 shadow-xl">
          <div className="flex items-start gap-3">
            {renderIcon(liveToast.kind)}
            <Link
              href={liveToast.href}
              onClick={() => {
                markAsRead(liveToast.id);
                setLiveToast(null);
              }}
              className="min-w-0 flex-1"
            >
              <p className="font-display text-xs font-extrabold text-[#1E293B]">
                {liveToast.title}
              </p>
              <p className="mt-0.5 text-xs text-slate-600">
                {liveToast.message}
              </p>
            </Link>
            <button
              type="button"
              onClick={() => setLiveToast(null)}
              aria-label="Fechar aviso"
              className="rounded-lg p-1 text-slate-400 hover:bg-slate-100"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>
      )}

      {/* Painel da Central de Notificações */}
      {open && (
        <div className="fixed inset-x-3 top-16 z-50 mx-auto max-w-sm overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xl md:absolute md:inset-x-auto md:right-0 md:top-12 md:w-96">
          <div className="flex items-center justify-between border-b border-slate-100 bg-[#F9FAF8] px-4 py-3">
            <div>
              <h3 className="font-display text-sm font-extrabold text-[#1E293B]">
                Notificações
              </h3>
              <p className="text-[11px] text-slate-500">
                {unreadCount > 0
                  ? `${unreadCount} alerta(s) não lido(s)`
                  : "Tudo em dia por aqui"}
              </p>
            </div>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={toggleSound}
                title={
                  soundEnabled ? "Desativar som de alerta" : "Ativar som de alerta"
                }
                className={`flex h-8 w-8 items-center justify-center rounded-lg border text-xs ${
                  soundEnabled
                    ? "border-emerald-200 bg-emerald-50 text-[#1B6B44]"
                    : "border-slate-200 bg-white text-slate-400"
                }`}
              >
                {soundEnabled ? (
                  <Volume2 className="h-3.5 w-3.5" />
                ) : (
                  <VolumeX className="h-3.5 w-3.5" />
                )}
              </button>
              {unreadCount > 0 && (
                <button
                  type="button"
                  onClick={markAllAsRead}
                  title="Marcar todas como lidas"
                  className="inline-flex h-8 items-center gap-1 rounded-lg border border-slate-200 bg-white px-2 text-[11px] font-bold text-slate-600 hover:bg-slate-50"
                >
                  <CheckCheck className="h-3.5 w-3.5" />
                  Ler tudo
                </button>
              )}
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="Fechar notificações"
                className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>

          {/* Banner para ativar notificações nativas do celular/navegador */}
          {browserPerm === "default" && (
            <div className="flex items-center justify-between gap-2 border-b border-emerald-100 bg-emerald-50/70 px-4 py-2.5">
              <p className="text-[11px] font-semibold text-emerald-900">
                Ative alertas no aparelho para ouvir pedidos novos na hora.
              </p>
              <button
                type="button"
                onClick={enableBrowserNotifications}
                className="shrink-0 rounded-lg bg-[#1B6B44] px-2.5 py-1.5 font-display text-[11px] font-extrabold text-white"
              >
                Ativar
              </button>
            </div>
          )}

          {/* Lista de notificações */}
          <div className="max-h-[60vh] divide-y divide-slate-100 overflow-y-auto">
            {notifications.length === 0 ? (
              <div className="px-4 py-8 text-center">
                <Bell className="mx-auto h-7 w-7 text-slate-300" />
                <p className="mt-2 font-display text-xs font-bold text-slate-600">
                  Nenhuma notificação no momento
                </p>
                <p className="mt-0.5 text-[11px] text-slate-400">
                  {user?.role === "MERCHANT"
                    ? "Novos pedidos e avisos de estoque baixo aparecerão aqui automaticamente."
                    : "Atualizações dos seus pedidos aparecerão aqui em tempo real."}
                </p>
              </div>
            ) : (
              notifications.map((item) => {
                const isUnread = !readIds.includes(item.id);
                return (
                  <Link
                    key={item.id}
                    href={item.href}
                    onClick={() => {
                      markAsRead(item.id);
                      setOpen(false);
                    }}
                    className={`flex items-start gap-3 px-4 py-3 transition hover:bg-slate-50 ${
                      isUnread ? "bg-emerald-50/30" : "bg-white"
                    }`}
                  >
                    {renderIcon(item.kind)}
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5">
                        <p className="truncate font-display text-xs font-extrabold text-[#1E293B]">
                          {item.title}
                        </p>
                        {isUnread && (
                          <span className="h-2 w-2 shrink-0 rounded-full bg-[#F59E0B]" />
                        )}
                      </div>
                      <p className="mt-0.5 text-[11px] leading-relaxed text-slate-600">
                        {item.message}
                      </p>
                    </div>
                  </Link>
                );
              })
            )}
          </div>
        </div>
      )}
    </div>
  );
}
