# Arquitetura — Recuperafone

Clean Architecture / Hexagonal (ports & adapters). Dependências sempre apontam para dentro:
`infrastructure → application → domain`; `application` só conhece as **portas** (`backend/src/ports`).

```
┌────────────────────────────────────────────────────────────────────────────────────────────┐
│ frontend/ (React 19, esbuild, roteador por hash próprio)                                    │
│   views/ (JSX derivado do design via tools/dc2tsx.py)  ← screens/ (estado + API + SSE)      │
└──────────────────────────────┬─────────────────────────────────────────────────────────────┘
                               │ HTTPS JSON /api/v1 + SSE /api/v1/events
┌──────────────────────────────▼─────────────────────────────────────────────────────────────┐
│ infrastructure/http   server.ts (headers, CORS, limites, auth JWT, RBAC, rate limit, SSE)  │
│                       router.ts (próprio) · validation.ts (schema próprio) · controllers/   │
├────────────────────────────────────────────────────────────────────────────────────────────┤
│ application/   um arquivo por caso de uso (auth, onboarding, whatsapp, conversations,       │
│                customers, inventory, queues, ai, reports, billing, settings, admin, jobs)   │
├────────────────────────────────────────────────────────────────────────────────────────────┤
│ domain/        regras puras: recovery (State), queueRules (QueueRuleEngine), leadMeter,     │
│                inventory, promptBuilder, aiGuardrails, aiProfile, csv, money/phone/time      │
├────────────────────────────────────────────────────────────────────────────────────────────┤
│ ports/         Repositories (com tenantId em toda consulta), WhatsAppGateway, LLMProvider,  │
│                ImageToTextProvider, PaymentGateway, Clock, EventBus, TokenService, …        │
└────────────────────────────────────────────────────────────────────────────────────────────┘
     ▲ adaptadores (infrastructure/)
     ├─ persistence/sqlite  node:sqlite, migrações versionadas, repositórios, seed do design
     ├─ whatsapp            EvolutionApiGateway (v2, Baileys) · FakeEvolutionApiServer · FakeWhatsAppGateway
     ├─ ai                  GeminiProvider (REST) · OpenAICompatibleProvider · MockProvider · factory
     ├─ vision              GoogleVisionOcrProvider · GeminiVisionProvider · MockVision · factory
     ├─ payments            HmacPaymentGateway (HMAC + anti-replay) · FakePayment
     ├─ security            scrypt · JWT HS256 · AES-256-GCM · HMAC · rate limit / bloqueio
     ├─ jobs                JobWorker (tabela `jobs`, retry exponencial)
     └─ events/logging      Clock (System/Fixed), EventBus em memória, logger JSON com máscara
backend/src/app.ts  = composition root (injeção manual)   ·   main.ts = processo (HTTP + worker)
```

## Padrões
- **Strategy + Factory**: `DefaultLLMProviderFactory` e `DefaultImageToTextFactory` escolhem o adaptador por env (`AI_PROVIDER`) e por loja (`ai_providers`). Novo provedor = 1 arquivo + 1 entrada em `BUILDERS`.
- **State**: `domain/recovery.ts` — `none → in_recovery → recovered`; `none → recovered` só se já esteve em recuperação; venda em conversa nunca recuperada é venda comum (`mark-recovered` recusa com 409).
- **Observer**: `EventBus` publica `MessageReceived`, `MessageSent`, `ConversationStatusChanged`, `SaleRecovered`, `StockChanged`, `LeadCounted`, `InstanceStatusChanged`… O SSE (`/events`) repassa só os da loja do usuário.
- **Repository por agregado** + `UnitOfWork` (transação SQLite com SAVEPOINT).

## Fluxos principais

### Mensagem do cliente (webhook Evolution API)
```
Evolution ─POST /webhooks/whatsapp/:tenantKey (apikey da instância ou HMAC+timestamp)─▶ handleWhatsAppWebhook
  1. dedupe por id externo
  2. [tx] cliente por E.164 (cria se novo) → LeadMeter (hash pseudonimizado do número, por mês)
          → excedente: cobra lead extra na fatura OU pausa a IA → conversa aberta (ou nova)
  3. imagem? ImageToTextProvider (Google Vision OCR / Gemini Vision) → "Imagem: … · Texto: …"
  4. [tx] grava mensagem, detecta produto citado, cancela follow-ups pendentes,
          nova conversa → QueueRuleEngine.classify → enterQueue (agenda etapas na tabela jobs)
  5. IA (se atendida pela IA e permitido): guardrails de entrada (pedido de humano, injeção,
     assunto proibido) → PromptBuilder (perfil + estoque relevante + cliente; texto do cliente
     separado) → LLMProvider → validador de saída (desconto, preço, estoque, ferramentas)
     → WhatsAppGateway.sendText → grava out_ai → transferência humana se necessário
```

### Recuperação
```
JobWorker.tick (30 s) ─▶ sweepQueues: conversa parada casa fila de silêncio (ex.: "há mais de 24h" + produto em estoque)
      → enterQueue → marksRecovery? transition(none→in_recovery) + aviso no chat + jornada
      → agenda etapas (24 h follow-up 1, 48 h cupom, 72 h equipe)
runDueJobs ─▶ etapa vencida e cliente não respondeu desde o agendamento → IA gera follow-up → envia
POST /conversations/:id/mark-recovered ─▶ [tx] transition(→recovered) + UPDATE products SET stock=stock-? WHERE stock>=?
      + movimento + Sale(recovered) + cliente + daily_stats ─▶ SaleRecovered/StockChanged (SSE) → telas atualizam
```

### Relatórios
`daily_stats` é um rollup diário incrementado por eventos (mensagem, conversa nova, entrada em recuperação, cliente respondeu, venda). `/reports/summary` soma o período e compara com o período anterior. Métricas globais do admin vêm do snapshot mensal `platform_metrics`.

## Segurança (resumo; testes em `backend/tests/security`)
scrypt (N=2^15, salt por usuário, `timingSafeEqual`) · JWT HS256 validando alg/exp/iss/aud · refresh opaco em cookie httpOnly+Secure+SameSite=Strict com rotação, hash no banco e detecção de reuso · CSRF double-submit no `/auth/refresh` · rate limit por janela deslizante (login, OTP, cadastro, webhooks) + bloqueio após 5 falhas · RBAC por rota · toda consulta com `tenantId` (teste de IDOR) · SQL só parametrizado (LIKE escapado) · limite de corpo 1 MB (10 MB em CSV/arquivos) · content-type validado · CSP restritiva, HSTS, X-Frame-Options, nosniff, Referrer-Policy, Permissions-Policy · CORS com allowlist · segredos (chave de IA, token da Evolution) com AES-256-GCM · webhooks com HMAC-SHA256 + janela de 5 min + nonce · auditoria · logs mascarando telefone/e-mail/chaves · LGPD (exportar/excluir).

## Frontend
`tools/dc2tsx.py` converte cada `design/*.dc.html` (template `<x-dc>`) em JSX + CSS com escopo por tela (`.s-<Tela>`), preservando tokens, espaçamentos e SVGs. As `views/` são esses JSX editados para receber dados; as `screens/` cuidam de estado, API, SSE e modais. Abaixo de 1024 px usa as telas mobile (app shell com rolagem interna e barra de abas fixa); a partir de 1024 px, as `Web-*`; o admin usa `Admin*`.
