import { createHash } from 'node:crypto';
import type { Deps } from '../../../application/shared';
import type * as E from '../../../domain/entities';
import { DEFAULT_PLANS } from '../../../domain/plans';
import { defaultAIProfile } from '../../../domain/aiProfile';
import { defaultQueues, defaultTenantSettings } from '../../../application/defaults';
import { AURORA_CATALOG, syntheticCatalog, catalogCsv, syntheticName, syntheticPhone, rng } from './seedSynthetic';

/**
 * Seed de demonstração/QA: reproduz os dados do design (Loja Aurora, Carla Mendes e o Runner Pro 38, filas,
 * estoque, faturas, lojas e instâncias do admin). Tudo é relativo a `now` (FIXED_NOW = 2026-11-20T14:05-03:00).
 */
const MIN = 60_000, HOUR = 3_600_000, DAY = 86_400_000;
const TZ = -180;
/** "2026-11-19 19:42" em horário de Fortaleza → epoch ms */
const L = (s: string) => Date.parse(s.replace(' ', 'T') + ':00-03:00');
const dayStr = (ms: number) => new Date(ms + TZ * MIN).toISOString().slice(0, 10);

export interface SeedResult { tenantId: string; ownerEmail: string; adminEmail: string }

export async function seedDatabase(d: Deps, opts: { fast?: boolean } = {}): Promise<SeedResult> {
  const now = d.clock.now();
  const ago = (ms: number) => now - ms;
  // hashes de senha calculados antes da transação (scrypt é assíncrono)
  const pw = {
    larissa: await d.hasher.hash('Recupera@2026'),
    admin: await d.hasher.hash('Admin@2026'),
    agent: await d.hasher.hash('Equipe@2026'),
    other: opts.fast ? 'scrypt$16384$8$1$AAAAAAAAAAAAAAAAAAAAAA$' + 'A'.repeat(86) : await d.hasher.hash('Loja@2026x'),
  };
  const R = d.repos;
  d.uow.transaction(() => {
    for (const p of DEFAULT_PLANS) R.plans.upsert(p);

    // ---------------- Lojas (ordem = atividade recente, como na visão geral do admin) ----------------
    const stores: { id: string; name: string; city: string; plan: string; leads: number; sales7d: number; created: string; key: string }[] = [
      { id: 't_aurora', name: 'Loja Aurora', city: 'Fortaleza, CE', plan: 'cresc', leads: 742, sales7d: 87, created: '2026-09-03 10:00', key: 'a0r0r4d3m0k3y000000000aa' },
      { id: 't_bella', name: 'Bella Moda Íntima', city: 'Recife, PE', plan: 'start', leads: 291, sales7d: 24, created: '2026-06-11 09:00', key: 'b3ll4d3m0k3y000000000bb0' },
      { id: 't_casa', name: 'Casa & Cozinha Prime', city: 'São Paulo, SP', plan: 'escala', leads: 2410, sales7d: 312, created: '2026-03-20 09:00', key: 'c4s4d3m0k3y0000000000cc0' },
      { id: 't_pet', name: 'Pet Mais', city: 'Natal, RN', plan: 'cresc', leads: 960, sales7d: 64, created: '2026-07-02 09:00', key: 'p3td3m0k3y00000000000dd0' },
      { id: 't_otica', name: 'Ótica Visão Clara', city: 'Teresina, PI', plan: 'start', leads: 118, sales7d: 9, created: '2026-08-15 09:00', key: '0t1c4d3m0k3y000000000ee0' },
      { id: 't_supl', name: 'Suplementos Força', city: 'Goiânia, GO', plan: 'cresc', leads: 512, sales7d: 41, created: '2026-05-05 09:00', key: '5upld3m0k3y0000000000ff0' },
      { id: 't_mundo', name: 'Mundo Kids', city: 'Fortaleza, CE', plan: 'escala', leads: 1920, sales7d: 120, created: '2026-04-01 09:00', key: 'mund0d3m0k3y00000000a110' },
      { id: 't_doce', name: 'Casa Doce Confeitaria', city: 'Salvador, BA', plan: 'cresc', leads: 688, sales7d: 38, created: '2026-06-30 09:00', key: 'd0c3d3m0k3y0000000000b20' },
      { id: 't_mega', name: 'Mega Tech Acessórios', city: 'Manaus, AM', plan: 'cresc', leads: 1734, sales7d: 51, created: '2026-02-14 09:00', key: 'm3g4d3m0k3y0000000000c30' },
    ];
    stores.forEach((s, i) => {
      const settings = defaultTenantSettings();
      R.tenants.insert({ id: s.id, name: s.name, city: s.city, cnpj: s.id === 't_aurora' ? '12.345.678/0001-90' : null, tenantKey: s.key, status: 'active', createdAt: L(s.created), lastActivityAt: now - i * 7 * MIN, settings, onboarding: { step: 'done', estimatedLeads: 800, planId: s.plan, completed: true }, adminNote: s.id === 't_aurora' ? 'Cliente indicou a Pet Mais. Candidata a case de sucesso.' : '' });
      R.subscriptions.upsert({ tenantId: s.id, planId: s.plan, overagePolicy: 'charge_extra', periodStart: s.id === 't_aurora' ? L('2026-10-01 00:00') : L('2026-11-01 00:00'), periodEnd: L('2026-12-01 00:00'), status: ['t_pet', 't_supl', 't_doce', 't_mega'].includes(s.id) ? 'past_due' : 'active', paymentMethod: 'Cartão', cardLast4: s.id === 't_aurora' ? '4821' : null, cardExp: s.id === 't_aurora' ? '08/2029' : null });
      // leads únicos do mês (hash pseudonimizado)
      for (let k = 0; k < s.leads; k++) R.stats.addLead(s.id, '2026-11', createHash('sha256').update(`seed:${s.id}:${k}`).digest('hex'), L('2026-11-01 08:00') + k * 1000);
      if (s.id !== 't_aurora') {
        R.ai.saveProfile(s.id, defaultAIProfile(s.name), now);
        defaultQueues({ includeVip: true }).forEach((q, idx) => R.queues.insert({ ...q, id: `q_${s.id}_${q.key}`, tenantId: s.id, position: idx + 1 }));
        // relatório dos últimos 7 dias (para a coluna "Vendas recuperadas" do admin)
        for (let k = 0; k < 7; k++) {
          const sales = Math.floor(s.sales7d / 7) + (k < s.sales7d % 7 ? 1 : 0);
          R.stats.bump(s.id, dayStr(now - k * DAY), { messages: sales * 25, conversations: sales * 5, recoveryEntered: sales * 4, sales, revenueCents: sales * 18_900, aiAnswered: sales * 23 });
        }
        R.users.insert({ id: `u_${s.id}`, tenantId: s.id, name: `Dona ${s.name}`, email: `contato@${s.id.slice(2)}.demo`, phone: null, role: 'owner', passwordHash: pw.other, prefs: { theme: 'escuro', notifications: {} }, failedLogins: 0, lockedUntil: null, createdAt: L(s.created), title: 'Proprietária' });
      }
    });
    // Loja Aurora começou no Start e fez upgrade em 01/10
    const aurora = R.tenants.get('t_aurora')!;
    R.tenants.update({ ...aurora, onboarding: { step: 'pronto', estimatedLeads: 800, planId: 'cresc', completed: false } });

    // ---------------- Instâncias do WhatsApp (Evolution API) ----------------
    const inst = (id: string, tenantId: string, number: string, server: string, status: E.InstanceStatus, since: number, msgs: number, uptime = 995) =>
      R.instances.upsert({ id, tenantId, instanceName: `rf-${tenantId}`, number, server, status, tokenEnc: d.cipher.encrypt(`evo-token-${tenantId}`), statusSince: since, msgsToday: msgs, qr: null, uptimePermille: uptime, lastSyncAt: status === 'connected' ? now - 3000 : since });
    inst('wa_casa_0c41', 't_casa', '+5511981234410', 'srv-wa-03', 'disconnected', ago(80 * MIN), 0);
    inst('wa_supl_77d2', 't_supl', '+5562992110398', 'srv-wa-03', 'disconnected', ago(3 * HOUR), 0);
    inst('wa_mundo_19be', 't_mundo', '+5585984441203', 'srv-wa-01', 'disconnected', ago(125 * MIN), 0);
    inst('wa_otica_5a03', 't_otica', '+5586998773320', 'srv-wa-02', 'disconnected', ago(101 * MIN), 0);
    inst('wa_aurora_a91f', 't_aurora', '+5585991042280', 'srv-wa-03', 'connected', L('2026-11-12 09:30'), 341, 992);
    inst('wa_bella_2e88', 't_bella', '+5581996540021', 'srv-wa-04', 'connected', L('2026-11-02 10:00'), 96);
    inst('wa_pet_c3a0', 't_pet', '+5584987125543', 'srv-wa-01', 'connected', L('2026-10-28 08:00'), 208);

    // ---------------- Faturas ----------------
    let invN = 0;
    const invoice = (tenantId: string, period: string, planLabel: string, leads: number, amountCents: number, method: string, due: string, status: E.Invoice['status']) =>
      R.invoices.insert({ id: `inv_${String(++invN).padStart(3, '0')}`, tenantId, period, planLabel, leads, amountCents, method, dueDate: L(`${due} 12:00`), status, paidAt: status === 'paid' ? L(`${due} 12:00`) : null, createdAt: L(`${due} 08:00`) });
    invoice('t_pet', '2026-11', 'Crescimento', 960, 24700, 'Boleto', '2026-11-06', 'overdue');
    invoice('t_supl', '2026-11', 'Crescimento', 512, 24700, 'Pix', '2026-11-06', 'overdue');
    invoice('t_doce', '2026-11', 'Crescimento', 688, 24700, 'Boleto', '2026-11-08', 'overdue');
    invoice('t_mega', '2026-10', 'Crescimento (2 meses)', 1734, 49400, 'Boleto', '2026-10-10', 'overdue');
    invoice('t_otica', '2026-11', 'Start', 118, 9700, 'Pix', '2026-11-24', 'pending');
    invoice('t_mundo', '2026-11', 'Escala', 1920, 59700, 'Boleto', '2026-11-25', 'pending');
    invoice('t_aurora', '2026-11', 'Crescimento', 742, 24700, 'Cartão', '2026-11-01', 'paid');
    invoice('t_casa', '2026-11', 'Escala', 2410, 59700, 'Cartão', '2026-11-01', 'paid');
    invoice('t_aurora', '2026-10', 'Crescimento', 1046, 26310, 'Cartão', '2026-10-01', 'paid');
    invoice('t_aurora', '2026-09', 'Start', 298, 9700, 'Pix', '2026-09-03', 'paid');

    // ---------------- Usuários ----------------
    const user = (u: Partial<E.User> & Pick<E.User, 'id' | 'name' | 'email' | 'role' | 'passwordHash'>) => R.users.insert({ tenantId: null, phone: null, prefs: { theme: 'escuro', notifications: { venda: true, chip: true, limite: true, resumo: false } }, failedLogins: 0, lockedUntil: null, createdAt: L('2026-09-03 10:00'), title: null, ...u });
    user({ id: 'u_larissa', tenantId: 't_aurora', name: 'Larissa Andrade', email: 'larissa@lojaaurora.com.br', phone: '+5585987001122', role: 'owner', passwordHash: pw.larissa, title: 'Proprietária', lastSeenAt: ago(2 * MIN), monthConversations: 38, monthSales: 12 });
    user({ id: 'u_bia', tenantId: 't_aurora', name: 'Bia Castro', email: 'bia@lojaaurora.com.br', phone: '+5585987002233', role: 'agent', passwordHash: pw.agent, title: 'Atendente', lastSeenAt: ago(4 * MIN), monthConversations: 121, monthSales: 29 });
    user({ id: 'u_tiago', tenantId: 't_aurora', name: 'Tiago Nunes', email: 'tiago@lojaaurora.com.br', phone: '+5585987003344', role: 'agent', passwordHash: pw.agent, title: 'Atendente', lastSeenAt: ago(3 * HOUR), monthConversations: 64, monthSales: 15 });
    user({ id: 'u_admin', tenantId: null, name: 'Equipe Recuperafone', email: 'admin@recuperafone.com', phone: '+5511900000001', role: 'platform_admin', passwordHash: pw.admin, title: 'Admin da plataforma' });

    // ---------------- IA da Loja Aurora ----------------
    const prof = defaultAIProfile('Loja Aurora');
    prof.persona = 'Rê é a vendedora virtual da Loja Aurora: simpática, objetiva e entende de tênis de corrida.';
    prof.storeDescription = 'Loja de calçados esportivos em Fortaleza.';
    prof.businessContext = 'Loja de calçados esportivos em Fortaleza. Entrega em 24h na capital, 3 a 7 dias úteis no resto do Brasil. Trocas em até 30 dias com etiqueta. Pix, cartão em até 3x sem juros. Nunca prometa desconto acima de 10%. Se o cliente pedir para falar com humano, transfira na hora.';
    prof.business = { sells: 'Tênis de corrida, chinelos e acessórios esportivos', deadlines: 'Fortaleza: em até 24h. Demais cidades: 3 a 7 dias úteis', shipping: 'Grátis acima de R$ 299 em Fortaleza', payment: 'Pix ou cartão em até 3x sem juros', exchanges: 'Trocas em até 30 dias com etiqueta', hours: 'Seg a sex 08:00 às 20:00 · Sáb 09:00 às 14:00', address: 'Av. Dom Luís, 500 · Aldeota, Fortaleza' };
    prof.limits = { maxDiscountPct: 10, canNegotiateShipping: true, canReserve: true, reserveHours: 24, canSendPix: true, canOfferCoupon: true, autoReply: true };
    prof.examples = [{ q: 'Tem o Runner Pro no 38?', a: 'Tem sim! Runner Pro preto no 38, R$ 349,90. Quer que eu separe um pra você?' }, { q: 'Qual o prazo pra Fortaleza?', a: 'Em Fortaleza entregamos em até 24h.' }];
    prof.messages = { greeting: 'Oi! Aqui é a Rê, da Loja Aurora. Como posso te ajudar?', outOfHours: 'Oi! Estamos fora do horário agora, mas já anotei sua mensagem e te respondo logo cedo.', followup1: 'Oi! Seu produto continua separado. Fechando hoje, o frete sai grátis.', followup2: 'Consegui um cupom de 5% pra você fechar hoje. Quer aproveitar?', followup3: 'Vou passar sua conversa pra alguém da equipe te ajudar, tudo bem?' };
    prof.references = [
      { id: 'ref_catalogo', name: 'catalogo-verao.pdf', kind: 'catalogo', text: 'Catálogo verão 2026: Runner Pro (preto, azul, branco; 34 a 43) R$ 349,90. Trail X (cinza; 37 a 44) R$ 429,90. Slide Comfort (preto; 35 a 44) R$ 119,90. Kit meias (3 pares) R$ 129,90.' },
      { id: 'ref_trocas', name: 'politica-trocas.pdf', kind: 'politicas', text: 'Política de trocas: até 30 dias após o recebimento, produto sem uso e com etiqueta. Primeira troca com frete grátis em Fortaleza.' },
    ];
    R.ai.saveProfile('t_aurora', prof, now);
    R.ai.saveProvider({ tenantId: 't_aurora', provider: 'env', model: d.config.aiDefault.model, apiKeyEnc: null, keyLast4: null, temperature: 0.4, baseUrl: null, visionProvider: 'gemini_vision', visionKeyEnc: null, visionKeyLast4: null });
    for (const [id, shortcut, text] of [['qr_pix', '/pix', 'Segue nossa chave pix (CNPJ). Assim que pagar, me manda o comprovante.'], ['qr_frete', '/frete', 'Em Fortaleza entregamos em até 24h. Para outras cidades, me passa o CEP.'], ['qr_troca', '/troca', 'Você tem 30 dias para trocar, com a etiqueta. É só chamar aqui.']])
      R.settings.addQuickReply({ id, tenantId: 't_aurora', shortcut, text });

    // filas (ordem de prioridade do design): as 3 padrão do onboarding + a VIP, criada pela Larissa ontem
    defaultQueues({ includeVip: true }).forEach((q, idx) => R.queues.insert({ ...q, id: `q_${q.key}`, tenantId: 't_aurora', position: idx + 1 }));

    // ---------------- Estoque ----------------
    // 128 modelos / 412 variações: as 8 variações do design primeiro, depois o catálogo sintético
    for (const p of AURORA_CATALOG) {
      const { id, model, name, sku, priceCents, stock, stockMax, sold30d } = p;
      R.products.insert({ id, tenantId: 't_aurora', model, name, sku, priceCents, stock, stockMax, sold30d, active: true, createdAt: L('2026-09-03 11:00'), updatedAt: now });
      R.products.addMovement({ id: `mov_imp_${id}`, tenantId: 't_aurora', productId: id, delta: stock + (id === 'p_rp38pt' ? 1 : 0), reason: 'import', ref: null, balanceAfter: stock + (id === 'p_rp38pt' ? 1 : 0), createdAt: L('2026-09-03 11:00'), userId: 'u_larissa' });
    }
    const synthProducts = syntheticCatalog().map((p, k) => ({ ...p, id: `ps_${String(k).padStart(3, '0')}` }));
    for (const p of synthProducts) {
      const { id, model, name, sku, priceCents, stock, stockMax, sold30d } = p;
      R.products.insert({ id, tenantId: 't_aurora', model, name, sku, priceCents, stock, stockMax, sold30d, active: true, createdAt: L('2026-09-03 11:00'), updatedAt: L('2026-09-03 11:00') });
      if (stock) R.products.addMovement({ id: `mov_imp_${id}`, tenantId: 't_aurora', productId: id, delta: stock, reason: 'import', ref: null, balanceAfter: stock, createdAt: L('2026-09-03 11:00'), userId: 'u_larissa' });
    }
    R.products.addMovement({ id: 'mov_imp_km_extra', tenantId: 't_aurora', productId: 'p_kmumx', delta: 24, reason: 'import', ref: null, balanceAfter: 56, createdAt: L('2026-11-19 16:00'), userId: 'u_larissa' });
    R.products.addMovement({ id: 'mov_sale_bruno', tenantId: 't_aurora', productId: 'p_sc41pt', delta: -1, reason: 'sale', ref: 'c_bruno_slide', balanceAfter: 0, createdAt: ago(5 * HOUR), userId: 'u_bia' });
    R.products.addMovement({ id: 'mov_sale_diego', tenantId: 't_aurora', productId: 'p_tx40cz', delta: -1, reason: 'sale', ref: 'c_diego', balanceAfter: 14, createdAt: ago(62 * MIN), userId: null });
    R.products.addMovement({ id: 'mov_sale_carla', tenantId: 't_aurora', productId: 'p_rp38pt', delta: -1, reason: 'sale', ref: 'c_carla', balanceAfter: 2, createdAt: ago(2 * MIN), userId: null });

    // ---------------- Clientes (ordem = cadastro na base) ----------------
    let seq = 0;
    const cust = (c: Partial<E.Customer> & Pick<E.Customer, 'id' | 'name' | 'phone' | 'firstSeenAt' | 'lastInteractionAt' | 'segment'>) =>
      R.customers.insert({ tenantId: 't_aurora', email: null, city: 'Fortaleza, CE', tags: [], aiSummary: null, totalSpentCents: 0, ordersCount: 0, lastTopic: null, queueKey: null, preferences: null, seq: ++seq, aiSuggestion: null, source: 'WhatsApp', ...c });
    cust({ id: 'cus_carla', name: 'Carla Mendes', phone: '+5585988124471', firstSeenAt: L('2026-03-12 18:20'), lastInteractionAt: L('2026-11-20 11:03'), lastTopic: 'Runner Pro 38', segment: 'rec', ordersCount: 3, totalSpentCents: 82970, tags: ['Calçado 38', 'Compra à noite', 'Prefere pix'], source: 'Anúncio no Instagram', queueKey: 'rec',
      aiSummary: 'Compra calçados de corrida para uso próprio, numeração 38. Responde melhor depois das 19h. Costuma hesitar pelo frete e fechou depois de uma oferta de frete grátis. Pergunta sobre lançamentos da linha Runner.',
      aiSummaryShort: 'Responde melhor a partir das 19h. Hesita pelo frete; fechou após oferta de frete grátis. Interesse recorrente em tênis de corrida.',
      aiSuggestion: 'Sugestão da IA: avisar quando chegar o Runner Pro 2 no tamanho 38.' });
    cust({ id: 'cus_diego', name: 'Diego Alves', phone: '+5585992310087', firstSeenAt: L('2026-11-18 16:10'), lastInteractionAt: L('2026-11-20 09:40'), lastTopic: 'Trail X 40', segment: 'rec', ordersCount: 1, totalSpentCents: 42990, queueKey: 'rec', aiSummaryShort: 'Corre trilha nos fins de semana. Prefere parcelar no cartão.' });
    cust({ id: 'cus_juliana', name: 'Juliana Prado', phone: '+5585981003349', firstSeenAt: L('2026-11-19 09:30'), lastInteractionAt: L('2026-11-20 10:12'), lastTopic: 'orçamento aberto', segment: 'emrec', queueKey: 'rec', aiSummaryShort: 'Pediu orçamento do Runner Pro branco 37. Comparando preços.' });
    cust({ id: 'cus_fernanda', name: 'Fernanda Rocha', phone: '+5588996201174', city: 'Sobral, CE', firstSeenAt: L('2026-06-02 15:00'), lastInteractionAt: L('2026-11-19 18:00'), lastTopic: 'Kit meias', segment: 'comp', ordersCount: 2, totalSpentCents: 38970, queueKey: 'antigos' });
    cust({ id: 'cus_rafael', name: 'Rafael Souza', phone: '+5585997335120', firstSeenAt: ago(5 * MIN), lastInteractionAt: ago(20_000), lastTopic: 'Runner Pro azul', segment: 'sem', queueKey: 'novos' });
    cust({ id: 'cus_marcos', name: 'Marcos Lima', phone: '+5585984557702', firstSeenAt: ago(40 * MIN), lastInteractionAt: ago(32 * MIN), segment: 'sem', queueKey: 'novos' });
    cust({ id: 'cus_bruno', name: 'Bruno Teixeira', phone: '+5585990126638', firstSeenAt: L('2026-11-20 07:50'), lastInteractionAt: L('2026-11-20 08:15'), lastTopic: 'Slide Comfort 41', segment: 'rec', ordersCount: 1, totalSpentCents: 11990, queueKey: 'novos' });
    cust({ id: 'cus_patricia', name: 'Patrícia Gomes', phone: '+5585988772210', firstSeenAt: L('2026-10-05 14:00'), lastInteractionAt: ago(34 * DAY), segment: 'sem', queueKey: 'antigos' });
    cust({ id: 'cus_ana', name: 'Ana Ribeiro', phone: '+5585996418830', firstSeenAt: L('2026-09-28 11:00'), lastInteractionAt: ago(41 * DAY), lastTopic: 'Kit presente', segment: 'sem', queueKey: 'antigos' });

    // ---------------- Conversas ----------------
    let mN = 0;
    const conv = (c: Partial<E.Conversation> & Pick<E.Conversation, 'id' | 'customerId' | 'lastMessageAt'>) =>
      R.conversations.insert({ tenantId: 't_aurora', queueKey: null, assignedTo: 'ai', recoveryStatus: 'none', everInRecovery: false, unread: 0, lastInboundAt: null, lastInboundText: null, closedAt: null, productId: null, createdAt: c.lastMessageAt, statusNote: null, topic: null, outcome: null, queueEnteredAt: null, recoveryStartedAt: null, ...c });
    const msg = (conversationId: string, direction: E.Direction, text: string, at: number, kind: E.Message['kind'] = 'text', meta: Record<string, unknown> = {}, authorId: string | null = null) =>
      R.conversations.addMessage({ id: `m_${String(++mN).padStart(4, '0')}`, tenantId: 't_aurora', conversationId, direction, kind, text, meta, createdAt: at, externalId: direction === 'in' ? `seed-${mN}` : null, authorId });
    const filler = (conversationId: string, n: number, start: number) => { for (let k = 0; k < n; k++) msg(conversationId, k % 2 ? 'out_ai' : 'in', k % 2 ? 'Certo! Já verifico pra você.' : 'Oi, tudo bem?', start + k * 2 * MIN); };

    // Conversas antigas e fechadas da Carla (histórico)
    conv({ id: 'c_carla_primeira', customerId: 'cus_carla', lastMessageAt: L('2026-03-12 18:40'), createdAt: L('2026-03-12 18:20'), closedAt: L('2026-03-12 19:00'), topic: 'Primeiro contato', topicShort: 'Primeiro contato', topicLong: 'Primeiro contato pelo Instagram', outcome: 'Resolvido', queueEnteredAt: L('2026-03-12 18:20') });
    filler('c_carla_primeira', 4, L('2026-03-12 18:20'));
    conv({ id: 'c_carla_meias', customerId: 'cus_carla', lastMessageAt: L('2026-05-14 20:40'), createdAt: L('2026-05-14 20:20'), closedAt: L('2026-05-14 21:00'), topic: 'Kit meias', topicShort: 'Kit meias', topicLong: 'Kit meias esportivas', outcome: 'Compra', queueEnteredAt: L('2026-05-14 20:20') });
    filler('c_carla_meias', 11, L('2026-05-14 20:20'));
    conv({ id: 'c_carla_troca', customerId: 'cus_carla', lastMessageAt: L('2026-09-02 19:30'), createdAt: L('2026-09-02 19:20'), closedAt: L('2026-09-02 20:00'), topic: 'Dúvida sobre troca', topicShort: 'Troca', topicLong: 'Dúvida sobre troca', outcome: 'Resolvido', queueEnteredAt: L('2026-09-02 19:20') });
    filler('c_carla_troca', 6, L('2026-09-02 19:20'));

    // recuperadas fechadas: Fernanda (antigos) e Bruno (novos, Bia)
    conv({ id: 'c_fernanda_meias', customerId: 'cus_fernanda', lastMessageAt: L('2026-11-19 18:00'), createdAt: L('2026-11-19 16:00'), closedAt: L('2026-11-19 19:00'), queueKey: 'antigos', queueEnteredAt: L('2026-11-03 10:00'), recoveryStatus: 'recovered', everInRecovery: true, recoveryStartedAt: L('2026-10-14 18:00'), topic: 'Kit meias', outcome: 'Recuperada' });
    conv({ id: 'c_bruno_slide', customerId: 'cus_bruno', lastMessageAt: L('2026-11-19 10:00'), createdAt: L('2026-11-19 04:00'), closedAt: L('2026-11-19 11:00'), queueKey: 'novos', queueEnteredAt: L('2026-11-19 04:00'), recoveryStatus: 'recovered', everInRecovery: true, recoveryStartedAt: L('2026-11-19 05:00'), assignedTo: 'u_bia', topic: 'Slide Comfort 41', outcome: 'Recuperada' });

    // Abertas (inseridas da mais antiga para a mais recente na lista)
    conv({ id: 'c_ana', customerId: 'cus_ana', lastMessageAt: ago(41 * DAY), createdAt: ago(41 * DAY + HOUR), lastInboundAt: ago(41 * DAY), lastInboundText: 'Ainda tem o kit presente?', queueKey: 'antigos', queueEnteredAt: L('2026-11-01 09:00'), topic: 'Kit presente' });
    msg('c_ana', 'in', 'Ainda tem o kit presente?', ago(41 * DAY));
    conv({ id: 'c_patricia', customerId: 'cus_patricia', lastMessageAt: ago(34 * DAY), createdAt: ago(34 * DAY + HOUR), lastInboundAt: ago(34 * DAY), lastInboundText: 'Ok, obrigada', queueKey: 'antigos', queueEnteredAt: L('2026-11-05 09:00') });
    msg('c_patricia', 'out_ai', 'Patrícia, o Slide Comfort voltou ao estoque no seu número!', ago(34 * DAY + 10 * MIN));
    msg('c_patricia', 'in', 'Ok, obrigada', ago(34 * DAY));
    conv({ id: 'c_diego', customerId: 'cus_diego', lastMessageAt: ago(60 * MIN), createdAt: L('2026-11-18 16:10'), lastInboundAt: ago(64 * MIN), lastInboundText: 'Pode ser no cartão em 3x', queueKey: 'rec', queueEnteredAt: L('2026-11-18 18:00'), recoveryStatus: 'recovered', everInRecovery: true, recoveryStartedAt: L('2026-11-18 13:00'), productId: 'p_tx40cz', topic: 'Trail X 40', outcome: 'Recuperada' });
    msg('c_diego', 'in', 'Boa tarde! O Trail X cinza tem no 40?', L('2026-11-18 16:10'));
    msg('c_diego', 'out_ai', 'Tem sim: Trail X cinza 40, 15 unidades em estoque, por R$ 429,90. Quer que eu separe um pra você?', L('2026-11-18 16:10') + 20_000);
    msg('c_diego', 'system', 'Sem resposta há 24h · movida para Em recuperação', L('2026-11-19 16:30'), 'notice');
    msg('c_diego', 'out_ai', 'Diego, o Trail X 40 continua separado pra você. Fechando hoje, o frete sai grátis.', L('2026-11-20 09:40'), 'followup', { followup: 1 });
    msg('c_diego', 'in', 'Pode ser no cartão em 3x', ago(64 * MIN));
    msg('c_diego', 'out_ai', 'Pode sim! Te mandei o link de pagamento em 3x sem juros.', ago(64 * MIN) + 15_000);
    msg('c_diego', 'system', 'Pagamento confirmado · venda recuperada', ago(62 * MIN), 'sale', { units: 1, amountCents: 42990 });
    conv({ id: 'c_marcos', customerId: 'cus_marcos', lastMessageAt: ago(32 * MIN), createdAt: ago(40 * MIN), lastInboundAt: ago(32 * MIN), lastInboundText: 'Qual o prazo de entrega para Fortaleza?', queueKey: 'novos', queueEnteredAt: ago(40 * MIN), assignedTo: 'u_bia', unread: 1 });
    msg('c_marcos', 'in', 'Boa tarde, vocês vendem chinelo?', ago(40 * MIN));
    msg('c_marcos', 'out_ai', 'Vendemos sim! Temos o Slide Comfort preto por R$ 119,90.', ago(40 * MIN) + 15_000);
    msg('c_marcos', 'system', 'Conversa com Bia · pediu prazo de entrega', ago(35 * MIN), 'notice');
    msg('c_marcos', 'in', 'Qual o prazo de entrega para Fortaleza?', ago(32 * MIN));
    conv({ id: 'c_juliana', customerId: 'cus_juliana', lastMessageAt: ago(18 * MIN), createdAt: L('2026-11-19 09:30'), lastInboundAt: ago(18 * MIN), lastInboundText: 'Vou pensar e te aviso', queueKey: 'rec', queueEnteredAt: L('2026-11-20 09:30'), recoveryStatus: 'in_recovery', everInRecovery: true, recoveryStartedAt: L('2026-11-20 09:30'), productId: 'p_rp37br', topic: 'Runner Pro branco 37' });
    msg('c_juliana', 'in', 'Quanto fica o Runner Pro branco 37?', L('2026-11-19 09:30'));
    msg('c_juliana', 'out_ai', 'Oi, Juliana! O Runner Pro branco 37 sai por R$ 349,90 e temos 5 unidades. Quer que eu separe?', L('2026-11-19 09:30') + 20_000);
    msg('c_juliana', 'system', 'Sem resposta há 24h · movida para Em recuperação', L('2026-11-20 09:30'), 'notice');
    msg('c_juliana', 'out_ai', 'Juliana, separei o Runner Pro branco 37 pra você até amanhã. Posso fechar?', L('2026-11-20 10:12'), 'followup', { followup: 1 });
    msg('c_juliana', 'in', 'Vou pensar e te aviso', ago(18 * MIN));
    msg('c_juliana', 'out_ai', 'Claro! Fico à disposição. Qualquer dúvida é só chamar.', ago(18 * MIN) + 15_000);
    R.jobs.insert({ id: 'job_juliana_fu2', tenantId: 't_aurora', type: 'queue_step', runAt: now + 6 * HOUR, payload: { queueKey: 'rec', step: 1, action: 'offer_coupon', label: 'Follow-up 2 com cupom' }, status: 'pending', attempts: 0, lastError: null, conversationId: 'c_juliana', createdAt: ago(17 * MIN) });
    R.jobs.insert({ id: 'job_patricia_react', tenantId: 't_aurora', type: 'queue_step', runAt: L('2026-11-23 10:00'), payload: { queueKey: 'antigos', step: 0, action: 'reactivation', label: 'Campanha de reativação' }, status: 'pending', attempts: 0, lastError: null, conversationId: 'c_patricia', createdAt: L('2026-11-05 09:00') });
    conv({ id: 'c_rafael', customerId: 'cus_rafael', lastMessageAt: ago(20_000), createdAt: ago(5 * MIN), lastInboundAt: ago(20_000), lastInboundText: 'Tem o Runner Pro azul no 42?', queueKey: 'novos', queueEnteredAt: ago(5 * MIN), unread: 2, productId: 'p_rp42az', topic: 'Runner Pro azul 42' });
    msg('c_rafael', 'in', 'Oi! Boa tarde', ago(60_000));
    msg('c_rafael', 'in', 'Tem o Runner Pro azul no 42?', ago(20_000));
    conv({ id: 'c_carla', customerId: 'cus_carla', lastMessageAt: L('2026-11-20 14:03'), createdAt: L('2026-11-19 19:42'), lastInboundAt: L('2026-11-20 11:03'), lastInboundText: 'Fechado! Manda o pix que já pago', queueKey: 'rec', queueEnteredAt: L('2026-11-19 13:00'), recoveryStatus: 'recovered', everInRecovery: true, recoveryStartedAt: L('2026-11-19 13:00'), productId: 'p_rp38pt', topic: 'Runner Pro 38', topicShort: 'Runner Pro', topicLong: 'Runner Pro 38', outcome: 'Recuperada',
      aiSummary: 'Responde melhor após 19h. Hesita pelo frete; fechou com frete grátis. Interesse em tênis de corrida, numeração 38.' });
    msg('c_carla', 'in', 'Oi! Vi o Runner Pro no Instagram, tem no 38?', L('2026-11-19 19:42'));
    msg('c_carla', 'out_ai', 'Oi, Carla! Tem sim: Runner Pro preto no 38, 3 unidades em estoque. Quer que eu separe um pra você?', L('2026-11-19 19:42') + 25_000);
    msg('c_carla', 'system', 'Sem resposta há 24h · movida para Em recuperação', L('2026-11-19 23:59'), 'notice');
    msg('c_carla', 'out_ai', 'Carla, seu Runner Pro 38 continua separado. Fechando até as 18h, o frete sai grátis.', L('2026-11-20 10:15'), 'followup', { followup: 1 });
    msg('c_carla', 'in', 'Fechado! Manda o pix que já pago', L('2026-11-20 11:03'));
    msg('c_carla', 'out_ai', 'Perfeito! Total de R$ 349,90. Te enviei a chave pix logo abaixo.', L('2026-11-20 11:03') + 20_000);
    msg('c_carla', 'system', 'Pagamento confirmado · venda recuperada', L('2026-11-20 14:03'), 'sale', { units: 1, amountCents: 34990 });
    // reações do WhatsApp (contam como mensagens, não viram balões)
    msg('c_carla', 'in', '👍', L('2026-11-20 10:16'), 'reaction', { reactsTo: 'follow-up' });
    msg('c_carla', 'in', '❤️', L('2026-11-20 14:04'), 'reaction', { reactsTo: 'pagamento' });

    // ---------------- Vendas ----------------
    const sale = (s: Partial<E.Sale> & Pick<E.Sale, 'id' | 'customerId' | 'amountCents' | 'createdAt'>) => R.sales.insert({ tenantId: 't_aurora', conversationId: null, items: [], origin: 'ai', recovered: false, fromQueue: null, recoveryMs: null, agentName: null, paymentMethod: 'Pix', ...s });
    sale({ id: 'sale_carla_meias', customerId: 'cus_carla', conversationId: 'c_carla_meias', amountCents: 12990, items: [{ productId: 'p_kmumx', name: 'Kit meias (3 pares)', qty: 1, unitCents: 12990 }], createdAt: L('2026-05-14 20:45') });
    sale({ id: 'sale_carla_branco', customerId: 'cus_carla', conversationId: 'c_carla_troca', amountCents: 34990, origin: 'agent', agentName: 'Bia', paymentMethod: 'Cartão 3x', items: [{ productId: 'p_rp38br', name: 'Runner Pro branco 38', qty: 1, unitCents: 34990 }], createdAt: L('2026-09-02 19:35') });
    sale({ id: 'sale_fernanda_antiga', customerId: 'cus_fernanda', amountCents: 25980, items: [{ productId: 'p_sc39pt', name: 'Slide Comfort preto 39', qty: 2, unitCents: 12990 }], createdAt: L('2026-06-02 15:30') });
    sale({ id: 'sale_bruno', customerId: 'cus_bruno', conversationId: 'c_bruno_slide', amountCents: 11990, recovered: true, origin: 'agent', agentName: 'Bia', fromQueue: 'novos', recoveryMs: 5 * HOUR, items: [{ productId: 'p_sc41pt', name: 'Slide Comfort 41', qty: 1, unitCents: 11990 }], createdAt: L('2026-11-19 10:00') });
    sale({ id: 'sale_fernanda', customerId: 'cus_fernanda', conversationId: 'c_fernanda_meias', amountCents: 12990, recovered: true, fromQueue: 'antigos', recoveryMs: 36 * DAY, items: [{ productId: 'p_kmumx', name: 'Kit meias (3 pares)', qty: 1, unitCents: 12990 }], createdAt: L('2026-11-19 18:00') });
    sale({ id: 'sale_diego', customerId: 'cus_diego', conversationId: 'c_diego', amountCents: 42990, recovered: true, fromQueue: 'rec', recoveryMs: 2 * DAY, paymentMethod: 'Cartão 3x', items: [{ productId: 'p_tx40cz', name: 'Trail X cinza 40', qty: 1, unitCents: 42990 }], createdAt: ago(62 * MIN) });
    sale({ id: 'sale_carla', customerId: 'cus_carla', conversationId: 'c_carla', amountCents: 34990, recovered: true, fromQueue: 'rec', recoveryMs: L('2026-11-20 14:03') - L('2026-11-19 13:00'), items: [{ productId: 'p_rp38pt', name: 'Runner Pro 38 preto', qty: 1, unitCents: 34990 }], createdAt: L('2026-11-20 14:03') });


    /**
     * Base sintética (1.275 clientes além dos 9 do design, conversas encerradas do mês e vendas recuperadas).
     * Papéis por faixa de índice — escolhidos para que os números das telas venham dos dados:
     *  0–19  em recuperação (conversa encerrada sem venda, produto em estoque, cliente parado há >24 h)
     *  20–21 recuperadas antes (fila Em recuperação)   22–30 novos do mês (2 pediram o Runner Pro azul 42)
     *  31–36 antigos sem resposta   37–50 VIP (gastaram > R$ 500)   51–131 recuperados no mês
     *  132–430 compraram   431–439 ficaram sem resposta em outubro   demais: ainda não compraram
     */
    function seedSyntheticBase() {
      const r = rng(1284);
      const day = (s: string) => L(s);
      const N = 1275;
      const inStock = synthProducts.filter((p) => p.stock > 5);
      for (let k = 0; k < N; k++) {
        const id = `cus_s${String(k).padStart(4, '0')}`;
        const first = day('2026-01-05 10:00') + Math.floor(r() * 270) * DAY + Math.floor(r() * 10) * HOUR;
        let segment: E.CustomerSegment = 'sem'; let orders = 0; let spent = 0; let last = first + Math.floor(r() * 20) * DAY;
        if (k <= 19) { segment = 'emrec'; last = day('2026-11-14 10:00') + (k % 5) * DAY + k * 7 * MIN; }
        else if (k <= 21) { segment = 'rec'; orders = 1; spent = k === 20 ? 11990 : 12990; last = day(k === 20 ? '2026-11-10 15:00' : '2026-11-09 11:00'); }
        else if (k <= 36) { segment = 'sem'; last = day('2026-11-02 10:00') + (k - 22) * 17 * HOUR; }
        else if (k <= 50) { segment = 'comp'; orders = 3; spent = 52000 + Math.floor(r() * 60) * 1000; last = day('2026-11-04 10:00') + (k - 37) * 9 * HOUR; }
        else if (k <= 131) { segment = 'rec'; orders = k <= 80 ? 2 : 1; spent = orders * (9990 + Math.floor(r() * 20) * 1000); last = day('2026-11-01 09:00') + (k - 51) * 2 * HOUR; }
        else if (k <= 430) { segment = 'comp'; orders = k <= 209 ? 2 : 1; spent = orders * (8990 + Math.floor(r() * 25) * 1000); }
        if (last > day('2026-11-19 12:00')) last = day('2026-11-19 12:00');
        if (first > last) last = first;
        cust({ id, name: syntheticName(k), phone: syntheticPhone(k), firstSeenAt: Math.min(first, last), lastInteractionAt: last, segment, ordersCount: orders, totalSpentCents: spent, city: k % 7 === 0 ? 'Caucaia, CE' : 'Fortaleza, CE', source: k % 3 ? 'WhatsApp' : 'Anúncio no Instagram' });
      }
      const sid = (k: number) => `cus_s${String(k).padStart(4, '0')}`;
      const jrS = (k: number, queueKey: string, label: string, at: number) => R.customers.addJourney({ id: `jr_s${k}_${queueKey}`, tenantId: 't_aurora', customerId: sid(k), queueKey, label, detail: '', at });
      // 0–19: em recuperação (encerradas no inbox; seguem contando como "Em recuperação" no mês)
      for (let k = 0; k <= 19; k++) {
        const p = inStock[(k * 13) % inStock.length];
        const lastIn = day('2026-11-14 10:00') + (k % 5) * DAY + k * 7 * MIN;
        const entered = lastIn + DAY;
        conv({ id: `c_rec_${k}`, customerId: sid(k), lastMessageAt: entered + 2 * HOUR, createdAt: lastIn - HOUR, lastInboundAt: lastIn, lastInboundText: `Quanto fica o ${p.name}?`, closedAt: entered + 3 * HOUR, queueKey: 'rec', queueEnteredAt: entered, recoveryStatus: 'in_recovery', everInRecovery: true, recoveryStartedAt: entered, productId: p.id, topic: p.model });
        msg(`c_rec_${k}`, 'in', `Quanto fica o ${p.name}?`, lastIn);
        msg(`c_rec_${k}`, 'out_ai', `Sai por R$ ${(p.priceCents / 100).toFixed(2).replace('.', ',')} e temos em estoque. Quer que eu separe?`, lastIn + 20_000);
        msg(`c_rec_${k}`, 'system', 'Sem resposta há 24h · movida para Em recuperação', entered, 'notice');
        msg(`c_rec_${k}`, 'out_ai', `Seu ${p.name} continua separado. Posso fechar pra você?`, entered + 2 * HOUR, 'followup', { followup: 1 });
        if (k < 18) jrS(k, 'rec', 'Em recuperação', entered);
      }
      // 20–21: recuperadas antes do dia 10 (fila Em recuperação)
      conv({ id: 'c_hist_rec_a', customerId: sid(20), lastMessageAt: day('2026-11-10 15:00'), lastInboundAt: day('2026-11-10 14:40'), closedAt: day('2026-11-10 16:00'), queueKey: 'rec', queueEnteredAt: day('2026-11-08 15:00'), recoveryStatus: 'recovered', everInRecovery: true, recoveryStartedAt: day('2026-11-08 15:00'), productId: 'p_sc39pt', topic: 'Slide Comfort', outcome: 'Recuperada' });
      conv({ id: 'c_hist_rec_b', customerId: sid(21), lastMessageAt: day('2026-11-09 11:00'), lastInboundAt: day('2026-11-09 10:40'), closedAt: day('2026-11-09 12:00'), queueKey: 'rec', queueEnteredAt: day('2026-11-07 11:00'), recoveryStatus: 'recovered', everInRecovery: true, recoveryStartedAt: day('2026-11-07 11:00'), topic: 'Atendimento', outcome: 'Recuperada' });
      sale({ id: 'sale_hist_a', customerId: sid(20), conversationId: 'c_hist_rec_a', amountCents: 11990, recovered: true, fromQueue: 'rec', recoveryMs: 2 * DAY, items: [{ productId: 'p_sc39pt', name: 'Slide Comfort preto 39', qty: 1, unitCents: 11990 }], createdAt: day('2026-11-10 15:00') });
      sale({ id: 'sale_hist_b', customerId: sid(21), conversationId: 'c_hist_rec_b', amountCents: 12990, recovered: true, fromQueue: 'rec', recoveryMs: 2 * DAY, items: [{ productId: 'p_kmumx', name: 'Kit meias (3 pares)', qty: 1, unitCents: 12990 }], createdAt: day('2026-11-09 11:00') });
      // 22–30: clientes novos do mês (2 pediram o Runner Pro azul 42 nesta semana)
      for (let k = 22; k <= 30; k++) {
        const demand = k === 22 || k === 23;
        const at = demand ? day(k === 22 ? '2026-11-16 19:20' : '2026-11-18 12:10') : day('2026-11-02 10:00') + (k - 22) * 17 * HOUR;
        conv({ id: `c_hist_n${k}`, customerId: sid(k), lastMessageAt: at + 20 * MIN, createdAt: at, lastInboundAt: at, lastInboundText: demand ? 'Tem o Runner Pro azul no 42?' : 'Oi, vocês entregam hoje?', closedAt: at + HOUR, queueKey: 'novos', queueEnteredAt: at, productId: demand ? 'p_rp42az' : null, topic: demand ? 'Runner Pro azul 42' : 'Atendimento', outcome: 'Encerrada' });
        jrS(k, 'novos', 'Cliente novo', at);
      }
      // 31–36: antigos sem resposta (campanha de reativação do mês)
      for (let k = 31; k <= 36; k++) {
        const at = day('2026-11-02 10:00') + (k - 31) * DAY;
        conv({ id: `c_hist_a${k}`, customerId: sid(k), lastMessageAt: at, createdAt: at - 40 * DAY, closedAt: at + HOUR, queueKey: 'antigos', queueEnteredAt: at, topic: 'Reativação', outcome: 'Encerrada' });
        jrS(k, 'antigos', 'Antigos sem resposta', at);
      }
      // 37–50: VIP (2 conversas atendidas pela equipe no mês)
      for (let k = 37; k <= 50; k++) {
        const at = day('2026-11-04 10:00') + (k - 37) * 9 * HOUR;
        if (k <= 38) conv({ id: `c_hist_v${k}`, customerId: sid(k), lastMessageAt: at, createdAt: at - HOUR, closedAt: at + HOUR, queueKey: 'vip', queueEnteredAt: at - HOUR, assignedTo: 'u_bia', topic: 'Atendimento VIP', outcome: 'Encerrada' });
        jrS(k, 'vip', 'Clientes VIP', at);
      }
      // 51–131: vendas recuperadas no começo do mês (antes das recentes do painel)
      for (let k = 51; k <= 131; k++) {
        const p = inStock[(k * 7) % inStock.length];
        sale({ id: `sale_s${k}`, customerId: sid(k), amountCents: p.priceCents, recovered: true, fromQueue: k % 3 ? 'rec' : 'antigos', recoveryMs: (1 + (k % 4)) * DAY, items: [{ productId: p.id, name: p.name, qty: 1, unitCents: p.priceCents }], createdAt: day('2026-11-01 09:00') + (k - 51) * 2 * HOUR });
      }
      // 431–439: conversas de outubro que ficaram sem resposta (entram no "sem resposta nos últimos 30 dias")
      for (let k = 431; k <= 439; k++) {
        const at = day('2026-10-22 15:00') + (k - 431) * DAY;
        conv({ id: `c_out_${k}`, customerId: sid(k), lastMessageAt: at + 30 * MIN, createdAt: at, lastInboundAt: at, lastInboundText: 'Vocês têm loja física?', closedAt: at + DAY, topic: 'Atendimento', outcome: 'Sem resposta' });
      }
    }

    // jornada nas filas
    const jr = (customerId: string, queueKey: string, label: string, detail: string, at: string) => R.customers.addJourney({ id: `jr_${customerId}_${queueKey}`, tenantId: 't_aurora', customerId, queueKey, label, detail, at: L(at) });
    jr('cus_carla', 'novos', 'Cliente novo', '', '2026-03-12 18:20');
    jr('cus_carla', 'comp', 'Comprou 2×', 'mai e set', '2026-09-02 19:35');
    jr('cus_carla', 'rec', 'Em recuperação', '19/11 · sem resposta 24h', '2026-11-19 13:00');
    jr('cus_carla', 'recovered', 'Venda recuperada', '20/11 · R$ 349,90', '2026-11-20 14:03');
    jr('cus_diego', 'rec', 'Em recuperação', '18/11 · sem resposta 24h', '2026-11-18 18:00');
    jr('cus_juliana', 'rec', 'Em recuperação', '20/11 · sem resposta 24h', '2026-11-20 09:30');
    jr('cus_rafael', 'novos', 'Cliente novo', '', '2026-11-20 14:00');
    jr('cus_marcos', 'novos', 'Cliente novo', '', '2026-11-20 13:25');
    jr('cus_bruno', 'novos', 'Cliente novo', '', '2026-11-19 04:00');
    jr('cus_fernanda', 'antigos', 'Antigos sem resposta', '03/11 · sem resposta há 30 dias', '2026-11-03 10:00');
    jr('cus_patricia', 'antigos', 'Antigos sem resposta', '05/11 · sem resposta há 30 dias', '2026-11-05 09:00');
    jr('cus_ana', 'antigos', 'Antigos sem resposta', '01/11 · sem resposta há 30 dias', '2026-11-01 09:00');

    seedSyntheticBase();

    // ---------------- Relatório diário da Loja Aurora (rollup) ----------------
    const today = L('2026-11-20 12:00');
    const wd: Record<string, [number, number, number, number]> = { // [mensagens, entraram em recuperação, vendas, receita]
      '2026-11-16': [290, 48, 13, 284000], '2026-11-17': [340, 61, 15, 318000], '2026-11-18': [310, 55, 13, 272000], '2026-11-19': [365, 70, 14, 300000],
      '2026-11-20': [402, 79, 6, 127000], '2026-11-14': [351, 57, 14, 294000], '2026-11-15': [260, 42, 12, 247000],
    };
    const eng7 = [32, 41, 36, 46, 51, 37, 25]; // soma 268
    Object.entries(wd).forEach(([day, [m, rec, s, rev]], i) => R.stats.bump('t_aurora', day, { messages: m, conversations: Math.round((m / 2318) * 2289), recoveryEntered: rec, sales: s, revenueCents: rev, engaged: eng7[i], aiAnswered: Math.round(m * 0.92), firstResponses: Math.round((m / 2318) * 2289), firstResponseMsTotal: Math.round((m / 2318) * 2289) * 8000 }));
    const spread = (fromDaysAgo: number, n: number, tot: { m: number; rec: number; s: number; rev: number; eng: number }) => {
      for (let k = 0; k < n; k++) {
        const day = dayStr(today - (fromDaysAgo + k) * DAY);
        const share = (x: number) => Math.floor(x / n) + (k < x % n ? 1 : 0);
        const conv = Math.round(share(tot.m) * 0.98);
        R.stats.bump('t_aurora', day, { messages: share(tot.m), conversations: conv, recoveryEntered: share(tot.rec), sales: share(tot.s), revenueCents: Math.floor(tot.rev / n) + (k === 0 ? tot.rev % n : 0), engaged: share(tot.eng), aiAnswered: Math.round(share(tot.m) * 0.92), firstResponses: conv, firstResponseMsTotal: conv * 8000 });
      }
    };
    spread(7, 7, { m: 2033, rec: 378, s: 71, rev: 1497600, eng: 240 });
    spread(14, 16, { m: 5523, rec: 946, s: 194, rev: 3855400, eng: 596 });
    spread(30, 30, { m: 9000, rec: 1400, s: 280, rev: 5492400, eng: 900 });

    // ---------------- Métricas da plataforma (snapshot mensal) ----------------
    R.stats.savePlatformMetrics('2026-11', {
      mrrCents: 4862000, mrrDelta: '+8,4% no mês', activeStores: 214, newStores: 17, churned: 3, leads: 186430, capacityPct: '71% da capacidade vendida',
      chipsConnected: 231, chipsTotal: 238, recoveredCents: 192000000, recoveredSales: 9104, storesNearCap: 12, storesByPlan: { start: 92, cresc: 88, escala: 30 },
      ai: { messages: '1,24 mi', cost: 'R$ 6.180', margin: '87%', handoff: '6,1%' },
      chipsMsgsPerMin: '1.240', chipsUptime: '99,4%',
      servers: [{ name: 'srv-wa-01', instances: 61, cpu: 58 }, { name: 'srv-wa-02', instances: 60, cpu: 64 }, { name: 'srv-wa-03', instances: 59, cpu: 87 }, { name: 'srv-wa-04', instances: 58, cpu: 41 }],
      billing: { billed: 'R$ 51.240', overage: 'R$ 2.620', received: 'R$ 49.311', dueSoon: 'R$ 694', delinquency: '2,4%' },
    });

    // ---------------- Linha do tempo (auditoria) da Loja Aurora ----------------
    const tl = (id: string, action: string, at: number, actor: string, timeline: string, color: string, whenLabel?: string) => R.audit.insert({ id, tenantId: 't_aurora', userId: null, actor, action, target: 't_aurora', meta: { timeline, color, ...(whenLabel ? { whenLabel } : {}) }, ip: null, createdAt: at });
    tl('aud_seed_1', 'tenant.created', L('2026-09-03 10:00'), 'sistema', 'Conta criada', 'var(--mu)', '03/09/2026');
    tl('aud_seed_2', 'billing.plan.change', L('2026-10-01 09:00'), 'sistema', 'Upgrade Start → Crescimento', 'var(--ac)', '01/10/2026');
    tl('aud_seed_3', 'whatsapp.connected', L('2026-11-16 07:42'), 'sistema', 'Chip reconectado após 12 min', 'var(--or)', '16/11, 07:42 · automático');
    tl('aud_seed_4', 'queue.create', L('2026-11-19 18:20'), 'Larissa Andrade', 'Nova fila criada: Clientes VIP', 'var(--bl)', 'Ontem, 18:20 · Larissa');
    tl('aud_seed_5', 'sale.recovered', L('2026-11-20 11:04'), 'sistema', 'Venda recuperada R$ 349,90', 'var(--ac)', 'Hoje, 11:04');

    // ---------------- Loja em onboarding (QA: ?qa_login=onboarding) ----------------
    // Mesma marca do design ("Loja Aurora"), no passo do chip: QR pendente e planilha escolhida mas ainda não importada.
    {
      const tid = 't_onboarding';
      R.tenants.insert({ id: tid, name: 'Loja Aurora', city: 'Fortaleza, CE', cnpj: null, tenantKey: '0nb04rd1ngd3m0k3y0000a01', status: 'active', createdAt: ago(40 * MIN), lastActivityAt: ago(3 * HOUR), settings: defaultTenantSettings(), onboarding: { step: 'chip', estimatedLeads: 800, planId: 'cresc', completed: false }, adminNote: '' });
      R.subscriptions.upsert({ tenantId: tid, planId: 'cresc', overagePolicy: 'charge_extra', periodStart: ago(40 * MIN), periodEnd: ago(40 * MIN) + 30 * DAY, status: 'active', paymentMethod: 'Pix', cardLast4: null });
      R.users.insert({ id: 'u_onboarding', tenantId: tid, name: 'Larissa Andrade', email: 'onboarding@lojaaurora.com.br', phone: '+5585991042280', role: 'owner', passwordHash: pw.larissa, prefs: { theme: 'escuro', notifications: { venda: true, chip: true, limite: true, resumo: false } }, failedLogins: 0, lockedUntil: null, createdAt: ago(40 * MIN), title: 'Proprietária' });
      const p0 = defaultAIProfile('Loja Aurora');
      p0.businessContext = 'Vendemos calçados esportivos. Entrega em 24h em Fortaleza. Pix, cartão em até 3x. Desconto máximo de 10%.';
      p0.limits = { ...p0.limits, maxDiscountPct: 10, canNegotiateShipping: true, canReserve: true, canOfferCoupon: false, canSendPix: true };
      R.ai.saveProfile(tid, p0, now);
      R.ai.saveProvider({ tenantId: tid, provider: 'env', model: d.config.aiDefault.model, apiKeyEnc: null, keyLast4: null, temperature: 0.4, baseUrl: null, visionProvider: 'gemini_vision', visionKeyEnc: null, visionKeyLast4: null });
      defaultQueues().forEach((q, idx) => R.queues.insert({ ...q, id: `q_onb_${q.key}`, tenantId: tid, position: idx + 1 }));
      R.instances.upsert({ id: 'wa_onb_7f10', tenantId: tid, instanceName: `rf-${tid}`, number: null, server: 'srv-wa-02', status: 'qr_pending', tokenEnc: d.cipher.encrypt(`evo-token-${tid}`), statusSince: now, msgsToday: 0, qr: null, uptimePermille: 1000, lastSyncAt: now });
      R.products.saveDraft(tid, 'estoque-aurora.csv', catalogCsv(), ago(10 * MIN));
    }
  });
  return { tenantId: 't_aurora', ownerEmail: 'larissa@lojaaurora.com.br', adminEmail: 'admin@recuperafone.com' };
}
