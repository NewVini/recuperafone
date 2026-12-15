/**
 * Setup do disparo da Loja Aurora (Janaina) para a lista do GRUPO DE OFERTAS, a partir do item 1000.
 * Configura o perfil da IA (Janaina divulgando o Fornecai, em aurora-perfil.ts), cria a fila de recuperação de
 * cadastro, sobe a lista CSV, confirma consentimento e começa o disparo.
 *
 * Uso na VPS:
 *   LISTA=/tmp/lista-1000.csv tsx scripts/setup-aurora-disparo.ts
 */
import { readFileSync } from 'node:fs';
import { createApp, type AppEnv } from '../backend/src/app';
import type { Actor } from '../backend/src/application/shared';
import { mergeAIProfile, validateAIProfile } from '../backend/src/domain/aiProfile';
import { createQueue } from '../backend/src/application/queues/createQueue';
import { createCampaign, updateCampaign, uploadCampaignList, startCampaign, cancelCampaign, deleteCampaign } from '../backend/src/application/campaigns/campaigns';
import { loadProfile } from '../backend/src/application/ai/replyEngine';
import { perfilJanaina } from './aurora-perfil';

const TENANT_ID = 't_aurora';
const USER_ID = 'u_larissa';
const LIST_PATH = process.env.LISTA || '/tmp/lista-1000.csv';

async function main() {
  const app = createApp(process.env as AppEnv);
  const d = app.deps;

  const tenant = d.repos.tenants.get(TENANT_ID);
  if (!tenant) throw new Error(`Tenant ${TENANT_ID} não existe`);
  const user = d.repos.users.get(USER_ID);
  if (!user) throw new Error(`User ${USER_ID} não existe`);
  const actor: Actor = { userId: user.id, tenantId: tenant.id, role: user.role, name: user.name, ip: null };

  console.log(`[1/6] aiProfile da Janaina (tenant=${tenant.name})`);
  const current = loadProfile(d, tenant.id);
  const next = mergeAIProfile(current, perfilJanaina);
  next.alwaysDo = (next.alwaysDo ?? []).slice(0, 30);
  next.neverDo = (next.neverDo ?? []).slice(0, 30);
  validateAIProfile(next);
  d.repos.ai.saveProfile(tenant.id, next, d.clock.now());
  console.log('   aiProfile salvo (assistantName=Janaina)');

  console.log('[2/6] fila "Recuperação de cadastro"');
  const existingQueue = d.repos.queues.list(tenant.id).find((q) => q.name === 'Recuperação de cadastro');
  if (existingQueue) {
    console.log('   já existia (' + existingQueue.id + ') — pulando criação');
  } else {
    createQueue(d, actor, {
      name: 'Recuperação de cadastro',
      color: 'var(--act)',
      summary: 'Lead que mostrou interesse mas ainda não se cadastrou',
      active: true,
      marksRecovery: false,
      conditions: [{ join: 'SE', field: 'tag', op: 'eq', value: 'lead-interessado' }],
      steps: [
        { when: '2h', action: 'ai_followup', what: 'Lembra do cadastro?', detail: 'Pergunta de leve se a pessoa conseguiu abrir o link. Oferece ajuda. Mensagem curta, humana.' },
        { when: '24h', action: 'ai_followup', what: 'Reforça o cadastro grátis', detail: 'Lembra que o cadastro é grátis e manda o link de novo.' },
        { when: '48h', action: 'reactivation', what: 'Último toque', detail: 'Encerra bem, sem insistir. Deixa a porta aberta.' },
      ],
    });
    console.log('   fila criada');
  }

  console.log('[3/6] campanha rascunho');
  const nameCamp = 'Lista Fornecedores — a partir do item 1000';
  const already = d.repos.campaigns.list(tenant.id).find((c) => c.name === nameCamp);
  let camp = already ?? null;
  if (camp && process.env.RESET === '1') {
    console.log('   RESET=1 — cancelando e apagando ' + camp.id + ' (status=' + camp.status + ')');
    if (camp.status === 'running' || camp.status === 'paused') cancelCampaign(d, actor, camp.id);
    deleteCampaign(d, actor, camp.id);
    camp = null;
  }
  if (camp) {
    if (camp.status !== 'draft') {
      console.log('   já existe e não é rascunho (status=' + camp.status + ') — rode com RESET=1 para apagar e recriar.');
      process.exit(0);
    }
    console.log('   já existia como rascunho (' + camp.id + ') — reaproveitando');
  } else {
    const r = createCampaign(d, actor, {
      name: nameCamp,
      messages: ['Oi', 'Oii', 'Oi!', 'oi', 'Oi, tudo bem?'],
      optOutHint: false,
      audience: { source: 'list' },
      pace: { dailyLimit: 20, gapMinS: 240, gapMaxS: 600, windowStart: 9 * 60, windowEnd: 19 * 60, days: [1, 2, 3, 4, 5, 6], skipRecentDays: 7 },
    });
    camp = d.repos.campaigns.get(tenant.id, r.id)!;
    console.log('   campanha criada: ' + camp.id);
  }

  console.log('[4/6] upload da lista: ' + LIST_PATH);
  const csv = readFileSync(LIST_PATH, 'utf-8');
  const up = uploadCampaignList(d, actor, camp.id, { csv, fileName: 'lista-fornecedores-1000.csv' });
  console.log('   ' + up.summary.valid + ' válidos | ' + up.summary.newContacts + ' novos | ' + up.summary.duplicates + ' repetidos | ' + up.summary.invalid + ' inválidos');

  console.log('[5/6] confirmando consentimento da lista');
  camp = d.repos.campaigns.get(tenant.id, camp.id)!;
  updateCampaign(d, actor, camp.id, { audience: { ...camp.audience, listConsent: true } });

  if (process.env.START === '1') {
    console.log('[6/6] iniciando disparo (START=1)');
    const started = startCampaign(d, actor, camp.id);
    console.log('   status=' + started.status + ' | próxima=' + (started.nextAt ? new Date(started.nextAt).toISOString() : '—'));
  } else {
    console.log('[6/6] rascunho pronto — defina START=1 para iniciar automático. ID=' + camp.id);
  }
  process.exit(0);
}

main().catch((e) => { console.error(e); process.exit(1); });
