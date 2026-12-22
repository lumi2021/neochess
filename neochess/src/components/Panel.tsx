import type { ComponentProps, ReactNode } from 'react';
import { setTab } from '../app/actions';
import { S } from '../app/state';
import { useGame } from '../app/store';
import type { Tab } from '../app/types';
import { CoachCard } from './CoachCard';
import { CoachPane } from './CoachPane';
import { Icon } from './icons';
import { MovesPane } from './MovesPane';
import { NewGamePane } from './NewGamePane';
import { OptionsPane } from './OptionsPane';
import { ReviewPane } from './ReviewPane';

const TABS: { id: Tab; label: string; icon: ComponentProps<typeof Icon>['name']; content: () => ReactNode }[] = [
  { id: 'moves', label: 'Lances', icon: 'list', content: () => <MovesPane /> },
  { id: 'coach', label: 'Treinador', icon: 'coach', content: () => <CoachPane /> },
  { id: 'review', label: 'Revisão', icon: 'chart', content: () => <ReviewPane /> },
  { id: 'new', label: 'Novo', icon: 'plus', content: () => <NewGamePane /> },
  { id: 'info', label: 'Opções', icon: 'gear', content: () => <OptionsPane /> },
];

export function Panel() {
  useGame();
  return (
    <aside className="panel" aria-label="Painel da partida">
      <CoachCard />
      <div className="tabs" role="tablist">
        {TABS.map((t) => (
          <button key={t.id} className="tab" role="tab" aria-selected={S.tab === t.id} onClick={() => setTab(t.id)}>
            <Icon name={t.icon} />{t.label}
          </button>
        ))}
      </div>
      {TABS.map((t) => (
        <section key={t.id} className={'pane' + (S.tab === t.id ? ' on' : '')} role="tabpanel">{t.content()}</section>
      ))}
    </aside>
  );
}
