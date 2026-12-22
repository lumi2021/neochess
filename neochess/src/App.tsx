import { useEffect } from 'react';
import { openNewGame, setSound, setTab } from './app/actions';
import { board, cancelPromo, clearSelection } from './app/board-model';
import * as coach from './app/coach';
import { cfg } from './app/config';
import { flipBoard, nav } from './app/game';
import { S } from './app/state';
import { useGame } from './app/store';
import { Board } from './components/Board';
import { EvalBar } from './components/EvalBar';
import { Icon } from './components/icons';
import { Panel } from './components/Panel';
import { Piece, PieceDefs } from './components/pieces';
import { Player } from './components/Players';

function useShortcuts() {
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      const tag = ((e.target as HTMLElement).tagName || '').toLowerCase();
      if (tag === 'input' || tag === 'textarea' || e.ctrlKey || e.metaKey || e.altKey) return;
      if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') { nav(S.view - 1); e.preventDefault(); }
      else if (e.key === 'ArrowRight' || e.key === 'ArrowDown') { nav(S.view + 1); e.preventDefault(); }
      else if (e.key === 'Home') { nav(0); e.preventDefault(); }
      else if (e.key === 'End') { nav(S.plies.length); e.preventDefault(); }
      else if (e.key === 'f' || e.key === 'F') flipBoard();
      else if (e.key === 'h' || e.key === 'H') coach.hint();
      else if (e.key === 'Escape') { if (board.promo) cancelPromo(); else clearSelection(); }
    }
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, []);
}

function Rail() {
  useGame();
  return (
    <nav className="rail" aria-label="Atalhos">
      <div className="logo" aria-hidden="true"><Piece code={Chess.P} /></div>
      <button className="rail-btn" title="Nova partida" aria-label="Nova partida" onClick={openNewGame}><Icon name="plus" /></button>
      <button className="rail-btn" title="Girar tabuleiro (F)" aria-label="Girar tabuleiro" onClick={flipBoard}><Icon name="flip" /></button>
      <button className="rail-btn" title="Som" aria-label="Som" aria-pressed={S.sound} onClick={() => setSound(!S.sound)}><Icon name={S.sound ? 'vol' : 'mute'} /></button>
      <span className="grow" />
      <button className="rail-btn" title="Opções" aria-label="Opções" onClick={() => setTab('info')}><Icon name="gear" /></button>
    </nav>
  );
}

export function App() {
  useGame();
  useShortcuts();
  return (
    <>
      <PieceDefs />
      <div className="app" data-board={cfg.board}>
        <Rail />
        <main className="stage">
          <section className="board-col" aria-label="Tabuleiro">
            <div className="board-stack">
              <Player position="top" />
              <div className="board-row">
                <EvalBar />
                <Board />
              </div>
              <Player position="bottom" />
            </div>
          </section>
          <Panel />
        </main>
      </div>
    </>
  );
}
