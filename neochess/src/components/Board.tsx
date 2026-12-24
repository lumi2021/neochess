/* Tabuleiro: casas, peças animadas, arrastar/clicar, destaques, setas, selos, promoção, resultado e aviso. */
import { memo, useLayoutEffect, useRef, type PointerEvent as ReactPointerEvent, type CSSProperties } from 'react';
import { openNewGame, setTab } from '../app/actions';
import { board, cancelPromo, clearSelection, select } from '../app/board-model';
import { rematch } from '../app/game';
import { startReview } from '../app/review';
import { S } from '../app/state';
import { emit, useGame } from '../app/store';
import { currentTool } from '../app/read';
import type { Arrow } from '../app/types';
import { t as tx, tr } from '../i18n';
import { Badge } from './icons';
import { Piece } from './pieces';

/* ---------- geometria ---------- */
function xy(sq: number) { const f = sq & 7, r = sq >> 3; return S.flipped ? { c: 7 - f, r } : { c: f, r: 7 - r }; }
function transformOf(sq: number) { const p = xy(sq); return `translate(${p.c * 100}%,${p.r * 100}%)`; }
function sqFromPoint(rect: DOMRect, x: number, y: number) {
  const c = Math.floor((x - rect.left) / rect.width * 8), r = Math.floor((y - rect.top) / rect.height * 8);
  if (c < 0 || c > 7 || r < 0 || r > 7) return -1;
  return S.flipped ? r * 8 + (7 - c) : (7 - r) * 8 + c;
}

const Squares = memo(function Squares({ flipped }: { flipped: boolean }) {
  return (
    <div className="squares">
      {Array.from({ length: 64 }, (_, i) => {
        const row = i >> 3, col = i & 7, sq = flipped ? row * 8 + (7 - col) : (7 - row) * 8 + col;
        const f = sq & 7, r = sq >> 3;
        return (
          <div key={i} className={'sq ' + ((f + r) & 1 ? 'l' : 'd')}>
            {col === 0 && <i className="rk">{r + 1}</i>}
            {row === 7 && <i className="fl">{'abcdefgh'[f]}</i>}
          </div>
        );
      })}
    </div>
  );
});

function Highlights() {
  const v = board.shown, sel = board.sel;
  const box = (sq: number, cls: string, key: string) => {
    const p = xy(sq);
    return <div key={key} className={'h ' + cls} style={{ left: p.c * 12.5 + '%', top: p.r * 12.5 + '%' }} />;
  };
  return (
    <div className="layer">
      {v && v.from >= 0 && [box(v.from, 'last', 'from'), box(v.to, 'last', 'to')]}
      {v?.marks.map((m) => box(m.sq, m.kind, 'mark' + m.sq))}
      {v && v.check >= 0 && box(v.check, 'check', 'check')}
      {sel.sq >= 0 && box(sel.sq, 'sel', 'sel')}
      {sel.sq >= 0 && Object.entries(sel.targets).map(([t, cap]) => box(+t, cap ? 'ring' : 'dot', 't' + t))}
      {sel.sq >= 0 && sel.targets[sel.hover] !== undefined && box(sel.hover, 'hover', 'hover')}
    </div>
  );
}

/* contorno de uma seta em L, para o salto do cavalo: primeiro as duas casas, depois a uma */
function knightArrow(x1: number, y1: number, x2: number, y2: number, head: number, hw: number, sw: number) {
  const dx = x2 - x1, dy = y2 - y1, wide = Math.abs(dx) > Math.abs(dy);
  const u = wide ? [Math.sign(dx), 0] : [0, Math.sign(dy)];   // direção da perna longa
  const v = wide ? [0, Math.sign(dy)] : [Math.sign(dx), 0];   // direção da perna curta
  const corner = wide ? [x2, y1] : [x1, y2], start = [x1 + u[0] * .18, y1 + u[1] * .18], base = [x2 - v[0] * head, y2 - v[1] * head];
  const at = (p: number[], a: number, b: number) => [p[0] + u[0] * a + v[0] * b, p[1] + u[1] * a + v[1] * b];
  return {
    points: [at(start, 0, -sw), at(corner, sw, -sw), at(base, sw, 0), at(base, hw, 0), [x2, y2],
             at(base, -hw, 0), at(base, -sw, 0), at(corner, -sw, sw), at(start, 0, sw)],
    middle: at([x1, y1], 1.2, 0),
  };
}

/* setas de centro a centro (coordenadas em casas; viewBox 8x8). As da leitura do tabuleiro são mais
   finas, porque são muitas; na correção levam ✓, ✕ ou ? no meio. */
const RELATIONS: Arrow['kind'][] = ['check', 'active', 'passive', 'defense', 'pin'];
const STATE_SIGN = { ok: '✓', wrong: '✕', miss: '?' };

function Arrows() {
  let list: Arrow[] = board.shown?.arrows ?? [];
  const d = board.draft, tool = currentTool();
  if (d && d.from !== d.to && tool !== 'loose') list = [...list, { from: d.from, to: d.to, kind: tool }];
  return (
    <div className="layer arrows">
      {list.length > 0 && (
        <svg viewBox="0 0 8 8" preserveAspectRatio="none" aria-hidden="true">
          {list.map((a, i) => {
            const f = xy(a.from), t = xy(a.to), rel = RELATIONS.includes(a.kind);
            let x1 = f.c + .5, y1 = f.r + .5, x2 = t.c + .5, y2 = t.r + .5;
            const dx = x2 - x1, dy = y2 - y1, len = Math.hypot(dx, dy);
            if (len < .01) return null;
            const ux = dx / len, uy = dy / len, nx = -uy, ny = ux;
            const head = rel ? .27 : .36, hw = rel ? .14 : .2, sw = rel ? .045 : .085;
            const knight = Math.abs(Math.round(dx * dy)) === 2;
            /* ida e volta entre as mesmas casas (ataques mútuos, defesas mútuas) ficam lado a lado */
            const off = rel && !knight && list.some((b) => b.from === a.to && b.to === a.from) ? .12 : 0;
            x1 += nx * off; x2 += nx * off; y1 += ny * off; y2 += ny * off;
            const bx = x2 - ux * head, by = y2 - uy * head, sx = x1 + ux * .18, sy = y1 + uy * .18;
            const bent = knight ? knightArrow(x1, y1, x2, y2, head, hw, sw) : null;
            const pts = bent ? bent.points : [[sx + nx * sw, sy + ny * sw], [bx + nx * sw, by + ny * sw], [bx + nx * hw, by + ny * hw], [x2, y2],
                         [bx - nx * hw, by - ny * hw], [bx - nx * sw, by - ny * sw], [sx - nx * sw, sy - ny * sw]];
            const via = a.via === undefined ? null : xy(a.via);
            const [mx, my] = bent ? bent.middle : [x1 + dx * .55, y1 + dy * .55];
            return (
              <g key={i} className={a.state ?? ''}>
                <polygon className={'ar ' + a.kind} points={pts.map((p) => p[0].toFixed(3) + ',' + p[1].toFixed(3)).join(' ')} />
                {via && <circle className="ar-via" cx={via.c + .5} cy={via.r + .5} r=".42" />}
                {a.state && (
                  <g className="ar-tag">
                    <circle className={a.state} cx={mx} cy={my} r=".13" />
                    <text x={mx} y={my}>{STATE_SIGN[a.state]}</text>
                  </g>
                )}
              </g>
            );
          })}
        </svg>
      )}
    </div>
  );
}

function SquareBadge() {
  const b = board.shown?.badge;
  if (!b) return <div className="layer" />;
  const p = xy(b.sq);
  return (
    <div className="layer">
      <div className="sqbadge" style={{ left: (p.c + 1) * 12.5 + '%', top: p.r * 12.5 + '%' }}><Badge cls={b.cls} /></div>
    </div>
  );
}

function Promotion() {
  const promo = board.promo, ctrl = board.ctrl;
  if (!promo || !ctrl) return null;
  const color = ctrl.turn(), p = xy(promo.to), up = p.r > 3;
  const choose = (e: ReactPointerEvent, t: number) => {
    e.stopPropagation();
    const m = ctrl.legal().find((x) => (x & 63) === promo.from && ((x >> 6) & 63) === promo.to && ((x >> 12) & 15) === t);
    board.promo = null; clearSelection(); if (m) ctrl.onMove(m);
  };
  return (
    <div className={'promo' + (up ? ' up' : '')} style={{ left: p.c * 12.5 + '%', [up ? 'bottom' : 'top']: 0 }}>
      {[Chess.Q, Chess.N, Chess.R, Chess.B].map((t) => (
        <button key={t} aria-label={tx().board.pieces[t]} onPointerDown={(e) => choose(e, t)}><Piece code={t | (color << 3)} /></button>
      ))}
      <button className="x" onPointerDown={(e) => { e.stopPropagation(); cancelPromo(); }}>{tx().cancel}</button>
    </div>
  );
}

function Result() {
  const r = S.puzzle || S.train ? null : S.result;
  return (
    <div className="result" hidden={!r}>
      <div className="result-card" role="dialog" aria-labelledby="resTitle">
        <h2 id="resTitle">{r && tr(r.title)}</h2>
        <p>{r && tr(r.sub)}</p>
        <div className="result-actions">
          <button className="btn primary" onClick={rematch}>{tx().board.rematch}</button>
          <button className="btn" onClick={() => { S.result = null; setTab('review'); if (S.review.state !== 'done') startReview(); }}>{tx().board.review}</button>
          <button className="btn" onClick={openNewGame}>{tx().board.newGame}</button>
          <button className="btn" onClick={() => { S.result = null; emit(); }}>{tx().board.view}</button>
        </div>
      </div>
    </div>
  );
}

interface Drag { sq: number; el: HTMLElement; x: number; y: number; moved: boolean; was: boolean; id: number }

export function Board() {
  useGame();
  const boardRef = useRef<HTMLDivElement>(null);
  const piecesRef = useRef<HTMLDivElement>(null);
  const drag = useRef<Drag | null>(null);
  const drawFrom = useRef(-1);   // modo de marcação: casa onde o toque começou
  const lastFlip = useRef(S.flipped);

  /* girar o tabuleiro não deve animar as peças */
  useLayoutEffect(() => {
    if (lastFlip.current === S.flipped) return;
    lastFlip.current = S.flipped;
    const els = Array.from(piecesRef.current!.children) as HTMLElement[];
    els.forEach((el) => { el.style.transition = 'none'; });
    void piecesRef.current!.offsetWidth;
    els.forEach((el) => { el.style.transition = ''; });
  });

  const rect = () => piecesRef.current!.getBoundingClientRect();

  /* devolve a peça arrastada à sua casa (o React não reescreve um style que não mudou) */
  function putBack(d: Drag) {
    d.el.classList.remove('drag');
    d.el.style.transform = transformOf(d.sq);
  }
  function tryMove(from: number, to: number, d: Drag | null) {
    const ctrl = board.ctrl!;
    const cands = ctrl.legal().filter((m) => (m & 63) === from && ((m >> 6) & 63) === to);
    if (!cands.length) return;
    if (cands.length > 1) { if (d) putBack(d); board.promo = { from, to }; emit(); return; }
    d?.el.classList.remove('drag');
    clearSelection();
    ctrl.onMove(cands[0]);
  }

  function onPointerDown(e: ReactPointerEvent) {
    const ctrl = board.ctrl;
    if (e.button > 0 || !ctrl) return;
    if (board.promo) { cancelPromo(); return; }
    const sq = sqFromPoint(rect(), e.clientX, e.clientY);
    if (sq < 0) return;
    if (ctrl.draw) {
      drawFrom.current = sq; board.draft = { from: sq, to: sq };
      try { boardRef.current!.setPointerCapture(e.pointerId); } catch { /* ignora */ }
      emit(); return;
    }
    if (!ctrl.canPlay()) return;
    if (board.sel.sq >= 0 && board.sel.targets[sq] !== undefined) { tryMove(board.sel.sq, sq, null); return; }
    const p = ctrl.board()[sq];
    if (p && (p >> 3) === ctrl.turn()) {
      const was = board.sel.sq === sq;
      select(sq);
      const el = piecesRef.current!.querySelector<HTMLElement>(`[data-sq="${sq}"]`);
      if (!el) return;
      drag.current = { sq, el, x: e.clientX, y: e.clientY, moved: false, was, id: e.pointerId };
      try { boardRef.current!.setPointerCapture(e.pointerId); } catch { /* ignora */ }
    } else if (board.sel.sq >= 0) clearSelection();
  }
  function onPointerMove(e: ReactPointerEvent) {
    if (drawFrom.current >= 0) {
      const to = sqFromPoint(rect(), e.clientX, e.clientY);
      if (to >= 0 && board.draft && to !== board.draft.to) { board.draft = { from: drawFrom.current, to }; emit(); }
      return;
    }
    const d = drag.current;
    if (!d) return;
    if (!d.moved && Math.abs(e.clientX - d.x) + Math.abs(e.clientY - d.y) > 6) {
      d.moved = true; d.el.classList.add('drag'); boardRef.current!.classList.add('dragging');
    }
    if (!d.moved) return;
    const rc = rect(), size = rc.width / 8;
    d.el.style.transform = `translate(${e.clientX - rc.left - size / 2}px,${e.clientY - rc.top - size / 2}px)`;
    const h = sqFromPoint(rc, e.clientX, e.clientY);
    if (h !== board.sel.hover) { board.sel.hover = h; emit(); }
  }
  function onPointerUp(e: ReactPointerEvent) {
    if (drawFrom.current >= 0) {
      const from = drawFrom.current, to = sqFromPoint(rect(), e.clientX, e.clientY);
      drawFrom.current = -1; board.draft = null;
      if (to >= 0) board.ctrl?.draw?.(from, to); else emit();
      return;
    }
    const d = drag.current;
    if (!d) return;
    drag.current = null; boardRef.current!.classList.remove('dragging');
    try { boardRef.current!.releasePointerCapture(d.id); } catch { /* ignora */ }
    if (d.moved) {
      const to = sqFromPoint(rect(), e.clientX, e.clientY);
      board.sel.hover = -1;
      if (to >= 0 && board.sel.targets[to] !== undefined) tryMove(d.sq, to, d);
      else { putBack(d); emit(); }
    } else if (d.was) clearSelection();
  }
  function onPointerCancel() {
    if (drawFrom.current >= 0) { drawFrom.current = -1; board.draft = null; emit(); }
    if (drag.current) putBack(drag.current);
    drag.current = null; boardRef.current!.classList.remove('dragging');
  }

  return (
    <div className="board" ref={boardRef} onPointerDown={onPointerDown} onPointerMove={onPointerMove} onPointerUp={onPointerUp} onPointerCancel={onPointerCancel}>
      <Squares flipped={S.flipped} />
      <Highlights />
      <div className="layer" ref={piecesRef} style={board.anim ? ({ '--anim': board.anim + 'ms' } as CSSProperties) : undefined}>
        {board.pieces.map((p) => (
          <div key={p.id} className={'piece' + (p.gone ? ' gone' : '') + (p.appear ? ' appear' : '')} data-sq={p.gone ? undefined : p.sq} style={{ transform: transformOf(p.sq) }}>
            <Piece code={p.code} />
          </div>
        ))}
      </div>
      <Arrows />
      <SquareBadge />
      <Promotion />
      <Result />
      <div className={'toast' + (board.toast.show ? ' show' : '')} role="status" aria-live="polite">{board.toast.msg}</div>
    </div>
  );
}
