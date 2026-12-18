/**
 * Atualiza só o perfil da Janaina (Loja Aurora). Não mexe em campanha, lista, fila nem conversa, e não manda WhatsApp.
 *
 * Uso (com as variáveis de produção carregadas):
 *   tsx scripts/atualizar-janaina.ts              # ensaio: conversa com a IA de verdade e mostra as respostas; não salva
 *   tsx scripts/atualizar-janaina.ts --salvar     # guarda o perfil atual em BACKUP_DIR (ou na pasta atual) e publica o novo
 *   tsx scripts/atualizar-janaina.ts --voltar=<arquivo>   # publica de novo um perfil guardado
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { createApp, type AppEnv } from '../backend/src/app';
import type { Actor } from '../backend/src/application/shared';
import type { Message } from '../backend/src/domain/entities';
import { mergeAIProfile, validateAIProfile } from '../backend/src/domain/aiProfile';
import { generateReply, loadProfile } from '../backend/src/application/ai/replyEngine';
import { updateAIProfile } from '../backend/src/application/ai/updateAIProfile';
import { cenarios, perfilJanaina } from './aurora-perfil';

const TENANT_ID = 't_aurora';
const args = process.argv.slice(2);
const salvar = args.includes('--salvar');
const voltar = args.find((a) => a.startsWith('--voltar='))?.slice('--voltar='.length);

async function main() {
  const app = createApp(process.env as AppEnv);
  const d = app.deps;
  try {
    const tenant = d.repos.tenants.get(TENANT_ID);
    if (!tenant) throw new Error(`Loja ${TENANT_ID} não existe neste banco`);
    const atual = loadProfile(d, tenant.id);
    const owner = d.repos.users.listByTenant(tenant.id).find((u) => u.role === 'owner');
    if (!owner) throw new Error('A loja não tem dona cadastrada');
    const actor: Actor = { userId: owner.id, tenantId: tenant.id, role: owner.role, name: `${owner.name} (script)`, ip: null };

    if (voltar) {
      updateAIProfile(d, actor, JSON.parse(readFileSync(voltar, 'utf8')));
      console.log('Perfil anterior publicado de novo.');
      return;
    }
    if (salvar) {
      const copia = join(process.env.BACKUP_DIR || '.', `janaina-${new Date().toISOString().replace(/[:.]/g, '-')}.json`);
      writeFileSync(copia, JSON.stringify(atual, null, 2), { mode: 0o600, flag: 'wx' });
      updateAIProfile(d, actor, perfilJanaina);
      console.log(`Perfil novo publicado. Cópia do anterior: ${copia}`);
      return;
    }

    const profile = mergeAIProfile(atual, perfilJanaina);
    validateAIProfile(profile);
    let reprovados = 0;
    for (const c of cenarios) {
      console.log(`\n=== ${c.nome}`);
      const history: Message[] = [];
      const diz = (direction: 'in' | 'out_ai', text: string) => history.push({ id: `ensaio_${history.length}`, tenantId: tenant.id, conversationId: 'ensaio', direction, kind: 'text', text, meta: {}, createdAt: d.clock.now() } as Message);
      diz('out_ai', 'Oi');
      const ditas: string[] = [];
      for (const fala of c.falas) {
        diz('in', fala);
        const r = await generateReply(d, tenant.id, { history: [...history], userText: fala, customer: null, profile });
        ditas.push(r.text);
        diz('out_ai', r.text);
        console.log(`  pessoa:  ${fala}\n  Janaina: ${r.text.replace(/\n+/g, ' / ')}${r.blocked ? `  [BLOQUEADA: ${r.violations.join('; ')}]` : ''}`);
      }
      // Os dois lados olham a conversa inteira, não só a última fala.
      // "deve": o que importa é a pessoa ter recebido o link em algum momento — se ela
      // agradece no fim e a Janaina responde "de nada", a conversa deu certo do mesmo jeito.
      // "naoDeve": a promessa de "1 dia grátis" que queimou o lead interessado em 17/12 saiu
      // num turno do meio; conferindo só o fim, o teste passaria e o erro voltaria pra produção.
      const faltou = (c.deve ?? []).filter((re) => !ditas.some((t) => re.test(t)));
      const sobrou = (c.naoDeve ?? []).filter((re) => ditas.some((t) => re.test(t)));
      if (faltou.length || sobrou.length) { reprovados++; console.log(`  REPROVADO${faltou.length ? ` · faltou ${faltou.join(' ')}` : ''}${sobrou.length ? ` · não podia ter ${sobrou.join(' ')}` : ''}`); }
      else console.log('  ok');
    }
    console.log(`\n${cenarios.length - reprovados} de ${cenarios.length} conversas aprovadas. Nada foi salvo nem enviado.`);
    if (reprovados) process.exitCode = 1;
  } finally { app.worker.stop(); app.db.close(); }
}

main().catch((e) => { console.error(e); process.exitCode = 1; });
