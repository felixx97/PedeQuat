import type { NextConfig } from "next";

/**
 * =============================================================================
 * next.config.ts — Configurações centrais do Next.js (SEO, Imagens e Segurança)
 * =============================================================================
 * Este arquivo roda exclusivamente na hora de iniciar/compilar o servidor.
 * Aqui definimos:
 * 1. Cabeçalhos HTTP de segurança (protegem contra clickjacking, sniffing etc.).
 * 2. Otimização de imagens para carregar rápido em redes móveis lentas (RNF02).
 */
const nextConfig: NextConfig = {
  // Oculta o cabeçalho "X-Powered-By: Next.js" para não expor detalhes da stack
  poweredByHeader: false,

  images: {
    // Formatos modernos e leves (AVIF e WebP) reduzem o uso de dados pré-pagos
    formats: ["image/avif", "image/webp"],
    // Permite imagens externas de catálogos abertos (ex.: Open Food Facts / Unsplash)
    remotePatterns: [
      { protocol: "https", hostname: "images.unsplash.com" },
      { protocol: "https", hostname: "images.openfoodfacts.org" },
      { protocol: "https", hostname: "world.openfoodfacts.org" },
    ],
  },

  // Cabeçalhos de segurança enviados em todas as respostas do servidor
  async headers() {
    return [
      {
        source: "/(.*)",
        headers: [
          // Impede que outros sites coloquem o PedeQuat dentro de um <iframe> (clickjacking)
          { key: "X-Frame-Options", value: "DENY" },
          // Impede que o navegador tente "adivinhar" o tipo de arquivo (MIME sniffing)
          { key: "X-Content-Type-Options", value: "nosniff" },
          // Controla quanto do endereço é enviado ao clicar em links externos (ex.: WhatsApp)
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          // Restringe recursos sensíveis do dispositivo (câmera liberada apenas no próprio domínio para o leitor EAN)
          {
            key: "Permissions-Policy",
            value: "camera=(self), microphone=(), geolocation=(self)",
          },
        ],
      },
    ];
  },
};

export default nextConfig;
