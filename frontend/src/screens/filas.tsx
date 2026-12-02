import React, { useState } from 'react';
import { get, put } from '../lib/api';
import { useSession } from '../lib/session';
import { useAsync } from '../lib/hooks';
import { WebSidebar } from '../components/WebSidebar';
import { MobileTabBar } from '../components/MobileTabBar';
import { FlowBuilder, type FlowGraph } from '../components/FlowBuilder';

/** Filas e regras montadas no flow builder (blocos e setas). Sem formulários: tudo se edita no próprio desenho. */
function useFlow() {
  const { me, toast, theme } = useSession();
  const flow = useAsync(() => get('/flow'), []);
  const [stats, setStats] = useState<any[] | null>(null);
  const save = async (graph: FlowGraph) => { const r: any = await put('/flow', { graph }); setStats(r.queues); return r; };
  const loadTemplate = async () => ((await get('/flow/template')) as any).graph as FlowGraph;
  const ro = me?.user?.role !== 'owner';
  const builder = flow.data ? (
    <FlowBuilder key={flow.data.updatedAt ?? 'novo'} initial={flow.data.graph} catalog={flow.data.catalog} issues={flow.data.issues} queues={stats ?? flow.data.queues} readOnly={ro} onSave={save} loadTemplate={loadTemplate} toast={toast} compact={!useDesktopHint()} />
  ) : flow.error ? <p role="alert" style={{ color: 'var(--rd)', fontWeight: 700 }}>{flow.error.message}</p> : <p style={{ color: 'var(--mu)', fontWeight: 700 }}>Carregando o fluxo…</p>;
  return { theme, builder };
}
const useDesktopHint = () => typeof window === 'undefined' || window.innerWidth >= 1024;

export function WebFilasScreen() {
  const { theme, builder } = useFlow();
  return (
    <div className={`rf s-Web-Filas ${theme}`} style={{ position: 'relative', minHeight: '100vh', boxSizing: 'border-box', padding: '20px', display: 'flex', gap: '20px', alignItems: 'flex-start' }}>
      <div className="glow" style={{ width: '520px', height: '520px', right: '-200px', top: '460px', background: 'var(--glow2)' }} />
      <WebSidebar active="filas" />
      <main style={{ position: 'relative', flex: '1 1 0', minWidth: 0, height: 'calc(100vh - 40px)', display: 'flex', flexDirection: 'column', gap: '14px' }}>
        <header style={{ display: 'flex', flexDirection: 'column' }}>
          <span style={{ fontSize: '13px', color: 'var(--mu)', fontWeight: 600 }}>Quem entra em cada fila e o que acontece depois</span>
          <h1 style={{ margin: 0, fontSize: '28px', fontWeight: 800, letterSpacing: '-.02em' }}>Filas e regras</h1>
        </header>
        {builder}
      </main>
    </div>
  );
}

export function FilasScreen() {
  const { theme, builder } = useFlow();
  return (
    <div className={`rf s-Filas ${theme}`} style={{ position: 'relative', minHeight: '100vh', boxSizing: 'border-box', padding: '16px 16px 92px', display: 'flex', flexDirection: 'column', gap: '12px' }}>
      <h1 style={{ margin: 0, fontSize: '24px', fontWeight: 800, letterSpacing: '-.02em' }}>Filas e regras</h1>
      <div style={{ height: 'calc(100vh - 150px)', display: 'flex', flexDirection: 'column' }}>{builder}</div>
      <MobileTabBar active="conversas" />
    </div>
  );
}
