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

  // 3. Consulta imagem limpa de estúdio no CDN Cosmos Bluesoft (padrão varejo BR)
  //    em paralelo com metadados + imagem full-res do Open Food Facts.
  const checkCosmosImage = async (): Promise<string | null> => {
    try {
      const cosmosUrl = `https://cdn-cosmos.bluesoft.com.br/products/${ean}`;
      const ctrl = new AbortController();
      const t = setTimeout(() => ctrl.abort(), 2500);
      const r = await fetch(cosmosUrl, { method: "HEAD", signal: ctrl.signal });
      clearTimeout(t);
      const ct = r.headers.get("content-type") ?? "";
      if (r.ok && ct.startsWith("image/")) {
        return cosmosUrl;
      }
    } catch {
      // Silencioso caso o CDN não tenha o EAN
    }
    return null;
  };

  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 4000);
    const [cosmosImg, offRes] = await Promise.all([
      checkCosmosImage(),
      fetch(
        `https://world.openfoodfacts.org/api/v2/product/${ean}.json?fields=product_name,product_name_pt,brands,quantity,image_front_url,image_url,selected_images,generic_name_pt`,
        { signal: controller.signal }
      ).catch(() => null),
    ]);
    clearTimeout(timer);

    if (offRes && offRes.ok) {
      const data = await offRes.json();
      if (data?.status === 1 && data?.product) {
        const p = data.product;
        // Prioriza foto limpa de estúdio (Cosmos BR) -> foto alta resolução Open Food Facts (evita miniaturas borradas)
        const offHighRes =
          p.selected_images?.front?.display?.pt ||
          p.selected_images?.front?.display?.en ||
          p.image_front_url ||
          p.image_url ||
          "";
        return NextResponse.json({
          found: true,
          source: cosmosImg
            ? "Cosmos Brasil + Open Food Facts"
            : "Open Food Facts (Alta Resolução)",
          item: {
            ean,
            name: p.product_name_pt || p.product_name || "Produto localizado",
            brandOrigin: p.brands || "Marca local",
            unitLabel: p.quantity || "Unidade",
            unitType: "UNIT",
            imageUrl: cosmosImg || offHighRes || "",
            suggestedPriceCents: 0,
            description: p.generic_name_pt || "",
          },
        });
      }
    }

    // Mesmo se o Open Food Facts não tiver o nome, se o Cosmos tiver a foto oficial já entregamos ela!
    if (cosmosImg) {
      return NextResponse.json({
        found: true,
        source: "Cosmos Brasil (Foto Oficial)",
        item: {
          ean,
          name: "",
          brandOrigin: "",
          unitLabel: "Unidade",
          unitType: "UNIT",
          imageUrl: cosmosImg,
          suggestedPriceCents: 0,
          description: "",
        },
      });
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
