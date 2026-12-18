import React from 'react';
import { useSession } from '../lib/session';
import { WebSidebar } from '../components/WebSidebar';
import { MobileTabBar } from '../components/MobileTabBar';
import { MediaGallery } from '../components/MediaLibrary';

/** Galeria de mídia: vídeos, fotos e PDFs com nome e descrição, para o fluxograma e para a IA enviarem.
 * Usa as cores de tema da tela de Filas (os tokens de cor são definidos por tela em screens.css). */
export function WebGaleriaScreen() {
  const { theme, me } = useSession();
  const owner = me?.user?.role === 'owner';
  return (
    <div className={`rf s-Web-Filas s-Web-Galeria ${theme}`} style={{ position: 'relative', minHeight: '100vh', boxSizing: 'border-box', padding: 'var(--s5)', display: 'flex', gap: 'var(--s5)', alignItems: 'flex-start' }}>
      <WebSidebar active="galeria" />
      <main style={{ position: 'relative', flex: '1 1 0', minWidth: 0, display: 'flex', flexDirection: 'column', gap: 'var(--s4)' }}>
        <header style={{ display: 'flex', flexDirection: 'column' }}>
          <span style={{ fontSize: 'var(--t3)', color: 'var(--mu)', fontWeight: "var(--w1)" }}>{'Vídeos, fotos e PDFs que o fluxograma e a IA enviam no WhatsApp'}</span>
          <h1 style={{ margin: 0, fontSize: 'var(--t8)', fontWeight: "var(--w3)", letterSpacing: '-.02em' }}>Galeria de mídia</h1>
        </header>
        <section className="g" style={{ borderRadius: 'var(--r4)', padding: 'var(--s5)' }}><MediaGallery owner={owner} /></section>
      </main>
    </div>
  );
}

export function GaleriaScreen() {
  const { theme, me } = useSession();
  const owner = me?.user?.role === 'owner';
  return (
    <div className={`rf s-Filas s-Galeria ${theme}`} style={{ position: 'relative', minHeight: '100vh', boxSizing: 'border-box', padding: 'var(--s4) var(--s4) 110px', display: 'flex', flexDirection: 'column', gap: 'var(--s3)' }}>
      <h1 style={{ margin: 0, fontSize: 'var(--t7)', fontWeight: "var(--w3)", letterSpacing: '-.02em' }}>Galeria de mídia</h1>
      <MediaGallery owner={owner} />
      <MobileTabBar active="config" />
    </div>
  );
}
