import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Select } from './ui/Select';

/**
 * Flow builder de filas e regras: blocos arrastáveis ligados por setas (estilo mapa mental).
 *   Início → condições → fila → esperas e ações em sequência.
 * Tudo é editado dentro dos próprios blocos. O servidor valida e transforma o desenho nas filas que o motor executa.
 */
type NodeType = 'start' | 'condition' | 'queue' | 'wait' | 'action';
type FNode = { id: string; type: NodeType; x: number; y: number; data: Record<string, any> };
type FEdge = { id: string; from: string; to: string };
export type FlowGraph = { nodes: FNode[]; edges: FEdge[] };

const WIDTH: Record<NodeType, number> = { start: 210, condition: 250, queue: 260, wait: 200, action: 260 };
const PORT_Y = 27;
const NEXT: Record<NodeType, NodeType[]> = { start: ['condition', 'queue'], condition: ['condition', 'queue'], queue: ['wait', 'action'], wait: ['wait', 'action'], action: ['wait', 'action'] };
const TYPE_LABEL: Record<NodeType, string> = { start: 'Início', condition: 'Condição', queue: 'Fila', wait: 'Espera', action: 'Ação' };
const VALUE_HINT: Record<string, string> = { total_spent: 'R$ 500', orders: '2', first_seen: '7 dias', last_customer_reply: '2 horas', product_mentioned: 'em estoque', tag: 'vip', recovery_status: 'in_recovery', intent: 'comprar_celular' };
const UNITS: [string, string][] = [['min', 'minutos'], ['h', 'horas'], ['d', 'dias']];
const COLOR_NAME: Record<string, string> = { 'var(--act)': 'Verde', 'var(--bl)': 'Azul', 'var(--or)': 'Laranja', 'var(--rd)': 'Vermelho', 'var(--mu)': 'Cinza' };
const uid = () => `n${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
const snap = (v: number) => Math.round(v / 10) * 10;
const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));
const typing = (el: any) => !!el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.tagName === 'SELECT' || el.isContentEditable || !!el.closest?.('[role="combobox"],[role="listbox"]'));

const Icon: Record<NodeType, any> = {
  start: <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d="M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.6A8 8 0 1 1 21 12z" /></svg>,
  condition: <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d="M12 3l9 9-9 9-9-9z" /></svg>,
  queue: <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d="M4 6h16M4 12h16M4 18h10" /></svg>,
  wait: <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></svg>,
  action: <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d="M13 2L4 14h7l-1 8 9-12h-7z" /></svg>,
};

export interface FlowBuilderProps {
  initial: FlowGraph;
  catalog: { fields: Record<string, string>; ops: Record<string, string>; opsByField: Record<string, string[]>; valuesByField?: Record<string, [string, string][]>; audioCategories?: [string, string][]; library?: { id: string; name: string; kind: string }[]; actions: Record<string, string>; colors: string[]; presets: { label: string; field: string; op: string; value: string }[] };
  issues: { nodeId: string | null; message: string }[];
  queues: { nodeId: string; position: number; openConversations: number; enteredThisMonth: number }[];
  readOnly?: boolean;
  compact?: boolean;
  onSave: (g: FlowGraph) => Promise<any>;
  loadTemplate: () => Promise<FlowGraph>;
  toast: (msg: string, err?: boolean) => void;
  /** assistente: a pessoa descreve o fluxo e recebe o desenho pronto (nada é salvo até clicar em Salvar) */
  askAi?: (messages: { role: 'user' | 'assistant'; text: string }[], graph: FlowGraph) => Promise<{ reply: string; graph: FlowGraph | null; issues: { nodeId: string | null; message: string }[]; queues: { name: string }[] }>;
  aiExamples?: string[];
}

type ChatMsg = { role: 'user' | 'assistant'; text: string; applied?: number; error?: boolean };

export function FlowBuilder(p: FlowBuilderProps) {
  const [nodes, setNodes] = useState<FNode[]>(p.initial.nodes);
  const [edges, setEdges] = useState<FEdge[]>(p.initial.edges);
  const [view, setView] = useState({ x: 40, y: 40, k: 0.85 });
  const [sel, setSel] = useState<{ kind: 'node' | 'edge'; id: string } | null>(null);
  const [link, setLink] = useState<{ from: string; x: number; y: number } | null>(null);
  const [issues, setIssues] = useState(p.issues ?? []);
  const [dirty, setDirty] = useState(false);
  const [saving, setSaving] = useState(false);
  const [palette, setPalette] = useState(!p.compact);
  const [ai, setAi] = useState(false);
  const [chat, setChat] = useState<ChatMsg[]>([]);
  const [askText, setAskText] = useState('');
  const [asking, setAsking] = useState(false);
  const chatEnd = useRef<any>(null);
  const canvas = useRef<any>(null);
  const drag = useRef<any>(null);
  const hist = useRef<FlowGraph[]>([]);
  const st = useRef({ nodes, edges, view, link });
  st.current = { nodes, edges, view, link };
  const ro = !!p.readOnly;

  const byId = useMemo(() => new Map(nodes.map((n) => [n.id, n])), [nodes]);
  const issueOf = useMemo(() => { const m = new Map<string, string[]>(); for (const i of issues) if (i.nodeId) m.set(i.nodeId, [...(m.get(i.nodeId) ?? []), i.message]); return m; }, [issues]);
  const general = issues.filter((i) => !i.nodeId || !byId.has(i.nodeId));
  const priority = useMemo(() => new Map([...nodes].filter((n) => n.type === 'queue').sort((a, b) => a.y - b.y || a.x - b.x).map((n, i) => [n.id, i + 1])), [nodes]);
  const stats = useMemo(() => new Map(p.queues.map((q) => [q.nodeId, q])), [p.queues]);

  const remember = () => { hist.current.push({ nodes: st.current.nodes, edges: st.current.edges }); if (hist.current.length > 50) hist.current.shift(); setDirty(true); };
  const undo = () => { const prev = hist.current.pop(); if (prev) { setNodes(prev.nodes); setEdges(prev.edges); setSel(null); setDirty(true); } };
  const toWorld = (cx: number, cy: number) => { const r = canvas.current.getBoundingClientRect(); const v = st.current.view; return { x: (cx - r.left - v.x) / v.k, y: (cy - r.top - v.y) / v.k }; };

  const fit = (list = st.current.nodes) => {
    const el = canvas.current; if (!el || !list.length) return;
    const r = el.getBoundingClientRect();
    // só o início: fica à esquerda, deixando espaço para o aviso e para os blocos novos
    if (list.length === 1) { setView({ k: 1, x: 48 - list[0].x, y: r.height / 2 - 60 - list[0].y }); return; }
    const minX = Math.min(...list.map((n) => n.x)), minY = Math.min(...list.map((n) => n.y));
    const maxX = Math.max(...list.map((n) => n.x + WIDTH[n.type])), maxY = Math.max(...list.map((n) => n.y + 150));
    // legível primeiro: não afasta além de 65%; se não couber, mostra o começo do fluxo (o resto é só arrastar o fundo)
    const k = clamp(Math.min((r.width - 80) / (maxX - minX || 1), (r.height - 80) / (maxY - minY || 1)), 0.65, 1.1);
    const fitsW = (maxX - minX) * k <= r.width - 80, fitsH = (maxY - minY) * k <= r.height - 80;
    setView({ k, x: fitsW ? (r.width - (maxX - minX) * k) / 2 - minX * k : 40 - minX * k, y: fitsH ? (r.height - (maxY - minY) * k) / 2 - minY * k : 40 - minY * k });
  };
  useEffect(() => { const t = setTimeout(() => fit(), 30); return () => clearTimeout(t); }, []);

  // arrastar bloco, arrastar o fundo e puxar seta: acompanha o ponteiro na janela toda
  useEffect(() => {
    const move = (e: any) => {
      const d = drag.current;
      if (st.current.link) { const w = toWorld(e.clientX, e.clientY); setLink((l) => (l ? { ...l, x: w.x, y: w.y } : l)); return; }
      if (!d) return;
      if (d.mode === 'pan') { setView((v) => ({ ...v, x: d.ox + e.clientX - d.sx, y: d.oy + e.clientY - d.sy })); return; }
      const k = st.current.view.k;
      const dx = (e.clientX - d.sx) / k, dy = (e.clientY - d.sy) / k;
      if (!d.moved && Math.abs(dx) + Math.abs(dy) < 3) return;
      if (!d.moved) { d.moved = true; remember(); }
      setNodes((ns) => ns.map((n) => (n.id === d.id ? { ...n, x: snap(d.ox + dx), y: snap(d.oy + dy) } : n)));
    };
    const up = (e: any) => {
      const l = st.current.link;
      if (l) {
        const target = (document.elementFromPoint(e.clientX, e.clientY) as any)?.closest?.('[data-node]')?.getAttribute('data-node');
        if (target) connect(l.from, target);
        setLink(null);
      }
      drag.current = null;
    };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
    return () => { window.removeEventListener('pointermove', move); window.removeEventListener('pointerup', up); };
  }, []);

  // zoom na roda do mouse, em volta do ponteiro (listener nativo: precisa impedir a rolagem da página)
  useEffect(() => {
    const el = canvas.current; if (!el) return;
    const wheel = (e: any) => {
      e.preventDefault();
      const r = el.getBoundingClientRect();
      setView((v) => { const k = clamp(v.k * (e.deltaY < 0 ? 1.1 : 1 / 1.1), 0.35, 1.7); const px = e.clientX - r.left, py = e.clientY - r.top; return { k, x: px - ((px - v.x) * k) / v.k, y: py - ((py - v.y) * k) / v.k }; });
    };
    el.addEventListener('wheel', wheel, { passive: false });
    return () => el.removeEventListener('wheel', wheel);
  }, []);

  useEffect(() => {
    const key = (e: any) => {
      if (typing(document.activeElement)) return;
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') { e.preventDefault(); if (!ro) undo(); return; }
      if (e.key === 'Escape') { setSel(null); setLink(null); return; }
      if ((e.key === 'Delete' || e.key === 'Backspace') && sel && !ro) { e.preventDefault(); sel.kind === 'node' ? removeNode(sel.id) : removeEdge(sel.id); }
    };
    window.addEventListener('keydown', key);
    return () => window.removeEventListener('keydown', key);
  }, [sel, ro]);

  useEffect(() => {
    const warn = (e: any) => { if (dirty) { e.preventDefault(); e.returnValue = ''; } };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [dirty]);

  function connect(from: string, to: string) {
    const a = st.current.nodes.find((n) => n.id === from), b = st.current.nodes.find((n) => n.id === to);
    if (!a || !b || a.id === b.id) return;
    if (!NEXT[a.type].includes(b.type)) { p.toast(`${TYPE_LABEL[a.type]} não liga em ${TYPE_LABEL[b.type].toLowerCase()}. ${a.type === 'queue' || a.type === 'wait' || a.type === 'action' ? 'Depois da fila vêm esperas e ações.' : 'Do início e das condições, a seta vai para outra condição ou para uma fila.'}`, true); return; }
    let list = st.current.edges.filter((e) => !(e.from === a.id && e.to === b.id));
    // etapas seguem em linha: puxar outra seta substitui a anterior
    if (a.type !== 'start' && a.type !== 'condition') list = list.filter((e) => e.from !== a.id);
    if (b.type === 'wait' || b.type === 'action') list = list.filter((e) => e.to !== b.id);
    remember();
    setEdges([...list, { id: `e${uid()}`, from: a.id, to: b.id }]);
  }
  function addNode(type: NodeType, data: Record<string, any>, at?: { x: number; y: number }) {
    if (ro) return;
    const r = canvas.current.getBoundingClientRect();
    const c = at ?? toWorld(r.left + r.width / 2 - 120 + Math.random() * 60, r.top + r.height / 2 - 60 + Math.random() * 60);
    const n: FNode = { id: uid(), type, x: snap(c.x), y: snap(c.y), data };
    remember();
    setNodes((ns) => [...ns, n]);
    setSel({ kind: 'node', id: n.id });
  }
  function removeNode(id: string) {
    const n = st.current.nodes.find((x) => x.id === id);
    if (!n || n.type === 'start') return;
    remember();
    setNodes((ns) => ns.filter((x) => x.id !== id));
    setEdges((es) => es.filter((e) => e.from !== id && e.to !== id));
    setSel(null);
  }
  function removeEdge(id: string) { remember(); setEdges((es) => es.filter((e) => e.id !== id)); setSel(null); }
  const patch = (id: string, data: Record<string, any>) => { setNodes((ns) => ns.map((n) => (n.id === id ? { ...n, data: { ...n.data, ...data } } : n))); setDirty(true); };

  const save = async () => {
    setSaving(true);
    try {
      const r = await p.onSave({ nodes: st.current.nodes, edges: st.current.edges });
      setIssues([]); setDirty(false);
      const removed = r?.saved?.removed?.length ? ` · ${r.saved.removed.length} fila(s) antiga(s) removida(s)` : '';
      p.toast(`Fluxo salvo · ${r?.saved?.queues ?? 0} fila(s) valendo${removed}`);
    } catch (e: any) {
      if (e?.details?.issues) setIssues(e.details.issues);
      p.toast(e?.message ?? 'Não foi possível salvar', true);
    } finally { setSaving(false); }
  };
  const template = async () => {
    if (nodes.length > 1 && !confirm('Trocar o desenho atual pelo modelo pronto? (dá para desfazer com Ctrl+Z)')) return;
    const g = await p.loadTemplate();
    remember(); setNodes(g.nodes); setEdges(g.edges); setIssues([]); setSel(null);
    setTimeout(() => fit(g.nodes), 30);
  };

  const ask = async (text: string) => {
    const t = text.trim();
    if (!t || asking || !p.askAi) return;
    const msgs: ChatMsg[] = [...chat, { role: 'user', text: t }];
    setChat(msgs); setAskText(''); setAsking(true);
    try {
      const r = await p.askAi(msgs.filter((m) => !m.error).slice(-12).map((m) => ({ role: m.role, text: m.text })), { nodes: st.current.nodes, edges: st.current.edges });
      let applied = 0;
      if (r.graph) {
        // o desenho novo entra no quadro como uma edição comum: dá para desfazer e nada vale até salvar
        remember(); setNodes(r.graph.nodes); setEdges(r.graph.edges); setIssues(r.issues ?? []); setSel(null);
        applied = r.queues?.length ?? 0;
        setTimeout(() => fit(r.graph!.nodes), 30);
      }
      setChat([...msgs, { role: 'assistant', text: r.reply, applied }]);
    } catch (e: any) { setChat([...msgs, { role: 'assistant', text: e?.message ?? 'O assistente não respondeu agora.', error: true }]); }
    finally { setAsking(false); }
  };
  useEffect(() => { chatEnd.current?.scrollIntoView?.({ block: 'end' }); }, [chat.length, asking]);

  const zoom = (f: number) => { const r = canvas.current.getBoundingClientRect(); setView((v) => { const k = clamp(v.k * f, 0.35, 1.7); const px = r.width / 2, py = r.height / 2; return { k, x: px - ((px - v.x) * k) / v.k, y: py - ((py - v.y) * k) / v.k }; }); };
  const onCanvasDown = (e: any) => {
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    if (e.target.closest?.('.fb-node,.fb-edge-del')) return;
    setSel(null);
    drag.current = { mode: 'pan', sx: e.clientX, sy: e.clientY, ox: view.x, oy: view.y };
  };
  const onDrop = (e: any) => {
    e.preventDefault();
    const raw = e.dataTransfer.getData('application/x-rf-node'); if (!raw) return;
    const spec = JSON.parse(raw); const w = toWorld(e.clientX, e.clientY);
    addNode(spec.type, spec.data, { x: w.x - WIDTH[spec.type as NodeType] / 2, y: w.y - PORT_Y });
  };

  const port = (n: FNode, side: 'in' | 'out') => ({ x: n.x + (side === 'out' ? WIDTH[n.type] : 0), y: n.y + PORT_Y });
  const curve = (x1: number, y1: number, x2: number, y2: number) => { const dx = Math.max(50, Math.abs(x2 - x1) / 2); return `M${x1},${y1} C${x1 + dx},${y1} ${x2 - dx},${y2} ${x2},${y2}`; };
  const edgeColor = (from: FNode) => (from.type === 'start' || from.type === 'condition' ? 'var(--bl)' : 'var(--act)');

  const pal: { group: string; items: { type: NodeType; label: string; data: Record<string, any>; hint?: string }[] }[] = [
    { group: 'Condições', items: [...p.catalog.presets.map((c) => ({ type: 'condition' as NodeType, label: c.label, data: { field: c.field, op: c.op, value: c.value } })), { type: 'condition', label: 'Condição em branco', data: { field: 'total_spent', op: 'gt', value: 'R$ 500' } }] },
    { group: 'Fila', items: [{ type: 'queue', label: 'Nova fila', data: { name: 'Nova fila', color: 'var(--bl)', marksRecovery: false, active: true } }, { type: 'queue', label: 'Fila de recuperação', data: { name: 'Recuperação', color: 'var(--or)', marksRecovery: true, active: true } }] },
    { group: 'Etapas', items: [
      { type: 'wait', label: 'Esperar 24 horas', data: { amount: 24, unit: 'h' } },
      { type: 'action', label: 'Follow-up da IA', data: { action: 'ai_followup', label: 'Follow-up', detail: '' } },
      { type: 'action', label: 'Oferecer cupom', data: { action: 'offer_coupon', label: 'Cupom', detail: '' } },
      { type: 'action', label: 'Passar para atendente', data: { action: 'assign_agent', label: 'Atendente assume', detail: '' } },
      { type: 'action', label: 'Reativação', data: { action: 'reactivation', label: 'Reativação', detail: '' } },
      { type: 'action', label: 'Enviar áudio', data: { action: 'send_audio', label: '', detail: 'follow_up' } },
      { type: 'action', label: 'Enviar mídia da galeria', data: { action: 'send_media', label: '', detail: '', mediaId: p.catalog.library?.[0]?.id ?? '' } },
    ] },
  ];
  const onlyStart = nodes.length <= 1;

  return (
    <div className={`fb${ro ? ' ro' : ''}`}>
      <div className="fb-bar g" role="toolbar" aria-label="Ferramentas do fluxo">
        {!ro ? <button type="button" className="fb-btn" onClick={() => setPalette(!palette)} aria-expanded={palette}>{palette ? 'Esconder blocos' : 'Blocos'}</button> : null}
        <span className="fb-sep" />
        <button type="button" className="fb-btn ic" onClick={() => zoom(1 / 1.15)} aria-label="Diminuir zoom" title="Diminuir zoom">−</button>
        <span className="fb-zoom num">{Math.round(view.k * 100)}%</span>
        <button type="button" className="fb-btn ic" onClick={() => zoom(1.15)} aria-label="Aumentar zoom" title="Aumentar zoom">+</button>
        <button type="button" className="fb-btn" onClick={() => fit()} title="Mostrar o fluxo inteiro">Ajustar</button>
        {!ro ? <>
          <span className="fb-sep" />
          <button type="button" className="fb-btn" onClick={undo} disabled={!hist.current.length} title="Desfazer (Ctrl+Z)">Desfazer</button>
          <button type="button" className="fb-btn" onClick={() => void template()}>Modelo pronto</button>
          {p.askAi ? <button type="button" className={`fb-btn fb-ai-btn${ai ? ' on' : ''}`} onClick={() => setAi(!ai)} aria-expanded={ai}><svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M12 3l1.8 4.6L18 9.4l-4.2 1.8L12 16l-1.8-4.8L6 9.4l4.2-1.8z" /><path d="M19 15l.8 2 2 .8-2 .8-.8 2-.8-2-2-.8 2-.8z" /></svg>Montar com IA</button> : null}
          <span className="fb-grow" />
          <span className={`fb-state${dirty ? ' dirty' : ''}`}>{dirty ? 'Alterações não salvas' : 'Tudo salvo'}</span>
          <button type="button" className="fb-btn pri" onClick={() => void save()} disabled={saving || !dirty}>{saving ? 'Salvando…' : 'Salvar fluxo'}</button>
        </> : <><span className="fb-grow" /><span className="fb-state">Só a dona da loja edita o fluxo</span></>}
      </div>
      {general.length ? <div className="fb-alert" role="alert">{general.map((i, k) => <span key={k}>{i.message}</span>)}</div> : null}
      <div className="fb-body">
        {palette && !ro ? (
          <aside className="fb-pal g" aria-label="Blocos para arrastar">
            {pal.map((g) => (
              <div key={g.group} className="fb-pal-g">
                <span className="fb-pal-t">{g.group}</span>
                {g.items.map((it) => (
                  <button key={it.label} type="button" className={`fb-chip t-${it.type}`} draggable onDragStart={(e: any) => { e.dataTransfer.setData('application/x-rf-node', JSON.stringify({ type: it.type, data: it.data })); e.dataTransfer.effectAllowed = 'copy'; }} onClick={() => addNode(it.type, { ...it.data })} title="Arraste para o quadro (ou clique para adicionar)">
                    <span className="fb-chip-i">{Icon[it.type]}</span>{it.label}
                  </button>
                ))}
              </div>
            ))}
            <p className="fb-help">Ligue os blocos puxando o <b>ponto da direita</b> até outro bloco. Clique numa seta ou bloco e aperte <b>Delete</b> para apagar. A fila mais <b>alta</b> no quadro tem prioridade.</p>
          </aside>
        ) : null}
        <div ref={canvas} className={`fb-canvas${link ? ' linking' : ''}`} onPointerDown={onCanvasDown} onDragOver={(e: any) => { e.preventDefault(); e.dataTransfer.dropEffect = 'copy'; }} onDrop={onDrop}
          style={{ backgroundPosition: `${view.x}px ${view.y}px`, backgroundSize: `${24 * view.k}px ${24 * view.k}px` }}>
          <div className="fb-world" style={{ transform: `translate(${view.x}px, ${view.y}px) scale(${view.k})` }}>
            <svg className="fb-edges" width="1" height="1" aria-hidden="true">
              <defs>
                <marker id="fb-arrow-b" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0,0 L10,5 L0,10 z" fill="var(--bl)" /></marker>
                <marker id="fb-arrow-g" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0,0 L10,5 L0,10 z" fill="var(--act)" /></marker>
              </defs>
              {edges.map((e) => {
                const a = byId.get(e.from), b = byId.get(e.to); if (!a || !b) return null;
                const s = port(a, 'out'), t = port(b, 'in'); const d = curve(s.x, s.y, t.x - 4, t.y);
                const on = sel?.kind === 'edge' && sel.id === e.id; const col = edgeColor(a);
                return (
                  <g key={e.id} className={`fb-edge${on ? ' on' : ''}`}>
                    <path d={d} className="fb-edge-hit" onPointerDown={(ev: any) => { ev.stopPropagation(); setSel({ kind: 'edge', id: e.id }); }} />
                    <path d={d} className="fb-edge-line" stroke={on ? 'var(--tx)' : col} markerEnd={`url(#fb-arrow-${col === 'var(--bl)' ? 'b' : 'g'})`} />
                  </g>
                );
              })}
              {link ? (() => { const a = byId.get(link.from); if (!a) return null; const s = port(a, 'out'); return <path d={curve(s.x, s.y, link.x, link.y)} className="fb-edge-line temp" stroke="var(--act)" />; })() : null}
            </svg>
            {sel?.kind === 'edge' && !ro ? (() => { const e = edges.find((x) => x.id === sel.id); const a = e && byId.get(e.from), b = e && byId.get(e.to); if (!a || !b) return null; const s = port(a, 'out'), t = port(b, 'in'); return <button type="button" className="fb-edge-del" style={{ left: (s.x + t.x) / 2 - 13, top: (s.y + t.y) / 2 - 13 }} onClick={() => removeEdge(sel.id)} aria-label="Apagar seta" title="Apagar seta">×</button>; })() : null}
            {nodes.map((n) => {
              const errs = issueOf.get(n.id); const on = sel?.kind === 'node' && sel.id === n.id;
              const accent = n.type === 'queue' ? (n.data.color || 'var(--bl)') : n.type === 'condition' ? 'var(--bl)' : n.type === 'wait' ? 'var(--or)' : 'var(--act)';
              return (
                <div key={n.id} data-node={n.id} className={`fb-node t-${n.type}${on ? ' on' : ''}${errs ? ' err' : ''}${link && link.from !== n.id ? ' target' : ''}`} style={{ left: n.x, top: n.y, width: WIDTH[n.type], ['--acc' as any]: accent }}
                  onPointerDown={(e: any) => { if (typing(e.target)) return; e.stopPropagation(); setSel({ kind: 'node', id: n.id }); }}>
                  <div className="fb-head" onPointerDown={(e: any) => { if (ro || e.target.closest('button')) return; e.stopPropagation(); setSel({ kind: 'node', id: n.id }); drag.current = { mode: 'node', id: n.id, sx: e.clientX, sy: e.clientY, ox: n.x, oy: n.y, moved: false }; }}>
                    <span className="fb-ic">{Icon[n.type]}</span>
                    <span className="fb-type">{n.type === 'queue' ? `Fila · prioridade ${priority.get(n.id)}` : TYPE_LABEL[n.type]}</span>
                    {n.type !== 'start' && !ro ? <button type="button" className="fb-x" onClick={() => removeNode(n.id)} aria-label={`Apagar bloco ${TYPE_LABEL[n.type]}`} title="Apagar bloco">×</button> : null}
                  </div>
                  <div className="fb-content" onFocus={() => { if (!ro) remember(); }}>{renderBody(n)}</div>
                  {errs ? <div className="fb-err">{errs.map((m, i) => <span key={i}>{m}</span>)}</div> : null}
                  {n.type !== 'start' ? <span className="fb-port in" aria-hidden="true" /> : null}
                  {!ro ? <span className="fb-port out" title="Puxe até outro bloco para ligar" onPointerDown={(e: any) => { e.stopPropagation(); e.preventDefault(); const w = toWorld(e.clientX, e.clientY); setLink({ from: n.id, x: w.x, y: w.y }); }} /> : <span className="fb-port out" aria-hidden="true" />}
                </div>
              );
            })}
          </div>
          {onlyStart && !ro ? (
            <div className="fb-empty g">
              <b>Monte suas filas desenhando</b>
              <span>Arraste blocos da esquerda e ligue com setas: <i>Início → condição → fila → esperas e ações</i>.</span>
              <button type="button" className="fb-btn pri" onClick={() => void template()}>Começar com o modelo pronto</button>
              {p.askAi ? <button type="button" className="fb-btn" onClick={() => setAi(true)}>Ou descreva para a IA montar</button> : null}
            </div>
          ) : null}
        </div>
        {ai && p.askAi && !ro ? (
          <aside className="fb-ai" aria-label="Assistente do fluxo">
            <div className="fb-ai-h">
              <b>Assistente do fluxo</b>
              <button type="button" className="fb-x" onClick={() => setAi(false)} aria-label="Fechar assistente">×</button>
            </div>
            <div className="fb-ai-msgs app-scroll" aria-live="polite">
              {!chat.length ? <>
                <p className="fb-ai-intro">Conte em poucas frases como quer o atendimento: quem entra em cada fila, quanto tempo esperar, quando a IA retoma a conversa e quando chamar alguém da equipe. A IA monta o desenho; você confere e salva.</p>
                <span className="fb-pal-t">Exemplos</span>
                {(p.aiExamples ?? []).map((ex) => <button key={ex} type="button" className="fb-ai-ex" onClick={() => void ask(ex)} disabled={asking}>{ex}</button>)}
              </> : null}
              {chat.map((m, i) => (
                <div key={i} className={`fb-ai-m ${m.role}${m.error ? ' err' : ''}`}>
                  <span>{m.text}</span>
                  {m.applied ? <span className="fb-ai-done">{`Desenho atualizado · ${m.applied} fila(s).`} <button type="button" className="fb-ai-link" onClick={undo}>Desfazer</button></span> : null}
                </div>
              ))}
              {asking ? <div className="fb-ai-m assistant wait"><span className="fb-ai-dots" aria-label="Montando o fluxo"><i /><i /><i /></span></div> : null}
              <div ref={chatEnd} />
            </div>
            <form className="fb-ai-form" onSubmit={(e: any) => { e.preventDefault(); void ask(askText); }}>
              <label className="sp-sr" htmlFor="fb-ai-text">Como você quer o fluxo</label>
              <textarea id="fb-ai-text" className="fb-in" rows={3} maxLength={2000} value={askText} placeholder={chat.length ? 'Peça um ajuste: ex. troca a espera para 3 horas' : 'Ex.: quem pediu preço e sumiu recebe follow-up em 2 horas…'} onChange={(e: any) => setAskText(e.target.value)} onKeyDown={(e: any) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); void ask(askText); } }} />
              <div className="fb-ai-row">
                {chat.length ? <button type="button" className="fb-ai-link" onClick={() => setChat([])} disabled={asking}>Nova conversa</button> : <span />}
                <button type="submit" className="fb-btn pri" disabled={asking || !askText.trim()}>{asking ? 'Montando…' : 'Enviar'}</button>
              </div>
            </form>
          </aside>
        ) : null}
      </div>
    </div>
  );

  function renderBody(n: FNode) {
    const d = n.data;
    if (n.type === 'start') return <><b className="fb-title">Cliente no WhatsApp</b><span className="fb-sub">Cada seta é um caminho. Quem não bater em nenhuma fila fica só com a IA.</span></>;
    if (n.type === 'condition') {
      const ops = p.catalog.opsByField[d.field] ?? Object.keys(p.catalog.ops);
      const noValue = d.op === 'exists' && d.field !== 'product_mentioned';
      return <>
        <Select className="fb-in" value={d.field} disabled={ro} aria-label="O que comparar" onChange={(e: any) => { const f = e.target.value; patch(n.id, { field: f, op: (p.catalog.opsByField[f] ?? ['eq'])[0], value: p.catalog.valuesByField?.[f]?.[0]?.[0] ?? VALUE_HINT[f] ?? '' }); }}>
          {Object.entries(p.catalog.fields).map(([k, l]) => <option key={k} value={k}>{l}</option>)}
        </Select>
        <div className="fb-row">
          <Select className="fb-in" value={d.op} disabled={ro} aria-label="Comparação" onChange={(e: any) => patch(n.id, { op: e.target.value })}>{ops.map((k) => <option key={k} value={k}>{p.catalog.ops[k]}</option>)}</Select>
          {noValue ? null : p.catalog.valuesByField?.[d.field] ? (
            <Select className="fb-in" value={d.value ?? ''} disabled={ro} aria-label="Valor" onChange={(e: any) => patch(n.id, { value: e.target.value })}>{p.catalog.valuesByField[d.field].map(([k, l]) => <option key={k} value={k}>{l}</option>)}</Select>
          ) : <input className="fb-in" value={d.value ?? ''} disabled={ro} aria-label="Valor" placeholder={VALUE_HINT[d.field] ?? ''} onChange={(e: any) => patch(n.id, { value: e.target.value })} />}
        </div>
      </>;
    }
    if (n.type === 'queue') {
      const s = stats.get(n.id);
      return <>
        <input className="fb-in fb-name" value={d.name ?? ''} disabled={ro} aria-label="Nome da fila" maxLength={60} onChange={(e: any) => patch(n.id, { name: e.target.value })} />
        <div className="fb-row fb-colors" role="radiogroup" aria-label="Cor da fila">
          {p.catalog.colors.map((c) => <button key={c} type="button" role="radio" aria-checked={d.color === c} aria-label={COLOR_NAME[c] ?? c} disabled={ro} className={`fb-color${d.color === c ? ' on' : ''}`} style={{ background: c }} onClick={() => { remember(); patch(n.id, { color: c }); }} />)}
        </div>
        <label className="fb-check"><input type="checkbox" checked={!!d.marksRecovery} disabled={ro} onChange={(e: any) => { remember(); patch(n.id, { marksRecovery: e.target.checked }); }} /> Conta como recuperação de venda</label>
        <label className="fb-check"><input type="checkbox" checked={d.active !== false} disabled={ro} onChange={(e: any) => { remember(); patch(n.id, { active: e.target.checked }); }} /> Fila ligada</label>
        <label className="fb-lbl"><span className="fb-sub">Quando chamar a equipe</span>
          <Select className="fb-in" value={d.handoff === 'pull' ? 'pull' : 'auto'} disabled={ro} aria-label="Distribuição para a equipe" onChange={(e: any) => { remember(); patch(n.id, { handoff: e.target.value === 'pull' ? 'pull' : undefined }); }}>
            <option value="auto">Vai para quem tem menos conversas</option>
            <option value="pull">Fica aguardando: quem puxar primeiro</option>
          </Select>
        </label>
        {s ? <span className="fb-stat num">{s.openConversations} conversa(s) agora · {s.enteredThisMonth} no mês</span> : null}
      </>;
    }
    if (n.type === 'wait') {
      return <div className="fb-row">
        <span className="fb-sub">Esperar</span>
        <input className="fb-in fb-num" type="number" min={1} value={d.amount ?? 1} disabled={ro} aria-label="Quanto tempo" onChange={(e: any) => patch(n.id, { amount: Math.max(1, Math.round(Number(e.target.value) || 1)) })} />
        <Select className="fb-in" value={d.unit ?? 'h'} disabled={ro} aria-label="Unidade" onChange={(e: any) => patch(n.id, { unit: e.target.value })}>{UNITS.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</Select>
      </div>;
    }
    return <>
      <Select className="fb-in" value={d.action} disabled={ro} aria-label="Ação" onChange={(e: any) => patch(n.id, { action: e.target.value, ...(e.target.value === 'send_audio' ? { detail: 'follow_up' } : d.action === 'send_audio' ? { detail: '' } : {}), ...(e.target.value === 'send_media' ? { mediaId: d.mediaId || p.catalog.library?.[0]?.id || '' } : {}) })}>{Object.entries(p.catalog.actions).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</Select>
      {d.action === 'send_audio' ? (
        <Select className="fb-in" value={d.detail ?? ''} disabled={ro} aria-label="Categoria do áudio" onChange={(e: any) => patch(n.id, { detail: e.target.value })}>{(p.catalog.audioCategories ?? []).map(([k, l]) => <option key={k} value={k}>{`Áudio: ${l}`}</option>)}</Select>
      ) : null}
      {d.action === 'send_media' ? (
        (p.catalog.library ?? []).length ? (
          <Select className="fb-in" value={d.mediaId ?? ''} disabled={ro} aria-label="Mídia da galeria" onChange={(e: any) => patch(n.id, { mediaId: e.target.value })}>
            {d.mediaId && !(p.catalog.library ?? []).some((m) => m.id === d.mediaId) ? <option value={d.mediaId}>{'Mídia apagada da galeria'}</option> : null}
            {(p.catalog.library ?? []).map((m) => <option key={m.id} value={m.id}>{`${m.kind === 'video' ? 'Vídeo' : m.kind === 'image' ? 'Foto' : 'PDF'}: ${m.name}`}</option>)}
          </Select>
        ) : <a className="fb-sub" href="#/galeria">{'Nenhuma mídia ainda: envie vídeos e fotos na Galeria de mídia para escolher aqui.'}</a>
      ) : null}
      <input className="fb-in" value={d.label ?? ''} disabled={ro} aria-label="Título da etapa" placeholder="Título (ex.: Follow-up 1)" maxLength={60} onChange={(e: any) => patch(n.id, { label: e.target.value })} />
      {d.action === 'send_audio' ? null : d.action === 'send_media'
        ? <textarea className="fb-in fb-area" value={d.detail ?? ''} disabled={ro} aria-label="Mensagem que vai junto" placeholder="Mensagem que vai junto (legenda, opcional)" maxLength={280} rows={2} onChange={(e: any) => patch(n.id, { detail: e.target.value })} />
        : <textarea className="fb-in fb-area" value={d.detail ?? ''} disabled={ro} aria-label="Orientação para a IA ou para a equipe" placeholder="Orientação (opcional)" maxLength={280} rows={2} onChange={(e: any) => patch(n.id, { detail: e.target.value })} />}
    </>;
  }
}
