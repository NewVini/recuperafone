import React, { useEffect, useState } from 'react';
import { get, post } from '../lib/api';
import { useSession, useLiveEvent } from '../lib/session';
import { Modal } from './Modal';

/** QR code da Evolution API para conectar o chip (atualiza o status até conectar). */
export function QrModal({ onClose, create = false, chipId, title }: { onClose: () => void; create?: boolean; chipId?: string; title?: string }) {
  const { reloadMe } = useSession();
  // um chip da lista (vários chips por loja) ou o chip principal (rotas antigas)
  const base = chipId ? `/whatsapp/chips/${encodeURIComponent(chipId)}` : '/whatsapp';
  const [qr, setQr] = useState<string | null>(null); const [status, setStatus] = useState(''); const [err, setErr] = useState('');
  const load = async () => {
    try {
      if (create) await post(chipId ? `${base}/connect` : '/whatsapp/instance');
      const r = await get(`${base}/qr`); setQr(r.qr); setStatus(r.status);
    } catch (x: any) { setErr(x.message); }
  };
  useEffect(() => { void load(); const t = setInterval(async () => { try { const s = await get(`${base}/status`); setStatus(s.status); if (s.status === 'connected') { clearInterval(t); void reloadMe(); } } catch { /* ok */ } }, 3000); return () => clearInterval(t); }, []);
  useLiveEvent((e) => {
    if (e.type === 'InstanceStatusChanged' && (!chipId || !e.data.instanceId || e.data.instanceId === chipId)) { setStatus(e.data.status); void reloadMe(); }
    // o código expira a cada ~40 s: a Evolution avisa (QRCODE_UPDATED) e a imagem é trocada na hora
    if (e.type === 'QrUpdated') void get(`${base}/qr`).then((r) => { if (r.qr) setQr(r.qr); }).catch(() => undefined);
  });
  // garantia caso o aviso em tempo real se perca: busca o código atual a cada 15 s enquanto não conecta
  useEffect(() => { const t = setInterval(() => { if (status !== 'connected') void get(`${base}/qr`).then((r) => { if (r.qr) setQr(r.qr); }).catch(() => undefined); }, 15000); return () => clearInterval(t); }, [status]);
  return (
    <Modal title={title ?? 'Conectar o chip da loja'} onClose={onClose}>
      {status === 'connected' ? <p style={{ margin: 0, fontWeight: "var(--w3)", color: 'var(--act)' }}>Chip conectado! A IA já pode atender.</p>
        : <>
          <p style={{ margin: 0, fontSize: 13, color: 'var(--mu)' }}>No WhatsApp do celular: Aparelhos conectados → Conectar um aparelho → aponte para o código.</p>
          {qr ? <img src={qr} alt="QR code para conectar o WhatsApp" width={220} height={220} style={{ alignSelf: 'center', background: '#fff', borderRadius: 12, imageRendering: 'pixelated' }} /> : <p style={{ margin: 0 }}>{err || 'Gerando QR code…'}</p>}
        </>}
      <div className="row"><button className="mbtn" onClick={onClose}>Fechar</button></div>
    </Modal>
  );
}
