# Recuperafone

Micro SaaS de atendimento e recuperação de vendas pelo WhatsApp, com IA plugável (Gemini por padrão),
WhatsApp open source via **Evolution API** (Baileys), imagem → texto com Google e painel de recuperação em tempo real.

## Requisitos
Node 22 (usa `node:sqlite`, `node:test`, `fetch`), `tsx`, esbuild e React 19 (resolvidos do `npm root -g` / `/opt/npm-tools`). Nenhuma dependência npm do projeto.

## Rodar local
```bash
npm run build          # bundle do front → frontend/dist
npm run seed           # popula data/recuperafone.db com os dados do design
FAKE_EVOLUTION=1 DB_PATH=data/recuperafone.db npm start   # API + SPA em http://localhost:8080
```
Contas do seed: **larissa@lojaaurora.com.br / Recupera@2026** (dona), **bia@lojaaurora.com.br / Equipe@2026** (atendente), **admin@recuperafone.com / Admin@2026** (plataforma).
Sem chave de IA configurada, o sistema usa o `MockProvider` (respostas determinísticas baseadas no estoque real).

### QA visual
`npm run qa:serve` → NODE_ENV=test, `FIXED_NOW=2026-11-20T14:05:00-03:00`, seed em memória, porta **8090**.
Aceita `?qa_login=owner|admin|onboarding` (login automático — a rota só existe com NODE_ENV=test) e `?tema=escuro|claro`.
`onboarding` entra numa segunda loja ("Loja Aurora", t_onboarding) parada no passo do chip: QR pendente (o servidor Evolution fake mostra "Simular leitura do QR code") e a planilha `estoque-aurora.csv` (128 produtos · 412 variações) em rascunho.
Ex.: `http://localhost:8090/?qa_login=owner&tema=claro#/config`.

## Testes
```bash
npm test        # unit (domínio, segurança) + integração (API inteira, FakeEvolutionApiServer, fetch mockado) + segurança
npm run e2e     # Playwright + Chrome (/usr/bin/google-chrome) contra o backend real com seed, mobile e desktop
npm run typecheck
```

## Produção
1. `cp .env.example .env` e preencha os segredos (o processo **não sobe** em `NODE_ENV=production` sem `JWT_SECRET`, `MASTER_KEY`, `PAYMENTS_WEBHOOK_SECRET`, `WHATSAPP_WEBHOOK_SECRET`, `LEAD_PEPPER` com 32+ caracteres).
2. `docker compose up -d` — sobe Evolution API (`evoapicloud/evolution-api:v2.3.8` com o conserto de pareamento de chips em `infra/evolution`), Postgres e Redis (usados pela Evolution), o backend (API + SPA) e um proxy TLS.
3. Aponte `PUBLIC_URL` para o domínio público: o webhook de cada loja é `PUBLIC_URL/api/v1/webhooks/whatsapp/<tenantKey>` e é configurado automaticamente ao criar a instância.
4. Pagamentos: o PSP chama `POST /api/v1/webhooks/payments` com header `x-signature: t=<unix>,v1=<hmac-sha256(secret, "t.corpo")>` e corpo `{"invoiceId","status":"paid|failed"}`.

## Variáveis de ambiente
| Variável | Uso |
|---|---|
| `NODE_ENV` | `production` / `development` / `test` |
| `PORT`, `PUBLIC_URL`, `DB_PATH`, `ALLOWED_ORIGINS`, `TRUST_PROXY` | servidor |
| `JWT_SECRET`, `MASTER_KEY`, `LEAD_PEPPER` | segurança (obrigatórias em produção) |
| `EVOLUTION_URL`, `EVOLUTION_API_KEY`, `WHATSAPP_WEBHOOK_SECRET`, `FAKE_EVOLUTION` | WhatsApp |
| `AI_PROVIDER` (`gemini`\|`openai_compatible`\|`mock`), `AI_MODEL`, `GEMINI_API_KEY`, `OPENAI_API_KEY`, `OPENAI_BASE_URL` | IA |
| `GOOGLE_VISION_API_KEY` | imagem → texto (Cloud Vision); sem ela usa Gemini Vision |
| `PAYMENTS_WEBHOOK_SECRET` | HMAC dos webhooks de pagamento |
| `FIXED_NOW`, `JOBS`, `SEED`, `LOG_SILENT`, `SCRYPT_N` | QA/testes |

Cada loja pode trocar provedor, modelo, chave (cifrada, nunca exibida — só `****1234`), temperatura e o provedor de imagem → texto em **Configuração → Assistente de IA → Provedor / Imagem → texto**.

## Como plugar outro provedor de IA
1. Crie `backend/src/infrastructure/ai/MeuProvider.ts` implementando `LLMProvider` (`generate({system, messages, tools?, images?, temperature?}) → {text, toolCalls?, usage}`).
2. Registre em `BUILDERS` (`backend/src/infrastructure/ai/factory.ts`): `meu: (o) => new MeuProvider(o.apiKey, o.model, o.fetchImpl)`.
3. Acrescente `'meu'` em `PROVIDERS` (`application/ai/providers.ts`) e no `enum` do controller para aparecer na tela.
Todo provedor recebe o prompt de sistema separado do texto do cliente, e a saída sempre passa pelo validador (desconto, preço, estoque, ferramentas).

## Estrutura
Ver `ARCHITECTURE.md`. Progresso e decisões: `PROGRESS.md`.
