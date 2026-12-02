# Recuperafone — Especificação do software (contrato entre agentes)

Micro SaaS de atendimento e recuperação de vendas por WhatsApp, com IA plugável (Gemini por padrão).
O design aprovado está em `design/*.dc.html` (34 telas + fluxograma) e é a fonte da verdade visual.
Idioma da interface: português do Brasil.

## 0. Restrições do ambiente (obrigatórias)

- **Sem rede**: não há `npm install`/`pip install`. Use só o que já existe:
  - Node 22 (`node:http`, `node:sqlite` (DatabaseSync), `node:crypto`, `node:test`, `fetch`), TypeScript (`npx tsc` global), `tsx` (global), esbuild em `/opt/npm-tools/node_modules/.bin/esbuild`, `@types/node` em `/opt/npm-tools/node_modules/@types/node`.
  - React 19 + react-dom global em `$(npm root -g)/react` e `$(npm root -g)/react-dom` (resolver via `nodePaths`/alias no esbuild).
  - Playwright (Node e Python) com Chrome em `/usr/bin/google-chrome`.
  - Python 3.13 com numpy, scikit-image, Pillow, pytest, playwright.
- **Zero dependências npm novas.** Tudo o que faltar (router HTTP, validação de schema, JWT, rate limit, router de front) é implementado no projeto, com testes.
- Fontes externas (Google Fonts) não carregam offline: use a pilha `Manrope, system-ui, sans-serif` igual ao design.
- Postgres, Redis e Docker existem como binários mas não estão rodando. Desenvolvimento e testes usam SQLite (`node:sqlite`). O `docker-compose.yml` de produção (Postgres, Redis, Evolution API) deve existir, mas não é executado aqui.

## 1. Estrutura do repositório

```
recuperafone/
  SPEC.md  ARCHITECTURE.md  README.md  PROGRESS.md  docker-compose.yml  .env.example
  design/                  # referência (não editar)
  backend/
    src/
      domain/              # entidades, value objects, regras puras (sem I/O)
      application/         # casos de uso (um arquivo por caso de uso) + DTOs
      ports/               # interfaces: repositórios, WhatsAppGateway, LLMProvider, ImageToTextProvider, PaymentGateway, Clock, EventBus, JobQueue
      infrastructure/
        http/              # servidor, router, middlewares, controllers, validação
        persistence/sqlite # repositórios + migrações versionadas + seed
        whatsapp/          # EvolutionApiGateway (open source, Baileys) + FakeWhatsAppGateway
        ai/                # GeminiProvider, OpenAICompatibleProvider, MockProvider, factory
        vision/            # GoogleVisionOcrProvider, GeminiVisionProvider, MockVision
        payments/          # PixWebhook (HMAC), FakePayment
        security/          # scrypt, jwt, aes-gcm, hmac, rate-limit
        jobs/              # worker de follow-up persistido em tabela
      main.ts              # composition root (injeção de dependência manual)
    tests/                 # node:test — unit, integração, segurança
  frontend/
    src/                   # React 19 + TS, roteador por hash próprio, tokens do design
    build.mjs              # esbuild → frontend/dist
  e2e/                     # Playwright: fluxos completos contra o backend real com seed
  design-qa/               # harness do agente testador (render do design × app, diff)
```

Padrões: **Clean Architecture / Hexagonal (ports & adapters)**, casos de uso explícitos, repositórios por agregado, injeção de dependência no composition root, Strategy + Factory para provedores de IA, visão e WhatsApp, Observer (EventBus) para eventos de domínio (`MessageReceived`, `SaleRecovered`, `LeadCounted`…), State para o status da conversa.

## 2. Domínio

- **Tenant** (loja), **User** (papéis: `owner`, `agent`, `platform_admin`), **Plan** (Start 300 leads R$97 extra R$0,40; Crescimento 1.000 R$247 extra R$0,35; Escala 3.000 R$597 extra R$0,30; Sob medida), **Subscription** (política de excedente: `charge_extra` | `pause_ai`), **Invoice**.
- **WhatsAppInstance** (status: `disconnected` | `qr_pending` | `connected`).
- **Customer**: identificado pelo número E.164, tags, resumo da IA, total gasto.
- **Conversation**: mensagens (`in` / `out_ai` / `out_agent` / `system`), fila atual, atribuição (IA ou atendente), **status de recuperação**:
  - `none` (padrão), `in_recovery` (**"Em recuperação"**), `recovered` (**"Recuperado com sucesso"**).
  - Máquina de estados: `none → in_recovery` (regra de fila ou manual), `in_recovery → recovered` (venda confirmada), `none → recovered` só se a conversa já passou por recuperação. Venda em conversa que nunca esteve em recuperação é "venda comum", não recuperada.
- **Sale**: valor, itens, origem (`ai` | `agent`), `recovered: boolean`. A baixa de estoque é atômica e acontece ao confirmar a venda.
- **Product/Variant/StockMovement**: o estoque nunca fica negativo, e toda saída gera um movimento.
- **Queue + QueueRule**: condições (campo, operador, valor) com E/OU, prioridade ordenada, sequência de etapas (atraso → ação: `ai_followup`, `offer_coupon`, `assign_agent`, `reactivation`). O `QueueRuleEngine` é puro e testável.
- **LeadMeter**: conta números únicos por tenant e mês e aplica a política de excedente.
- **AIProfile** (por tenant), que define todo o comportamento da IA (ver 5).

## 3. API (REST JSON, prefixo `/api/v1`)

Autenticação: access token JWT (15 min) no header `Authorization: Bearer`. O refresh token fica em cookie httpOnly, Secure, SameSite=Strict, com rotação e hash guardado no banco. Todas as rotas exigem tenant scoping.

- `auth`: `POST /auth/register`, `/auth/login`, `/auth/refresh`, `/auth/logout`, `POST /auth/otp/whatsapp` (código), `GET /me`.
- `onboarding`: `GET/PUT /onboarding` (etapa atual, plano escolhido).
- `whatsapp`: `POST /whatsapp/instance` (cria), `GET /whatsapp/qr`, `GET /whatsapp/status`, `POST /whatsapp/disconnect`, `POST /webhooks/whatsapp/:tenantKey` (webhook Evolution API, verificado por HMAC/apikey).
- `conversations`: `GET /conversations?queue=&status=&q=`, `GET /conversations/:id`, `POST /conversations/:id/messages` (atendente), `POST /conversations/:id/assume`, `POST /conversations/:id/release` (devolve à IA), **`POST /conversations/:id/mark-recovered`** (body: valor, itens opcionais; cria Sale recovered, baixa estoque, status→`recovered`, emite `SaleRecovered`), `POST /conversations/:id/status` (`in_recovery` manual).
- `customers`: `GET /customers?segment=&q=`, `GET /customers/:id` (pedidos, conversas, jornada nas filas), `PATCH /customers/:id`, `POST /customers/:id/notes`, LGPD: `GET /customers/:id/export`, `DELETE /customers/:id`.
- `inventory`: `GET/POST /products`, `PATCH /products/:id`, `POST /products/:id/adjust`, `POST /inventory/import` (CSV com mapeamento automático de colunas), `GET /inventory/movements`.
- `queues`: `GET/POST /queues`, `PUT /queues/:id`, `POST /queues/reorder`, `POST /queues/:id/preview` (quantos clientes se encaixam).
- `ai`: `GET/PUT /ai/profile`, `POST /ai/test` (sandbox: mensagem → resposta + "fontes usadas"), `GET/PUT /ai/providers` (provedor, modelo, chave criptografada; a chave nunca é retornada, só `****1234`).
- `reports`: `GET /reports/summary?period=today|7d|30d|custom`, `GET /reports/daily`, `GET /reports/recovered-sales`.
- `billing`: `GET /billing/subscription`, `PUT /billing/plan`, `PUT /billing/overage-policy`, `GET /billing/invoices`, `POST /webhooks/payments` (HMAC).
- `settings`: `GET/PUT /settings` (horário, notificações), `GET/POST /quick-replies`, `GET/POST /team` (convites), `PUT /me/preferences` (tema).
- `events`: `GET /events` (SSE em tempo real: novas mensagens, mudança de status, venda recuperada).
- `admin` (só `platform_admin`): `GET /admin/overview`, `GET /admin/tenants`, `GET /admin/tenants/:id`, `POST /admin/tenants/:id/suspend`, `PUT /admin/plans`, `GET /admin/instances`, `POST /admin/instances/:id/reconnect`, `GET /admin/invoices`, `POST /admin/invoices/:id/mark-paid`, `GET /admin/audit`.

Erros no formato `{error:{code,message,details?}}`. Validação de schema em toda entrada. Paginação por cursor nas listas.

## 4. Segurança (obrigatório e testado)

- Senhas com `crypto.scrypt` (salt por usuário, parâmetros fortes). Comparações com `timingSafeEqual`.
- JWT HS256 implementado com `node:crypto`. Validar `alg`, `exp`, `iss`, `aud`. O segredo vem do env e o processo não sobe sem ele em produção.
- Rate limit (janela deslizante) em login, OTP e webhooks. Bloqueio após 5 falhas.
- RBAC por rota. Isolamento multi-tenant: toda query de repositório recebe `tenantId`. Há teste provando que o tenant A não lê dados do tenant B (IDOR).
- Só SQL parametrizado. Limite de corpo (1 MB, 10 MB para upload CSV/imagem). Validação de content-type.
- Headers: CSP restritiva, HSTS, X-Frame-Options DENY, nosniff, Referrer-Policy, Permissions-Policy. CORS com allowlist.
- CSRF: o cookie de refresh é SameSite=Strict e usa double-submit token em `/auth/refresh`.
- Segredos em repouso (chave de IA, token da Evolution API) cifrados com AES-256-GCM usando a chave mestra do env.
- Webhooks: HMAC-SHA256 com timestamp e janela anti-replay de 5 min.
- Log de auditoria para ações sensíveis. Logs mascaram telefone, e-mail e chaves.
- Guardrails da IA: prompt de sistema separado da entrada do cliente; ferramentas (tools) por whitelist; o validador de saída bloqueia desconto acima do máximo e preço ou estoque divergente do banco; detecção básica de prompt injection; sempre transfere a um humano quando o cliente pede.
- LGPD: exportar e excluir dados do cliente.

## 5. IA plugável + configuração completa

- Porta `LLMProvider.generate({system, messages, tools?, images?}) → {text, toolCalls?, usage}`.
- Adaptadores:
  - `GeminiProvider`: REST `https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent`, header `x-goog-api-key`, modelo configurável.
  - `OpenAICompatibleProvider`: base URL configurável, serve para qualquer API compatível.
  - `MockProvider`: determinístico, usado em testes e demos.
- A escolha é por env `AI_PROVIDER` e pode ser sobrescrita por tenant. Adicionar um provedor novo é um arquivo e uma entrada na factory.
- **Imagem → texto (Google)**: porta `ImageToTextProvider`.
  - `GoogleVisionOcrProvider`: Cloud Vision `images:annotate` com TEXT_DETECTION e LABEL_DETECTION.
  - `GeminiVisionProvider`: imagem inline no `generateContent`, para descrever a imagem.
  - Quando o cliente envia uma imagem (comprovante pix, foto de produto, print), o texto extraído e a descrição entram no contexto da IA e aparecem no chat como "Imagem: …". Liga e desliga na configuração da IA, com escolha do provedor.
- **AIProfile**: a tela de configuração da IA tem tudo o que define como ela se porta:
  - Identidade: nome do assistente, persona e descrição da loja.
  - Tom: amigável, formal ou direto. Uso de emojis (sim/não). Tamanho das respostas (curtas, médias, detalhadas). Tratamento (você ou senhor/senhora).
  - Contexto do negócio: o que vende, prazos, frete, pagamento, trocas, horário, endereço.
  - Regras de comportamento: lista de "sempre faça" e "nunca faça".
  - Limites comerciais: desconto máximo, pode negociar frete, pode reservar produto (com tempo de reserva), pode enviar chave pix, pode oferecer cupom.
  - Assuntos proibidos.
  - Quando transferir para um humano: gatilhos como pedido explícito, reclamação, valor acima de X ou cliente irritado.
  - Exemplos de perguntas e respostas (few-shot).
  - Mensagens padrão: saudação, fora do horário, follow-up 1/2/3.
  - Arquivos de referência: catálogo e políticas, com o texto extraído.
  - Imagem → texto (Google): ligado/desligado e provedor.
  - Provedor e modelo de IA, chave de API, temperatura.
  - Sandbox "Teste a IA", que mostra quais fontes a IA usou.
- O `PromptBuilder` (domínio) monta o prompt de sistema a partir do AIProfile, do estoque relevante e do histórico do cliente. É coberto por teste de snapshot.

## 6. WhatsApp open source

- Porta `WhatsAppGateway`: `createInstance`, `getQr`, `getStatus`, `sendText`, `sendImage`, `disconnect`, `parseWebhook(raw) → DomainEvent[]`.
- `EvolutionApiGateway`: Evolution API v2, open source e baseada em Baileys. Header `apikey`; endpoints `/instance/create`, `/instance/connect/{instance}`, `/instance/connectionState/{instance}`, `/message/sendText/{instance}`, `/instance/logout/{instance}`; eventos de webhook `MESSAGES_UPSERT`, `CONNECTION_UPDATE`, `QRCODE_UPDATED`.
- `FakeEvolutionApiServer`: servidor HTTP local que implementa esses endpoints e dispara webhooks. Os testes de integração e o e2e usam ele através do adaptador real.
- O `docker-compose.yml` sobe `evoapicloud/evolution-api` (com o conserto de pareamento de `infra/evolution`), Postgres, Redis, backend e frontend.

## 7. Frontend

- React 19 + TS, bundle com esbuild, SPA servida pelo próprio backend (`/`). O roteador por hash é próprio.
- **Mobile first, responsivo**:
  - Abaixo de 1024 px: layout das telas mobile do design (barra de abas inferior de vidro).
  - A partir de 1024 px: layout das telas `Web-*` (sidebar). O admin usa o layout `Admin*`.
- Tokens visuais copiados exatamente do design: variáveis `--bg`, `--glass`, `--gb`, `--tx`, `--mu`, `--ac`, `--act`, `--acs`, `--onac`, `--or`, `--bl`, `--rd`, `--line`; classes `.rf`/`.rf.claro`, `.g` (glass), `.glow`. Mesmos raios, espaçamentos, tamanhos de fonte, ícones SVG e textos.
- Tema escuro/claro persistido nas preferências do usuário. **`?tema=escuro|claro` força o tema** (usado pelo QA).
- Dados reais da API. Tempo real via SSE. Estados de carregando, vazio e erro.
- **Tela de conversa**: no desktop, o painel direito de detalhes do cliente tem:
  - o botão **"Marcar venda recuperada feita"**, que abre um modal com valor e produto, chama `mark-recovered` e atualiza tudo em tempo real;
  - o seletor/indicador de status com os dois estados **"Em recuperação"** e **"Recuperado com sucesso"**.
  
  No mobile, o mesmo botão e status ficam na ficha do cliente e no cabeçalho do chat. A lista de conversas tem abas/filtros para esses dois status, além das filas.
- **Tela de configuração da IA**: todos os campos da seção 5, divididos em abas (Identidade e tom, Contexto, Regras e limites, Transferência humana, Exemplos, Mensagens padrão, Imagem → texto, Provedor), mais o sandbox.
- Acessibilidade como no design: botões reais, labels, `aria-*`, contraste.

### Mapa design → rota (usado pelo QA; o seed reproduz os dados do design)

| Design | Rota | Viewport | Tema |
|---|---|---|---|
| Login | `/#/login` | 390×844 | escuro |
| Cadastro | `/#/cadastro` | 390×844 | escuro |
| OnbPlano / OnbChip / OnbIA / OnbEstoque / OnbPronto | `/#/onboarding/plano\|chip\|ia\|estoque\|pronto` | 390×844 | escuro |
| Main | `/#/painel` | 390×844 | escuro |
| Conversas | `/#/conversas` | 390×844 | escuro |
| Chat | `/#/conversas/c_carla` | 390×844 | escuro |
| Cliente | `/#/clientes/cus_carla` | 390×844 | escuro |
| Clientes | `/#/clientes` | 390×844 | escuro |
| Filas | `/#/filas` | 390×844 | escuro |
| Config | `/#/config` | 390×1300 | claro |
| Estoque | `/#/estoque` | 390×844 | claro |
| Assinatura | `/#/assinatura` | 390×1100 | claro |
| Perfil | `/#/perfil` | 390×844 | claro |
| Web-Login / Web-Cadastro | `/#/login`, `/#/cadastro` | 1440×900 | escuro / claro |
| Web-Onboarding | `/#/onboarding/plano` | 1440×900 | escuro |
| Web-Painel | `/#/painel` | 1440×1100 | escuro |
| Web-Conversas | `/#/conversas/c_carla` | 1440×900 | claro |
| Web-Clientes / Web-Cliente | `/#/clientes`, `/#/clientes/cus_carla` | 1440×1000 | escuro |
| Web-Estoque | `/#/estoque` | 1440×1000 | claro |
| Web-Filas | `/#/filas` | 1440×1000 | escuro |
| Web-Config | `/#/config` | 1440×1000 | claro |
| Web-Assinatura | `/#/assinatura` | 1440×1000 | escuro |
| Web-Perfil | `/#/perfil` | 1440×1000 | claro |
| Admin | `/#/admin` | 1440×1150 | escuro |
| Admin-Loja | `/#/admin/lojas/t_aurora` | 1440×1100 | escuro |
| Admin-Chips | `/#/admin/chips` | 1440×1000 | escuro |
| Admin-Faturas | `/#/admin/faturas` | 1440×1000 | escuro |

Seed (`npm run seed`) com `FIXED_NOW=2026-11-20T14:05:00-03:00`: Loja Aurora, Larissa Andrade (owner, `larissa@lojaaurora.com.br` / `Recupera@2026`), admin `admin@recuperafone.com` / `Admin@2026`, Bia e Tiago (atendentes). Clientes, conversas, produtos, filas, faturas, lojas e instâncias **iguais aos do design**: Carla Mendes com a conversa do Runner Pro 38, Rafael, Juliana, Marcos, Diego, Patrícia, Ana etc. As rotas autenticadas no QA usam login automático por `?qa_login=owner|admin`, aceito **somente** quando `NODE_ENV=test`.

**Exceções aprovadas ao design** (pedidos do cliente posteriores ao design; o QA não deve marcá-las como divergência):
- (a) painel direito da conversa com o botão "Marcar venda recuperada feita" e o status Em recuperação / Recuperado com sucesso;
- (b) tela de configuração da IA ampliada com abas;
- (c) toggle de imagem → texto.

## 8. Testes obrigatórios

- Unit: domínio (rule engine, máquina de estados, lead meter, prompt builder, validador de saída da IA, estoque), segurança (jwt, scrypt, aes, hmac, rate limit).
- Integração: API inteira com SQLite em memória, FakeEvolutionApiServer, MockProvider e fetch mockado para Gemini e Vision. Inclui o fluxo completo: webhook de mensagem → cliente identificado/criado → fila → resposta da IA enviada pelo gateway → sem resposta → job de follow-up → mensagem → venda → baixa de estoque → `recovered` → relatório atualizado → lead contado/fatura.
- Segurança: IDOR entre tenants, RBAC, rate limit, webhook com assinatura inválida/replay, SQL injection em filtros, headers.
- E2E (Playwright, Chrome): login → onboarding → conversa → assumir/devolver → marcar venda recuperada → painel atualiza; estoque CSV; filas; configuração de IA + sandbox; assinatura; admin. Em mobile e desktop.
- Um comando roda tudo: `npm test` (unit + integração) e `npm run e2e`.
