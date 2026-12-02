import React from 'react';

/** Itens do menu do admin para o SaaS: cobrança (Lastlink), planos, assinaturas, cupons, afiliados, segurança e infraestrutura. */
const I = (d: string) => <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={d} /></svg>;
const LINKS: [string, string, string][] = [
  ['#/admin/cobranca', 'Cobrança', 'M2 7h20v10H2zM2 11h20M6 15h3'],
  ['#/admin/planos', 'Planos', 'M4 4h16v6H4zM4 14h16v6H4zM8 7h.01M8 17h.01'],
  ['#/admin/assinaturas', 'Assinaturas', 'M3 12a9 9 0 1 0 3-6.7M3 4v5h5M12 8v4l3 2'],
  ['#/admin/cupons', 'Cupons', 'M20 12V7H4v5a2 2 0 0 1 0 4v1h16v-1a2 2 0 0 1 0-4zM10 7v10'],
  ['#/admin/afiliados', 'Afiliados', 'M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2M9 7a4 4 0 1 0 0 .01M19 8v6M22 11h-6'],
  ['#/admin/seguranca', 'Segurança', 'M12 2 4 5v6c0 5 3.4 9.3 8 11 4.6-1.7 8-6 8-11V5l-8-3zM9 12l2 2 4-4'],
  ['#/admin/infra', 'Infraestrutura', 'M3 4h18v6H3zM3 14h18v6H3zM7 7h.01M7 17h.01M11 7h6M11 17h6'],
];
export function AdminSaasLinks({ on }: { on: (k: string) => any }) {
  return <>{LINKS.map(([href, label, d]) => <a key={href} href={href} {...on(href)}>{I(d)}{label}</a>)}</>;
}
