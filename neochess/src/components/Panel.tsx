import type { ComponentProps, ReactNode } from 'react';
import { setTab } from '../app/actions';
import { S } from '../app/state';
import { t as tx } from '../i18n';
import { useGame } from '../app/store';
import type { Tab } from '../app/types';
import { CoachCard } from './CoachCard';
import { CoachPane } from './CoachPane';
import { Icon } from './icons';
import { MovesPane } from './MovesPane';
import { NewGamePane } from './NewGamePane';
import { OpeningPane } from './OpeningPane';
import { OptionsPane } from './OptionsPane';
import { PuzzlePane } from './PuzzlePane';
import { ReviewPane } from './ReviewPane';

const TABS: { id: Tab; icon: ComponentProps<typeof Icon>['name']; content: () => ReactNode }[] = [
  { id: 'moves', icon: 'list', content: () => <MovesPane /> },
  { id: 'coach', icon: 'coach', content: () => <CoachPane /> },
  { id: 'review', icon: 'chart', content: () => <ReviewPane /> },
  { id: 'new', icon: 'plus', content: () => <NewGamePane /> },
  { id: 'info', icon: 'gear', content: () => <OptionsPane /> },
];

export function Panel() {
  useGame();
  /* puzzles e treino são páginas próprias (menu lateral): sem as abas da partida */
  const page = S.tab === 'puzzle' ? <PuzzlePane /> : S.tab === 'opening' ? <OpeningPane /> : null;
  return (
    <aside className="panel" aria-label={tx().app.panel}>
      {page ? (
        <>
          <h2 className="page-title">{S.tab === 'puzzle' ? tx().nav.puzzles : tx().train.title}</h2>
          <section className="pane on">{page}</section>
        </>
      ) : (
        <>
          <CoachCard />
          <div className="tabs" role="tablist">
            {TABS.map((t) => (
              <button key={t.id} className="tab" role="tab" aria-selected={S.tab === t.id} onClick={() => setTab(t.id)}>
                <Icon name={t.icon} />{tx().tabs[t.id as keyof ReturnType<typeof tx>['tabs']]}
              </button>
            ))}
          </div>
          {TABS.map((t) => (
            <section key={t.id} className={'pane' + (S.tab === t.id ? ' on' : '')} role="tabpanel">{t.content()}</section>
          ))}
        </>
      )}
    </aside>
  );
}
