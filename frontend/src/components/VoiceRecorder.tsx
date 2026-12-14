import React, { useEffect, useRef, useState } from 'react';
import { post } from '../lib/api';
import { useSession } from '../lib/session';

/**
 * Gravar e enviar áudio (como no WhatsApp Web): o microfone aparece no lugar do enviar quando o campo está vazio.
 * Gravando, uma barra cobre o campo com o tempo, o nível do som, "Descartar" e "Enviar". Até 5 minutos.
 * O navegador grava em Opus (webm no Chrome/Edge, ogg no Firefox) ou AAC (Safari); o WhatsApp recebe como voz.
 */
const MAX_MS = 5 * 60_000;
const clock = (ms: number) => { const s = Math.floor(ms / 1000); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };
const pickMime = () => {
  const MR = (window as any).MediaRecorder;
  if (!MR) return null;
  for (const m of ['audio/ogg;codecs=opus', 'audio/webm;codecs=opus', 'audio/webm', 'audio/mp4']) if (MR.isTypeSupported?.(m)) return m;
  return '';
};
const toBase64 = (b: Blob) => new Promise<string>((res, rej) => { const r = new FileReader(); r.onload = () => res(String(r.result).replace(/^data:[^,]+,/, '')); r.onerror = () => rej(new Error('Não deu para ler o áudio')); r.readAsDataURL(b); });

export function VoiceRecorder({ convId, onSent, className = 'cv-send' }: { convId: string; onSent: () => void; className?: string }) {
  const { toast } = useSession();
  const [state, setState] = useState<'idle' | 'rec' | 'sending'>('idle');
  const [ms, setMs] = useState(0);
  const [levels, setLevels] = useState<number[]>(() => Array(28).fill(0.08));
  const rec = useRef<any>(null);
  const chunks = useRef<Blob[]>([]);
  const started = useRef(0);
  const stream = useRef<MediaStream | null>(null);
  const audioCtx = useRef<AudioContext | null>(null);
  const raf = useRef(0);
  const timer = useRef<any>(null);
  const discard = useRef(false);

  const cleanup = () => {
    cancelAnimationFrame(raf.current); clearInterval(timer.current);
    stream.current?.getTracks().forEach((t) => t.stop()); stream.current = null;
    void audioCtx.current?.close().catch(() => {}); audioCtx.current = null;
  };
  useEffect(() => () => { discard.current = true; try { rec.current?.stop(); } catch { /* já parado */ } cleanup(); }, []);

  const start = async () => {
    const mime = pickMime();
    if (mime === null || !navigator.mediaDevices?.getUserMedia) { toast('Este navegador não grava áudio', true); return; }
    let s: MediaStream;
    try { s = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } as any }); }
    catch { toast('Libere o microfone no cadeado ao lado do endereço do site', true); return; }
    stream.current = s; chunks.current = []; discard.current = false;
    const MR = (window as any).MediaRecorder;
    const r = mime ? new MR(s, { mimeType: mime, audioBitsPerSecond: 32000 }) : new MR(s);
    r.ondataavailable = (e: any) => { if (e.data?.size) chunks.current.push(e.data); };
    r.onstop = () => { void finish(r.mimeType || mime || 'audio/webm'); };
    rec.current = r;
    r.start(250);
    started.current = Date.now(); setMs(0); setState('rec');
    timer.current = setInterval(() => {
      const t = Date.now() - started.current;
      setMs(t);
      if (t >= MAX_MS) stop(false);
    }, 200);
    // nível do som (as barrinhas que mexem enquanto fala)
    try {
      const AC = (window as any).AudioContext ?? (window as any).webkitAudioContext;
      const ctx: AudioContext = new AC(); audioCtx.current = ctx;
      const an = ctx.createAnalyser(); an.fftSize = 256;
      ctx.createMediaStreamSource(s).connect(an);
      const buf = new Uint8Array(an.frequencyBinCount);
      let last = 0;
      const tick = (t: number) => {
        raf.current = requestAnimationFrame(tick);
        if (t - last < 90) return; last = t;
        an.getByteTimeDomainData(buf);
        let peak = 0; for (const v of buf) peak = Math.max(peak, Math.abs(v - 128) / 128);
        setLevels((l) => [...l.slice(1), Math.max(0.08, Math.min(1, peak * 2.2))]);
      };
      raf.current = requestAnimationFrame(tick);
    } catch { /* sem medidor: grava do mesmo jeito */ }
  };

  const stop = (cancel: boolean) => {
    discard.current = cancel;
    try { rec.current?.state !== 'inactive' && rec.current?.stop(); } catch { /* já parado */ }
    clearInterval(timer.current); cancelAnimationFrame(raf.current);
    if (cancel) setState('idle');
  };

  const finish = async (mime: string) => {
    const dur = Date.now() - started.current;
    cleanup();
    if (discard.current) { setState('idle'); return; }
    const blob = new Blob(chunks.current, { type: mime });
    if (dur < 700 || blob.size < 300) { setState('idle'); toast('Áudio muito curto: segure um pouco mais', true); return; }
    setState('sending');
    try {
      await post(`/conversations/${convId}/audio`, { mime: mime.split(';')[0], dataBase64: await toBase64(blob), durationMs: Math.min(dur, MAX_MS) });
      onSent();
    } catch (e: any) { toast(e.message, true); } finally { setState('idle'); }
  };

  if (state === 'idle') {
    return (
      <button type="button" className={`${className} vr-mic`} onClick={() => void start()} aria-label="Gravar áudio" title="Gravar áudio">
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><rect x="9" y="3" width="6" height="11" rx="3" /><path d="M5 11a7 7 0 0 0 14 0M12 18v3" /></svg>
      </button>
    );
  }
  return (
    <div className="vr-bar" role="group" aria-label="Gravando áudio">
      <button type="button" className="vr-del" onClick={() => stop(true)} disabled={state === 'sending'} aria-label="Descartar áudio" title="Descartar">
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3" /></svg>
      </button>
      <span className={`vr-dot${state === 'sending' ? ' off' : ''}`} aria-hidden="true" />
      <span className="vr-time num" aria-live="off">{state === 'sending' ? 'Enviando…' : clock(ms)}</span>
      <span className="vr-wave" aria-hidden="true">{levels.map((l, i) => <i key={i} style={{ height: `${Math.round(l * 100)}%` }} />)}</span>
      <span className="sr-only" role="status">{state === 'sending' ? 'Enviando o áudio' : 'Gravando'}</span>
      <button type="button" className="vr-send" onClick={() => stop(false)} disabled={state === 'sending'} aria-label="Enviar áudio" title="Enviar">
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M22 2L11 13" /><path d="M22 2l-7 20-4-9-9-4 20-7z" /></svg>
      </button>
    </div>
  );
}
