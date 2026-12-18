import React, { useState } from 'react';
import { get, put, post } from '../lib/api';
import { useSession } from '../lib/session';
import { useAsync } from '../lib/hooks';
import { WebSidebar } from '../components/WebSidebar';
import { MobileTabBar } from '../components/MobileTabBar';
import { FlowBuilder, type FlowGraph } from '../components/FlowBuilder';
import { FlowBoard } from '../components/FlowBoard';

/** Filas e regras montadas no flow builder (blocos e setas). Sem formulários: tudo se edita no próprio desenho. */
function useFlow() {
  const { me, toast, theme } = useSession();
  const flow = useAsync(() => get('/flow'), []);
  const [stats, setStats] = useState<any[] | null>(null);
  const save = async (graph: FlowGraph) => { const r: any = await put('/flow', { graph }); setStats(r.queues); return r; };
  const loadTemplate = async () => ((await get('/flow/template')) as any).graph as FlowGraph;
  const ro = me?.user?.role !== 'owner';
  // assistente do fluxo (IA do sistema): exemplos de pedido e a conversa que devolve o desenho
  const examples = useAsync(() => (ro ? Promise.resolve(null) : get('/flow/ai')), [ro]);
  const askAi = async (messages: any[], graph: FlowGraph) => (await post('/flow/ai', { messages, graph })) as any;
  const builder = flow.data ? (
    <FlowBuilder key={flow.data.updatedAt ?? 'novo'} initial={flow.data.graph} catalog={flow.data.catalog} issues={flow.data.issues} queues={stats ?? flow.data.queues} readOnly={ro} onSave={save} loadTemplate={loadTemplate} toast={toast} compact={!useDesktopHint()} askAi={ro ? undefined : askAi} aiExamples={examples.data?.examples ?? []} />
  ) : flow.error ? <p role="alert" style={{ color: 'var(--rd)', fontWeight: "var(--w2)" }}>{flow.error.message}</p> : <p style={{ color: 'var(--mu)', fontWeight: "var(--w2)" }}>Carregando o fluxo…</p>;
  return { theme, builder };
}
const useDesktopHint = () => typeof window === 'undefined' || window.innerWidth >= 1024;

/** Abas da tela: o fluxograma (editar) e o funil (visualizar quem está em cada fila e etapa). */
const TAB_KEY = 'rf.filas.tab';
function useTab() {
  const [tab, setTabS] = useState<'flow' | 'board'>(() => { try { return localStorage.getItem(TAB_KEY) === 'board' ? 'board' : 'flow'; } catch { return 'flow'; } });
  const setTab = (t: 'flow' | 'board') => { setTabS(t); try { localStorage.setItem(TAB_KEY, t); } catch { /* ok */ } };
  const tabs = (
    <div className="fq-tabs" role="tablist" aria-label="Filas e regras">
      <button type="button" role="tab" aria-selected={tab === 'flow'} className="fq-tab" onClick={() => setTab('flow')}>Fluxograma</button>
      <button type="button" role="tab" aria-selected={tab === 'board'} className="fq-tab" onClick={() => setTab('board')}>Visualizar funil</button>
    </div>
  );
  return { tab, tabs };
}

export function WebFilasScreen() {
  const { theme, builder } = useFlow();
  const { tab, tabs } = useTab();
  return (
    <div className={`rf s-Web-Filas ${theme}`} style={{ position: 'relative', minHeight: '100vh', boxSizing: 'border-box', padding: 'var(--s5)', display: 'flex', gap: 'var(--s5)', alignItems: 'flex-start' }}>
      <div className="glow" style={{ width: '520px', height: '520px', right: '-200px', top: '460px', background: 'var(--glow2)' }} />
      <WebSidebar active="filas" />
      <main style={{ position: 'relative', flex: '1 1 0', minWidth: 0, height: 'calc(100vh - 40px)', display: 'flex', flexDirection: 'column', gap: 'var(--s4)' }}>
        <header style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'flex-end', justifyContent: 'space-between', gap: 'var(--s3)' }}>
          <span style={{ display: 'flex', flexDirection: 'column' }}>
            <span style={{ fontSize: 'var(--t3)', color: 'var(--mu)', fontWeight: "var(--w1)" }}>Quem entra em cada fila e o que acontece depois</span>
            <h1 style={{ margin: 0, fontSize: 'var(--t8)', fontWeight: "var(--w3)", letterSpacing: '-.02em' }}>Filas e regras</h1>
          </span>
          {tabs}
        </header>
        {tab === 'board' ? <FlowBoard /> : builder}
      </main>
    </div>
  );
}

export function FilasScreen() {
  const { theme, builder } = useFlow();
  const { tab, tabs } = useTab();
  return (
    <div className={`rf s-Filas ${theme}`} style={{ position: 'relative', minHeight: '100vh', boxSizing: 'border-box', padding: 'var(--s4) var(--s4) 92px', display: 'flex', flexDirection: 'column', gap: 'var(--s3)' }}>
      <h1 style={{ margin: 0, fontSize: 'var(--t7)', fontWeight: "var(--w3)", letterSpacing: '-.02em' }}>Filas e regras</h1>
      {tabs}
      <div style={{ height: 'calc(100vh - 190px)', display: 'flex', flexDirection: 'column' }}>{tab === 'board' ? <FlowBoard /> : builder}</div>
      <MobileTabBar active="conversas" />
    </div>
  );
}
