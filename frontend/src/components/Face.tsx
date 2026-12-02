import React, { useEffect, useState } from 'react';

/**
 * Foto de perfil do WhatsApp dentro do círculo do avatar. Sem foto, as iniciais; cliente sem nome (só o telefone)
 * ganha o ícone de pessoa, como no WhatsApp, em vez de iniciais como "+5".
 */
export function Face({ src, initials }: { src?: string | null; initials?: string | null }) {
  const [broken, setBroken] = useState(false);
  useEffect(() => { setBroken(false); }, [src]);
  if (src && !broken) return <img src={src} alt="" loading="lazy" decoding="async" onError={() => setBroken(true)} style={{ width: '100%', height: '100%', borderRadius: '50%', objectFit: 'cover', display: 'block' }} />;
  if (!initials || /^[+\d]/.test(initials)) {
    return <svg width="55%" height="55%" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" style={{ opacity: 0.85 }}><circle cx="12" cy="8" r="4.2" /><path d="M3.5 21a8.5 8.5 0 0 1 17 0z" /></svg>;
  }
  return <>{initials}</>;
}
