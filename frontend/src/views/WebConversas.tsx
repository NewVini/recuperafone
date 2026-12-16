// Tela de conversas (web): três painéis opacos — fila, conversa e ficha do cliente.
import React from 'react';
import { TagChips, TagEditor } from '../components/Tags';
import { WebSidebar } from '../components/WebSidebar';
import { Face } from '../components/Face';
import { Messages } from '../components/Messages';
import { RecoveryControl } from '../components/Recovery';
import { ListPicker } from '../components/ListPicker';
import { TransferMenu } from '../components/Transfer';
import { FlowSection } from '../components/Flow';
import { MeetingSection } from '../components/Agenda';
import { GalleryButton } from '../components/MediaLibrary';
import { SummarySection, NotesSection } from '../components/Notes';
import { VoiceRecorder } from '../components/VoiceRecorder';

const SrOnly = ({ children }: { children: any }) => <span style={{ position: 'absolute', width: '1px', height: '1px', overflow: 'hidden', clip: 'rect(0 0 0 0)' }}>{children}</span>;

export function WebConversasView(v: any) {
  return (
    <div className={`rf s-Web-Conversas cv ${v.tema}`}>
      <WebSidebar active="conversas" />

      <section className="g cv-list" aria-label="Fila de atendimento">
        <div className="cv-list-h">
          <h1>{'Conversas'}</h1>
          <span className="cv-live"><span className="live" />{'Ao vivo'}</span>
        </div>
        <label className="cv-search">
          <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7" /><path d="M20 20l-3.5-3.5" /></svg>
          <SrOnly>{'Buscar conversa'}</SrOnly>
          <input type="search" placeholder="Buscar nome, telefone, produto" value={v.q} onChange={v.onSearch} />
        </label>
        <ListPicker options={v.lists} value={v.listKey} onPick={v.pickList} />
        {v.who ? (
          <div className="cv-who-tabs" role="tablist" aria-label="Quem está atendendo">
            {(v.who as any[]).map((t: any) => <button key={t.key} type="button" role="tab" aria-selected={t.on} className={`cv-wt${t.on ? ' on' : ''}${t.warn ? ' warn' : ''}`} onClick={t.pick}>{t.label}{t.count != null ? <b className="num">{t.count}</b> : null}</button>)}
          </div>
        ) : null}
        <div className="cv-items app-scroll">
          {(v.items as any[]).map((c: any, i: number) => (
            <a key={i} href={`#/conversas/${c.id}`} aria-current={c.current} className="cv-item">
              <span className="cv-av" style={{ background: c.avBg, color: c.avFg }}><Face src={c.avatar} initials={c.ini} /></span>
              <span className="cv-meta">
                <span className="cv-row1"><span className="cv-name">{c.name}</span><span className="cv-time">{c.time}</span></span>
                <span className="cv-msg">{c.msg}</span>
                <span className="cv-badges">
                  <span className="cv-badge" style={{ background: c.qBg, color: c.qFg }}>{c.qLabel}</span>
                  {c.whoBadge ? <span className={`cv-badge who ${c.whoBadge.cls}`}>{c.whoBadge.label}</span> : null}
                  {c.chip ? <span className="cv-badge chip" title="Chip da conversa">{c.chip}</span> : null}
                  <TagChips tags={c.tags} />
                  {c.sold ? <span className="cv-badge sold">{'Venda recuperada'}</span> : null}
                </span>
              </span>
            </a>
          ))}
          {v.listState}
        </div>
      </section>

      <section className="g cv-chat" aria-label={v.c ? `Conversa com ${v.c.customer.name}` : 'Conversa'}>
        {v.c ? (
          <>
            <header className="cv-head">
              <span className="cv-av lg"><Face src={v.c.customer.avatar} initials={v.c.customer.initials} /></span>
              <span className="cv-who">
                <span className="cv-who-n">{v.c.customer.name}</span>
                <span className="num cv-who-s">
                  {v.c.customer.phone}
                  <i className={v.c.aiActive ? 'ai' : v.c.waiting ? 'wait' : 'human'} />
                  {v.c.mine ? 'Você está atendendo' : v.c.waiting ? 'Aguardando atendente' : v.c.aiActive ? 'IA atendendo' : `${v.c.assignedName ?? 'Equipe'} atendendo`}
                  {v.c.chip ? <span className="cv-chipname">{` · ${v.c.chip.label}`}</span> : null}
                </span>
                <span className="cv-who-t"><TagEditor conversationId={v.c.id} tags={v.c.tags ?? []} onChanged={v.reloadDet} /></span>
              </span>
              {v.c.recoveredSale ? (
                <span className="cv-sold">
                  <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M5 12l5 5L20 7" /></svg>
                  {`Venda recuperada · ${v.c.recoveredSale.amount}`}
                </span>
              ) : null}
              <span className="cv-acts">
                <TransferMenu conv={v.c} onDone={v.reloadDet} />
                <button type="button" className={`cv-btn${v.c.waiting ? ' pri' : ''}`} onClick={v.toggleAssign} disabled={v.busy}>{v.c.mine ? 'Devolver para IA' : v.c.waiting ? 'Puxar para mim' : 'Assumir conversa'}</button>
              </span>
            </header>
            <div className="cv-body app-scroll" ref={v.listRef}>
              <Messages items={v.c.messages} web convId={v.c.id} onChanged={v.reloadDet} />
            </div>
            {Array.isArray(v.chips) && v.chips.length > 1 ? (
              <div className="cv-chippick" role="group" aria-label="Enviar pelo chip">
                <span className="cv-chippick-l">Enviar por</span>
                {v.chips.map((ch: any) => {
                  const on = (v.instanceId ?? v.c?.defaultInstanceId) === ch.id;
                  return (
                    <button key={ch.id} type="button" role="radio" aria-checked={on} className={`cv-chippick-b${on ? ' on' : ''}${ch.connected ? '' : ' off'}`} onClick={() => v.pickChip && v.pickChip(ch.id)} title={ch.connected ? `Enviar pelo ${ch.label}${ch.ownerName ? ` (${ch.ownerName})` : ''}` : `${ch.label} está desconectado`}>
                      <i aria-hidden="true" />{ch.label}{ch.ownerName ? <small>· {ch.ownerName.split(' ')[0]}</small> : null}
                    </button>
                  );
                })}
              </div>
            ) : null}
            <form onSubmit={v.send} className="cv-compose" style={{ position: 'relative' }}>
              <GalleryButton convId={v.c.id} onSent={v.reloadDet} />
              <label className="cv-input">
                <SrOnly>{'Mensagem'}</SrOnly>
                <input type="text" list="quick-replies" placeholder="Escreva para intervir… ( / para respostas rápidas)" value={v.text} onChange={v.onText} maxLength={4000} />
              </label>
              {String(v.text ?? '').trim() ? (
                <button type="submit" aria-label="Enviar" disabled={v.sending} className="cv-send">
                  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M22 2L11 13" /><path d="M22 2l-7 20-4-9-9-4 20-7z" /></svg>
                </button>
              ) : <VoiceRecorder convId={v.c.id} onSent={v.reloadDet} />}
            </form>
            <datalist id="quick-replies">{(v.quick ?? []).map((q: any) => <option key={q.id} value={q.text}>{q.shortcut}</option>)}</datalist>
          </>
        ) : <div className="cv-empty">{v.chatState}</div>}
      </section>

      <aside className="g cv-side app-scroll" aria-label="Ficha do cliente">
        {v.c ? (
          <>
            <div className="cv-card">
              <span className="cv-av xl"><Face src={v.c.customer.avatar} initials={v.c.customer.initials} /></span>
              <span className="cv-card-n">{v.c.customer.name}</span>
              <span className="cv-card-s">{`Cliente desde ${v.c.customer.since ?? ''}`}</span>
            </div>
            <div className="cv-stats">
              <span className="cv-stat"><span>{'Pedidos'}</span><b className="num">{v.c.customer.orders}</b></span>
              <span className="cv-stat"><span>{'Total gasto'}</span><b className="num">{v.c.customer.total}</b></span>
            </div>
            <div className="cv-sect">
              <h3>{'Resumo da IA'}</h3>
              <SummarySection conv={v.c} onChanged={v.reload} />
            </div>
            <div className="cv-sect">
              <h3>{'Anotações internas'}</h3>
              <NotesSection conv={v.c} onChanged={v.reload} />
            </div>
            <div className="cv-sect">
              <h3>{'Histórico'}</h3>
              {(v.c.customer.history ?? []).slice(0, 4).map((h: any) => (
                <span key={h.id} className="cv-hist"><b>{`${h.date} · ${h.topic}`}</b><em className={h.highlight ? 'hi' : ''}>{h.outcome}</em></span>
              ))}
              {!(v.c.customer.history ?? []).length ? <p className="cv-mu">{'Primeira conversa com este cliente.'}</p> : null}
            </div>
            {v.c.product ? (
              <div className="cv-sect">
                <h3>{'Produto da conversa'}</h3>
                <span className="cv-prod">
                  <span><b>{v.c.product.label}</b><em className="num">{`Estoque: ${v.c.product.stock} un. · ${v.c.product.price}`}</em></span>
                  <i className={`st-${v.c.product.state}`}>{v.c.product.stateLabel}</i>
                </span>
              </div>
            ) : null}
            <div className="cv-sect"><h3>{'Venda'}</h3><RecoveryControl conv={v.c} onChanged={v.reload} /></div>
            {v.c.agendaOn || v.c.appointments?.length ? <div className="cv-sect"><h3>{'Reunião'}</h3><MeetingSection conv={v.c} onChanged={v.reload} /></div> : null}
            <div className="cv-sect"><h3>{'Fluxo'}</h3><FlowSection conv={v.c} onChanged={v.reload} /></div>
          </>
        ) : <p className="cv-side-empty">{'A ficha do cliente aparece aqui quando você abre uma conversa.'}</p>}
      </aside>
    </div>
  );
}
