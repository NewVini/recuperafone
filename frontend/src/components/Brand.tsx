import React from 'react';
import { useSession } from '../lib/session';

// Logos com fundo transparente, uma por tema. Originais (com fundo) e recortes em alta resolução: design/marca/.
// ratio = largura/altura do arquivo; mark = fração da largura onde termina o ícone (antes do nome).
const LOGO = {
  claro: { src: '/logo-light.png', ratio: 960 / 372, mark: 0.335 },
  escuro: { src: '/logo-dark.png', ratio: 960 / 350, mark: 0.321 },
} as const;

/** Logo completa (ícone + nome) na versão do tema atual. `height` em px. */
export function BrandLogo({ height, style }: { height: number; style?: Record<string, string | number> }) {
  const { theme } = useSession();
  const l = LOGO[theme] ?? LOGO.escuro;
  return <img src={l.src} alt="Recuperafone" width={Math.round(height * l.ratio)} height={height} style={{ display: 'block', flex: 'none', ...style }} />;
}

/** Só o ícone, para espaços pequenos: mostra a parte esquerda da mesma imagem da logo (sem baixar outro arquivo). */
export function BrandMark({ size }: { size: number }) {
  const { theme } = useSession();
  const l = LOGO[theme] ?? LOGO.escuro;
  return (
    <span role="img" aria-label="Recuperafone" style={{ display: 'block', flex: 'none', width: Math.round(size * l.ratio * l.mark), height: size, overflow: 'hidden' }}>
      <img src={l.src} alt="" width={Math.round(size * l.ratio)} height={size} style={{ display: 'block', maxWidth: 'none' }} />
    </span>
  );
}
