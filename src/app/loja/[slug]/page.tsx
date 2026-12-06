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
    <AppShell>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />

      <div className="space-y-5 px-4 pt-4 md:px-0 md:pt-6">
        <div className="flex items-center justify-between">
          <Link
            href="/lojas"
            className="inline-flex items-center gap-1.5 font-display text-xs font-bold text-slate-600 hover:text-[#1B6B44]"
          >
            <ArrowLeft className="h-4 w-4" />
            Todas as lojas
          </Link>

          <a
            href={`https://wa.me/${normalizePhoneDigits(store.whatsapp)}`}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1.5 font-display text-xs font-bold text-[#1B6B44] hover:bg-emerald-100"
          >
            <MessageCircle className="h-3.5 w-3.5" />
            WhatsApp da loja
          </a>
        </div>

        {/* Cartão de Cabeçalho da Loja */}
        <section className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-xs">
          <div className="bg-gradient-to-r from-[#1B6B44] to-[#145335] px-5 py-4 text-white">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 font-display text-xs font-bold">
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

            <h1 className="mt-3 flex items-center gap-2 font-display text-2xl font-extrabold">
              {store.name}
              <BadgeCheck className="h-5 w-5 text-emerald-300" />
            </h1>
            <p className="mt-1 max-w-2xl text-sm text-emerald-50">
              {store.description}
            </p>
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
              <Clock className="h-4 w-4 shrink-0 text-[#1B6B44]" />
              <div>
                <p className="font-display font-extrabold text-[#1E293B]">
                  {store.estimatedTimeMin}–{store.estimatedTimeMax} min
                </p>
                <p className="text-[11px] text-slate-500">{store.openingHours}</p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <Truck className="h-4 w-4 shrink-0 text-[#1B6B44]" />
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
              <MapPin className="h-4 w-4 shrink-0 text-[#1B6B44]" />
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

        {/* Catálogo interativo da loja */}
        <StoreDetailClient
          store={store}
          categories={categories}
          products={products}
        />
      </div>
    </AppShell>
  );
}
