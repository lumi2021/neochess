/* Endereços: "/" é a partida, "/puzzles[/tipo]" os puzzles e "/openings[/abertura]" o treino.
   O estado (S) é quem manda; a URL o acompanha, e voltar/avançar do navegador aplicam a URL ao estado. */
import { setTab } from './actions';
import { resumeGame } from './game';
import { closePuzzle, GROUPS, openPuzzle } from './puzzle';
import { S } from './state';
import { emit, gameStore } from './store';
import { closeTrain, findOpening, openTrain } from './train';
import type { PuzzleKind } from './types';

export type Page = 'game' | 'puzzles' | 'openings';
const BASE = import.meta.env.BASE_URL.replace(/\/$/, '');
export const href = (path: string) => BASE + path;
export const currentPage = (): Page => (S.tab === 'puzzle' ? 'puzzles' : S.tab === 'opening' ? 'openings' : 'game');
export const PAGE_PATH: Record<Page, string> = { game: '/', puzzles: '/puzzles', openings: '/openings' };

function pathOf() {
  const page = currentPage(), arg = page === 'puzzles' ? S.puzzle?.kind : page === 'openings' ? S.train?.id : undefined;
  return href(PAGE_PATH[page] + (arg ? '/' + arg : ''));
}

let applying = false;
function apply(path: string) {
  const [page, arg] = path.slice(BASE.length).split('/').filter(Boolean);
  applying = true;
  try {
    if (page === 'puzzles') {
      setTab('puzzle');
      const kind = GROUPS.flatMap((g) => g.kinds).find((k) => k === arg) as PuzzleKind | undefined;
      if (!kind) closePuzzle(resumeGame);
      else if (S.puzzle?.kind !== kind) openPuzzle(kind);
    } else if (page === 'openings') {
      setTab('opening');
      if (!arg || !findOpening(arg)) closeTrain(resumeGame);
      else if (S.train?.id !== arg) openTrain(arg);
    } else if (currentPage() !== 'game') setTab('moves');
    emit();
  } finally { applying = false; }
}

export function navigate(path: string) {
  if (href(path) !== location.pathname) history.pushState(null, '', href(path));
  apply(href(path));
}

export function initRouter() {
  apply(location.pathname);
  history.replaceState(null, '', pathOf());
  gameStore.subscribe(() => { if (!applying && location.pathname !== pathOf()) history.pushState(null, '', pathOf()); });
  addEventListener('popstate', () => { apply(location.pathname); });
}
