/* Abertura, status, lista de lances, confirmação, navegação e ações. */
import { useLayoutEffect, useRef } from 'react';
import { badgeVisible } from '../app/coach';
import { REASON } from '../app/config';
import { acceptDraw, flipBoard, isLive, nav, offerDraw, resign, undo } from '../app/game';
import { liveEnabled } from '../app/live';
import { openingName } from '../app/opening';
import { S } from '../app/state';
import { emit, useGame } from '../app/store';
import { Badge, Icon } from './icons';
import { Figurine } from './pieces';

const FIG: Record<string, number> = { K: 6, Q: 5, R: 4, B: 3, N: 2 };

function Ply({ idx }: { idx: number }) {
  const p = S.plies[idx - 1], c = S.cls[idx], mm = /^([KQRBN])(.*)$/.exec(p.san);
  return (
    <button className={'ply' + (S.view === idx ? ' cur' : '')} onClick={() => nav(idx)}>
      {mm ? <><Figurine type={FIG[mm[1]]} /><span>{mm[2]}</span></> : <span>{p.san}</span>}
      {liveEnabled() && c && c.cls !== 'forced' && badgeVisible(idx) && <Badge cls={c.cls} />}
    </button>
  );
}

function MoveList() {
  const ref = useRef<HTMLDivElement>(null);
  const n = S.plies.length, off = S.startTurn === 1 ? 1 : 0, over = S.over;
  /* acompanha o lance atual */
  useLayoutEffect(() => {
    const ml = ref.current!;
    if (isLive()) { ml.scrollTop = ml.scrollHeight; return; }
    const cur = ml.querySelector('.ply.cur');
    if (!cur) return;
    const lr = ml.getBoundingClientRect(), cr = cur.getBoundingClientRect();
    if (cr.bottom > lr.bottom) ml.scrollTop += cr.bottom - lr.bottom + 8;
    else if (cr.top < lr.top) ml.scrollTop -= lr.top - cr.top + 8;
  }, [S.view, n, over, S.tab, S.gameId]);

  return (
    <div className="movelist" ref={ref} tabIndex={0} aria-label="Lista de lances">
      {!n && <div className="empty">Nenhum lance ainda.<br />Arraste uma peça ou toque nela e depois na casa de destino.</div>}
      {Array.from({ length: n ? Math.ceil((n + off) / 2) : 0 }, (_, i) => {
        const wi = i * 2 - off, bi = wi + 1;
        return (
          <div className="mv" key={i}>
            <span className="n">{S.startFull + i}.</span>
            {wi >= 0 ? <Ply idx={wi + 1} /> : <span className="ply">…</span>}
            {bi < n ? <Ply idx={bi + 1} /> : <span />}
          </div>
        );
      })}
      {over && (
        <div className="mv res">
          <span>
            <b>{over.result}</b> · {over.winner === -1 ? 'Empate ' : (over.winner === 0 ? 'Brancas' : 'Pretas') + ' venceram '}
            {over.kind === 'timeinsuf' ? 'por tempo (material insuficiente)' : REASON[over.kind]}
          </span>
        </div>
      )}
    </div>
  );
}

function Status() {
  let text: string, warn = false, spin = false;
  if (S.retry) text = 'Tentar de novo · encontre um lance melhor';
  else if (S.over) text = S.over.winner === -1 ? 'Partida empatada' : 'Fim de jogo · ' + S.over.result;
  else if (!isLive()) text = 'Revisando o lance ' + S.view + ' de ' + S.plies.length;
  else if (S.awaiting && S.card?.kind === 'mistake') { text = 'Escolha: tentar de novo ou continuar'; warn = true; }
  else if (S.awaiting) { text = 'Treinador analisando seu lance…'; spin = true; }
  else if (S.mode === 'ai' && S.thinking) { text = 'Computador pensando…'; spin = true; }
  else {
    text = S.mode === 'ai' ? 'Sua vez' : 'Vez das ' + (S.pos.turn === 0 ? 'Brancas' : 'Pretas');
    if (S.pos.inCheck()) { text += ' · Xeque!'; warn = true; }
  }
  return <div className={'status' + (warn ? ' warn' : '')}>{spin && <span className="spin" />}<span>{text}</span></div>;
}

function Confirm() {
  if (!S.confirm || S.over) return null;
  const who = S.pos.turn === 0 ? 'Brancas' : 'Pretas';
  const cancel = () => { S.confirm = null; emit(); };
  return (
    <div className="confirm">
      {S.confirm === 'resign' ? (
        <>
          <span>{S.mode === 'ai' ? 'Desistir da partida?' : who + ' desistem?'}</span>
          <button className="btn sm danger" onClick={resign}>Desistir</button>
          <button className="btn sm" onClick={cancel}>Cancelar</button>
        </>
      ) : (
        <>
          <span>Aceitam o empate?</span>
          <button className="btn sm" onClick={acceptDraw}>Aceitar</button>
          <button className="btn sm" onClick={cancel}>Recusar</button>
        </>
      )}
    </div>
  );
}

export function MovesPane() {
  useGame();
  const n = S.plies.length, busy = !!S.retry;
  const opening = S.startFen !== Chess.START_FEN ? 'Posição personalizada' : openingName() || (S.view ? 'Fora do repertório conhecido' : 'Posição inicial');
  return (
    <>
      <div className="opening"><Icon name="book" /><span>{opening}</span></div>
      <Status />
      <MoveList />
      <Confirm />
      <div className="nav">
        <button className="nav-btn" aria-label="Primeiro lance" disabled={busy || S.view === 0} onClick={() => nav(0)}><Icon name="first" /></button>
        <button className="nav-btn" aria-label="Lance anterior" disabled={busy || S.view === 0} onClick={() => nav(S.view - 1)}><Icon name="prev" /></button>
        <button className="nav-btn" aria-label="Próximo lance" disabled={busy || S.view >= n} onClick={() => nav(S.view + 1)}><Icon name="next" /></button>
        <button className="nav-btn" aria-label="Último lance" disabled={busy || S.view >= n} onClick={() => nav(n)}><Icon name="last" /></button>
      </div>
      <div className="actions">
        <button className="act" disabled={!!S.over || !isLive() || n < 1 || S.awaiting || busy} onClick={offerDraw}><span className="half">½</span>Empate</button>
        <button className="act" disabled={!!S.over || n < 1 || S.awaiting || busy} onClick={() => { S.confirm = 'resign'; emit(); }}><Icon name="flag" />Desistir</button>
        <button className="act" disabled={n < 1 || busy} onClick={undo}><Icon name="undo" />Desfazer</button>
        <button className="act" onClick={flipBoard}><Icon name="flip" />Girar</button>
      </div>
    </>
  );
}
