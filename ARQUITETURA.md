# Arquitetura Didática do PedeQuat

Este guia explica **como o código está organizado**, **como a segurança funciona no servidor** e **como cada requisito do TCC (RF01–RF09 e RNF01–RNF03)** foi implementado.

---

## 1. Mapa de Pastas

```text
pedequat/
├── database/
│   └── schema.mysql.prisma        # Modelo SQL pronto para o futuro banco MySQL da Hostinger
├── public/
│   ├── brand/                     # Logo oficial do PedeQuat, ícone de atalho e imagem fallback
│   └── manifest.webmanifest       # Permite "Adicionar à tela inicial" pelo navegador (sem APK)
├── src/
│   ├── app/                       # Páginas (Next.js App Router) + APIs de Back-End
│   │   ├── page.tsx               # Home / Vitrine Comunitária (Figura 3)
│   │   ├── busca/                 # Busca rápida e filtros (Figura 4 / RF03)
│   │   ├── lojas/                 # Diretório de todas as lojas aprovadas
│   │   ├── categorias/[slug]/     # Páginas de categoria otimizadas para SEO (RF02)
│   │   ├── loja/[slug]/           # Vitrine individual de cada loja (link p/ WhatsApp e SEO)
│   │   ├── sacola/                # Sacola + Identificação Rápida + Checkout (Figura 5 / RF04-RF06)
│   │   ├── pedidos/               # Meus Pedidos + Acompanhamento em tempo real (Figura 6 / RF08)
│   │   ├── entrar/ e cadastro/    # Login unificado e cadastro livre de moradores
│   │   ├── perfil/                # Dados e endereço do morador
│   │   ├── seja-parceiro/         # Solicitação de entrada de novos comerciantes (status PENDING)
│   │   ├── lojista/               # Área restrita de comerciantes APROVADOS (Figuras 7 e 8)
│   │   ├── admin/                 # Painel exclusivo do administrador para aprovar lojas
│   │   └── api/                   # Rotas de back-end (rodam 100% no servidor!)
│   ├── components/                # Blocos visuais reutilizáveis (separados por domínio)
│   ├── context/                   # Estado no navegador: Sacola (CartContext) e Usuário Público (AuthContext)
│   ├── data/seed.ts               # Dados iniciais realistas de Quatipuru - PA
│   ├── lib/
│   │   ├── auth/                  # Cookies HttpOnly assinados (HMAC-SHA256), bcrypt e guardas RBAC
│   │   ├── email/mailer.ts        # Envio de e-mails de aprovação (pronto para SMTP da Hostinger)
│   │   ├── repositories/          # Camada única de acesso a dados (hoje JSON local, depois MySQL)
│   │   ├── security/rate-limit.ts # Proteção contra tentativas excessivas no servidor
│   │   ├── validation/schemas.ts  # Validação estrita de entrada com Zod
│   │   └── format.ts              # Formatação de moeda (centavos -> R$), status e links WhatsApp
│   ├── types/domain.ts            # Tipos TypeScript espelhando 1:1 o futuro banco MySQL
│   └── middleware.ts              # Primeira barreira server-side protegendo /lojista e /admin
├── .env.example                   # Modelo seguro (sem senhas) que pode subir para o GitHub
├── .env.local                     # Segredos locais (IGNORADO no .gitignore — nunca sobe ao GitHub!)
├── ARQUITETURA.md                 # Este guia didático
└── DEPLOY_HOSTINGER.md            # Passo a passo para subir no GitHub e conectar na Hostinger
```

---

## 2. Como a Segurança Funciona (Nada Sensível no Front-End)

1. **Segredos isolados em variáveis de ambiente:** `AUTH_SECRET`, `ADMIN_APPROVAL_EMAIL`, `ADMIN_SEED_PASSWORD`, `SMTP_*` e a futura `DATABASE_URL` ficam exclusivamente no `.env.local` (bloqueado no `.gitignore`) e nas Variáveis de Ambiente da Hostinger.
2. **Cookies `HttpOnly` assinados:** ao fazer login, o servidor assina a sessão com `HMAC-SHA256` e grava um cookie `HttpOnly` + `SameSite=Lax` (+ `Secure` em produção). Scripts no navegador não conseguem ler esse cookie.
3. **Senhas com hash `bcryptjs`:** nenhuma senha é armazenada em texto puro e `passwordHash` nunca é retornado para o navegador.
4. **Preços recalculados no servidor:** quando um cliente finaliza um pedido em `/sacola`, o navegador envia apenas os IDs e quantidades dos produtos. O servidor (`ordersRepo.createOrder`) busca os preços oficiais, valida o cupom, calcula frete e total — impedindo qualquer fraude de alteração de preço pelo front-end.
5. **Governança de Comerciantes:**
   - Clientes podem navegar sem conta (**RNF01**) ou se cadastrar livremente em `/cadastro`.
   - Comerciantes que se inscrevem em `/seja-parceiro` nascem com `status = "PENDING"`, ficam bloqueados de acessar `/lojista` e invisíveis na vitrine até serem aprovados pelo administrador (via painel `/admin` ou link assinado enviado ao `ADMIN_APPROVAL_EMAIL`).

---

## 3. Como Migrar para o MySQL da Hostinger Sem Refazer Telas

Toda leitura e gravação está concentrada em `src/lib/repositories/index.ts`.
Quando você criar o banco MySQL na Hostinger:
1. Copiamos `database/schema.mysql.prisma` para `prisma/schema.prisma`.
2. Instalamos `prisma` e `@prisma/client` e rodamos `npx prisma db push`.
3. Trocamos apenas as funções dentro de `src/lib/repositories/index.ts` para chamar `prisma.store`, `prisma.product`, `prisma.order`, etc.
4. Nenhuma tela (`src/app/**`) ou componente (`src/components/**`) precisa ser reescrito!
