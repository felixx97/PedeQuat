# PedeQuat — Marketplace Comunitário Hiperlocal

> **Comércio Digital em Municípios de Pequeno Porte** — Plataforma web mobile-first desenvolvida a partir do TCC de Bacharelado em Ciência da Informação (**UFSC, 2026**), com implantação piloto em **Quatipuru - PA** e arquitetura multi-município pensada para cidades de até 50 mil habitantes.

---

## 1. Visão Geral e Propósito

O **PedeQuat** elimina o atrito das compras locais feitas de forma desorganizada por mensagens de WhatsApp, sem cobrar comissões abusivas por pedido e sem exigir que moradores ou comerciantes baixem aplicativos pesados fora de lojas oficiais.

- **Acesso direto pelo navegador (`pedequat.com.br`)**: funciona como Web App responsivo (mobile-first + desktop) e pode ser fixado na tela inicial (PWA via `manifest.webmanifest` e Service Worker `public/sw.js`).
- **Leve para redes móveis 3G/4G (RNF02)**: páginas principais renderizadas no servidor (SSR), imagens comprimidas no upload (WebP/JPEG via `src/lib/client-image.ts`) e otimizadas pelo Next.js (`AVIF`/`WebP`).
- **Navegação livre sem barreira de login (RNF01)**: moradores navegam por lojas, preços e categorias sem criar conta; a identificação rápida ocorre apenas no fechamento da sacola.

---

## 2. Stack Tecnológica

| Camada | Tecnologia | Papel na Aplicação |
| --- | --- | --- |
| **Framework Full-Stack** | Next.js 15 (App Router) + React 19 | SSR para SEO e velocidade, Route Handlers para API REST interna, Middleware de proteção |
| **Linguagem** | TypeScript 5.8 (modo estrito) | Tipagem fim-a-fim compartilhada (`src/types/domain.ts`) |
| **Estilização** | Tailwind CSS v4 | Design system responsivo mobile-first + desktop |
| **Banco de Dados** | MySQL 8+ (`mysql2/promise`) | Pool singleton, queries parametrizadas e evolução automática segura de schema |
| **Fallback Local (Dev)** | JSON local (`.local-data/store.json`) | Permite rodar localmente sem MySQL quando `DATABASE_URL` está vazia |
| **Validação** | Zod (`src/lib/validation/schemas.ts`) | Validação estrita de todas as entradas das rotas de API |
| **Autenticação & Segurança** | HMAC-SHA256 (`crypto`) + `bcryptjs` | Cookies `HttpOnly` assinados, hash de senhas, RBAC, rate limit por IP e headers HTTP |
| **Pagamentos Pix** | EMVCo / BR Code (`src/lib/pix.ts`) + `qrcode` | Geração local de QR Code e Pix Copia e Cola no padrão Banco Central (zero taxa) |
| **Código de Barras (EAN)** | `html5-qrcode` + Catálogo Comunitário + Open Food Facts | Leitura pela câmera ou digitação com autopreenchimento de nome, marca e foto |
| **E-mails Transacionais** | `nodemailer` (SMTP Hostinger) | Notificação ao administrador com links assinados de aprovação/recusa de lojas |

---

## 3. Arquitetura da Aplicação

O projeto segue uma arquitetura em **camadas desacopladas** dentro do App Router do Next.js:

```text
Navegador (Mobile / Desktop / PWA)
   │
   ├──► src/middleware.ts               (barreira inicial server-side para /lojista e /admin)
   │
   ├──► src/app/** (Server Components)  (SSR: carrega dados direto dos repositórios)
   │        └──► src/components/**      (Client Components interativos: vitrine, sacola, modais)
   │                 └──► src/context/  (AuthContext + CartContext com persistência local)
   │
   └──► src/app/api/** (Route Handlers) (Validação Zod + Rate Limit + Guards RBAC)
            └──► src/lib/repositories/  (Camada única de acesso a dados)
                     ├──► mysql-store.ts  (Produção: Hostinger MySQL + auto-migrations)
                     └──► db-store.ts     (Dev sem DATABASE_URL: .local-data/store.json)
```

### Princípios Arquiteturais Adotados
1. **Verdade absoluta no servidor**: preços unitários e por quilo (`KG`), aplicação de cupons, taxa de entrega, validação de horário de funcionamento, baixa de estoque e cálculo do total/troco acontecem exclusivamente no servidor (`ordersRepo.createOrder`). Valores monetários são armazenados como **inteiros em centavos** (ex.: `R$ 12,50 = 1250`) para eliminar erros de ponto flutuante.
2. **Persistência dupla transparente**: quando `DATABASE_URL` começa com `mysql://`, o sistema opera 100% em MySQL; quando vazia em desenvolvimento, usa `.local-data/store.json` populado pelo seed inicial (`src/data/seed.ts`). Nenhuma rota ou tela muda entre os dois ambientes.
3. **Evolução segura de schema em produção**: `src/lib/repositories/mysql-store.ts` executa `CREATE TABLE IF NOT EXISTS` e verifica `INFORMATION_SCHEMA.COLUMNS` antes de aplicar `ALTER TABLE ADD COLUMN`, preservando sempre os dados reais já existentes na Hostinger.
4. **Reaproveitamento comunitário**: fotos otimizadas ficam salvas em `media_assets` (servidas por `/api/media/[id]`) e os metadados de produtos alimentam o **Catálogo Mestre Comunitário** (`catalog_products`), acelerando o cadastro de novos lojistas.

---

## 4. Mapa Completo de Pastas

```text
pedequat/
├── database/
│   └── schema.mysql.prisma            # Documentação espelho das tabelas MySQL
├── public/
│   ├── favicon.ico                    # Favicon clássico
│   ├── manifest.webmanifest           # Manifesto PWA ("Adicionar à tela inicial")
│   ├── sw.js                          # Service Worker para exibição e clique em notificações
│   └── brand/                         # Logos oficiais, ícones PWA (192/512) e SVGs por segmento
└── src/
    ├── middleware.ts                  # Proteção inicial de /lojista e /admin
    ├── types/domain.ts                # Contratos TypeScript de todas as entidades
    ├── data/seed.ts                   # Seed inicial de demonstração (usado apenas em DB vazio/local)
    ├── context/
    │   ├── AuthContext.tsx            # Estado de sessão + evento global de reset no logout
    │   └── CartContext.tsx            # Sacola por loja (UNIT/PACKAGE/KG), validação ao vivo e códigos recentes
    ├── lib/
    │   ├── format.ts                  # BRL, máscaras, motor de horário America/Belem, categorias e layoutMode
    │   ├── pix.ts                     # Gerador BR Code EMVCo (CRC16-CCITT)
    │   ├── client-image.ts            # Compressão única WebP/JPEG no navegador
    │   ├── auth/                      # session.ts (HMAC-SHA256, bcrypt, tokens) e guards.ts (RBAC)
    │   ├── email/mailer.ts            # Envio SMTP multi-destinatário para aprovação de lojas
    │   ├── security/rate-limit.ts     # Rate limit por IP em memória
    │   ├── validation/schemas.ts      # Schemas Zod compartilhados pelas APIs
    │   └── repositories/
    │       ├── mysql-store.ts         # Pool MySQL + bootstrap e evolução segura de colunas
    │       ├── db-store.ts            # Armazenamento local em .local-data/store.json
    │       └── index.ts               # Repositórios (users, stores, products, catalog, orders, coupons, media, platformSettings)
    ├── components/
    │   ├── layout/                    # AppShell (mobile/desktop + dock + sacola flutuante) e BrandSplash
    │   ├── storefront/                # HomeBannerCarousel, HomeCategories, ProductCard, ProductDetailModal, SearchClient, StoreDetailClient
    │   ├── checkout/                  # CheckoutClient (entrega/retirada, cupom, Pix/Cartão/Dinheiro)
    │   ├── orders/                    # OrdersListClient e OrderTrackingClient (4 etapas + WhatsApp + impressão)
    │   ├── merchant/                  # MerchantShell, Dashboard, OrdersClient, ProductsClient, ProductFormClient, SubpagesClient
    │   ├── admin/                     # AdminApprovalClient (lojas, aprovações, categorias Home, pedidos, usuários) e AdminStoreDetailClient
    │   └── ui/                        # NotificationBell, PixPaymentBox, ProductImage, CategoryIcon
    └── app/                           # Páginas SSR/Client e API Routes (/api/*)
```

---

## 5. Funcionalidades Detalhadas

### 5.1 Experiência do Morador (Vitrine, Busca e Compra)
- **Tela Inicial (`/`)**: carrossel de ofertas do bairro, grade de **Categorias controladas pelo administrador**, "Destaques da semana" multi-loja (intercalados por loja via round-robin e filtrados para `isActive && stock > 0`), vitrines por loja e lista de lojas da vizinhança.
- **Busca Rápida (`/busca`)**:
  - Ao tocar na barra da Home, navega para `/busca?foco=1` com foco automático no campo de pesquisa.
  - Filtros horizontais por categoria habilitada + filtro "Abertas agora" (usando o motor de fuso `America/Belem`).
  - **Buscas Recentes reais**: grava no aparelho apenas termos efetivamente pesquisados pelo usuário (sem termos fictícios fixos), com remoção individual e botão "Limpar".
- **Perfil da Loja (`/loja/[slug]`) — Dois Modelos Visuais**:
  - **Modo Mercado (`MARKET`)** — ideal para Mercados, Mercearias, Farmácias, Hortifrúti, Açougues e Variedades: cabeçalho claro com logo circular à direita, status real de horário, cupons clicáveis, busca interna, **atalhos circulares por seção**, barra fixa de abas e **prateleiras horizontais com "Ver mais"** (expande para grade completa) e botão rápido `+` na foto.
  - **Modo Lanchonete / Restaurante (`FOOD`)** — ideal para Lanchonetes, Pizzarias, Hamburguerias e Marmitas: foto de capa ampla com botões flutuantes, cartão branco com logo circular sobreposta, cupons clicáveis, grade visual de **Destaques** no topo e **cardápio em lista vertical** por categoria com descrição e foto lateral.
  - **Peça novamente**: exibe os últimos pedidos do cliente naquela loja (logado ou visitante via histórico do navegador) com miniatura dos itens e botão **"Adicionar à sacola"** em 1 toque.
- **Produtos por Unidade e por Peso (`KG`)**: o modal `ProductDetailModal` permite ampliar a foto e, em itens por quilo, escolher frações rápidas (`250g`, `500g`, `750g`, `1kg`, `1,5kg`, `2kg`) ou ajuste fino de `250g` em `250g` com cálculo imediato.
- **Sacola & Checkout (`/sacola`)**: sacola dedicada a uma loja por vez (com aviso amigável ao trocar de loja), entrega ou retirada no balcão, cupom de desconto validado no servidor e pagamento via **Pix (QR Code + Copia e Cola EMVCo)**, cartão na entrega ou dinheiro com cálculo automático de troco.
- **Acompanhamento de Pedidos (`/pedidos` e `/pedidos/[codigo]`)**: linha do tempo ao vivo em 4 etapas (atualização automática a cada 5s), cartão do entregador, comprovante imprimível e resumo estruturado para WhatsApp.

### 5.2 Painel do Comerciante (`/lojista`)
- **Cadastro com Governança (`/seja-parceiro`)**: o lojista informa segmento, **modelo visual da vitrine (`MARKET` ou `FOOD`)**, horários estruturados, Pix, entrega/retirada e aceita o Termo de Adesão. A loja nasce como `PENDING` e não vai ao ar até aprovação administrativa.
- **Fila de Pedidos (`/lojista/pedidos`)**: atualização automática a cada 10s, **checklist interativo de separação física no balcão**, confirmação de Pix, atribuição de entregador e avanço de status.
- **Catálogo & Cadastro Inteligente (`/lojista/produtos`)**:
  - Ajuste rápido de estoque (`+` / `-`), destaque da semana e visibilidade.
  - **Preservação de estado e scroll**: ao abrir "Novo Produto" ou "Editar" e retornar ao catálogo, a busca, o filtro ativo e a posição exata da rolagem são restaurados.
  - Leitor de código de barras (EAN) pela câmera ou digitação, busca no **Catálogo Mestre Comunitário** e upload de fotos já comprimidas no navegador.
- **Gestão Completa**: categorias internas (`/lojista/categorias`), entregadores (`/lojista/entregadores`), cupons (`/lojista/cupons`), identidade visual/logo/banner/cor/segmento/layout (`/lojista/configuracoes`) e extrato financeiro (`/lojista/financeiro`).

### 5.3 Painel do Super-Administrador (`/admin`)
- Protegido no servidor por papel `ADMIN` + e-mail autorizado em `ADMIN_APPROVAL_EMAIL`.
- **Lojas & Aprovações**: aprovar, recusar, desativar (pausar sem apagar) ou excluir lojas em cascata; edição completa de qualquer loja em `/admin/lojas/[id]`; suporte a links assinados enviados por e-mail.
- **Controle de Categorias da Home (aba `Categorias`)**: ativa ou oculta individualmente quais categorias aparecem na tela inicial e na busca (com atalho **"Só com lojas ativas"** e **"Ativar todas"**), persistido em `app_meta` (`visible_home_categories`).
- **Auditoria Operacional**: visão consolidada de pedidos, usuários, municípios, logs de e-mails enviados e indicador real de conexão (`MySQL conectado` vs. `Modo local`).

### 5.4 Notificações em Tempo Real
- `NotificationBell.tsx` consulta `/api/notifications` a cada 12s (pausando em segundo plano), toca alerta sonoro via Web Audio API, exibe banner flutuante no app e envia notificação do navegador/Service Worker (`public/sw.js`) quando autorizado.

---

## 6. Segurança Implementada

- **Sessões**: cookie `HttpOnly`, `SameSite=Lax`, `Secure` em produção, assinado com HMAC-SHA256 (`AUTH_SECRET`).
- **Senhas**: hash `bcryptjs` (custo 10); `passwordHash` nunca sai do servidor.
- **Proteção de rotas**: `src/middleware.ts` + guardas server-side `requireAdmin()` e `requireApprovedMerchant()` em todas as APIs privadas.
- **SQL Injection**: 100% das queries MySQL utilizam placeholders parametrizados (`?`).
- **Rate Limit**: limite de requisições por IP em login, cadastro, pedidos e solicitações de parceria.
- **Headers HTTP (`next.config.ts`)**: `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Referrer-Policy` e `Permissions-Policy` (`camera=(self)` para o leitor EAN).

---

## 7. Como Rodar Localmente

```bash
npm install
npm run dev
```

Abra [http://localhost:3000](http://localhost:3000) no navegador.

> **Importante sobre dados locais vs. produção:** sem um arquivo `.env.local` contendo `DATABASE_URL`, a aplicação roda em modo de desenvolvimento local usando `.local-data/store.json` (populado pelo seed de demonstração em `src/data/seed.ts`). Isso **não** altera o banco MySQL da Hostinger.

### Variáveis de Ambiente (`.env.local` / Hostinger)

Use [.env.example](./.env.example) como modelo:

| Variável | Descrição |
| --- | --- |
| `NEXT_PUBLIC_APP_URL` | URL pública (`http://localhost:3000` em dev, `https://pedequat.com.br` em produção) |
| `DATABASE_URL` | String de conexão MySQL (`mysql://usuario:senha@host:3306/banco`) |
| `AUTH_SECRET` | Segredo aleatório (32+ caracteres) para assinar cookies de sessão |
| `ADMIN_APPROVAL_EMAIL` | E-mail(s) do administrador (aceita múltiplos separados por vírgula) |
| `ADMIN_SEED_PASSWORD` | Senha inicial do admin no seed local |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `SMTP_FROM` | Credenciais SMTP da Hostinger para envio real de e-mails |

### Contas de Demonstração (Modo Local / Seed)

| Papel | E-mail | Senha |
| --- | --- | --- |
| **Lojista aprovado** (Mercadinho do Abraão) | `lojista@mercadinhodoabraao.com.br` | `Lojista@2026` |
| **Comerciante pendente** (Hortifrúti Dona Maria) | `donamaria@hortifruti.com.br` | `Maria@2026` |
| **Cliente** (Carlos Silva) | `carlos.silva@exemplo.com` | `Cliente@2026` |
| **Administrador** | Definido em `ADMIN_APPROVAL_EMAIL` (padrão: `admin@pedequat.com.br`) | Definida em `ADMIN_SEED_PASSWORD` |

---

## 8. Documentação Complementar

- [ARQUITETURA.md](./ARQUITETURA.md) — Guia técnico resumido de regras de negócio, MySQL e evolução futura.
- [DEPLOY_HOSTINGER.md](./DEPLOY_HOSTINGER.md) — Passo a passo de deploy seguro via GitHub + Hostinger Node.js.
