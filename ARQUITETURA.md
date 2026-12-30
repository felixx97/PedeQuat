# Arquitetura Didática do PedeQuat

Guia técnico único do projeto **PedeQuat** — marketplace comunitário hiperlocal para Quatipuru - PA (e futuros municípios). Explica a organização das pastas, segurança, regras de negócio, banco MySQL e deploy na Hostinger para que qualquer desenvolvedor consiga dar manutenção e escalar o sistema com clareza.

---

## 1. Stack Tecnológica e Princípios

- **Framework:** Next.js 15 (App Router, React 19, TypeScript estrito)
- **Estilização:** Tailwind CSS v4 (mobile-first com adaptação responsiva para desktop)
- **Banco de Dados:** MySQL 8+ via `mysql2/promise` (`src/lib/repositories/mysql-store.ts`), com fallback automático para JSON local caso `DATABASE_URL` não esteja definida em desenvolvimento.
- **Validação:** Zod (`src/lib/validation/schemas.ts`) em todas as rotas de API.
- **Segurança:** Cookies `HttpOnly` assinados com HMAC-SHA256 (`src/lib/auth/session.ts`), senhas com `bcryptjs`, proteção de rotas por perfil (RBAC) e rate limit por IP.
- **Pagamentos Pix:** Geração local do **QR Code + Pix Copia e Cola** no padrão oficial **EMVCo / BR Code do Banco Central** (`src/lib/pix.ts`), sem taxas de intermediários.

### Princípios de engenharia seguidos no código
1. **Verdade no servidor (Zero confiança no cliente):** preços, cupons, taxa de entrega, validação/baixa de estoque e status de pedidos são sempre calculados e validados no servidor (`ordersRepo.createOrder`).
2. **Camadas desacopladas:** telas (`src/app/`), componentes visuais (`src/components/`), regras puras (`src/lib/`) e acesso ao banco (`src/lib/repositories/`).
3. **Evolução segura de banco:** `mysql-store.ts` cria tabelas ausentes (`CREATE TABLE IF NOT EXISTS`) e adiciona novas colunas verificando `INFORMATION_SCHEMA.COLUMNS`, preservando os dados reais já gravados.

---

## 2. Mapa de Pastas

```text
pedequat/
├── database/
│   └── schema.mysql.prisma        # Documentação espelho das 13 tabelas do MySQL
├── public/
│   ├── favicon.ico                # Favicon clássico multi-navegador
│   ├── manifest.webmanifest       # Manifesto PWA ("Adicionar à tela inicial")
│   └── brand/                     # Logos oficiais, ícones PWA (192/512/180) e SVGs por segmento
└── src/
    ├── app/
    │   ├── icon.png               # Ícone nativo Next.js App Router (quebra cache automático)
    │   ├── apple-icon.png         # Ícone Apple Touch nativo
    │   ├── page.tsx               # Home / Vitrine Comunitária (banners, categorias, destaques multi-loja)
    │   ├── busca/                 # Busca e filtros de lojas e produtos
    │   ├── lojas/                 # Diretório de comércios aprovados com status real de horário
    │   ├── categorias/[slug]/     # Páginas de categoria otimizadas para SEO
    │   ├── loja/[slug]/           # Vitrine individual da loja com cores e identidade própria
    │   ├── sacola/                # Checkout único (Entrega/Retirada + Pix QR + Identificação)
    │   ├── pedidos/               # Lista "Meus Pedidos" e rastreamento ao vivo (/pedidos/[codigo])
    │   ├── entrar/ e cadastro/    # Login unificado e cadastro de moradores
    │   ├── perfil/                # Perfil do morador/lojista com foto e dados de entrega
    │   ├── seja-parceiro/         # Solicitação de entrada de lojistas (termo de adesão + status PENDING)
    │   ├── lojista/               # Painel restrito de lojistas aprovados (pedidos, catálogo, config)
    │   ├── admin/                 # Painel do Administrador (aprovar, editar, ativar/desativar, excluir)
    │   └── api/                   # Route Handlers server-side protegidos por RBAC e Zod
    ├── components/
    │   ├── layout/                # AppShell (mobile/desktop) e BrandSplash
    │   ├── storefront/            # Carrossel de banners, categorias, cards, busca e perfil da loja
    │   ├── checkout/              # Fluxo da sacola e finalização de pedido
    │   ├── orders/                # Lista de pedidos e acompanhamento em tempo real
    │   ├── merchant/              # Dashboard, checklist de pedidos, catálogo e formulário de produto
    │   ├── admin/                 # Painel principal do admin e edição completa de loja
    │   └── ui/                    # PixPaymentBox, NotificationBell, ProductImage e CategoryIcon
    ├── context/
    │   ├── AuthContext.tsx        # Sessão do usuário + limpeza completa ao sair
    │   └── CartContext.tsx        # Sacola local (zerada automaticamente ao trocar de conta)
    ├── lib/
    │   ├── pix.ts                 # Gerador BR Code EMVCo (CRC16-CCITT + normalização de chave Pix)
    │   ├── format.ts              # Motor de horário (America/Belem), moeda BRL, layoutMode, status e WhatsApp
    │   ├── client-image.ts        # Compressão única WebP/JPEG no navegador (usada em todo o app)
    │   ├── auth/                  # Sessão HMAC-SHA256, bcryptjs e guardas (requireAdmin / requireApprovedMerchant)
    │   ├── email/mailer.ts        # Envio SMTP (Hostinger) para múltiplos e-mails do admin
    │   ├── security/rate-limit.ts # Proteção contra excesso de requisições por IP
    │   ├── validation/schemas.ts  # Schemas Zod compartilhados pelas APIs
    │   └── repositories/
    │       ├── mysql-store.ts     # Pool MySQL, bootstrap automático e evolução segura de colunas
    │       └── index.ts           # Repositórios (users, stores, products, orders, platformSettings, etc.)
    ├── types/domain.ts            # Contratos TypeScript das entidades do sistema
    └── middleware.ts              # Barreira inicial server-side protegendo /lojista e /admin
```

---

## 3. Regras Críticas de Negócio e Segurança

1. **Aprovação obrigatória de novos lojistas:**
   - Todo comércio cadastrado em `/seja-parceiro` aceita o Termo de Adesão e nasce com `status = "PENDING"`.
   - Enquanto estiver pendente, não aparece na vitrine pública e não consegue acessar `/lojista`.
   - O aviso é enviado para todos os e-mails configurados em `ADMIN_APPROVAL_EMAIL` (aceita vários separados por vírgula, ex.: `admin@pedequat.com.br,abrahammfelixx@gmail.com`) **e** aparece imediatamente na aba **Pendentes** do `/admin`.
   - A aprovação pode ser feita direto pelo painel `/admin` (recomendado) ou pelo link assinado do e-mail — se já tiver sido decidida por um canal, o outro link não sobrescreve a decisão.
2. **Horário de funcionamento real (`America/Belem`):**
   - `evaluateStoreOpenStatus()` em `src/lib/format.ts` cruza a chave manual da loja com o horário configurado (`Abre às / Fecha às` ou `24h`). Fora do horário, a loja fecha automaticamente na vitrine e o servidor bloqueia novos pedidos.
3. **Destaques da semana multi-loja (somente com estoque):**
   - A Home (`src/app/page.tsx`) filtra `isActive && stock > 0` e usa `interleaveByStore()` para alternar os produtos marcados como destaque (`isFeatured`) entre todas as lojas aprovadas.
4. **Pix padrão Banco Central (sem taxas):**
   - `src/lib/pix.ts` gera o BR Code EMV com o valor exato da compra e o número do pedido no `TxID`. `PixPaymentBox.tsx` renderiza o QR Code no próprio navegador.
5. **Notificações e sincronização ao vivo:**
   - `/lojista/pedidos` e `/pedidos` atualizam automaticamente a cada 10s (e `/pedidos/[codigo]` a cada 5s).
   - `/api/notifications` + `NotificationBell.tsx` avisam sobre novos pedidos, estoque zerado, estoque baixo e aprovações pendentes, com banner flutuante, som suave (Web Audio API) e notificação do navegador/Android via `public/sw.js`.
6. **Controle administrativo de categorias e vitrine dupla por segmento:**
   - A tabela `app_meta` (`visible_home_categories`) guarda quais categorias o administrador habilitou na Home e na Busca.
   - A coluna `stores.layout_mode` (`MARKET` ou `FOOD`, com fallback automático pelo segmento) define se a vitrine da loja usa o padrão de prateleiras horizontais (Mercados/Farmácias) ou capa + Destaques + cardápio em lista (Lanchonetes/Pizzarias), ambos com o bloco **"Peça novamente"**.

---

## 4. Variáveis de Ambiente na Hostinger

Configure em **Hostinger → App web em Node.js → Variáveis de ambiente** (nunca suba `.env.local` ao GitHub):

| Variável | Exemplo / Valor | Para que serve |
| --- | --- | --- |
| `NEXT_PUBLIC_APP_URL` | `https://pedequat.com.br` | URL pública usada em SEO e links de e-mail |
| `DATABASE_URL` | `mysql://usuario:senha@host:3306/banco` | Conexão com o MySQL da Hostinger |
| `AUTH_SECRET` | *(chave longa aleatória com 32+ chars)* | Assina os cookies `HttpOnly` de login |
| `ADMIN_APPROVAL_EMAIL` | `admin@pedequat.com.br,abrahammfelixx@gmail.com` | E-mails que recebem aviso de novos lojistas |
| `SMTP_HOST` | `smtp.hostinger.com` | Servidor de envio de e-mail da Hostinger |
| `SMTP_PORT` | `465` | Porta segura SSL do SMTP |
| `SMTP_USER` | `admin@pedequat.com.br` | Caixa de e-mail usada para disparar os avisos |
| `SMTP_PASS` | *(senha do e-mail `admin@pedequat.com.br`)* | Senha da caixa SMTP da Hostinger |
| `SMTP_FROM` | `PedeQuat <admin@pedequat.com.br>` | Nome e remetente que aparecem no e-mail |

---

## 5. Próximos Passos Técnicos (Quando Escalar)

- **Web Push em segundo plano (Service Worker + VAPID):** alertas mesmo com o celular bloqueado.
- **WhatsApp Business Cloud API (Meta):** disparo automático de status no WhatsApp do cliente.
- **Object Storage (S3 / Cloudflare R2):** migrar fotos da tabela `media_assets` quando o catálogo crescer para milhares de imagens.
- **Testes automatizados (Vitest + Playwright):** cobrir `lib/pix.ts`, `lib/format.ts` e fluxo de checkout.
