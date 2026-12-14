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

/**
 * Logo da loja (Configuração → Logo da loja) no topo do painel; sem logo, o nome da loja. A marca Recuperafone fica
 * no rodapé do menu.
 */
export function StoreLogo({ height, compact = false }: { height: number; compact?: boolean }) {
  const { me } = useSession();
  const name = String(me?.tenant?.name ?? '');
  const url = me?.tenant?.logoUrl as string | null | undefined;
  if (url) return <img className="store-logo" src={url} alt={name || 'Logo da loja'} style={{ display: 'block', height, maxWidth: compact ? height : height * 3.6, objectFit: 'contain', flex: 'none' }} />;
  if (!name) return compact ? <BrandMark size={height} /> : <BrandLogo height={height} />;
  const ini = name.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]!.toUpperCase()).join('');
  return compact
    ? <span className="store-ini" role="img" aria-label={name} style={{ width: height, height }}>{ini}</span>
    : <span className="store-name" title={name}><span className="store-ini" aria-hidden="true" style={{ width: Math.round(height * 0.72), height: Math.round(height * 0.72) }}>{ini}</span><span className="store-txt">{name}</span></span>;
}
