"use client";

/**
 * =============================================================================
 * src/components/merchant/ProductFormClient.tsx — Cadastro Rápido (Figma 30:554)
 * =============================================================================
 * Implementa fielmente a Figura 8 do TCC (RF09):
 * - Cadastro Inteligente por Código de Barras (EAN): leitor pela câmera do
 *   celular (`html5-qrcode`) OU digitação manual -> busca no catálogo PedeQuat /
 *   Open Food Facts e pré-carrega nome, marca, unidade e foto automaticamente!
 * - Botões visuais de formato de medição (Por Unidade, Por Quilo, Pacote/Caixa)
 * - Preço Normal (De) + Preço Promocional (Por) com cálculo automático de % OFF
 * - Estoque atual (+ / -) + aviso de baixo estoque
 * - Selo Comunitário ("Colhido no Bairro") + Família Produtora
 * - Toggle "Exibir na Loja Agora"
 */

import React, { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  Barcode,
  Box,
  Camera,
  CheckCircle2,
  ExternalLink,
  Image as ImageIcon,
  Leaf,
  Loader2,
  Minus,
  Plus,
  Scale,
  Search,
  ShoppingBag,
  Sparkles,
  Star,
  Store as StoreIcon,
  Upload,
} from "lucide-react";
import type {
  CatalogProduct,
  Product,
  ProductUnitType,
  StoreSectionCategory,
} from "@/types/domain";
import {
  calcDiscountPercent,
  calcWeightedPriceCents,
  centsToCurrencyMask,
  formatBRL,
  formatCurrencyMask,
  formatWeightGrams,
  parseCurrencyMaskToCents,
} from "@/lib/format";
import { ProductImage } from "@/components/ui/ProductImage";

const PRESET_PHOTOS = [
  {
    label: "Tomate / Hortifrúti",
    url: "https://images.unsplash.com/photo-1546094096-0df4bcaaa337?auto=format&fit=crop&w=480&q=80",
  },
  {
    label: "Banana / Frutas",
    url: "https://images.unsplash.com/photo-1571771894821-ce9b6c11b08e?auto=format&fit=crop&w=480&q=80",
  },
  {
    label: "Pães / Padaria",
    url: "https://images.unsplash.com/photo-1549931319-a545dcf3bc73?auto=format&fit=crop&w=480&q=80",
  },
  {
    label: "Café / Mercearia",
    url: "https://images.unsplash.com/photo-1559056199-641a0ac8b55e?auto=format&fit=crop&w=480&q=80",
  },
  {
    label: "Queijo / Frios",
    url: "https://images.unsplash.com/photo-1486297678162-eb2a19b0a32d?auto=format&fit=crop&w=480&q=80",
  },
  {
    label: "Açaí / Regional",
    url: "https://images.unsplash.com/photo-1590301157890-4815ed356bc4?auto=format&fit=crop&w=480&q=80",
  },
];

/** Comprime a foto no navegador (máx. 720px, WebP/JPEG leve) antes do upload. */
async function compressImageFile(file: File): Promise<Blob> {
  const bitmap = await createImageBitmap(file);
  const maxDim = 720;
  const scale = Math.min(1, maxDim / Math.max(bitmap.width, bitmap.height));
  const width = Math.max(1, Math.round(bitmap.width * scale));
  const height = Math.max(1, Math.round(bitmap.height * scale));

  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Falha ao preparar imagem.");
  ctx.drawImage(bitmap, 0, 0, width, height);
  bitmap.close();

  const tryEncode = (type: string, quality: number) =>
    new Promise<Blob | null>((resolve) =>
      canvas.toBlob((blob) => resolve(blob), type, quality)
    );

  const webp = await tryEncode("image/webp", 0.8);
  if (webp && webp.type === "image/webp" && webp.size <= 550 * 1024) {
    return webp;
  }
  const jpeg = await tryEncode("image/jpeg", 0.82);
  if (jpeg) return jpeg;
  throw new Error("Não foi possível comprimir a imagem.");
}

export function ProductFormClient({
  categories,
  initialProduct,
}: {
  categories: StoreSectionCategory[];
  initialProduct?: Product;
}) {
  const router = useRouter();
  const isEditing = Boolean(initialProduct);

  const [ean, setEan] = useState(initialProduct?.ean ?? "");
  const [eanBanner, setEanBanner] = useState<string | null>(null);
  const [searchingEan, setSearchingEan] = useState(false);
  const [scannerOpen, setScannerOpen] = useState(false);
  const [scannerError, setScannerError] = useState<string | null>(null);
  const scannerRef = useRef<{ stop: () => Promise<void> } | null>(null);

  // Novo produto inicia SEM imagem pré-carregada (placeholder vazio, sem foto de tomate)
  const [imageUrl, setImageUrl] = useState(
    initialProduct?.imageUrl &&
      initialProduct.imageUrl !== "/brand/product-fallback.svg"
      ? initialProduct.imageUrl
      : ""
  );
  const [showPhotoPresets, setShowPhotoPresets] = useState(false);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const galleryInputRef = useRef<HTMLInputElement | null>(null);
  const cameraInputRef = useRef<HTMLInputElement | null>(null);

  // Busca inteligente no Catálogo Mestre Comunitário (por nome/marca)
  const [catalogQuery, setCatalogQuery] = useState("");
  const [catalogSuggestions, setCatalogSuggestions] = useState<CatalogProduct[]>(
    []
  );
  const [searchingCatalog, setSearchingCatalog] = useState(false);

  const [name, setName] = useState(initialProduct?.name ?? "");
  const [brandOrigin, setBrandOrigin] = useState(
    initialProduct?.brandOrigin ?? ""
  );
  const [storeCategoryId, setStoreCategoryId] = useState(
    initialProduct?.storeCategoryId ?? categories[0]?.id ?? ""
  );
  const [unitType, setUnitType] = useState<ProductUnitType>(
    initialProduct?.unitType ?? "UNIT"
  );
  const [unitLabel, setUnitLabel] = useState(
    initialProduct?.unitLabel ?? "Unidade"
  );
  const [description, setDescription] = useState(
    initialProduct?.description ?? ""
  );

  const [priceStr, setPriceStr] = useState(
    centsToCurrencyMask(initialProduct?.priceCents, true)
  );
  const [promoStr, setPromoStr] = useState(
    centsToCurrencyMask(initialProduct?.promoPriceCents, true)
  );
  const [stock, setStock] = useState(initialProduct?.stock ?? 20);
  const [lowStockAlert, setLowStockAlert] = useState(
    initialProduct?.lowStockAlert ?? 5
  );

  const [isCommunitySeal, setIsCommunitySeal] = useState(
    initialProduct?.isCommunitySeal ?? false
  );
  const [communityProducer, setCommunityProducer] = useState(
    initialProduct?.communityProducer ?? ""
  );
  const [isActive, setIsActive] = useState(initialProduct?.isActive ?? true);
  const [isFeatured, setIsFeatured] = useState(
    initialProduct?.isFeatured ?? false
  );

  const [saving, setSaving] = useState(false);
  const [savedNotice, setSavedNotice] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const priceCents = useMemo(
    () => parseCurrencyMaskToCents(priceStr),
    [priceStr]
  );
  const promoCents = useMemo(
    () => parseCurrencyMaskToCents(promoStr),
    [promoStr]
  );
  const discountPct = calcDiscountPercent(priceCents, promoCents);
  const savingsCents =
    promoCents > 0 && promoCents < priceCents ? priceCents - promoCents : 0;

  // Debounce na busca do Catálogo Mestre Comunitário (nome ou marca)
  useEffect(() => {
    const q = catalogQuery.trim();
    if (q.length < 2) {
      setCatalogSuggestions([]);
      return;
    }
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      setSearchingCatalog(true);
      try {
        const res = await fetch(
          `/api/merchant/catalog-search?q=${encodeURIComponent(q)}`,
          { signal: controller.signal }
        );
        if (res.ok) {
          const data = await res.json();
          setCatalogSuggestions(data.items ?? []);
        }
      } catch {
        // Abortado ou rede instável
      } finally {
        setSearchingCatalog(false);
      }
    }, 260);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [catalogQuery]);

  const applyCatalogSuggestion = (item: CatalogProduct) => {
    if (item.ean) setEan(item.ean);
    setName(item.name);
    setBrandOrigin(item.brandOrigin);
    setUnitType(item.unitType ?? "UNIT");
    setUnitLabel(item.unitLabel);
    if (item.imageUrl) setImageUrl(item.imageUrl);
    if (item.description) setDescription(item.description);
    if (item.lastPriceCents > 0 && !priceStr) {
      setPriceStr(centsToCurrencyMask(item.lastPriceCents, true));
    }
    setCatalogSuggestions([]);
    setCatalogQuery("");
    const rangeText =
      item.minPriceCents > 0 && item.maxPriceCents > item.minPriceCents
        ? ` Faixa praticada na cidade: ${formatBRL(item.minPriceCents)} a ${formatBRL(item.maxPriceCents)}.`
        : "";
    setEanBanner(
      `Modelo "${item.name}" carregado do Catálogo Comunitário com foto e detalhes!${rangeText} Ajuste seu preço, variação ou estoque abaixo.`
    );
  };

  const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadError(null);
    setUploadingPhoto(true);
    try {
      const compressed = await compressImageFile(file);
      const ext = compressed.type === "image/webp" ? "webp" : "jpg";
      const formData = new FormData();
      formData.append(
        "file",
        new File([compressed], `produto.${ext}`, { type: compressed.type })
      );

      const res = await fetch("/api/merchant/upload-image", {
        method: "POST",
        body: formData,
      });
      const data = await res.json();
      if (!res.ok) {
        setUploadError(data.error ?? "Não foi possível enviar a imagem.");
        return;
      }
      setImageUrl(data.url);
      setEanBanner(
        `Foto enviada e otimizada (${Math.max(1, Math.round(data.sizeBytes / 1024))} KB)! Ela ficará salva no banco para sua loja e para o Catálogo Comunitário.`
      );
    } catch {
      setUploadError("Falha ao processar a foto. Tente outra imagem.");
    } finally {
      setUploadingPhoto(false);
      if (galleryInputRef.current) galleryInputRef.current.value = "";
      if (cameraInputRef.current) cameraInputRef.current.value = "";
    }
  };

  // Consulta automática por código de barras (EAN)
  const lookupEan = async (codeOverride?: string) => {
    const target = (codeOverride ?? ean).replace(/\D/g, "");
    if (target.length < 8) {
      setEanBanner("Digite ao menos 8 números do código de barras.");
      return;
    }
    setSearchingEan(true);
    setEanBanner(null);
    try {
      const res = await fetch(`/api/merchant/ean/${encodeURIComponent(target)}`);
      const data = await res.json();
      if (data.found && data.item) {
        setEan(data.item.ean);
        if (data.item.name) setName(data.item.name);
        if (data.item.brandOrigin) setBrandOrigin(data.item.brandOrigin);
        if (data.item.unitLabel) setUnitLabel(data.item.unitLabel);
        setUnitType(data.item.unitType ?? "UNIT");
        if (data.item.imageUrl) setImageUrl(data.item.imageUrl);
        if (data.item.description) setDescription(data.item.description);
        if (data.item.suggestedPriceCents > 0) {
          setPriceStr(centsToCurrencyMask(data.item.suggestedPriceCents, true));
        }
        setEanBanner(
          `Código ${data.item.ean} localizado (${data.source})! Confira a foto e os dados abaixo.`
        );
      } else {
        setEanBanner(
          data.message ??
            "Código não localizado automaticamente. Preencha os campos abaixo."
        );
      }
    } finally {
      setSearchingEan(false);
    }
  };

  // Inicializa o leitor real de câmera (`html5-qrcode`) quando o comerciante abre a câmera
  useEffect(() => {
    if (!scannerOpen) return;
    let active = true;
    setScannerError(null);

    (async () => {
      try {
        const { Html5Qrcode } = await import("html5-qrcode");
        if (!active) return;
        const qr = new Html5Qrcode("pedequat-ean-reader");
        scannerRef.current = {
          stop: async () => {
            try {
              if (qr.isScanning) await qr.stop();
              qr.clear();
            } catch {
              // Ignora
            }
          },
        };

        await qr.start(
          { facingMode: "environment" },
          { fps: 10, qrbox: { width: 240, height: 120 } },
          async (decodedText) => {
            setEan(decodedText);
            setScannerOpen(false);
            await scannerRef.current?.stop();
            lookupEan(decodedText);
          },
          () => {
            // Frame sem código ainda
          }
        );
      } catch {
        if (active) {
          setScannerError(
            "Não foi possível abrir a câmera neste aparelho. Você pode digitar o código EAN manualmente ou testar um código pronto abaixo."
          );
        }
      }
    })();

    return () => {
      active = false;
      scannerRef.current?.stop();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [scannerOpen]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    if (priceCents <= 0) {
      setErrorMsg("Informe um preço válido maior que zero.");
      return;
    }

    setSaving(true);
    try {
      const payload = {
        ean: ean.trim(),
        name: name.trim(),
        brandOrigin: brandOrigin.trim() || "Comércio Local",
        storeCategoryId,
        description: description.trim(),
        imageUrl: imageUrl.trim() || "/brand/product-fallback.svg",
        unitType,
        unitLabel: unitLabel.trim() || "Unidade",
        priceCents,
        promoPriceCents:
          promoCents > 0 && promoCents < priceCents ? promoCents : null,
        stock,
        lowStockAlert,
        isCommunitySeal,
        communityProducer: communityProducer.trim(),
        isActive,
        isFeatured,
      };

      const url = isEditing
        ? `/api/merchant/products/${initialProduct!.id}`
        : "/api/merchant/products";
      const res = await fetch(url, {
        method: isEditing ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error ?? "Não foi possível salvar o produto.");
        return;
      }

      setSavedNotice(
        isEditing
          ? "Alterações do produto salvas com sucesso!"
          : "Produto cadastrado e salvo com sucesso!"
      );
      setTimeout(() => {
        router.push("/lojista/produtos");
        router.refresh();
      }, 750);
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="mx-auto max-w-2xl space-y-5">
      {/* Cabeçalho */}
      <div>
        <h1 className="font-display text-xl font-extrabold text-[#1E293B]">
          {isEditing ? "Editar Produto" : "Cadastrar Novo Produto"}
        </h1>
        <p className="text-xs text-slate-500">
          Pelo celular ou computador, com leitor de código de barras ou catálogo
          comunitário
        </p>
      </div>

      {/* Aviso de código localizado */}
      {eanBanner && (
        <div className="flex items-start gap-2.5 rounded-2xl border border-emerald-200 bg-emerald-50 p-3.5 text-xs font-semibold text-emerald-900">
          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#1B6B44]" />
          <span>{eanBanner}</span>
        </div>
      )}

      {/* BLOCO 1 — Cadastro Inteligente por Código de Barras (EAN) */}
      <section className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-xs">
        <div className="flex items-center justify-between gap-2">
          <h2 className="flex items-center gap-2 font-display text-sm font-extrabold text-[#1E293B]">
            <Barcode className="h-4 w-4 text-[#1B6B44]" />
            Cadastro Inteligente
          </h2>
          <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 font-display text-[11px] font-bold text-[#1B6B44]">
            <Sparkles className="h-3 w-3" />
            Auto-Preenchimento
          </span>
        </div>
        <p className="mt-1 text-xs text-slate-500">
          Escaneie com a câmera ou digite o código EAN para preencher nome e
          foto automaticamente.
        </p>

        <button
          type="button"
          onClick={() => setScannerOpen((v) => !v)}
          className="mt-3 flex min-h-12 w-full items-center justify-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50/70 font-display text-sm font-extrabold text-[#1B6B44] hover:bg-emerald-100"
        >
          <Camera className="h-4 w-4" />
          {scannerOpen ? "Fechar Câmera" : "Escanear Código de Barras"}
        </button>

        {scannerOpen && (
          <div className="mt-3 overflow-hidden rounded-xl border border-slate-200 bg-slate-950 p-2">
            <div id="pedequat-ean-reader" className="w-full" />
            {scannerError && (
              <p className="p-2 text-xs text-amber-300">{scannerError}</p>
            )}
          </div>
        )}

        <div className="mt-3 flex gap-2">
          <input
            type="text"
            value={ean}
            onChange={(e) => setEan(e.target.value)}
            placeholder="Ex.: 789199101032"
            className="h-11 flex-1 rounded-xl border border-slate-200 bg-[#F9FAF8] px-3.5 font-mono text-sm outline-none focus:border-[#1B6B44] focus:bg-white"
          />
          <button
            type="button"
            disabled={searchingEan}
            onClick={() => lookupEan()}
            className="inline-flex h-11 items-center gap-1.5 rounded-xl bg-[#1B6B44] px-4 font-display text-xs font-extrabold text-white hover:bg-[#145335] disabled:opacity-60"
          >
            {searchingEan ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Search className="h-4 w-4" />
            )}
            Buscar
          </button>
        </div>

        {/* Busca por nome no Catálogo Mestre Comunitário */}
        <div className="mt-3 rounded-xl border border-emerald-200/80 bg-emerald-50/40 p-3">
          <label className="text-xs font-bold text-[#1B6B44]">
            Reaproveitar produto já cadastrado no PedeQuat (com foto e detalhes)
          </label>
          <div className="relative mt-1.5">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={catalogQuery}
              onChange={(e) => setCatalogQuery(e.target.value)}
              placeholder="Digite o nome do produto ou marca (ex.: Café, Banana, Queijo...)"
              className="h-10 w-full rounded-xl border border-emerald-200 bg-white pl-9 pr-9 text-xs outline-none focus:border-[#1B6B44]"
            />
            {searchingCatalog && (
              <Loader2 className="absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 animate-spin text-[#1B6B44]" />
            )}
          </div>

          {catalogSuggestions.length > 0 && (
            <div className="mt-2 max-h-60 divide-y divide-slate-100 overflow-y-auto rounded-xl border border-slate-200 bg-white shadow-sm">
              {catalogSuggestions.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => applyCatalogSuggestion(item)}
                  className="flex w-full items-center gap-3 p-2.5 text-left transition hover:bg-emerald-50/70"
                >
                  <ProductImage
                    src={item.imageUrl}
                    alt={item.name}
                    className="h-11 w-11 shrink-0 rounded-lg border border-slate-100 object-cover"
                  />
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-display text-xs font-extrabold text-[#1E293B]">
                      {item.name}
                    </p>
                    <p className="truncate text-[11px] text-slate-500">
                      {item.brandOrigin} • {item.unitLabel}
                    </p>
                    <p className="text-[10px] font-semibold text-[#1B6B44]">
                      {item.minPriceCents > 0
                        ? item.minPriceCents === item.maxPriceCents
                          ? `Ref.: ${formatBRL(item.minPriceCents)}`
                          : `Ref.: ${formatBRL(item.minPriceCents)} – ${formatBRL(item.maxPriceCents)}`
                        : "Sem preço de referência"}{" "}
                      • {item.usageCount}{" "}
                      {item.usageCount === 1 ? "cadastro" : "cadastros"}
                    </p>
                  </div>
                  <span className="shrink-0 rounded-lg bg-emerald-50 px-2 py-1 font-display text-[10px] font-extrabold text-[#1B6B44]">
                    Usar
                  </span>
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Atalhos de demonstração rápida para apresentar na banca do TCC */}
        <div className="mt-2.5 flex flex-wrap items-center gap-1.5 text-[11px] text-slate-500">
          <span>Testar EAN rápido:</span>
          {[
            { label: "Tomate (789199101032)", code: "789199101032" },
            { label: "Coca-Cola 2L", code: "7894900011517" },
            { label: "Leite Moça", code: "7891000100103" },
          ].map((sample) => (
            <button
              key={sample.code}
              type="button"
              onClick={() => {
                setEan(sample.code);
                lookupEan(sample.code);
              }}
              className="rounded-full border border-slate-200 bg-slate-50 px-2.5 py-0.5 font-semibold text-slate-700 hover:border-emerald-300 hover:text-[#1B6B44]"
            >
              {sample.label}
            </button>
          ))}
        </div>
      </section>

      {/* BLOCO 2 — Foto do Produto (começa vazia + botões separados Câmera / Galeria) */}
      <section className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-xs">
        <div className="flex items-center justify-between gap-2">
          <h2 className="font-display text-sm font-extrabold text-[#1E293B]">
            Foto do Produto
          </h2>
          {imageUrl.trim() && (
            <button
              type="button"
              onClick={() => setImageUrl("")}
              className="text-[11px] font-bold text-rose-600 hover:underline"
            >
              Remover foto
            </button>
          )}
        </div>
        <div className="mt-3 flex flex-col gap-3.5 sm:flex-row sm:items-center">
          {imageUrl.trim() ? (
            <div className="flex h-24 w-24 shrink-0 items-center justify-center overflow-hidden rounded-2xl border border-slate-200 bg-[#F9FAF8] p-1">
              <ProductImage
                src={imageUrl}
                alt={name || "Prévia do produto"}
                className="h-full w-full rounded-xl object-contain"
              />
            </div>
          ) : (
            <div className="flex h-24 w-24 shrink-0 flex-col items-center justify-center gap-1 rounded-2xl border-2 border-dashed border-slate-300 bg-[#F9FAF8] text-slate-400">
              <ImageIcon className="h-7 w-7" />
              <span className="font-display text-[10px] font-bold">
                Sem foto
              </span>
            </div>
          )}

          <div className="min-w-0 flex-1 space-y-2.5">
            {/* Input dedicado para abrir a câmera traseira na hora */}
            <input
              ref={cameraInputRef}
              type="file"
              accept="image/*"
              capture="environment"
              onChange={handlePhotoUpload}
              className="hidden"
            />
            {/* Input dedicado para escolher da galeria do celular/PC */}
            <input
              ref={galleryInputRef}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              onChange={handlePhotoUpload}
              className="hidden"
            />

            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                disabled={uploadingPhoto}
                onClick={() => cameraInputRef.current?.click()}
                className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-[#1B6B44] px-3.5 font-display text-xs font-extrabold text-white hover:bg-[#145335] disabled:opacity-60"
              >
                {uploadingPhoto ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Camera className="h-3.5 w-3.5" />
                )}
                {uploadingPhoto ? "Otimizando..." : "Tirar foto agora"}
              </button>

              <button
                type="button"
                disabled={uploadingPhoto}
                onClick={() => galleryInputRef.current?.click()}
                className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 font-display text-xs font-extrabold text-[#1B6B44] hover:bg-emerald-100 disabled:opacity-60"
              >
                <Upload className="h-3.5 w-3.5" />
                Escolher da galeria
              </button>

              {name.trim().length >= 2 && (
                <a
                  href={`https://www.google.com/search?tbm=isch&q=${encodeURIComponent(
                    `${name} ${brandOrigin} produto fundo branco`.trim()
                  )}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex h-10 items-center gap-1 rounded-xl border border-slate-200 bg-white px-3 font-display text-xs font-bold text-slate-700 hover:bg-slate-50"
                >
                  <ExternalLink className="h-3.5 w-3.5" />
                  Buscar no Google
                </a>
              )}

              <button
                type="button"
                onClick={() => setShowPhotoPresets((v) => !v)}
                className="inline-flex h-10 items-center rounded-xl border border-slate-200 bg-[#F9FAF8] px-3 font-display text-xs font-bold text-slate-600 hover:bg-slate-100"
              >
                {showPhotoPresets ? "Ocultar modelos" : "Fotos prontas"}
              </button>
            </div>
            <input
              type="text"
              value={imageUrl}
              onChange={(e) => setImageUrl(e.target.value)}
              placeholder="Ou cole o link direto da imagem (opcional)"
              className="h-9 w-full rounded-xl border border-slate-200 bg-[#F9FAF8] px-3 text-xs outline-none focus:border-[#1B6B44]"
            />
            {uploadError && (
              <p className="text-[11px] font-semibold text-rose-600">
                {uploadError}
              </p>
            )}
          </div>
        </div>

        {showPhotoPresets && (
          <div className="mt-3 grid grid-cols-3 gap-2 sm:grid-cols-6">
            {PRESET_PHOTOS.map((preset) => (
              <button
                key={preset.label}
                type="button"
                onClick={() => {
                  setImageUrl(preset.url);
                  setShowPhotoPresets(false);
                }}
                className="overflow-hidden rounded-xl border border-slate-200 text-center hover:border-[#1B6B44]"
              >
                <ProductImage
                  src={preset.url}
                  alt={preset.label}
                  className="h-14 w-full object-cover"
                />
                <span className="block truncate px-1 py-1 text-[10px] font-semibold text-slate-600">
                  {preset.label}
                </span>
              </button>
            ))}
          </div>
        )}
      </section>

      {/* BLOCO 3 — Informações Principais */}
      <section className="space-y-3 rounded-2xl border border-slate-200/80 bg-white p-4 shadow-xs">
        <h2 className="font-display text-sm font-extrabold text-[#1E293B]">
          Informações Principais
        </h2>

        <div>
          <label className="text-xs font-bold text-slate-600">
            Nome do Produto *
          </label>
          <input
            type="text"
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Ex.: Tomate Italiano Selecionado Fresco"
            className="mt-1 h-11 w-full rounded-xl border border-slate-200 bg-[#F9FAF8] px-3.5 text-sm outline-none focus:border-[#1B6B44] focus:bg-white"
          />
        </div>

        <div>
          <label className="text-xs font-bold text-slate-600">
            Marca / Produtor de Origem *
          </label>
          <input
            type="text"
            required
            value={brandOrigin}
            onChange={(e) => setBrandOrigin(e.target.value)}
            placeholder="Ex.: Horta Familiar do Seu Zé • Quatipuru"
            className="mt-1 h-11 w-full rounded-xl border border-slate-200 bg-[#F9FAF8] px-3.5 text-sm outline-none focus:border-[#1B6B44] focus:bg-white"
          />
        </div>

        <div>
          <label className="text-xs font-bold text-slate-600">
            Categoria na Loja *
          </label>
          <div className="mt-1.5 flex flex-wrap gap-2">
            {categories.map((cat) => (
              <button
                key={cat.id}
                type="button"
                onClick={() => setStoreCategoryId(cat.id)}
                className={`min-h-10 rounded-full px-4 font-display text-xs font-bold transition ${
                  storeCategoryId === cat.id
                    ? "bg-[#1B6B44] text-white"
                    : "border border-slate-200 bg-slate-50 text-slate-700 hover:border-emerald-300"
                }`}
              >
                {cat.name}
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* BLOCO 4 — Tipo de Cobrança & Detalhes */}
      <section className="space-y-3 rounded-2xl border border-slate-200/80 bg-white p-4 shadow-xs">
        <h2 className="font-display text-sm font-extrabold text-[#1E293B]">
          Tipo de Cobrança &amp; Detalhes
        </h2>

        <div className="grid grid-cols-3 gap-2">
          {[
            { id: "UNIT" as ProductUnitType, label: "Por Unidade", icon: ShoppingBag },
            { id: "KG" as ProductUnitType, label: "Por Quilo (kg)", icon: Scale },
            { id: "PACKAGE" as ProductUnitType, label: "Pacote / Caixa", icon: Box },
          ].map((opt) => {
            const Icon = opt.icon;
            const active = unitType === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                onClick={() => {
                  setUnitType(opt.id);
                  if (
                    opt.id === "KG" &&
                    (!unitLabel.trim() ||
                      unitLabel === "Unidade" ||
                      unitLabel === "Pacote")
                  ) {
                    setUnitLabel("Por kg • Venda fracionada (a partir de 250g)");
                  } else if (
                    opt.id === "UNIT" &&
                    unitLabel.startsWith("Por kg")
                  ) {
                    setUnitLabel("Unidade");
                  } else if (
                    opt.id === "PACKAGE" &&
                    (unitLabel === "Unidade" || unitLabel.startsWith("Por kg"))
                  ) {
                    setUnitLabel("Pacote");
                  }
                }}
                className={`flex min-h-16 flex-col items-center justify-center gap-1 rounded-xl border p-2 text-center font-display text-xs font-extrabold transition ${
                  active
                    ? "border-[#1B6B44] bg-[#1B6B44] text-white"
                    : "border-slate-200 bg-slate-50 text-slate-700"
                }`}
              >
                <Icon className="h-4 w-4" />
                {opt.label}
              </button>
            );
          })}
        </div>

        {/* Explicação visual clara quando o lojista escolhe venda por Quilo (Kg) */}
        {unitType === "KG" && (
          <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-3.5 text-xs text-emerald-950">
            <p className="flex items-center gap-1.5 font-display font-extrabold text-[#1B6B44]">
              <Scale className="h-4 w-4" />
              Venda Fracionada na Balança (Granel / Peso)
            </p>
            <p className="mt-1 leading-relaxed text-emerald-900">
              Cadastre abaixo o <strong>preço de 1 Kg</strong> (ex.: ração a
              granel, legumes, carne ou farinha). Na loja, o cliente poderá
              escolher facilmente{" "}
              <strong>250g, 500g, 750g, 1kg, 2kg ou mais</strong> e o valor será
              calculado proporcionalmente na hora!
            </p>
          </div>
        )}

        <div>
          <label className="text-xs font-bold text-slate-600">
            {unitType === "KG"
              ? "Detalhe do peso / observação *"
              : "Porção / Embalagem *"}
          </label>
          <input
            type="text"
            required
            value={unitLabel}
            onChange={(e) => setUnitLabel(e.target.value)}
            placeholder={
              unitType === "KG"
                ? "Ex.: Por kg • Pesado na hora a partir de 250g"
                : "Ex.: Pacote 500g • Garrafa 2L • Unidade"
            }
            className="mt-1 h-11 w-full rounded-xl border border-slate-200 bg-[#F9FAF8] px-3.5 text-sm outline-none focus:border-[#1B6B44] focus:bg-white"
          />
        </div>

        <div>
          <label className="text-xs font-bold text-slate-600">
            Descrição para a Vizinhança
          </label>
          <textarea
            rows={3}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Conte o diferencial do produto (ex.: colhido hoje, fornada fresquinha...)"
            className="mt-1 w-full rounded-xl border border-slate-200 bg-[#F9FAF8] p-3 text-sm outline-none focus:border-[#1B6B44] focus:bg-white"
          />
        </div>
      </section>

      {/* BLOCO 5 — Preço & Estoque com cálculo automático de desconto */}
      <section className="space-y-3 rounded-2xl border border-slate-200/80 bg-white p-4 shadow-xs">
        <div className="flex items-center justify-between">
          <h2 className="font-display text-sm font-extrabold text-[#1E293B]">
            Preço &amp; Estoque
          </h2>
          {discountPct && (
            <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 font-display text-xs font-extrabold text-[#1B6B44]">
              -{discountPct}% OFF
            </span>
          )}
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="text-xs font-bold text-slate-600">
              {unitType === "KG" ? "Preço por 1 Kg (R$/kg) *" : "Preço Normal (R$) *"}
            </label>
            <div className="relative mt-1">
              <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 font-mono text-xs font-bold text-slate-400">
                R$
              </span>
              <input
                type="text"
                inputMode="numeric"
                required
                value={priceStr}
                onChange={(e) =>
                  setPriceStr(formatCurrencyMask(e.target.value, true))
                }
                placeholder="0,00"
                className="h-11 w-full rounded-xl border border-slate-200 bg-[#F9FAF8] pl-9 pr-3 font-mono text-sm font-bold outline-none focus:border-[#1B6B44] focus:bg-white"
              />
            </div>
          </div>

          <div>
            <label className="text-xs font-bold text-slate-600">
              {unitType === "KG"
                ? "Promocional / Kg (opcional)"
                : "Preço Promocional (opcional)"}
            </label>
            <div className="relative mt-1">
              <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 font-mono text-xs font-bold text-emerald-600">
                R$
              </span>
              <input
                type="text"
                inputMode="numeric"
                value={promoStr}
                onChange={(e) =>
                  setPromoStr(formatCurrencyMask(e.target.value, true))
                }
                placeholder="0,00"
                className="h-11 w-full rounded-xl border border-slate-200 bg-[#F9FAF8] pl-9 pr-3 font-mono text-sm font-bold text-[#1B6B44] outline-none focus:border-[#1B6B44] focus:bg-white"
              />
            </div>
          </div>
        </div>

        {/* Simulador visual automático das frações para o lojista conferir */}
        {unitType === "KG" && priceCents > 0 && (
          <div className="rounded-xl border border-slate-200 bg-[#F9FAF8] p-3">
            <p className="font-display text-[11px] font-extrabold uppercase tracking-wider text-slate-500">
              Prévia automática para o cliente (base{" "}
              {formatBRL(
                promoCents > 0 && promoCents < priceCents
                  ? promoCents
                  : priceCents
              )}
              /kg)
            </p>
            <div className="mt-2 grid grid-cols-5 gap-1.5 text-center">
              {[250, 500, 750, 1000, 2000].map((g) => {
                const base =
                  promoCents > 0 && promoCents < priceCents
                    ? promoCents
                    : priceCents;
                return (
                  <div
                    key={g}
                    className="rounded-lg border border-slate-200/80 bg-white px-1 py-1.5"
                  >
                    <p className="font-display text-[11px] font-extrabold text-[#1E293B]">
                      {formatWeightGrams(g)}
                    </p>
                    <p className="font-mono text-[10px] font-bold text-[#1B6B44]">
                      {formatBRL(calcWeightedPriceCents(base, g))}
                    </p>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {savingsCents > 0 && (
          <p className="rounded-xl bg-emerald-50 px-3 py-2 text-xs font-bold text-[#1B6B44]">
            Economia de {formatBRL(savingsCents)} para o cliente (-{discountPct}%)
          </p>
        )}

        <div className="grid grid-cols-2 gap-3 pt-1">
          <div>
            <label className="text-xs font-bold text-slate-600">
              {unitType === "KG" ? "Estoque Atual (em Kg)" : "Estoque Atual"}
            </label>
            <div className="mt-1 flex h-11 items-center justify-between rounded-xl border border-slate-200 bg-[#F9FAF8] px-2">
              <button
                type="button"
                onClick={() => setStock((s) => Math.max(0, s - 1))}
                className="flex h-8 w-8 items-center justify-center rounded-lg bg-white text-slate-700 shadow-2xs"
              >
                <Minus className="h-4 w-4" />
              </button>
              <span className="font-mono text-sm font-extrabold">{stock}</span>
              <button
                type="button"
                onClick={() => setStock((s) => s + 1)}
                className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#1B6B44] text-white"
              >
                <Plus className="h-4 w-4" />
              </button>
            </div>
          </div>

          <div>
            <label className="text-xs font-bold text-slate-600">
              Aviso Baixo Estoque
            </label>
            <input
              type="number"
              min={0}
              value={lowStockAlert}
              onChange={(e) => setLowStockAlert(Number(e.target.value) || 0)}
              className="mt-1 h-11 w-full rounded-xl border border-slate-200 bg-[#F9FAF8] px-3.5 font-mono text-sm font-bold outline-none focus:border-[#1B6B44]"
            />
          </div>
        </div>
      </section>

      {/* BLOCO 6 — Selo Comunitário + Visibilidade imediata */}
      <section className="space-y-3 rounded-2xl border border-slate-200/80 bg-white p-4 shadow-xs">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-50 text-[#1B6B44]">
              <Leaf className="h-5 w-5" />
            </span>
            <div>
              <p className="font-display text-sm font-extrabold text-[#1E293B]">
                Selo Comunitário (Produção do Bairro)
              </p>
              <p className="text-xs text-slate-500">
                Destaca itens da agricultura familiar e produtores de Quatipuru
              </p>
            </div>
          </div>
          <input
            type="checkbox"
            checked={isCommunitySeal}
            onChange={(e) => setIsCommunitySeal(e.target.checked)}
            className="h-5 w-5 accent-[#1B6B44]"
          />
        </div>

        {isCommunitySeal && (
          <div>
            <label className="text-xs font-bold text-slate-600">
              Família Produtora / Horta Local
            </label>
            <input
              type="text"
              value={communityProducer}
              onChange={(e) => setCommunityProducer(e.target.value)}
              placeholder="Ex.: Horta Comunitária do Setor Sul (Dona Maria & Seu Zé)"
              className="mt-1 h-11 w-full rounded-xl border border-slate-200 bg-[#F9FAF8] px-3.5 text-sm outline-none focus:border-[#1B6B44]"
            />
          </div>
        )}

        <div className="flex items-center justify-between gap-3 border-t border-slate-100 pt-3">
          <div className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-amber-50 text-amber-600">
              <Star className="h-5 w-5" />
            </span>
            <div>
              <p className="font-display text-sm font-extrabold text-[#1E293B]">
                Destacar na Vitrine Inicial (Destaques da semana)
              </p>
              <p className="text-xs text-slate-500">
                Aparece na página inicial do PedeQuat junto com destaques de
                outras lojas enquanto houver estoque disponível
              </p>
            </div>
          </div>
          <input
            type="checkbox"
            checked={isFeatured}
            onChange={(e) => setIsFeatured(e.target.checked)}
            className="h-5 w-5 accent-[#1B6B44]"
          />
        </div>

        <div className="flex items-center justify-between gap-3 border-t border-slate-100 pt-3">
          <div className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-slate-100 text-slate-700">
              <StoreIcon className="h-5 w-5" />
            </span>
            <div>
              <p className="font-display text-sm font-extrabold text-[#1E293B]">
                Exibir na Loja Agora
              </p>
              <p className="text-xs text-slate-500">
                Fica visível imediatamente para pedidos dos vizinhos
              </p>
            </div>
          </div>
          <input
            type="checkbox"
            checked={isActive}
            onChange={(e) => setIsActive(e.target.checked)}
            className="h-5 w-5 accent-[#1B6B44]"
          />
        </div>
      </section>

      {savedNotice && (
        <div className="flex items-center gap-2 rounded-xl border border-emerald-300 bg-emerald-50 p-3.5 text-xs font-extrabold text-[#1B6B44]">
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          {savedNotice}
        </div>
      )}

      {errorMsg && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs font-bold text-rose-700">
          {errorMsg}
        </div>
      )}

      {/* Ações finais */}
      <div className="flex gap-3">
        <Link
          href="/lojista/produtos"
          className="flex min-h-12 flex-1 items-center justify-center rounded-xl border border-slate-200 bg-white font-display text-sm font-bold text-slate-700"
        >
          Cancelar
        </Link>
        <button
          type="submit"
          disabled={saving}
          className="flex min-h-12 flex-[2] items-center justify-center gap-2 rounded-xl bg-[#1B6B44] px-5 font-display text-sm font-extrabold text-white shadow-sm hover:bg-[#145335] disabled:opacity-60"
        >
          {saving ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" />
              Salvando...
            </>
          ) : (
            <>
              {isEditing ? "Salvar Alterações" : "Salvar e Publicar"}
              <ArrowRight className="h-4 w-4" />
            </>
          )}
        </button>
      </div>
    </form>
  );
}
