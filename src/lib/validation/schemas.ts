/**
 * =============================================================================
 * src/lib/validation/schemas.ts — Validação Estrita de Dados com Zod (Servidor)
 * =============================================================================
 * Nunca confie em dados vindos do navegador! Antes de salvar qualquer registro
 * ou criar um pedido, todas as rotas de API validam o corpo JSON usando estes
 * esquemas Zod. Se algo estiver faltando ou malformado, o servidor devolve
 * erro 400 com mensagem clara em português.
 */

import { z } from "zod";

export const loginSchema = z.object({
  email: z.string().trim().email("Informe um e-mail válido."),
  password: z.string().min(6, "A senha deve ter pelo menos 6 caracteres."),
});

export const customerRegisterSchema = z.object({
  name: z.string().trim().min(3, "Informe seu nome completo."),
  email: z.string().trim().email("Informe um e-mail válido."),
  phone: z.string().trim().min(10, "Informe seu WhatsApp com DDD."),
  password: z.string().min(6, "Crie uma senha de pelo menos 6 caracteres."),
  defaultAddress: z.string().trim().optional(),
  neighborhood: z.string().trim().optional(),
});

export const merchantApplicationSchema = z.object({
  ownerName: z.string().trim().min(3, "Informe o nome do responsável."),
  ownerEmail: z.string().trim().email("Informe um e-mail válido para acesso."),
  ownerPhone: z.string().trim().min(10, "Informe o WhatsApp com DDD."),
  password: z.string().min(6, "Crie uma senha com pelo menos 6 caracteres."),
  storeName: z.string().trim().min(3, "Informe o nome do comércio."),
  category: z.enum([
    "mercados",
    "padarias",
    "hortifruti",
    "acougue",
    "farmacias",
    "lanchonetes",
    "construcao",
    "variedades",
  ]),
  layoutMode: z.enum(["MARKET", "FOOD"]).optional(),
  description: z
    .string()
    .trim()
    .min(10, "Descreva brevemente o que sua loja vende."),
  address: z.string().trim().min(5, "Informe o endereço da loja."),
  neighborhood: z.string().trim().min(2, "Informe o bairro ou localidade."),
  whatsapp: z.string().trim().min(10, "Informe o WhatsApp de pedidos da loja."),
  pixKey: z.string().trim().min(5, "Informe a chave Pix para recebimentos."),
  openingHours: z.string().trim().min(3, "Informe o horário de atendimento."),
  acceptsDelivery: z.boolean(),
  acceptsPickup: z.boolean(),
  deliveryFeeCents: z.number().int().min(0).max(100_000),
});

export const createOrderSchema = z.object({
  storeId: z.string().min(1, "Loja inválida."),
  items: z
    .array(
      z.object({
        productId: z.string().min(1),
        quantity: z.number().int().min(1).max(99),
        /** Peso escolhido em gramas para produtos vendidos por Kg (mín. 250g, máx. 50kg). */
        weightGrams: z.number().int().min(250).max(50_000).optional(),
      })
    )
    .min(1, "Adicione pelo menos um produto à sacola."),
  fulfillmentType: z.enum(["DELIVERY", "PICKUP"]),
  deliveryAddress: z.string().trim().optional(),
  deliveryNeighborhood: z.string().trim().optional(),
  deliveryReference: z.string().trim().optional(),
  paymentMethod: z.enum(["PIX", "CARD", "CASH"]),
  changeForCents: z.number().int().min(0).optional(),
  customerName: z.string().trim().min(2, "Informe seu nome completo."),
  customerPhone: z.string().trim().min(10, "Informe seu WhatsApp com DDD."),
  customerEmail: z
    .string()
    .trim()
    .email("E-mail inválido.")
    .optional()
    .or(z.literal("")),
  couponCode: z.string().trim().optional(),
});

export const productFormSchema = z.object({
  ean: z.string().trim().max(32).optional().or(z.literal("")),
  name: z.string().trim().min(2, "Informe o nome do produto."),
  brandOrigin: z.string().trim().min(2, "Informe a marca ou produtor."),
  storeCategoryId: z.string().min(1, "Selecione uma categoria da loja."),
  description: z.string().trim().max(400).optional().or(z.literal("")),
  imageUrl: z.string().trim().min(1, "Informe ou selecione uma imagem."),
  unitType: z.enum(["UNIT", "KG", "PACKAGE"]),
  unitLabel: z.string().trim().min(1, "Informe a unidade ou peso (ex.: 500g)."),
  priceCents: z.number().int().min(1, "Informe um preço válido."),
  promoPriceCents: z.number().int().min(0).optional().nullable(),
  stock: z.number().int().min(0).max(99_999),
  lowStockAlert: z.number().int().min(0).max(9_999),
  isCommunitySeal: z.boolean(),
  communityProducer: z.string().trim().max(120).optional().or(z.literal("")),
  isActive: z.boolean(),
  isFeatured: z.boolean().optional(),
});

export const storeSettingsSchema = z.object({
  name: z.string().trim().min(3),
  category: z
    .enum([
      "mercados",
      "padarias",
      "hortifruti",
      "acougue",
      "farmacias",
      "lanchonetes",
      "construcao",
      "variedades",
    ])
    .optional(),
  layoutMode: z.enum(["MARKET", "FOOD"]).optional(),
  description: z.string().trim().min(5),
  address: z.string().trim().min(5),
  neighborhood: z.string().trim().min(2),
  whatsapp: z.string().trim().min(10),
  pixKey: z.string().trim().min(3),
  openingHours: z.string().trim().min(3),
  deliveryFeeCents: z.number().int().min(0).max(100_000),
  estimatedTimeMin: z.number().int().min(5).max(180),
  estimatedTimeMax: z.number().int().min(5).max(240),
  acceptsDelivery: z.boolean(),
  acceptsPickup: z.boolean(),
  isOpen: z.boolean(),
  logoUrl: z.string().trim().max(500).optional().or(z.literal("")),
  bannerUrl: z.string().trim().max(500).optional().or(z.literal("")),
  brandColor: z
    .string()
    .trim()
    .regex(/^#[0-9A-Fa-f]{6}$/, "Informe uma cor hexadecimal válida (ex.: #1B6B44).")
    .optional()
    .or(z.literal("")),
  deliveryScheduleNote: z.string().trim().max(240).optional().or(z.literal("")),
});

export const courierSchema = z.object({
  name: z.string().trim().min(2, "Informe o nome do entregador."),
  phone: z.string().trim().min(10, "Informe o telefone/WhatsApp."),
  vehicle: z.enum(["BIKE", "MOTO"]),
});

export const couponSchema = z.object({
  code: z
    .string()
    .trim()
    .min(3, "O código deve ter ao menos 3 caracteres.")
    .max(20)
    .transform((v) => v.toUpperCase().replace(/\s+/g, "")),
  description: z.string().trim().min(4, "Descreva o cupom."),
  discountPercent: z.number().int().min(1).max(80),
  minOrderCents: z.number().int().min(0),
});
