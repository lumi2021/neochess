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
import { OptionsPane } from './OptionsPane';
import { PuzzlePane } from './PuzzlePane';
import { ReviewPane } from './ReviewPane';

const TABS: { id: Tab; icon: ComponentProps<typeof Icon>['name']; content: () => ReactNode }[] = [
  { id: 'moves', icon: 'list', content: () => <MovesPane /> },
  { id: 'coach', icon: 'coach', content: () => <CoachPane /> },
  { id: 'review', icon: 'chart', content: () => <ReviewPane /> },
  { id: 'puzzle', icon: 'puzzle', content: () => <PuzzlePane /> },
  { id: 'new', icon: 'plus', content: () => <NewGamePane /> },
  { id: 'info', icon: 'gear', content: () => <OptionsPane /> },
];

export function Panel() {
  useGame();
  return (
    <aside className="panel" aria-label={tx().app.panel}>
      {!S.puzzle && <CoachCard />}
      <div className="tabs" role="tablist">
        {TABS.map((t) => (
          <button key={t.id} className="tab" role="tab" aria-selected={S.tab === t.id} onClick={() => setTab(t.id)}>
            <Icon name={t.icon} />{tx().tabs[t.id]}
          </button>
        ))}
      </div>
      {TABS.map((t) => (
        <section key={t.id} className={'pane' + (S.tab === t.id ? ' on' : '')} role="tabpanel">{t.content()}</section>
      ))}
    </aside>
  );
}
