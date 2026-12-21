/* Namespace global "App", configurações salvas e o estado da partida (App.S).
   Todos os módulos de js/app/ se penduram em App e leem/escrevem o estado aqui. */
(function () {
'use strict';
var App = window.App = window.App || {};

App.$ = function (s, r) { return (r || document).querySelector(s); };
App.$$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };

/* localStorage com try/catch: a página funciona mesmo sem armazenamento */
App.store = {
  get: function (k, d) { try { var v = localStorage.getItem('minixadrez.' + k); return v === null ? d : JSON.parse(v); } catch (e) { return d; } },
  set: function (k, v) { try { localStorage.setItem('minixadrez.' + k, JSON.stringify(v)); } catch (e) {} }
};

App.TCS = [
  { label: 'Sem relógio', base: 0, inc: 0 }, { label: '1 min', base: 60, inc: 0 }, { label: '3 | 2', base: 180, inc: 2 },
  { label: '5 min', base: 300, inc: 0 }, { label: '10 min', base: 600, inc: 0 }, { label: '15 | 10', base: 900, inc: 10 }
];
App.LEVEL_NAMES = ['', 'Iniciante', 'Fácil', 'Médio', 'Difícil', 'Mestre'];
App.LEVEL_HINTS = ['',
  'Joga rápido e comete erros grosseiros. Bom para aprender os movimentos.',
  'Vê ameaças simples, mas ainda deixa peças penduradas.',
  'Calcula poucos lances à frente e raramente erra no básico.',
  'Calcula vários lances com busca profunda. Exige atenção.',
  'Pensa mais tempo e busca mais fundo. Joga sem erros táticos simples.'];

/* orçamento da revisão: profundidade e tempo por posição (ms) */
App.REVIEW_PRESETS = {
  fast: { label: 'Rápida', depth: 10, timeMs: 350, secondMs: 200 },
  deep: { label: 'Profunda', depth: 14, timeMs: 1100, secondMs: 600 }
};

/* configurações persistentes */
var st = App.store;
App.cfg = {
  mode: st.get('mode', 'ai'), color: st.get('color', 'white'), level: st.get('level', 3), tc: st.get('tc', 0),
  board: st.get('board', 'laranja'),
  live: st.get('live', true),             // análise em tempo real (barra, selos, linhas do motor)
  coach: st.get('coach', true),           // treinador
  coachLevel: st.get('coachLevel', 'mistake'),   // avisar a partir de: inaccuracy | mistake | blunder
  threats: st.get('threats', true),       // desenhar ameaças do adversário
  reviewDepth: st.get('reviewDepth', 'fast')
};
App.saveCfg = function (k) { st.set(k, App.cfg[k]); };

/* estado da partida e da interface */
App.S = {
  gameId: 0,
  pos: null, startFen: '', startTurn: 0, startFull: 1,
  plies: [],            // [{ m, san, color, cap }]
  views: [],            // uma por posição: { board, from, to, check }
  view: 0,              // posição que está sendo exibida (0 = inicial)
  mode: 'ai', human: 0, level: 3, tc: App.TCS[0],
  clocks: [0, 0], lastTick: 0, over: null, flipped: false,
  thinking: false, searchId: 0,
  awaiting: false,      // esperando o veredito do treinador (relógio pausado, tabuleiro travado)
  an: [],               // an[k] = análise da posição após k lances: { score, depth, best, pv, second, final }
  cls: [],              // cls[k] = classificação do lance k (1..n): { cls, loss, ... }
  feed: [],             // comentários do treinador
  card: null,           // cartão atual do treinador
  hint: { level: 0, k: -1 },
  review: { state: 'idle', done: 0, total: 0, summary: null },
  retry: null,          // modo "tentar de novo" da revisão
  arrowsExtra: [],      // setas pedidas pelo usuário (melhor lance, dica)
  sound: st.get('sound', true), showEval: st.get('eval', true)
};
})();
