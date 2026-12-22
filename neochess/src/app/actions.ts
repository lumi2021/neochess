/* Ações de configuração disparadas pelos componentes. */
import * as coach from './coach';
import { cfg, setCfg, storage } from './config';
import { refresh } from './game';
import { focus, stopLive } from './live';
import { sfx } from './sound';
import { S } from './state';
import { emit } from './store';
import type { Tab } from './types';

export function setTab(tab: Tab) { S.tab = tab; emit(); }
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
export function setThreats(v: boolean) { setCfg('threats', v); refresh(); }
