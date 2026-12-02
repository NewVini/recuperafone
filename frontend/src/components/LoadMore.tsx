import React, { useEffect, useRef } from 'react';

/**
 * Rolagem infinita do mobile: carrega a próxima página quando a pessoa rola até perto do fim da lista.
 * Só dispara sozinho se a lista não chega a encher a tela (sem rolagem possível).
 */
export function LoadMore({ onLoad }: { onLoad: () => void; key?: string }) {
  const ref: any = useRef(null);
  const cb = useRef(onLoad); cb.current = onLoad;
  useEffect(() => {
    const el: HTMLElement | null = ref.current; if (!el) return;
    let sc: HTMLElement | null = el.parentElement;
    while (sc && !/(auto|scroll)/.test(getComputedStyle(sc).overflowY)) sc = sc.parentElement;
    const target: any = sc ?? window;
    const box = () => (sc ? { top: sc.scrollTop, h: sc.clientHeight, total: sc.scrollHeight } : { top: window.scrollY, h: window.innerHeight, total: document.documentElement.scrollHeight });
    let done = false;
    const fire = () => { if (!done) { done = true; cb.current(); } };
    const onScroll = () => { const b = box(); if (b.top + b.h >= b.total - 240) fire(); };
    const b = box(); if (b.total <= b.h + 1) fire();
    target.addEventListener('scroll', onScroll, { passive: true });
    return () => target.removeEventListener('scroll', onScroll);
  }, []);
  return <div ref={ref} aria-hidden="true" style={{ height: 1 }} />;
}
