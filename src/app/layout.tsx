/**
 * =============================================================================
 * src/app/layout.tsx — Layout Raiz, Fontes Oficiais e SEO Global do PedeQuat
 * =============================================================================
 * Configura:
 * - Fontes do Design System no Figma: Nunito (títulos/botões), Lato (leitura)
 *   e JetBrains Mono (códigos de pedido e valores).
 * - Metadados completos de SEO (Open Graph para prévias bonitas ao compartilhar
 *   links no WhatsApp, canonical, manifest para "Adicionar à tela inicial").
 * - Provedores globais de Autenticação (apenas dados públicos) e Sacola.
 */

import type { Metadata, Viewport } from "next";
import { JetBrains_Mono, Lato, Nunito } from "next/font/google";
import "./globals.css";
import { AuthProvider } from "@/context/AuthContext";
import { CartProvider } from "@/context/CartContext";
import { BrandSplash } from "@/components/layout/BrandSplash";
import { getCurrentUser } from "@/lib/auth/guards";

const nunito = Nunito({
  subsets: ["latin"],
  weight: ["600", "700", "800"],
  variable: "--font-nunito",
  display: "swap",
});

const lato = Lato({
  subsets: ["latin"],
  weight: ["400", "700"],
  variable: "--font-lato",
  display: "swap",
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ["latin"],
  weight: ["500", "700"],
  variable: "--font-jetbrains-mono",
  display: "swap",
});

const APP_URL = process.env.NEXT_PUBLIC_APP_URL || "https://pedequat.com.br";

export const metadata: Metadata = {
  metadataBase: new URL(APP_URL),
  title: {
    default: "PedeQuat — Comércio Local de Quatipuru - PA | Peça sem Baixar App",
    template: "%s | PedeQuat",
  },
  description:
    "Marketplace comunitário hiperlocal para pedir em mercadinhos, padarias, farmácias, açougues e comércios de Quatipuru - PA direto pelo navegador, com Pix, cartão ou dinheiro.",
  keywords: [
    "PedeQuat",
    "Quatipuru",
    "delivery Quatipuru",
    "mercadinho Quatipuru",
    "comércio local Pará",
    "marketplace comunitário",
    "pedir comida sem baixar app",
  ],
  manifest: "/manifest.webmanifest",
  icons: {
    icon: "/brand/icon-pedequat.svg",
    apple: "/brand/icon-pedequat.svg",
  },
  openGraph: {
    type: "website",
    locale: "pt_BR",
    url: APP_URL,
    siteName: "PedeQuat",
    title: "PedeQuat — Peça do comércio local de Quatipuru sem baixar app",
    description:
      "Veja preços, fotos reais e faça pedidos em mercadinhos, padarias, farmácias e lojas do seu bairro direto pelo navegador.",
    images: [
      {
        url: "/brand/logo-pedequat.jpg",
        width: 1200,
        height: 630,
        alt: "PedeQuat — Marketplace Comunitário",
      },
    ],
  },
};

export const viewport: Viewport = {
  themeColor: "#1B6B44",
  width: "device-width",
  initialScale: 1,
};

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  // Lê o usuário autenticado no servidor para renderizar o header sem piscar
  const initialUser = await getCurrentUser();

  return (
    <html
      lang="pt-BR"
      className={`${nunito.variable} ${lato.variable} ${jetbrainsMono.variable}`}
    >
      <body className="antialiased">
        <BrandSplash />
        <AuthProvider initialUser={initialUser}>
          <CartProvider>{children}</CartProvider>
        </AuthProvider>
      </body>
    </html>
  );
}
