/* Ações de configuração disparadas pelos componentes. */
import { setLang, type Lang } from '../i18n';
import * as coach from './coach';
import { cfg, setCfg, storage } from './config';
import { refresh, resumeGame } from './game';
import { closePuzzle } from './puzzle';
import { closeTrain } from './train';
import { focus, stopLive } from './live';
import { sfx } from './sound';
import { S } from './state';
import { emit } from './store';
import type { Tab } from './types';

export function setTab(tab: Tab) {
  S.tab = tab;
  if (tab !== 'puzzle') closePuzzle(resumeGame);
  if (tab !== 'opening') closeTrain(resumeGame);
  emit();
}
export function openNewGame() { S.result = null; setTab('new'); }

export function setSound(v: boolean) { S.sound = v; storage.set('sound', v); emit(); if (v) sfx('start'); }

export function toggleAnalysis(key: 'live' | 'coach', value: boolean) {
  setCfg(key, value);
  if (key === 'live') { if (value) focus(S.view); else if (!cfg.coach) stopLive(); }
  else {
    if (value) { focus(S.view); coach.welcome(); } else { coach.cancelPrompt(); S.card = null; }
    if (!value && !cfg.live) stopLive();
    S.arrowsExtra = [];
  }
  refresh();
}
export function setLanguage(v: Lang) { setLang(v); refresh(); }
export function setThreats(v: boolean) { setCfg('threats', v); refresh(); }
