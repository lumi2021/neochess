import type { TimeControl } from './types';

/* localStorage com try/catch: a página funciona mesmo sem armazenamento */
export const storage = {
  get<T>(k: string, d: T): T {
    try { const v = localStorage.getItem('minixadrez.' + k); return v === null ? d : (JSON.parse(v) as T); } catch { return d; }
  },
  set(k: string, v: unknown) { try { localStorage.setItem('minixadrez.' + k, JSON.stringify(v)); } catch { /* sem armazenamento */ } },
};

export const TCS: TimeControl[] = [
  { label: 'Sem relógio', base: 0, inc: 0 }, { label: '1 min', base: 60, inc: 0 }, { label: '3 | 2', base: 180, inc: 2 },
  { label: '5 min', base: 300, inc: 0 }, { label: '10 min', base: 600, inc: 0 }, { label: '15 | 10', base: 900, inc: 10 },
];
export const LEVEL_NAMES = ['', 'Iniciante', 'Fácil', 'Médio', 'Difícil', 'Mestre'];
export const LEVEL_HINTS = ['',
  'Joga rápido e comete erros grosseiros. Bom para aprender os movimentos.',
  'Vê ameaças simples, mas ainda deixa peças penduradas.',
  'Calcula poucos lances à frente e raramente erra no básico.',
  'Calcula vários lances com busca profunda. Exige atenção.',
  'Pensa mais tempo e busca mais fundo. Joga sem erros táticos simples.'];

/* orçamento da revisão: profundidade e tempo por posição (ms) */
export const REVIEW_PRESETS = {
  fast: { label: 'Rápida', depth: 10, timeMs: 350, secondMs: 200 },
  deep: { label: 'Profunda', depth: 14, timeMs: 1100, secondMs: 600 },
};
export type ReviewDepth = keyof typeof REVIEW_PRESETS;

export const REASON: Record<string, string> = {
  checkmate: 'por xeque-mate', timeout: 'por tempo esgotado', resign: 'por desistência', stalemate: 'por afogamento',
  insufficient: 'por material insuficiente', fifty: 'pela regra dos 50 lances', threefold: 'por tripla repetição',
  agreement: 'por acordo', pgn: 'segundo o PGN', timeinsuf: 'tempo esgotado, mas o adversário não tem material para dar mate',
};

export interface Config {
  mode: 'ai' | 'pvp';
  color: 'white' | 'random' | 'black';
  level: number;
  tc: number;
  board: 'laranja' | 'verde' | 'azul';
  live: boolean;      // análise em tempo real (barra, selos, linhas do motor)
  coach: boolean;     // treinador
  coachStyle: 'calm' | 'normal' | 'strict';   // quanto o treinador perdoa
  threats: boolean;   // desenhar ameaças do adversário
  reviewDepth: ReviewDepth;
}
export const cfg: Config = {
  mode: storage.get('mode', 'ai'), color: storage.get('color', 'white'), level: storage.get('level', 3), tc: storage.get('tc', 0),
  board: storage.get('board', 'laranja'), live: storage.get('live', true), coach: storage.get('coach', true),
  coachStyle: storage.get('coachStyle', 'normal'), threats: storage.get('threats', true), reviewDepth: storage.get('reviewDepth', 'fast'),
};
export function setCfg<K extends keyof Config>(key: K, value: Config[K]) { cfg[key] = value; storage.set(key, value); }
