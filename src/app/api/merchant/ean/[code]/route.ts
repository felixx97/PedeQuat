/**
 * =============================================================================
 * GET /api/merchant/ean/[code] — Cadastro Inteligente por Código de Barras (RF09)
 * =============================================================================
 * Quando o comerciante escaneia ou digita um código EAN (ex.: 789199101032),
 * o servidor procura primeiro no catálogo local do PedeQuat e, se não encontrar,
 * consulta gratuitamente a base aberta Open Food Facts (Brasil) para preencher
 * nome, marca e foto automaticamente.
 */

import { NextResponse } from "next/server";
import { requireApprovedMerchant } from "@/lib/auth/guards";
import { catalogRepo, productsRepo } from "@/lib/repositories";

/** Catálogo demonstrativo interno para códigos comuns no varejo brasileiro */
const BUILTIN_EAN_CATALOG: Record<
  string,
  {
    name: string;
    brandOrigin: string;
    unitLabel: string;
    unitType: "UNIT" | "KG" | "PACKAGE";
    imageUrl: string;
    suggestedPriceCents: number;
    description: string;
  }
> = {
  "789199101032": {
    name: "Tomate Italiano Selecionado Fresco",
    brandOrigin: "Horta Familiar do Seu Zé • Chácara Sol Nascente",
    unitLabel: "500g",
    unitType: "KG",
    imageUrl:
      "https://images.unsplash.com/photo-1546094096-0df4bcaaa337?auto=format&fit=crop&w=480&q=80",
    suggestedPriceCents: 890,
    description:
      "Tomates frescos colhidos no mesmo dia na horta da comunidade. Polpa firme e poucas sementes.",
  },
  "7894900011517": {
    name: "Refrigerante Coca-Cola Original 2L",
    brandOrigin: "Coca-Cola Brasil",
    unitLabel: "Garrafa PET 2L",
    unitType: "UNIT",
    imageUrl:
      "https://images.unsplash.com/photo-1622483767028-3f66f32aef97?auto=format&fit=crop&w=480&q=80",
    suggestedPriceCents: 1090,
    description: "Refrigerante de cola original 2 litros bem gelado.",
  },
  "7891000100103": {
    name: "Leite Condensado Moça 395g",
    brandOrigin: "Nestlé",
    unitLabel: "Lata 395g",
    unitType: "UNIT",
    imageUrl:
      "https://images.unsplash.com/photo-1563636619-e9143da7973b?auto=format&fit=crop&w=480&q=80",
    suggestedPriceCents: 790,
    description: "Leite condensado tradicional integral 395g.",
  },
};

export async function GET(
  _request: Request,
  context: { params: Promise<{ code: string }> }
) {
  const auth = await requireApprovedMerchant();
  if (!auth.ok) return auth.response;

  const { code } = await context.params;
  const ean = code.replace(/\D/g, "");
  if (ean.length < 8) {
    return NextResponse.json(
      { error: "Digite um código EAN válido (mínimo 8 dígitos)." },
      { status: 400 }
    );
  }

  // 1. Procura no Catálogo Mestre Comunitário (compartilhado entre todos os lojistas)
  const masterItem = await catalogRepo.findByEan(ean);
  if (masterItem) {
    return NextResponse.json({
      found: true,
      source: "Catálogo Comunitário PedeQuat",
      item: {
        ean,
        name: masterItem.name,
        brandOrigin: masterItem.brandOrigin,
        unitLabel: masterItem.unitLabel,
        unitType: masterItem.unitType,
        imageUrl: masterItem.imageUrl,
        suggestedPriceCents: masterItem.lastPriceCents,
        minPriceCents: masterItem.minPriceCents,
        maxPriceCents: masterItem.maxPriceCents,
        usageCount: masterItem.usageCount,
        description: masterItem.description,
      },
    });
  }

  // 2. Procura em produtos já cadastrados no PedeQuat
  const localProduct = await productsRepo.findByEan(ean);
  if (localProduct) {
    return NextResponse.json({
      found: true,
      source: "Catálogo PedeQuat",
      item: {
        ean,
        name: localProduct.name,
        brandOrigin: localProduct.brandOrigin,
        unitLabel: localProduct.unitLabel,
        unitType: localProduct.unitType,
        imageUrl: localProduct.imageUrl,
        suggestedPriceCents: localProduct.priceCents,
        description: localProduct.description,
      },
    });
  }

  // 2. Procura na tabela de demonstração local (funciona mesmo sem internet)
  if (BUILTIN_EAN_CATALOG[ean]) {
    return NextResponse.json({
      found: true,
      source: "Catálogo Web",
      item: { ean, ...BUILTIN_EAN_CATALOG[ean] },
    });
  }

  // 3. Consulta a API aberta Open Food Facts (timeout curto para não travar em internet lenta)
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 3500);
    const res = await fetch(
      `https://world.openfoodfacts.org/api/v2/product/${ean}.json?fields=product_name,brands,quantity,image_front_small_url,generic_name_pt`,
      { signal: controller.signal }
    );
    clearTimeout(timer);

    if (res.ok) {
      const data = await res.json();
      if (data?.status === 1 && data?.product) {
        const p = data.product;
        return NextResponse.json({
          found: true,
          source: "Open Food Facts",
          item: {
            ean,
            name: p.product_name || "Produto localizado",
            brandOrigin: p.brands || "Marca local",
            unitLabel: p.quantity || "Unidade",
            unitType: "UNIT",
            imageUrl: p.image_front_small_url || "/brand/product-fallback.svg",
            suggestedPriceCents: 0,
            description: p.generic_name_pt || "",
          },
        });
      }
    }
  } catch {
    // Silencioso em caso de rede instável — devolve "não encontrado" para preenchimento manual
  }

  return NextResponse.json({
    found: false,
    message:
      "Código não localizado automaticamente. Você pode preencher os dados manualmente abaixo.",
  });
}
