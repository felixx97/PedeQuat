# Arquitetura e Guia de Engenharia — PedeQuat

Este documento serve como guia técnico de onboarding para desenvolvedores que forem dar manutenção ou escalar o **PedeQuat** (marketplace comunitário hiperlocal para Quatipuru - PA e futuros municípios).

---

## 1. Stack Tecnológica e Princípios de Design

- **Framework:** Next.js 15 (App Router, React 19, TypeScript estrito)
- **Estilização:** Tailwind CSS v4 (design system mobile-first + desktop responsivo)
- **Banco de Dados:** MySQL 8+ via `mysql2/promise` (`src/lib/repositories/mysql-store.ts`), com fallback automático em JSON local para desenvolvimento offline sem banco configurado.
- **Validação de Entrada:** Zod (`src/lib/validation/schemas.ts`) em **todas** as APIs.
- **Autenticação & RBAC:** Cookies `HttpOnly` assinados com HMAC-SHA256 + senhas com `bcryptjs` (`src/lib/auth/session.ts` e `src/lib/auth/guards.ts`).
- **Pagamentos Pix:** Geração local de **QR Code + Pix Copia e Cola** seguindo a especificação oficial **EMVCo / BR Code do Banco Central** (`src/lib/pix.ts`), sem taxas de intermediários.

### Princípios adotados no projeto
1. **Zero confiança no cliente (Server-Side Truth):** preços, cupons, frete, validação de estoque e transições de status são recalculados e validados exclusivamente no servidor (`ordersRepo.createOrder`).
2. **Separação por camadas:**
   - `src/app/` → Rotas SSR (Server Components) e Route Handlers (`/api/*`)
   - `src/components/` → Componentes React de interface divididos por domínio (`layout/`, `storefront/`, `checkout/`, `orders/`, `merchant/`, `admin/`, `ui/`)
   - `src/lib/` → Regras de negócio puras (`format.ts`, `pix.ts`), segurança (`auth/`, `security/`), validação (`validation/`), e-mail (`email/`) e acesso a dados (`repositories/`)
   - `src/types/domain.ts` → Contratos TypeScript únicos compartilhados entre servidor e cliente.
3. **Evolução segura de schema sem derrubar produção:** `mysql-store.ts` cria tabelas automaticamente (`CREATE TABLE IF NOT EXISTS`) e adiciona colunas novas de forma idempotente via `INFORMATION_SCHEMA.COLUMNS`.

---

## 2. Mapa de Pastas Principais

```text
pedequat/
├── database/
│   └── schema.mysql.prisma        # Referência documentada das 13 tabelas MySQL
├── public/
│   ├── favicon.ico                # Favicon clássico multi-navegador
│   ├── manifest.webmanifest       # Manifesto PWA ("Adicionar à tela inicial")
│   └── brand/                     # Logos, ícones PWA (192/512/180) e SVGs padrão por segmento
└── src/
    ├── app/
    │   ├── icon.png               # Ícone nativo Next.js App Router (com hash de cache)
    │   ├── apple-icon.png         # Ícone Apple Touch nativo
    │   ├── page.tsx               # Home SSR (banners, categorias, destaques multi-loja, vizinhança)
    │   ├── loja/[slug]/           # Vitrine individual da loja com tema/cor da marca
    │   ├── sacola/                # Checkout em tela única (Entrega/Retirada + Pix QR + Identificação)
    │   ├── pedidos/               # Meus Pedidos e rastreamento ao vivo (`/pedidos/[codigo]`)
    │   ├── seja-parceiro/         # Solicitação de parceria com Termo de Adesão (status inicial PENDING)
    │   ├── lojista/               # Painel completo do comerciante (pedidos, catálogo, estoque, config)
    │   ├── admin/                 # Painel Super-Admin (aprovação, ativar/desativar, edição total)
    │   └── api/                   # Route Handlers RESTful protegidos por RBAC e Rate Limit
    ├── components/
    │   ├── ui/PixPaymentBox.tsx   # Renderizador de QR Code Pix + Copia e Cola com valor exato
    │   ├── ui/NotificationBell.tsx# Sino + Central de Notificações ao vivo + som Web Audio
    │   ├── checkout/              # Fluxo da sacola e finalização de pedido
    │   ├── merchant/              # Telas operacionais do lojista (sheets fluidos no mobile)
    │   └── admin/                 # Gestão centralizada da plataforma
    ├── context/
    │   ├── AuthContext.tsx        # Estado do usuário logado + limpeza total ao fazer logout
    │   └── CartContext.tsx        # Sacola persistida (zerada automaticamente ao trocar de conta)
    └── lib/
        ├── pix.ts                 # Gerador BR Code EMVCo (CRC16-CCITT + normalização de chaves Pix)
        ├── format.ts              # Motor de horário real (America/Belem), moeda BRL e links WhatsApp
        ├── auth/                  # Sessão HMAC-SHA256, bcryptjs e guards (`requireAdmin`, `requireApprovedMerchant`)
        ├── email/mailer.ts        # Envio SMTP (Hostinger) com tokens assinados de aprovação
        ├── security/rate-limit.ts # Limitação de taxa por IP para login, cadastro e pedidos
        └── repositories/
            ├── mysql-store.ts     # Pool MySQL, criação/evolução automática de tabelas e seed único
            └── index.ts           # Repositórios (`usersRepo`, `storesRepo`, `productsRepo`, `ordersRepo`, etc.)
```

---

## 3. Fluxos Críticos de Negócio

### A. Governança de Comerciantes (Aprovação Obrigatória)
1. Um comerciante solicita entrada em `/seja-parceiro` aceitando o **Termo de Adesão**.
2. `POST /api/merchant-applications` cria o usuário `MERCHANT` e a loja com `status = 'PENDING'`.
3. O lojista fica restrito à tela `/lojista/aguardando-aprovacao`; todas as APIs `/api/merchant/*` verificam `requireApprovedMerchant()` e bloqueiam lojas `PENDING`, `DISABLED` ou `REJECTED`.
4. Um e-mail com links criptograficamente assinados (HMAC-SHA256) é enviado para `ADMIN_APPROVAL_EMAIL` (ou registrado na aba **E-mails** do `/admin` se o SMTP ainda não estiver preenchido).
5. Somente após aprovação no `/admin`, a loja aparece na vitrine pública e o painel `/lojista` é liberado.

### B. Motor de Horário Real (`America/Belem`)
- Implementado em `src/lib/format.ts` (`evaluateStoreOpenStatus`).
- Combina a chave manual (`isOpen`) com o horário configurado (`07:00 às 20:00`, `24h` ou turnos que viram a meia-noite).
- Fora do horário, a loja é exibida como **Fechada** na vitrine e `ordersRepo.createOrder` bloqueia novos pedidos no servidor.

### C. Vitrine de Destaques Multi-Loja
- Controlada pela coluna `products.is_featured`.
- A Home (`src/app/page.tsx`) filtra estritamente `isActive && stock > 0` e aplica `interleaveByStore()` (round-robin) para intercalar produtos destacados de diferentes lojas cadastradas.

### D. Pagamento Pix Padrão Banco Central
- `src/lib/pix.ts` normaliza automaticamente chaves Pix (CPF com validação módulo 11, CNPJ, celular E.164 `+55...`, e-mail e EVP) e gera o BR Code EMV com valor exato (`Tag 54`), TxID do pedido (`Tag 62`) e CRC16-CCITT (`Tag 63`).
- `PixPaymentBox.tsx` renderiza o QR Code no navegador com a biblioteca `qrcode`, sem enviar dados sensíveis a serviços externos.

### E. Sincronização ao Vivo e Notificações
- **Pedidos:** `MerchantOrdersClient` e `OrdersListClient` consultam o servidor a cada 10s (e `OrderTrackingClient` a cada 5s) somente quando a aba está visível.
- **Central de Notificações (`/api/notifications` + `NotificationBell.tsx`):** monitora novos pedidos, estoque zerado, estoque baixo e solicitações pendentes, disparando toast visual, som suave via Web Audio API e `Notification` nativa do navegador/Android quando autorizada.

---

## 4. Variáveis de Ambiente (Produção — Hostinger)

Configure no painel **Variáveis de ambiente** da Hostinger (nunca commitar `.env.local`):

| Variável | Obrigatória | Descrição |
| --- | --- | --- |
| `NEXT_PUBLIC_APP_URL` | Sim | URL pública (`https://pedequat.com.br`) |
| `DATABASE_URL` | Sim | String de conexão MySQL (`mysql://user:pass@host:3306/db`) |
| `AUTH_SECRET` | Sim | Chave aleatória (>= 32 caracteres) para assinar cookies `HttpOnly` |
| `ADMIN_APPROVAL_EMAIL` | Sim | E-mail que recebe solicitações de novos lojistas (ex.: `contato@pedequat.com.br`) |
| `SMTP_HOST` | Opcional | Servidor SMTP da Hostinger (`smtp.hostinger.com`) |
| `SMTP_PORT` | Opcional | Porta SMTP (`465` SSL) |
| `SMTP_USER` | Opcional | E-mail remetente autenticado no SMTP |
| `SMTP_PASS` | Opcional | Senha do e-mail SMTP |
| `SMTP_FROM` | Opcional | Ex.: `PedeQuat <contato@pedequat.com.br>` |

---

## 5. Evoluções Futuras Recomendadas (Quando Escalar)

1. **Web Push em segundo plano (Service Worker + VAPID):** para notificar lojistas mesmo com o celular bloqueado e o navegador fechado.
2. **Automação WhatsApp Business Cloud API (Meta):** disparar templates oficiais de mudança de status automaticamente via webhook de mudança de pedido.
3. **Storage S3 / Cloudflare R2 para imagens:** quando o catálogo ultrapassar milhares de fotos, migrar o armazenamento da tabela `media_assets` para object storage mantendo a mesma rota `/api/media/[id]`.
4. **Testes automatizados (Vitest + Playwright):** cobrir `lib/pix.ts`, `lib/format.ts` e o fluxo crítico de checkout/estoque.
