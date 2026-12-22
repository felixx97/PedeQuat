"use client";

/**
 * =============================================================================
 * src/context/CartContext.tsx — Sacola Dedicada por Loja (RF04 + Figura 2)
 * =============================================================================
 * Regras da Arquitetura da Informação do TCC:
 * 1. Cada compra pertence a UMA única loja do bairro (evita misturar itens de
 *    comércios diferentes com entregas e chaves Pix distintas).
 * 2. Se o morador tentar adicionar um produto de outra loja enquanto já tem
 *    itens na sacola, mostramos um aviso claro perguntando se deseja trocar.
 * 3. Mantém também a lista local de códigos de pedidos recentes para quem
 *    comprou sem criar conta (RNF01) conseguir acompanhar tudo na aba Pedidos.
 */

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { useAuth } from "@/context/AuthContext";
import type { ProductUnitType } from "@/types/domain";
import { KG_STEP_GRAMS, calcWeightedPriceCents } from "@/lib/format";

export interface CartItem {
  productId: string;
  name: string;
  unitLabel: string;
  imageUrl: string;
  /** Para itens UNIT/PACKAGE: preço unitário. Para itens KG: preço por 1 kg. */
  unitPriceCents: number;
  quantity: number;
  unitType?: ProductUnitType;
  /** Peso escolhido em gramas quando `unitType === "KG"` (ex.: 250, 500, 750, 1000, 2000). */
  weightGrams?: number;
}

/** Calcula o valor total de uma linha da sacola (respeitando peso em gramas nos itens KG). */
export function getCartItemLineTotalCents(item: CartItem): number {
  if (item.unitType === "KG" && item.weightGrams && item.weightGrams > 0) {
    return calcWeightedPriceCents(item.unitPriceCents, item.weightGrams);
  }
  return item.unitPriceCents * item.quantity;
}

export interface CartState {
  storeId: string | null;
  storeName: string | null;
  storeSlug: string | null;
  items: CartItem[];
}

interface PendingStoreSwitch {
  targetStore: { id: string; name: string; slug: string };
  item: Omit<CartItem, "quantity">;
}

interface CartContextValue {
  cart: CartState;
  totalItems: number;
  subtotalCents: number;
  getQuantity: (productId: string) => number;
  getWeightGrams: (productId: string) => number;
  addItem: (
    store: { id: string; name: string; slug: string },
    item: Omit<CartItem, "quantity">
  ) => void;
  setWeightItem: (
    store: { id: string; name: string; slug: string },
    item: Omit<CartItem, "quantity">,
    weightGrams: number
  ) => void;
  decrementItem: (productId: string) => void;
  removeItem: (productId: string) => void;
  clearCart: () => void;
  recentOrderCodes: string[];
  rememberOrderCode: (code: string) => void;
}

const CART_STORAGE_KEY = "pedequat_cart_v1";
const RECENT_ORDERS_KEY = "pedequat_recent_orders_v1";

const EMPTY_CART: CartState = {
  storeId: null,
  storeName: null,
  storeSlug: null,
  items: [],
};

const CartContext = createContext<CartContextValue | null>(null);

export function CartProvider({ children }: { children: React.ReactNode }) {
  const { user } = useAuth();
  const [cart, setCart] = useState<CartState>(EMPTY_CART);
  const [recentOrderCodes, setRecentOrderCodes] = useState<string[]>([]);
  const [pendingSwitch, setPendingSwitch] = useState<PendingStoreSwitch | null>(
    null
  );
  const [hydrated, setHydrated] = useState(false);
  const prevUserIdRef = useRef<string | null>(user?.id ?? null);

  // Carrega sacola e pedidos recentes salvos no aparelho do morador
  useEffect(() => {
    try {
      const savedCart = localStorage.getItem(CART_STORAGE_KEY);
      if (savedCart) {
        setCart(JSON.parse(savedCart) as CartState);
      }
      const savedOrders = localStorage.getItem(RECENT_ORDERS_KEY);
      if (savedOrders) {
        const parsed = JSON.parse(savedOrders) as string[];
        if (Array.isArray(parsed)) {
          setRecentOrderCodes(parsed);
        }
      }
    } catch {
      // Ignora caso localStorage esteja indisponível
    } finally {
      setHydrated(true);
    }
  }, []);

  // Zera sacola e pedidos em cache ao fazer logout
  useEffect(() => {
    const handleReset = () => {
      setCart(EMPTY_CART);
      setRecentOrderCodes([]);
      setPendingSwitch(null);
    };
    window.addEventListener("pedequat:session-reset", handleReset);
    return () =>
      window.removeEventListener("pedequat:session-reset", handleReset);
  }, []);

  // Se o usuário trocar de uma conta autenticada para outra, zera a sacola anterior
  useEffect(() => {
    const currentId = user?.id ?? null;
    const previousId = prevUserIdRef.current;
    if (previousId && currentId !== previousId) {
      setCart(EMPTY_CART);
      setRecentOrderCodes([]);
      setPendingSwitch(null);
      try {
        localStorage.removeItem(CART_STORAGE_KEY);
        localStorage.removeItem(RECENT_ORDERS_KEY);
        localStorage.removeItem("pedequat_quick_customer_v1");
      } catch {
        // Ignora
      }
    }
    prevUserIdRef.current = currentId;
  }, [user?.id]);

  // Valida a sacola salva no navegador contra o catálogo real do servidor:
  // se a loja foi desativada/excluída ou o produto não existe mais, limpa automaticamente
  // para evitar o "ícone fantasma" da sacola com itens inexistentes.
  useEffect(() => {
    if (!hydrated || !cart.storeId || cart.items.length === 0) return;

    let cancelled = false;
    fetch("/api/catalog", { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (cancelled || !data) return;
        const activeStores: Array<{ id: string }> = data.stores ?? [];
        const activeProducts: Array<{
          id: string;
          storeId: string;
          stock: number;
          isActive: boolean;
        }> = data.products ?? [];

        const storeStillActive = activeStores.some(
          (s) => s.id === cart.storeId
        );
        if (!storeStillActive) {
          setCart(EMPTY_CART);
          try {
            localStorage.removeItem(CART_STORAGE_KEY);
          } catch {
            // Ignora
          }
          return;
        }

        const validProductIds = new Set(
          activeProducts
            .filter(
              (p) => p.storeId === cart.storeId && p.isActive && p.stock > 0
            )
            .map((p) => p.id)
        );
        const remaining = cart.items.filter((item) =>
          validProductIds.has(item.productId)
        );
        if (remaining.length !== cart.items.length) {
          if (remaining.length === 0) {
            setCart(EMPTY_CART);
            try {
              localStorage.removeItem(CART_STORAGE_KEY);
            } catch {
              // Ignora
            }
          } else {
            setCart((prev) => ({ ...prev, items: remaining }));
          }
        }
      })
      .catch(() => {
        // Silencioso em rede móvel instável
      });

    return () => {
      cancelled = true;
    };
  }, [hydrated, cart.storeId, cart.items.length]);

  // Persiste alterações na sacola
  useEffect(() => {
    if (!hydrated) return;
    try {
      localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(cart));
    } catch {
      // Ignora erro de cota
    }
  }, [cart, hydrated]);

  const addItem = useCallback(
    (
      store: { id: string; name: string; slug: string },
      item: Omit<CartItem, "quantity">
    ) => {
      setCart((prev) => {
        // Se já existem itens de OUTRA loja, pede confirmação antes de limpar
        if (prev.storeId && prev.storeId !== store.id && prev.items.length > 0) {
          setPendingSwitch({ targetStore: store, item });
          return prev;
        }

        const existing = prev.items.find((i) => i.productId === item.productId);
        const isKg = item.unitType === "KG";
        const initialGrams = item.weightGrams ?? 500;
        const nextItems = existing
          ? prev.items.map((i) =>
              i.productId === item.productId
                ? isKg
                  ? {
                      ...i,
                      unitType: "KG" as const,
                      quantity: 1,
                      weightGrams: Math.min(
                        50_000,
                        (i.weightGrams ?? initialGrams) + KG_STEP_GRAMS
                      ),
                    }
                  : { ...i, quantity: Math.min(99, i.quantity + 1) }
                : i
            )
          : [
              ...prev.items,
              isKg
                ? {
                    ...item,
                    unitType: "KG" as const,
                    quantity: 1,
                    weightGrams: initialGrams,
                  }
                : { ...item, quantity: 1 },
            ];

        return {
          storeId: store.id,
          storeName: store.name,
          storeSlug: store.slug,
          items: nextItems,
        };
      });
    },
    []
  );

  const setWeightItem = useCallback(
    (
      store: { id: string; name: string; slug: string },
      item: Omit<CartItem, "quantity">,
      weightGrams: number
    ) => {
      const clamped = Math.min(50_000, Math.round(weightGrams));
      if (clamped < KG_STEP_GRAMS) {
        setCart((prev) => {
          const nextItems = prev.items.filter(
            (i) => i.productId !== item.productId
          );
          if (nextItems.length === 0) return EMPTY_CART;
          return { ...prev, items: nextItems };
        });
        return;
      }

      setCart((prev) => {
        if (prev.storeId && prev.storeId !== store.id && prev.items.length > 0) {
          setPendingSwitch({
            targetStore: store,
            item: { ...item, unitType: "KG", weightGrams: clamped },
          });
          return prev;
        }

        const existing = prev.items.find((i) => i.productId === item.productId);
        const nextItems = existing
          ? prev.items.map((i) =>
              i.productId === item.productId
                ? {
                    ...i,
                    ...item,
                    unitType: "KG" as const,
                    quantity: 1,
                    weightGrams: clamped,
                  }
                : i
            )
          : [
              ...prev.items,
              {
                ...item,
                unitType: "KG" as const,
                quantity: 1,
                weightGrams: clamped,
              },
            ];

        return {
          storeId: store.id,
          storeName: store.name,
          storeSlug: store.slug,
          items: nextItems,
        };
      });
    },
    []
  );

  const confirmStoreSwitch = useCallback(() => {
    if (!pendingSwitch) return;
    setCart({
      storeId: pendingSwitch.targetStore.id,
      storeName: pendingSwitch.targetStore.name,
      storeSlug: pendingSwitch.targetStore.slug,
      items: [{ ...pendingSwitch.item, quantity: 1 }],
    });
    setPendingSwitch(null);
  }, [pendingSwitch]);

  const decrementItem = useCallback((productId: string) => {
    setCart((prev) => {
      const nextItems = prev.items
        .map((i) => {
          if (i.productId !== productId) return i;
          if (i.unitType === "KG") {
            const nextGrams = (i.weightGrams ?? 500) - KG_STEP_GRAMS;
            return nextGrams < KG_STEP_GRAMS
              ? { ...i, quantity: 0, weightGrams: 0 }
              : { ...i, quantity: 1, weightGrams: nextGrams };
          }
          return { ...i, quantity: i.quantity - 1 };
        })
        .filter((i) => i.quantity > 0);

      if (nextItems.length === 0) return EMPTY_CART;
      return { ...prev, items: nextItems };
    });
  }, []);

  const removeItem = useCallback((productId: string) => {
    setCart((prev) => {
      const nextItems = prev.items.filter((i) => i.productId !== productId);
      if (nextItems.length === 0) return EMPTY_CART;
      return { ...prev, items: nextItems };
    });
  }, []);

  const clearCart = useCallback(() => {
    setCart(EMPTY_CART);
  }, []);

  const rememberOrderCode = useCallback((code: string) => {
    setRecentOrderCodes((prev) => {
      const next = [code, ...prev.filter((c) => c !== code)].slice(0, 15);
      try {
        localStorage.setItem(RECENT_ORDERS_KEY, JSON.stringify(next));
      } catch {
        // Ignora
      }
      return next;
    });
  }, []);

  const getQuantity = useCallback(
    (productId: string) =>
      cart.items.find((i) => i.productId === productId)?.quantity ?? 0,
    [cart.items]
  );

  const getWeightGrams = useCallback(
    (productId: string) =>
      cart.items.find((i) => i.productId === productId)?.weightGrams ?? 0,
    [cart.items]
  );

  const totalItems = useMemo(
    () => cart.items.reduce((acc, item) => acc + item.quantity, 0),
    [cart.items]
  );

  const subtotalCents = useMemo(
    () =>
      cart.items.reduce(
        (acc, item) => acc + getCartItemLineTotalCents(item),
        0
      ),
    [cart.items]
  );

  return (
    <CartContext.Provider
      value={{
        cart,
        totalItems,
        subtotalCents,
        getQuantity,
        getWeightGrams,
        addItem,
        setWeightItem,
        decrementItem,
        removeItem,
        clearCart,
        recentOrderCodes,
        rememberOrderCode,
      }}
    >
      {children}

      {/* Modal didático de proteção de sacola por loja (evita misturar comércios) */}
      {pendingSwitch && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-[2px]"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-sm rounded-2xl bg-white p-6 shadow-xl">
            <h3 className="font-display text-lg font-extrabold text-[#1E293B]">
              Iniciar nova sacola?
            </h3>
            <p className="mt-2 text-sm leading-relaxed text-slate-600">
              Você já tem itens de{" "}
              <strong className="text-[#1E293B]">{cart.storeName}</strong> na sua
              sacola. Cada pedido é enviado para uma loja por vez. Deseja trocar
              para{" "}
              <strong className="text-[#1B6B44]">
                {pendingSwitch.targetStore.name}
              </strong>
              ?
            </p>
            <div className="mt-5 flex gap-3">
              <button
                type="button"
                onClick={() => setPendingSwitch(null)}
                className="min-h-12 flex-1 rounded-xl border border-slate-200 px-4 font-display text-sm font-bold text-slate-700 hover:bg-slate-50"
              >
                Manter atual
              </button>
              <button
                type="button"
                onClick={confirmStoreSwitch}
                className="min-h-12 flex-1 rounded-xl bg-[#1B6B44] px-4 font-display text-sm font-bold text-white hover:bg-[#145335]"
              >
                Trocar loja
              </button>
            </div>
          </div>
        </div>
      )}
    </CartContext.Provider>
  );
}

export function useCart() {
  const ctx = useContext(CartContext);
  if (!ctx) {
    throw new Error("useCart deve ser usado dentro de <CartProvider>");
  }
  return ctx;
}
