/**
 * =============================================================================
 * src/app/loja/[slug]/page.tsx — Página Individual da Loja (SEO + WhatsApp Link)
 * =============================================================================
 * Cada comércio aprovado ganha seu próprio link curto e amigável, por exemplo:
 * `pedequat.com.br/loja/mercadinho-do-abraao`
 * Ideal para colocar na bio do Instagram, no status do WhatsApp e indexar no Google.
 */

import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import {
  ArrowLeft,
  BadgeCheck,
  Clock,
  MapPin,
  MessageCircle,
  Star,
  Truck,
} from "lucide-react";
import { AppShell } from "@/components/layout/AppShell";
import { StoreDetailClient } from "@/components/storefront/StoreDetailClient";
import { CategoryIcon } from "@/components/ui/CategoryIcon";
import {
  formatBRL,
  getCategoryMeta,
  normalizePhoneDigits,
} from "@/lib/format";
import { productsRepo, storesRepo } from "@/lib/repositories";

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const store = await storesRepo.findBySlug(slug);
  if (!store || store.status !== "APPROVED") {
    return { title: "Loja não encontrada" };
  }
  return {
    title: `${store.name} em Quatipuru - PA`,
    description: `${store.description} Horário: ${store.openingHours}. Peça online sem baixar app no PedeQuat.`,
  };
}

export default async function StorePage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const store = await storesRepo.findBySlug(slug);

  if (!store || store.status !== "APPROVED") {
    notFound();
  }

  const [categories, products] = await Promise.all([
    storesRepo.listCategories(store.id),
    productsRepo.listPublic({ storeId: store.id }),
  ]);
  const catMeta = getCategoryMeta(store.category);
  const brandColor = store.brandColor || "#1B6B44";
  const scheduleNote =
    store.deliveryScheduleNote ||
    "Faça seu pedido 24h • Entregas realizadas em horário comercial";

  // JSON-LD LocalBusiness para destacar a loja nas buscas locais do Google
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "LocalBusiness",
    name: store.name,
    description: store.description,
    telephone: store.whatsapp,
    address: {
      "@type": "PostalAddress",
      streetAddress: `${store.address} - ${store.neighborhood}`,
      addressLocality: "Quatipuru",
      addressRegion: "PA",
      addressCountry: "BR",
    },
  };

  return (
    <AppShell brandColor={brandColor}>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />

      <div className="space-y-5 px-4 pt-4 md:px-0 md:pt-6">
        <div className="flex items-center justify-between">
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 font-display text-xs font-bold text-slate-600 hover:text-slate-900"
          >
            <ArrowLeft className="h-4 w-4" />
            Voltar ao início
          </Link>

          <a
            href={`https://wa.me/${normalizePhoneDigits(store.whatsapp)}`}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 font-display text-xs font-bold text-white shadow-xs transition hover:opacity-90"
            style={{ backgroundColor: brandColor }}
          >
            <MessageCircle className="h-3.5 w-3.5" />
            WhatsApp da loja
          </a>
        </div>

        {/* Cartão de Perfil da Loja com Banner, Logo e Cor Dinâmica */}
        <section className="overflow-hidden rounded-3xl border border-slate-200/80 bg-white shadow-xs">
          <div
            className="relative px-5 py-6 text-white"
            style={{
              backgroundColor: brandColor,
              backgroundImage: store.bannerUrl
                ? `linear-gradient(120deg, ${brandColor}e6 0%, ${brandColor}a6 55%, rgba(15,23,42,0.75) 100%), url(${store.bannerUrl})`
                : `linear-gradient(135deg, ${brandColor} 0%, #0F172A 130%)`,
              backgroundSize: "cover",
              backgroundPosition: "center",
            }}
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-white/20 px-3 py-1 font-display text-xs font-bold backdrop-blur-xs">
                <CategoryIcon iconKey={catMeta.iconKey} className="h-3.5 w-3.5" />
                {catMeta.label}
              </span>
              <span
                className={`rounded-full px-3 py-1 font-display text-xs font-extrabold ${
                  store.isOpen
                    ? "bg-[#F59E0B] text-slate-900"
                    : "bg-rose-500 text-white"
                }`}
              >
                {store.isOpen ? "Aberto para pedidos" : "Fechado no momento"}
              </span>
            </div>

            <div className="mt-4 flex items-center gap-4">
              {store.logoUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={store.logoUrl}
                  alt={store.name}
                  className="h-16 w-16 shrink-0 rounded-2xl border-2 border-white bg-white object-cover shadow-md md:h-20 md:w-20"
                />
              ) : (
                <span
                  className="flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl border-2 border-white bg-white font-display text-xl font-extrabold shadow-md md:h-20 md:w-20"
                  style={{ color: brandColor }}
                >
                  {store.name.slice(0, 2).toUpperCase()}
                </span>
              )}
              <div className="min-w-0">
                <h1 className="flex items-center gap-2 font-display text-2xl font-extrabold drop-shadow-xs">
                  <span className="truncate">{store.name}</span>
                  <BadgeCheck className="h-5 w-5 shrink-0 text-white/90" />
                </h1>
                <p className="mt-1 max-w-2xl text-sm text-white/90">
                  {store.description}
                </p>
              </div>
            </div>
          </div>

          {/* Aviso claro de Pedidos 24h / Entregas em Horário Comercial */}
          <div
            className="flex items-center gap-2 border-b border-slate-100 px-4 py-2.5 text-xs font-bold"
            style={{ backgroundColor: `${brandColor}12`, color: brandColor }}
          >
            <Clock className="h-4 w-4 shrink-0" />
            <span>
              {scheduleNote} ({store.openingHours})
            </span>
          </div>

          <div className="grid grid-cols-2 gap-3 p-4 text-xs text-slate-600 sm:grid-cols-4">
            <div className="flex items-center gap-2">
              <Star className="h-4 w-4 shrink-0 fill-amber-400 text-amber-400" />
              <div>
                <p className="font-display font-extrabold text-[#1E293B]">
                  {store.rating.toFixed(1)} ({store.reviewCount})
                </p>
                <p className="text-[11px] text-slate-500">Avaliação local</p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <Clock className="h-4 w-4 shrink-0" style={{ color: brandColor }} />
              <div>
                <p className="font-display font-extrabold text-[#1E293B]">
                  {store.estimatedTimeMin}–{store.estimatedTimeMax} min
                </p>
                <p className="text-[11px] text-slate-500">{store.openingHours}</p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <Truck className="h-4 w-4 shrink-0" style={{ color: brandColor }} />
              <div>
                <p className="font-display font-extrabold text-[#1E293B]">
                  {store.deliveryFeeCents === 0
                    ? "Entrega Grátis"
                    : formatBRL(store.deliveryFeeCents)}
                </p>
                <p className="text-[11px] text-slate-500">
                  {store.acceptsPickup ? "Ou retirar no balcão" : "Somente entrega"}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <MapPin className="h-4 w-4 shrink-0" style={{ color: brandColor }} />
              <div className="min-w-0">
                <p className="truncate font-display font-extrabold text-[#1E293B]">
                  {store.neighborhood}
                </p>
                <p className="truncate text-[11px] text-slate-500">
                  {store.address}
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* Catálogo interativo da loja com cor dinâmica da marca */}
        <StoreDetailClient
          store={store}
          categories={categories}
          products={products}
        />
      </div>
    </AppShell>
  );
}
