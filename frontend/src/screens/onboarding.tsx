import React, { useEffect, useRef, useState } from 'react';
import { get, post, put, api } from '../lib/api';
import { useSession, useEventReload } from '../lib/session';
import { useAsync } from '../lib/hooks';
import { navigate } from '../lib/router';
import { formatPhone } from '../lib/format';
import { OnbPlanoView } from '../views/OnbPlano';
import { OnbChipView } from '../views/OnbChip';
import { OnbIAView } from '../views/OnbIA';
import { OnbEstoqueView } from '../views/OnbEstoque';
import { OnbProntoView } from '../views/OnbPronto';
import { WebOnboardingView } from '../views/WebOnboarding';

const STEPS = ['plano', 'chip', 'ia', 'estoque', 'pronto'];
const fmtInt = (n: number) => String(n).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
const TONES: [string, string][] = [['amigavel', 'Amigável'], ['formal', 'Formal'], ['direto', 'Direto']];
const EXPECTED: [string, string, boolean][] = [['nome / produto', 'Produto', true], ['sku / código', 'SKU', true], ['preço / valor', 'Preço', true], ['estoque / qtd', 'Quantidade', true], ['cor, tamanho', 'Variação (opcional)', false]];

/** Estado compartilhado do onboarding (mobile e web): plano → chip → IA → estoque → pronto. */
function useOnb(step: string) {
  const { me, toast, reloadMe } = useSession();
  const onb = useAsync(() => get('/onboarding'), []);
  const [leads, setLeads] = useState(800); const [picked, setPicked] = useState<string | null>(null);
  const [qr, setQr] = useState<string | null>(null); const [qrErr, setQrErr] = useState(''); const [chip, setChip] = useState<any>(me?.tenant?.chip ?? { status: 'disconnected' });
  const [name, setName] = useState('Rê'); const [tone, setTone] = useState('amigavel'); const [context, setContext] = useState(''); const [discount, setDiscount] = useState('10%');
  const [perms, setPerms] = useState<any>({ frete: true, reserva: true, cupom: false, pix: true });
  const [preview, setPreview] = useState('');
  const [mode, setMode] = useState('csv'); const [auto, setAuto] = useState(true); const [csv, setCsv] = useState<{ name: string; text: string; dry: any } | null>(null);
  const [busy, setBusy] = useState(false); const [started, setStarted] = useState(false);
  const fileRef = useRef<HTMLInputElement | null>(null);
  const profile = useAsync(() => get('/ai/profile'), []);
  // rascunho de planilha já escolhida (retomada do onboarding)
  useEffect(() => { if (step !== 'estoque') return; get('/inventory/import/draft').then((r) => { if (r.draft) setCsv((c) => c ?? { name: r.draft.fileName, text: '', dry: r.draft }); }).catch(() => {}); }, [step]);
  const convs = useAsync(() => get('/conversations?limit=1'), []);
  useEffect(() => { if (onb.data?.estimatedLeads) setLeads(onb.data.estimatedLeads); }, [onb.data]);
  useEffect(() => { const p = profile.data; if (p) { setName(p.assistantName); setTone(p.tone); setContext(p.businessContext ?? ''); setDiscount(`${p.limits.maxDiscountPct}%`); setPerms({ frete: p.limits.canNegotiateShipping, reserva: p.limits.canReserve, cupom: p.limits.canOfferCoupon, pix: p.limits.canSendPix }); } }, [profile.data]);
  // chip: cria instância e mostra o QR real da Evolution API (só se ainda não conectado)
  const checkChip = async () => { try { const s = await get('/whatsapp/status'); setChip(s); if (s.status === 'connected') { void reloadMe(); } return s; } catch { return null; } };
  useEffect(() => {
    if (step !== 'chip') return;
    let t: any;
    (async () => {
      const s = await checkChip();
      if (s?.status === 'connected') return;
      try { const created = await post('/whatsapp/instance'); setChip(created); const r = await get('/whatsapp/qr'); setQr(r.qr); setChip((c: any) => ({ ...c, qrExpiresIn: r.qrExpiresIn ?? c.qrExpiresIn, canSimulate: r.canSimulate ?? c.canSimulate })); } catch (x: any) { setQrErr(x.message); }
      t = setInterval(async () => { const s = await checkChip(); if (s?.status === 'qr_pending' && s.qrExpiresIn != null && s.qrExpiresIn <= 3) { try { const r = await get('/whatsapp/qr'); setQr(r.qr); } catch { /* tenta no próximo ciclo */ } } }, 3000);
    })();
    return () => clearInterval(t);
  }, [step]);
  useEventReload((e: any) => e.type === 'InstanceStatusChanged', () => { void checkChip(); });
  // prévia real da IA (sandbox com rascunho de tom/nome)
  useEffect(() => {
    if (step !== 'ia') return;
    const t = setTimeout(() => { post('/ai/preview', { assistantName: name || 'Rê', tone }).then((r) => setPreview(r.text)).catch(() => {}); }, 300);
    return () => clearTimeout(t);
  }, [step, tone, name]);
  const plans = (onb.data?.plans ?? []).filter((p: any) => p.leadCap);
  const rec = plans.find((p: any) => leads <= p.leadCap) ?? plans[plans.length - 1];
  const cur = picked ?? rec?.id ?? 'cresc';
  const sel = plans.find((p: any) => p.id === cur);
  const go = (s: string) => navigate(`/onboarding/${s}`);
  const savePlan = async () => { setBusy(true); try { await put('/onboarding', { planId: cur, estimatedLeads: leads, step: 'chip' }); await reloadMe(); go('chip'); } catch (x: any) { toast(x.message, true); } finally { setBusy(false); } };
  const saveIA = async () => {
    setBusy(true);
    try {
      const pct = Number(String(discount).replace(/[^\d,.]/g, '').replace(',', '.'));
      await put('/ai/profile', { assistantName: name || 'Rê', tone, businessContext: context, limits: { canNegotiateShipping: !!perms.frete, canReserve: !!perms.reserva, canOfferCoupon: !!perms.cupom, canSendPix: !!perms.pix, ...(Number.isFinite(pct) ? { maxDiscountPct: pct } : {}) } });
      await put('/onboarding', { step: 'estoque' }); go('estoque');
    } catch (x: any) { toast(x.message, true); } finally { setBusy(false); }
  };
  const onFile = async (e: any) => {
    const f = e.target.files?.[0]; e.target.value = ''; if (!f) return;
    // a planilha fica salva como rascunho até a loja confirmar a importação
    try { const text = await f.text(); const r = await api(`/inventory/import/draft?name=${encodeURIComponent(f.name)}`, { method: 'PUT', rawBody: text, headers: { 'content-type': 'text/csv' } }); setCsv({ name: r.draft.fileName ?? f.name, text, dry: r.draft }); }
    catch (x: any) { toast(x.message, true); }
  };
  const saveStock = async () => {
    setBusy(true);
    try {
      if (mode === 'csv' && csv) { const r = await post('/inventory/import/draft/commit'); toast(`${fmtInt(r.models ?? r.created + r.updated)} produtos importados`); }
      await put('/onboarding', { step: 'pronto' }); await reloadMe(); go('pronto');
    } catch (x: any) { toast(x.message, true); } finally { setBusy(false); }
  };
  const finish = async () => { try { await put('/onboarding', { completed: true }); await reloadMe(); } catch { /* ok */ } navigate('/painel'); };
  const startRecovery = async () => { setStarted(true); try { await put('/onboarding', { completed: true }); await reloadMe(); } catch { /* ok */ } navigate('/conversas'); };
  const counts = convs.data?.counts ?? {};
  const pending = counts.silent30d ?? 0;
  const mapping = csv ? (csv.dry.columns ?? []).map((c: any) => [c.header, c.review ? `${c.label} · revisar` : `${c.label} ✓`, !c.review]) : EXPECTED.map(([c, l, ok]) => [c, l, ok]);
  const t = me?.tenant;
  return {
    me, toast, onb, leads, setLeads, setPicked, plans, rec, cur, sel, chip, qr, qrErr, checkChip, name, setName, tone, setTone, context, setContext, discount, setDiscount, perms, setPerms, preview,
    mode, setMode, auto, setAuto, csv, fileRef, onFile, busy, savePlan, saveIA, saveStock, finish, startRecovery, started, pending, mapping, go,
    fileEl: <input ref={fileRef} type="file" accept=".csv,text/csv" onChange={onFile} style={{ display: 'none' }} aria-hidden="true" tabIndex={-1} />,
    lines: {
      l1: t?.plan ? `Plano ${t.plan.name} · ${fmtInt(t.plan.cap)} leads` : 'Plano escolhido',
      l2: chip.status === 'connected' ? `Chip ${chip.number ? formatPhone(chip.number) : ''} conectado` : 'Chip ainda não conectado',
      l3: `IA “${profile.data?.assistantName ?? name}” com tom ${(TONES.find((x) => x[0] === (profile.data?.tone ?? tone))?.[1] ?? '').toLowerCase()}`,
    },
  };
}

function useProducts() { return useAsync(() => get('/products?limit=1'), []); }
function useQueues() { return useAsync(() => get('/queues'), []); }

export function OnboardingMobileScreen({ params }: { params: { step: string } }) {
  const { theme } = useSession();
  const step = STEPS.includes(params.step) ? params.step : 'plano';
  const x = useOnb(step);
  const prods = useProducts(); const qs = useQueues();
  const connected = x.chip.status === 'connected';
  if (step === 'plano') return OnbPlanoView({
    tema: theme, leads: x.leads, leadsTxt: x.leads >= 4000 ? '4.000+' : fmtInt(x.leads), onRange: (e: any) => { x.setLeads(Number(e.target.value)); x.setPicked(null); }, selName: x.sel?.name ?? '',
    plans: x.plans.map((p: any) => { const on = p.id === x.cur; return { name: p.name, leads: `até ${fmtInt(p.leadCap)} leads`, price: `R$ ${fmtInt(p.priceCents / 100)}`, rec: p.id === x.rec?.id, on: on ? 'true' : 'false', ring: on ? '2px solid var(--ac)' : 'none', pick: () => x.setPicked(p.id) }; }),
    next: x.savePlan, busy: x.busy,
  });
  if (step === 'chip') return OnbChipView({ tema: theme, waiting: !connected, connected, qrImg: x.qr, qrErr: x.qrErr, simulate: () => (x.chip.canSimulate ? post('/whatsapp/simulate-scan').then(() => x.checkChip()) : x.checkChip()).then((s: any) => { if (s?.status !== 'connected') x.toast('Ainda não detectamos a leitura. Tente de novo em alguns segundos.'); }).catch((e: any) => x.toast(e.message, true)),
    simulateLabel: x.chip.canSimulate ? 'Simular leitura do QR code' : 'Já li o QR code',
    waitLabel: x.chip.qrExpiresIn != null ? `Aguardando leitura · novo código em 0:${String(x.chip.qrExpiresIn).padStart(2, '0')}` : 'Aguardando leitura do QR code', number: x.chip.number ? formatPhone(x.chip.number) : '', next: () => { void put('/onboarding', { step: 'ia' }); x.go('ia'); } });
  if (step === 'ia') return OnbIAView({
    tema: theme, name: x.name, setName: x.setName, context: x.context, setContext: x.setContext, preview: x.preview, next: x.saveIA, busy: x.busy,
    tons: TONES.map(([k, label]) => { const on = x.tone === k; return { label, on: on ? 'true' : 'false', bg: on ? 'var(--ac)' : 'var(--glass2)', fg: on ? 'var(--onac)' : 'var(--tx)', pick: () => x.setTone(k) }; }),
    perms: [['frete', 'Negociar frete'], ['reserva', 'Reservar produto'], ['cupom', 'Oferecer cupom'], ['pix', 'Enviar chave pix']].map(([k, label]) => { const on = !!x.perms[k]; return { label, on: on ? 'true' : 'false', bg: on ? 'var(--acs)' : 'transparent', fg: on ? 'var(--act)' : 'var(--mu)', toggle: () => x.setPerms({ ...x.perms, [k]: !on }) }; }),
  });
  if (step === 'estoque') return <>{OnbEstoqueView({
    tema: theme, isCsv: x.mode === 'csv', isManual: x.mode === 'manual', isSkip: x.mode === 'skip',
    cta: x.mode === 'csv' ? (x.csv ? `Importar ${fmtInt(x.csv.dry.models ?? x.csv.dry.total)} produtos` : 'Continuar sem planilha') : x.mode === 'manual' ? 'Continuar' : 'Pular por agora',
    modes: [['csv', 'Planilha'], ['manual', 'Manual'], ['skip', 'Depois']].map(([k, label]) => { const on = x.mode === k; return { label, on: on ? 'true' : 'false', bg: on ? 'var(--ac)' : 'var(--glass2)', fg: on ? 'var(--onac)' : 'var(--tx)', pick: () => x.setMode(k) }; }),
    autoAria: x.auto ? 'true' : 'false', autoBg: x.auto ? 'var(--ac)' : 'var(--line)', autoKnob: x.auto ? '21px' : '3px', toggleAuto: () => x.setAuto(!x.auto),
    fileName: x.csv?.name ?? 'Nenhuma planilha escolhida', fileInfo: x.csv ? `${x.csv.dry.summary}${x.csv.dry.errors?.length ? ` · ${x.csv.dry.errors.length} linhas com erro` : ''}` : 'CSV com nome, SKU, preço e quantidade', hasFile: !!x.csv,
    pickFile: () => x.fileRef.current?.click(), mapping: x.mapping, next: x.saveStock, busy: x.busy,
  })}{x.fileEl}</>;
  return OnbProntoView({
    tema: theme, firstName: (x.me?.user?.name ?? '').split(' ')[0], assistant: x.name, ...x.lines, l4: `${prods.data?.summary?.totalLabel ?? 0} produtos no estoque`, l5: `${(qs.data?.items ?? []).filter((q: any) => q.isDefault).length} filas padrão criadas`,
    pending: x.pending, startedAria: x.started ? 'true' : 'false', btnTxt: x.started ? `Recuperação iniciada · ${x.pending} na fila` : 'Começar recuperação', btnBg: x.started ? 'var(--glass2)' : 'var(--ac)', btnFg: x.started ? 'var(--act)' : 'var(--onac)',
    start: x.startRecovery, finish: x.finish,
  });
}

const META: Record<number, [string, string, string]> = {
  2: ['ETAPA 2 DE 5', 'Escolha seu plano por leads', 'Lead é cada número novo que conversa com a loja no mês. Troque de plano quando quiser.'],
  3: ['ETAPA 3 DE 5', 'Conecte o chip da loja', 'Use o número que seus clientes já conhecem. Ele continua funcionando no seu celular.'],
  4: ['ETAPA 4 DE 5', 'Ensine a IA sobre sua loja', 'Quanto mais contexto, melhores as respostas. Você pode ajustar depois em Configuração.'],
  5: ['ETAPA 5 DE 5', 'Traga seu estoque', 'A IA só oferece o que tem e dá baixa sozinha quando vende.'],
  6: ['TUDO PRONTO', 'A Rê já está atendendo no seu WhatsApp', 'Veja o que configuramos e comece a primeira recuperação.'],
};

export function WebOnboardingScreen({ params }: { params: { step: string } }) {
  const { theme } = useSession();
  const step = STEPS.includes(params.step) ? params.step : 'plano';
  const s = STEPS.indexOf(step) + 2;
  const x = useOnb(step);
  const prods = useProducts(); const qs = useQueues();
  const connected = x.chip.status === 'connected';
  const meta = META[s];
  const names: [number, string, string][] = [[2, 'Plano', 'Leads por mês'], [3, 'Chip', 'Conexão por QR code'], [4, 'Inteligência', 'Tom e contexto'], [5, 'Estoque', 'Planilha ou manual'], [6, 'Pronto', 'Primeira recuperação']];
  const steps = [{ t: 'Conta', d: 'Criada', mark: '✓', bg: 'transparent', dotBg: 'var(--ac)', dotFg: 'var(--onac)', cur: 'false', go: () => {} }].concat(names.map(([n, t, d]) => {
    const done = n < s, here = n === s;
    return { t, d, mark: done ? '✓' : n === 6 ? '★' : String(n), cur: here ? 'step' : 'false', bg: here ? 'var(--glass2)' : 'transparent', dotBg: done || here ? 'var(--ac)' : 'var(--line)', dotFg: done || here ? 'var(--onac)' : 'var(--tx)', go: () => x.go(STEPS[n - 2]) };
  }));
  const next = () => {
    if (s === 2) return x.savePlan();
    if (s === 3) { void put('/onboarding', { step: 'ia' }); return x.go('ia'); }
    if (s === 4) return x.saveIA();
    if (s === 5) return x.saveStock();
  };
  return <>{WebOnboardingView({
    tema: theme, kicker: meta[0], title: s === 6 ? `A ${x.name} já está atendendo no seu WhatsApp` : meta[1], sub: meta[2],
    is2: s === 2, is3: s === 3, is4: s === 4, is5: s === 5, is6: s === 6, canBack: s > 2, atStart: s === 2, notLast: s < 6,
    nextLabel: s === 3 && !connected ? 'Pular por agora' : s === 5 ? 'Importar e concluir' : 'Continuar', next, back: () => x.go(STEPS[Math.max(0, s - 3)]),
    steps, planName: x.sel ? `${x.sel.name} · até ${fmtInt(x.sel.leadCap)} leads/mês` : '',
    plans: x.plans.map((p: any) => { const on = p.id === x.cur; return { name: p.name, price: `R$ ${fmtInt(p.priceCents / 100)}`, leads: `até ${fmtInt(p.leadCap)} leads/mês`, desc: p.description, tag: p.id === x.rec?.id ? 'Recomendado' : false, on: on ? 'true' : 'false', border: on ? 'var(--ac)' : 'var(--gb)', pick: () => x.setPicked(p.id) }; }),
    qrImg: x.qr, qrErr: x.qrErr, waiting: !connected, connected, number: x.chip.number ? formatPhone(x.chip.number) : '', simulate: () => x.checkChip(),
    name: x.name, setName: x.setName, discount: x.discount, setDiscount: x.setDiscount, context: x.context, setContext: x.setContext, preview: x.preview,
    tons: TONES.map(([k, label]) => { const on = x.tone === k; return { label, on: on ? 'true' : 'false', bg: on ? 'var(--ac)' : 'var(--glass2)', fg: on ? 'var(--onac)' : 'var(--tx)', pick: () => x.setTone(k) }; }),
    fileName: x.csv?.name ?? 'Nenhuma planilha escolhida', fileInfo: x.csv ? `${x.csv.dry.summary}${x.csv.dry.errors?.length ? ` · ${x.csv.dry.errors.length} linhas com erro` : ''}` : 'CSV com nome, SKU, preço e quantidade', hasFile: !!x.csv, pickFile: () => x.fileRef.current?.click(),
    mapping: x.mapping, auto: x.auto, setAuto: x.setAuto,
    ...x.lines, l3: `IA “${x.name}” configurada`, l4: `${prods.data?.summary?.totalLabel ?? 0} produtos no estoque`, l5: `${(qs.data?.items ?? []).filter((q: any) => q.isDefault).length} filas padrão: ${(qs.data?.items ?? []).filter((q: any) => q.isDefault).map((q: any) => q.name).join(', ')}`,
    pending: x.pending, startRecovery: x.startRecovery, finish: x.finish,
  })}{x.fileEl}</>;
}
