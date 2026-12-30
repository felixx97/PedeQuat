/**
 * =============================================================================
 * src/lib/nav-state.ts — Memória de Navegação, Scroll, Abas e Busca por Título
 * =============================================================================
 * Centraliza 3 comportamentos essenciais de UX mobile-first (estilo app nativo):
 * 1. Pilha de rotas visitadas + restauração exata de scroll por rota em
 *    `sessionStorage` (evita subir para o topo ao clicar em "Voltar").
 * 2. Memória da última tela de cada aba da barra flutuante (ex.: voltar da
 *    aba Busca/Perfil para a loja onde o cliente estava comprando, em vez de
 *    reiniciar tudo na Home).
 * 3. Normalização de texto e filtro/ordenação de produtos estritamente pelo
 *    TÍTULO (`product.name`), sem poluir resultados com palavras da descrição.
 */

const SCROLL_PREFIX = "pedequat_scroll_v1:";
const NAV_STACK_KEY = "pedequat_nav_stack_v1";
const TAB_PATH_PREFIX = "pedequat_tab_path_v1:";

/* -------------------------------------------------------------------------- */
/* 1. Busca Inteligente Apenas no Título do Produto                           */
/* -------------------------------------------------------------------------- */

/** Remove acentos, converte para minúsculas e compacta espaços. */
export function normalizeSearchText(text: string): string {
  return text
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * Pontua a correspondência de uma busca estritamente contra o TÍTULO do produto.
 * Retorna `0` se não corresponder; valores maiores indicam maior relevância:
 * - 4: título começa exatamente com o termo digitado (ex.: "Café" -> "Café Pilão")
 * - 3: alguma palavra do título começa com o termo (ex.: "Pilão" -> "Café Pilão")
 * - 2: todas as palavras digitadas começam palavras no título
 * - 1: todas as palavras digitadas aparecem no título
 */
export function scoreProductTitleMatch(
  productName: string,
  rawQuery: string
): number {
  const q = normalizeSearchText(rawQuery);
  if (!q) return 1;

  const title = normalizeSearchText(productName);
  if (!title) return 0;

  const tokens = q.split(" ").filter(Boolean);
  if (tokens.length === 0) return 1;

  // Todas as palavras digitadas precisam estar presentes no TÍTULO do produto
  for (const token of tokens) {
    if (!title.includes(token)) return 0;
  }

  if (title.startsWith(q)) return 4;

  const words = title.split(/[\s\-/,().]+/).filter(Boolean);
  if (words.some((w) => w.startsWith(q))) return 3;
  if (tokens.every((t) => words.some((w) => w.startsWith(t)))) return 2;
  return 1;
}

/** Filtra e ordena uma lista de produtos buscando APENAS pelo título (`name`). */
export function filterAndRankProductsByTitle<T extends { name: string }>(
  products: T[],
  rawQuery: string
): T[] {
  const q = normalizeSearchText(rawQuery);
  if (!q) return products;

  const scored: Array<{ item: T; score: number }> = [];
  for (const item of products) {
    const score = scoreProductTitleMatch(item.name, q);
    if (score > 0) scored.push({ item, score });
  }

  scored.sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score;
    return a.item.name.localeCompare(b.item.name, "pt-BR");
  });

  return scored.map((entry) => entry.item);
}

/* -------------------------------------------------------------------------- */
/* 2. Prioridade Inteligente de Seções de Mercado (Modo MARKET)               */
/* -------------------------------------------------------------------------- */

/**
 * Define a ordem natural de prateleiras em mercados/mercearias:
 * 1) Mercearia
 * 2) Laticínios e Refrigerados / Bebidas / Frios
 * 3) Biscoitos / Bolachas
 * 4) Demais categorias alimentares e casa (Hortifrúti, Padaria, Açougue, Chocolates, Limpeza...)
 * 5) Automotivos / Lubrificantes
 * 6) Produtos Gerais / Outros (sempre no final)
 */
export function getMarketCategoryPriority(categoryName: string): number {
  const n = normalizeSearchText(categoryName);

  if (n.includes("mercearia")) return 10;
  if (
    n.includes("laticinio") ||
    n.includes("refrigerado") ||
    n.includes("frios") ||
    n.includes("bebida")
  ) {
    return 20;
  }
  if (n.includes("biscoito") || n.includes("bolacha")) return 30;
  if (
    n.includes("hortifruti") ||
    n.includes("feira") ||
    n.includes("padaria") ||
    n.includes("acougue") ||
    n.includes("carne")
  ) {
    return 40;
  }
  if (
    n.includes("chocolate") ||
    n.includes("doce") ||
    n.includes("salgadinho") ||
    n.includes("bomboniere")
  ) {
    return 50;
  }
  if (
    n.includes("limpeza") ||
    n.includes("higiene") ||
    n.includes("perfumaria") ||
    n.includes("cosmetico")
  ) {
    return 60;
  }
  if (n.includes("automotivo") || n.includes("lubrificante")) return 85;
  if (
    n.includes("produtos gerais") ||
    n === "geral" ||
    n === "gerais" ||
    n === "outros" ||
    n === "mais produtos"
  ) {
    return 95;
  }
  return 70;
}

/* -------------------------------------------------------------------------- */
/* 3. Memória de Scroll por Rota                                              */
/* -------------------------------------------------------------------------- */

export function saveRouteScroll(path: string, scrollY?: number): void {
  if (typeof window === "undefined") return;
  try {
    const y = Math.max(0, Math.round(scrollY ?? window.scrollY));
    sessionStorage.setItem(`${SCROLL_PREFIX}${path}`, String(y));
  } catch {
    // Ignora em modo anônimo sem sessionStorage
  }
}

export function readRouteScroll(path: string): number | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = sessionStorage.getItem(`${SCROLL_PREFIX}${path}`);
    if (raw === null) return null;
    const parsed = Number(raw);
    return Number.isFinite(parsed) && parsed >= 0 ? parsed : null;
  } catch {
    return null;
  }
}

export function restoreWindowScroll(targetY: number): () => void {
  if (typeof window === "undefined" || targetY <= 0) return () => {};
  const apply = () => {
    window.scrollTo({ top: targetY, behavior: "instant" as ScrollBehavior });
  };
  apply();
  const raf1 = requestAnimationFrame(() => {
    apply();
    requestAnimationFrame(apply);
  });
  const t1 = window.setTimeout(apply, 70);
  const t2 = window.setTimeout(apply, 180);
  return () => {
    cancelAnimationFrame(raf1);
    window.clearTimeout(t1);
    window.clearTimeout(t2);
  };
}

/* -------------------------------------------------------------------------- */
/* 4. Pilha de Rotas Visitadas e Última Rota por Aba                          */
/* -------------------------------------------------------------------------- */

export function pushVisitedRoute(path: string): void {
  if (typeof window === "undefined") return;
  try {
    const raw = sessionStorage.getItem(NAV_STACK_KEY);
    const stack: string[] = raw ? JSON.parse(raw) : [];
    const safeStack = Array.isArray(stack) ? stack : [];
    if (safeStack[safeStack.length - 1] !== path) {
      safeStack.push(path);
      sessionStorage.setItem(
        NAV_STACK_KEY,
        JSON.stringify(safeStack.slice(-25))
      );
    }
  } catch {
    // Ignora
  }
}

/** Retorna a última rota visitada diferente da rota atual (ou `null`). */
export function getPreviousVisitedRoute(currentPath: string): string | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = sessionStorage.getItem(NAV_STACK_KEY);
    if (!raw) return null;
    const stack = JSON.parse(raw);
    if (!Array.isArray(stack)) return null;
    for (let i = stack.length - 1; i >= 0; i--) {
      const candidate = stack[i];
      if (typeof candidate === "string" && candidate !== currentPath) {
        return candidate;
      }
    }
    return null;
  } catch {
    return null;
  }
}

/** Remove o topo da pilha ao acionar Voltar manualmente. */
export function popVisitedRoute(currentPath: string): void {
  if (typeof window === "undefined") return;
  try {
    const raw = sessionStorage.getItem(NAV_STACK_KEY);
    if (!raw) return;
    const stack = JSON.parse(raw);
    if (!Array.isArray(stack)) return;
    if (stack[stack.length - 1] === currentPath) {
      stack.pop();
      sessionStorage.setItem(NAV_STACK_KEY, JSON.stringify(stack));
    }
  } catch {
    // Ignora
  }
}

export type AppTabKey = "explore" | "merchant" | "admin";

export function saveTabLastPath(tab: AppTabKey, path: string): void {
  if (typeof window === "undefined") return;
  try {
    sessionStorage.setItem(`${TAB_PATH_PREFIX}${tab}`, path);
  } catch {
    // Ignora
  }
}

export function getTabLastPath(tab: AppTabKey): string | null {
  if (typeof window === "undefined") return null;
  try {
    return sessionStorage.getItem(`${TAB_PATH_PREFIX}${tab}`);
  } catch {
    return null;
  }
}
