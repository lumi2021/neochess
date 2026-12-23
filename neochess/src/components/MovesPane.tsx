/* Abertura, status, lista de lances, confirmação, navegação e ações. */
import { useLayoutEffect, useRef } from 'react';
import { badgeVisible } from '../app/coach';
import { acceptDraw, flipBoard, isLive, nav, offerDraw, resign, undo } from '../app/game';
import { liveEnabled } from '../app/live';
import { openingName } from '../app/opening';
import { isAnalyzed } from '../app/report';
import { S } from '../app/state';
import { emit, useGame } from '../app/store';
import { t } from '../i18n';
import { Badge, Icon } from './icons';
import { Figurine } from './pieces';

const FIG: Record<string, number> = { K: 6, Q: 5, R: 4, B: 3, N: 2 };

function Ply({ idx }: { idx: number }) {
  const p = S.plies[idx - 1], c = S.cls[idx], mm = /^([KQRBN])(.*)$/.exec(p.san);
  return (
    <button className={'ply' + (S.view === idx ? ' cur' : '')} onClick={() => nav(idx)}>
      {mm ? <><Figurine type={FIG[mm[1]]} /><span>{mm[2]}</span></> : <span>{p.san}</span>}
      {liveEnabled() && c && c.cls !== 'forced' && badgeVisible(idx) && isAnalyzed(idx) && <Badge cls={c.cls} />}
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
    <div className="movelist" ref={ref} tabIndex={0} aria-label={t().moves.list}>
      {!n && <div className="empty">{t().moves.empty}<br />{t().moves.emptyHint}</div>}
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
            <b>{over.result}</b> · {over.winner === -1 ? t().moves.drawn : t().moves.won(over.winner === 0)}{' '}
            {over.kind === 'timeinsuf' ? t().moves.timeInsufficient : t().reason[over.kind]}
          </span>
        </div>
      )}
    </div>
  );
}

function Status() {
  let text: string, warn = false, spin = false;
  const m = t().moves;
  if (S.retry) text = m.retry;
  else if (S.over) text = S.over.winner === -1 ? m.drawnGame : m.gameOver(S.over.result);
  else if (!isLive()) text = m.reviewing(S.view, S.plies.length);
  else if (S.awaiting && S.card?.kind === 'mistake') { text = m.choose; warn = true; }
  else if (S.awaiting) { text = m.coachThinking; spin = true; }
  else if (S.mode === 'ai' && S.thinking) { text = m.cpuThinking; spin = true; }
  else {
    text = S.mode === 'ai' ? m.yourTurn : m.turnOf(S.pos.turn === 0);
    if (S.pos.inCheck()) { text += ' · ' + m.check; warn = true; }
  }
  return <div className={'status' + (warn ? ' warn' : '')}>{spin && <span className="spin" />}<span>{text}</span></div>;
}

function Confirm() {
  if (!S.confirm || S.over) return null;
  const m = t().moves;
  const cancel = () => { S.confirm = null; emit(); };
  return (
    <div className="confirm">
      {S.confirm === 'resign' ? (
        <>
          <span>{S.mode === 'ai' ? m.resignAsk : m.resignAskPvp(S.pos.turn === 0)}</span>
          <button className="btn sm danger" onClick={resign}>{m.resign}</button>
          <button className="btn sm" onClick={cancel}>{t().cancel}</button>
        </>
      ) : (
        <>
          <span>{m.acceptAsk}</span>
          <button className="btn sm" onClick={acceptDraw}>{m.accept}</button>
          <button className="btn sm" onClick={cancel}>{m.decline}</button>
        </>
      )}
    </div>
  );
}

export function NavButtons() {
  const n = S.plies.length, busy = !!S.retry;
  return (
    <div className="nav">
      <button className="nav-btn" aria-label={t().moves.first} disabled={busy || S.view === 0} onClick={() => nav(0)}><Icon name="first" /></button>
      <button className="nav-btn" aria-label={t().moves.prev} disabled={busy || S.view === 0} onClick={() => nav(S.view - 1)}><Icon name="prev" /></button>
      <button className="nav-btn" aria-label={t().moves.next} disabled={busy || S.view >= n} onClick={() => nav(S.view + 1)}><Icon name="next" /></button>
      <button className="nav-btn" aria-label={t().moves.last} disabled={busy || S.view >= n} onClick={() => nav(n)}><Icon name="last" /></button>
    </div>
  );
}

export function MovesPane() {
  useGame();
  const n = S.plies.length, busy = !!S.retry;
  const m = t().moves;
  const opening = S.startFen !== Chess.START_FEN ? m.custom : openingName() || (S.view ? m.outOfBook : m.start);
  return (
    <>
      <div className="opening"><Icon name="book" /><span>{opening}</span></div>
      <Status />
      <MoveList />
      <Confirm />
      <NavButtons />
      <div className="actions">
        <button className="act" disabled={!!S.over || !isLive() || n < 1 || S.awaiting || busy} onClick={offerDraw}><span className="half">½</span>{t().draw}</button>
        <button className="act" disabled={!!S.over || n < 1 || S.awaiting || busy} onClick={() => { S.confirm = 'resign'; emit(); }}><Icon name="flag" />{m.resign}</button>
        <button className="act" disabled={n < 1 || busy} onClick={undo}><Icon name="undo" />{m.undo}</button>
        <button className="act" onClick={flipBoard}><Icon name="flip" />{m.flip}</button>
      </div>
    </>
  );
}
