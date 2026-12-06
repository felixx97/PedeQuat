# Guia de Publicação Segura: GitHub → Hostinger (`pedequat.com.br`)

Este guia mostra o caminho padrão, seguro e sem dependência de plugins para subir o **PedeQuat** no GitHub e publicar no seu domínio **`pedequat.com.br`** na Hostinger.

---

## Passo 1 — Conferir Segurança Antes do Primeiro `git push`

Antes de enviar o código para o GitHub, confira:
- O arquivo `.env.local` **NÃO** aparece em `git status` (ele já está bloqueado no `.gitignore`).
- A pasta `.local-data/` **NÃO** aparece em `git status`.
- Apenas o arquivo `.env.example` (sem senhas reais) sobe ao GitHub.

> **Dica:** Você pode criar o repositório no GitHub como **Privado** durante o desenvolvimento e testes, e torná-lo **Público (Open Source)** quando desejar — mesmo público, nenhuma senha ou e-mail privado está no código.

Comandos no terminal dentro da pasta `pedequat`:

```bash
git init
git add .
git status   # Confirme que .env.local e .local-data NÃO estão na lista!
git commit -m "feat: estrutura inicial do marketplace comunitario PedeQuat"
git branch -M main
git remote add origin https://github.com/SEU-USUARIO/pedequat.git
git push -u origin main
```

---

## Passo 2 — Conectar o Repositório na Hostinger

1. Acesse o **hPanel da Hostinger**.
2. Vá em **Sites → Adicionar site → Aplicativo Web Node.js** (ou no painel da sua hospedagem/VPS com deploy Git).
3. Clique em **Conectar com GitHub**, autorize sua conta e selecione o repositório `pedequat` (branch `main`).
4. Confirme as configurações de build:
   - **Framework:** Next.js
   - **Versão do Node:** 20 ou 22+
   - **Comando de build:** `npm run build`
   - **Comando de início:** `npm run start`
5. Aponte seu domínio **`pedequat.com.br`** e ative o **SSL gratuito (HTTPS)** — importante para cookies `Secure` e para o leitor de código de barras pela câmera do celular funcionar!

---

## Passo 3 — Configurar as Variáveis de Ambiente na Hostinger

Na aba **Variáveis de Ambiente** da Hostinger, cadastre:

| Variável | Exemplo / O que colocar |
| :--- | :--- |
| `NEXT_PUBLIC_APP_URL` | `https://pedequat.com.br` |
| `AUTH_SECRET` | Uma frase/chave aleatória longa (mín. 32 caracteres) — **diferente da local!** |
| `ADMIN_APPROVAL_EMAIL` | Seu e-mail de administrador que receberá e aprovará novos comércios |
| `ADMIN_SEED_PASSWORD` | Uma senha forte para o seu acesso administrativo |
| `SMTP_HOST` | `smtp.hostinger.com` (quando criar o e-mail `nao-responda@pedequat.com.br`) |
| `SMTP_PORT` | `465` |
| `SMTP_USER` | `nao-responda@pedequat.com.br` |
| `SMTP_PASS` | Senha do e-mail criado no hPanel |
| `SMTP_FROM` | `PedeQuat <nao-responda@pedequat.com.br>` |

---

## Passo 4 — Conectar o Banco de Dados MySQL da Hostinger (Quando Estiver Pronto)

1. No hPanel, acesse **Bancos de Dados → Gerenciamento** e crie um banco MySQL (ex.: `pedequat`).
2. Anote o **Host**, **Usuário**, **Senha** e **Nome do banco** e monte a variável:
   ```text
   DATABASE_URL="mysql://USUARIO:SENHA@HOST:3306/NOME_DO_BANCO"
   ```
3. O esquema relacional completo já está pronto e comentado em `database/schema.mysql.prisma`.
4. Basta me chamar aqui quando o banco estiver criado que conectamos o Prisma na camada `src/lib/repositories/` sem alterar nenhuma tela!
