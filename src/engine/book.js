/* Aberturas: nomes (para a interface e para marcar lances "teóricos") e um pequeno
   repertório para o computador jogar as primeiras jogadas. Acrescente linhas à vontade:
   cada linha é uma sequência de lances em SAN; qualquer prefixo dela conta como teoria. */
(function (root) {
'use strict';
var C = root.Chess;

var OPENINGS = [
  // peão do rei
  ['e4', 'Abertura do Peão do Rei'],
  ['e4 e5', 'Jogo Aberto'],
  ['e4 e5 Nf3', 'Abertura do Cavalo do Rei'],
  ['e4 e5 Nf3 Nc6', 'Cavalo do Rei: Variante Normal'],
  ['e4 e5 Nf3 Nc6 Bc4', 'Abertura Italiana'],
  ['e4 e5 Nf3 Nc6 Bc4 Bc5', 'Giuoco Piano'],
  ['e4 e5 Nf3 Nc6 Bc4 Bc5 c3 Nf6 d4 exd4 cxd4 Bb4+', 'Giuoco Piano: Variante Møller'],
  ['e4 e5 Nf3 Nc6 Bc4 Bc5 b4 Bxb4 c3 Ba5 d4', 'Gambito Evans'],
  ['e4 e5 Nf3 Nc6 Bc4 Bc5 c3 Nf6 d3 d6 O-O O-O', 'Giuoco Pianissimo'],
  ['e4 e5 Nf3 Nc6 Bc4 Nf6', 'Defesa dos Dois Cavalos'],
  ['e4 e5 Nf3 Nc6 Bc4 Nf6 Ng5 d5 exd5 Nxd5', 'Dois Cavalos: Ataque Ng5'],
  ['e4 e5 Nf3 Nc6 Bb5', 'Abertura Espanhola (Ruy Lopez)'],
  ['e4 e5 Nf3 Nc6 Bb5 a6', 'Ruy Lopez: Defesa Morphy'],
  ['e4 e5 Nf3 Nc6 Bb5 a6 Ba4 Nf6 O-O Be7 Re1 b5 Bb3 d6 c3 O-O h3', 'Ruy Lopez: Variante Fechada'],
  ['e4 e5 Nf3 Nc6 Bb5 a6 Bxc6 dxc6', 'Ruy Lopez: Variante da Troca'],
  ['e4 e5 Nf3 Nc6 Bb5 Nf6 O-O Nxe4 d4 Nd6 Bxc6 dxc6 dxe5 Nf5', 'Ruy Lopez: Defesa Berlim'],
  ['e4 e5 Nf3 Nc6 Bb5 f5', 'Ruy Lopez: Gambito Schliemann'],
  ['e4 e5 Nf3 Nc6 Bb5 Nd4', 'Ruy Lopez: Defesa Bird'],
  ['e4 e5 Nf3 Nc6 d4', 'Abertura Escocesa'],
  ['e4 e5 Nf3 Nc6 d4 exd4 Nxd4', 'Abertura Escocesa: Variante Clássica'],
  ['e4 e5 Nf3 Nc6 d4 exd4 Bc4', 'Gambito Escocês'],
  ['e4 e5 Nf3 Nc6 Nc3', 'Abertura dos Três Cavalos'],
  ['e4 e5 Nf3 Nc6 Nc3 Nf6', 'Abertura dos Quatro Cavalos'],
  ['e4 e5 Nf3 Nc6 Nc3 Nf6 Bb5 Bb4 O-O O-O d3 d6 Bg5 Bxc3 bxc3 Qe7', 'Quatro Cavalos: Variante Espanhola'],
  ['e4 e5 Nf3 Nf6', 'Defesa Petrov (Russa)'],
  ['e4 e5 Nf3 Nf6 Nxe5 d6 Nf3 Nxe4 d4 d5 Bd3 Be7 O-O Nc6', 'Defesa Petrov: Linha Principal'],
  ['e4 e5 Nf3 d6', 'Defesa Philidor'],
  ['e4 e5 Nf3 d6 d4 Nf6 Nc3 Nbd7 Bc4 Be7', 'Philidor: Variante Hanham'],
  ['e4 e5 f4', 'Gambito do Rei'],
  ['e4 e5 f4 exf4 Nf3', 'Gambito do Rei Aceito'],
  ['e4 e5 f4 Bc5', 'Gambito do Rei: Defesa Clássica'],
  ['e4 e5 Nc3', 'Abertura Vienense'],
  ['e4 e5 Bc4', 'Abertura do Bispo'],
  ['e4 e5 d4 exd4', 'Abertura do Centro'],
  ['e4 e5 d4 exd4 c3', 'Gambito Dinamarquês'],

  // gambitos e variantes do peão do rei
  ['e4 e5 d4 exd4 Nf3', 'Gambito Escocês: Variante Napoleão'],
  ['e4 e5 Nf3 Nc6 d4 exd4 Nxd4 Nf6', 'Escocesa: Variante Schmidt'],
  ['e4 e5 Nf3 Nc6 d4 exd4 Nxd4 Bc5', 'Escocesa: Variante Clássica'],
  ['e4 e5 Nf3 Nc6 d4 exd4 Nxd4 Qh4', 'Escocesa: Gambito Steinitz'],
  ['e4 e5 Nf3 Nc6 d4 exd4 Bc4', 'Gambito Escocês: Ataque Clássico'],
  ['e4 e5 Nf3 Nc6 Bc4 Nf6 d3', 'Italiana: Giuoco Pianissimo'],
  ['e4 e5 Nf3 Nc6 Bc4 Bc5 b4', 'Gambito Evans'],
  ['e4 e5 Nf3 Nc6 Nc3 Nf6 Nxe5', 'Abertura dos Quatro Cavalos: Gambito Halloween'],
  ['e4 e5 Nf3 Nc6 Nc3 Nf6 Nxe5 Nxe5 d4', 'Gambito Halloween'],
  ['e4 e5 f4 exf4 Bc4', 'Gambito do Rei: Gambito Muzio'],
  ['e4 e5 f4 exf4 Nf3 g5 h4', 'Gambito do Rei: Gambito Kieseritzky'],
  ['e4 e5 f4 exf4 Nf3 g5 Bc4', 'Gambito do Rei: Gambito Muzio'],
  ['e4 e5 Nc3 Nf6 f4', 'Vienense: Gambito Frankenstein-Dracula'],
  ['e4 e5 Nc3 Nc6 Bc4', 'Vienense: Variante Clássica'],
  ['e4 e5 Nc3 Nf6 Bc4', 'Vienense: Variante Mieses'],
  ['e4 e5 d3', 'Abertura Konstantinopolsky'],
  
  // siciliana
  ['e4 c5', 'Defesa Siciliana'],
  ['e4 c5 Nf3', 'Siciliana: 2.Cf3'],
  ['e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 Nc3 a6', 'Siciliana Najdorf'],
  ['e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 Nc3 g6', 'Siciliana Dragão'],
  ['e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 Nc3 e6', 'Siciliana Scheveningen'],
  ['e4 c5 Nf3 Nc6 d4 cxd4 Nxd4 Nf6 Nc3 e5', 'Siciliana Sveshnikov'],
  ['e4 c5 Nf3 e6 d4 cxd4 Nxd4 Nc6', 'Siciliana Taimanov'],
  ['e4 c5 Nf3 e6 d4 cxd4 Nxd4 a6', 'Siciliana Kan'],
  ['e4 c5 Nf3 Nc6 Bb5', 'Siciliana: Ataque Rossolimo'],
  ['e4 c5 c3', 'Siciliana Alapin'],
  ['e4 c5 Nc3', 'Siciliana Fechada'],
  ['e4 c5 d4 cxd4 c3', 'Gambito Smith-Morra'],
  ['e4 c5 f4', 'Siciliana: Ataque Grand Prix'],
  ['e4 c5 Nf3 Nc6 d4 cxd4 Nxd4 g6', 'Siciliana: Dragão Acelerado'],
  ['e4 c5 Nf3 g6', 'Siciliana: Dragão Hiperacelerado'],
  ['e4 c5 Nf3 d6 Bb5+', 'Siciliana: Variante Moscou'],
  ['e4 c5 Nf3 a6', 'Siciliana: Defesa O’Kelly'],
  ['e4 c5 Nf3 Nc6 d4 cxd4 Nxd4 e5', 'Siciliana: Variante Kalashnikov'],
  ['e4 c5 Nf3 Nc6 d4 cxd4 Nxd4 Nf6 Nc3 e6', 'Siciliana: Quatro Cavalos'],
  ['e4 c5 Nf3 e6 d4 cxd4 Nxd4 Nc6 Nc3 Qc7', 'Siciliana Taimanov: Variante Principal'],
  ['e4 c5 Nc3 Nc6 g3', 'Siciliana Fechada: Variante Clássica'],
  ['e4 c5 Nc3 d6 f4', 'Siciliana Fechada: Ataque Grand Prix'],
  ['e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 Nc3 Nc6', 'Siciliana: Defesa Clássica'],
  
  // francesa, caro-kann e outras
  ['e4 e6', 'Defesa Francesa'],
  ['e4 e6 d4 d5', 'Defesa Francesa: Linha Principal'],
  ['e4 e6 d4 d5 Nc3 Bb4', 'Defesa Francesa Winawer'],
  ['e4 e6 d4 d5 Nc3 Bb4 e5', 'Defesa Francesa Winawer: Variante do Avanço'],
  ['e4 e6 d4 d5 Nc3 Nf6', 'Defesa Francesa Clássica'],
  ['e4 e6 d4 d5 e5', 'DefesaFrancesa: Variante do Avanço'],
  ['e4 e6 d4 d5 exd5 exd5', 'Defesa Francesa: Variante da Troca'],
  ['e4 e6 d4 d5 exd5 exd5 c4', 'Defesa Francesa: Variante da Troca com c4'],
  ['e4 e6 d4 d5 Nd2', 'DefesaFrancesa Tarrasch'],
  ['e4 e6 d4 d5 Nd2 Nf6 e5', 'DefesaFrancesa Tarrasch: Variante do Avanço'],
  ['e4 c6', 'Defesa Caro-Kann'],
  ['e4 c6 d4 d5', 'Defesa Caro-Kann: Linha Principal'],
  ['e4 c6 d4 d5 e5 Bf5', 'Defesa Caro-Kann: Variante do Avanço'],
  ['e4 c6 d4 d5 exd5 cxd5', 'Defesa Caro-Kann: Variante da Troca'],
  ['e4 c6 d4 d5 exd5 cxd5 c4', 'Defesa Caro-Kann: Ataque Panov-Botvinnik'],
  ['e4 c6 d4 d5 Nc3 dxe4 Nxe4 Bf5 Ng3 Bg6', 'Defesa Caro-Kann Clássica'],
  ['e4 c6 d4 d5 Nc3 dxe4 Nxe4 Bf5 Ng3 Bg6 h4', 'Defesa Caro-Kann: Ataque Clássico'],
  ['e4 c6 d4 d5 Nc3 dxe4 Nxe4 Nf6 Ng5 h6 Nxf7', 'Defesa Caro-Kann: Gambito Alien'],
  ['e4 c6 d4 d5 Nd2 dxe4 Nxe4 Nf6 Ng5 h6 Nxf7', 'Defesa Caro-Kann: Gambito Alien (Variante Nd2)'],
  ['e4 d5', 'Defesa Escandinava'],
  ['e4 d5 exd5 Qxd5 Nc3 Qa5', 'Defesa Escandinava: Linha Principal'],
  ['e4 d5 exd5 Qxd5 Nc3 Qa5 d4', 'Defesa Escandinava: Variante Moderna'],
  ['e4 d5 exd5 Nf6', 'Defesa Escandinava Moderna'],
  ['e4 d5 exd5 Nf6 c4', 'Defesa Escandinava: Gambito Icelandic'],
  ['e4 Nf6', 'Defesa Alekhine'],
  ['e4 Nf6 e5 Nd5 d4 d6', 'Defesa Alekhine: Linha Principal'],
  ['e4 Nf6 e5 Nd5 c4 Nb6 d4', 'Defesa Alekhine: Ataque dos Quatro Peões'],
  ['e4 d6', 'Defesa Pirc'],
  ['e4 d6 d4 Nf6 Nc3 g6', 'Defesa Pirc: Linha Principal'],
  ['e4 d6 d4 Nf6 Nc3 g6 f4', 'Defesa Pirc: Ataque Austríaco'],
  ['e4 d6 d4 Nf6 Nc3 g6 Be3', 'Defesa Pirc: Sistema 150'],
  ['e4 g6', 'Defesa Moderna'],
  ['e4 g6 d4 Bg7 Nc3 d6', 'Defesa Moderna: Variante Clássica'],
  ['e4 b6', 'Defesa Owen'],
  ['e4 f6', 'Defesa Barnes'],
  ['e4 Nc6', 'Defesa Nimzowitsch'],
  
  // peão da dama
  ['d4', 'Abertura do Peão da Dama'],
  ['d4 d5', 'Jogo do Peão da Dama'],
  ['d4 d5 c4', 'Gambito da Dama'],
  ['d4 d5 c4 e6', 'Gambito da Dama Recusado'],
  ['d4 d5 c4 e6 Nc3 Nf6 Bg5 Be7 e3 O-O Nf3 Nbd7', 'Gambito da Dama Recusado: Ortodoxa'],
  ['d4 d5 c4 dxc4', 'Gambito da Dama Aceito'],
  ['d4 d5 c4 c6', 'Defesa Eslava'],
  ['d4 d5 c4 c6 Nf3 Nf6 Nc3 e6', 'Defesa Semi-Eslava'],
  ['d4 d5 Nf3', 'Jogo do Peão da Dama: 2.Cf3'],
  ['d4 d5 Bf4', 'Sistema Londres'],
  ['d4 Nf6 Bf4', 'Sistema Londres'],
  ['d4 Nf6 Nf3 e6 Bf4', 'Sistema Londres'],
  ['d4 Nf6', 'Defesa Índia'],
  ['d4 Nf6 c4 g6', 'Defesa Índia do Rei'],
  ['d4 Nf6 c4 g6 Nc3 Bg7 e4 d6 Nf3 O-O Be2 e5', 'Índia do Rei: Variante Clássica'],
  ['d4 Nf6 c4 g6 Nc3 d5', 'Defesa Grünfeld'],
  ['d4 Nf6 c4 e6 Nc3 Bb4', 'Defesa Nimzo-Índia'],
  ['d4 Nf6 c4 e6 Nf3 b6', 'Defesa Índia da Dama'],
  ['d4 Nf6 c4 e6 g3', 'Abertura Catalã'],
  ['d4 Nf6 c4 c5 d5', 'Defesa Benoni'],
  ['d4 f5', 'Defesa Holandesa'],
  ['d4 e6', 'Defesa Francesa (Peão da Dama)'],
  ['d4 Nf6 Nf3 g6', 'Índia do Rei: 2.Cf3'],
  ['d4 d6', 'Defesa Antiindiana'],
  
  // flancos
  ['c4', 'Abertura Inglesa'],
  ['c4 e5', 'Inglesa: Siciliana Invertida'],
  ['c4 c5', 'Inglesa Simétrica'],
  ['c4 Nf6', 'Inglesa: Defesa Anglo-Índia'],
  ['Nf3', 'Abertura Réti'],
  ['Nf3 d5', 'Réti: Linha Principal'],
  ['Nf3 d5 c4', 'Réti: Gambito da Dama Invertido'],
  ['Nf3 Nf6 g3', 'Réti: Ataque Índia do Rei'],
  ['b3', 'Abertura Larsen'],
  ['f4', 'Abertura Bird'],
  ['g3', 'Abertura Benko'],
  ['b4', 'Abertura Polonesa'],
  ['e3', 'Abertura Van\'t Kruijs'],
  ['Nc3', 'Abertura Dunst'],
  
  // Míssil Balístico Intercontinental (MBIC)
  ['e4 d5 Cf3 dxe4 Cg5 Cf6 d3 exd3 Bxd3 h6 Cxf7 Rxf7 Bg6 Rxg6 Dxd8', 'Abertura do Míssil Balístico Intercontinental'],

  // flancos e irregulares
  ['c4 e5 Nc3 Nf6 Nf3 Nc6 g3', 'Inglesa: Quatro Cavalos'],
  ['c4 e5 Nc3 Nf6 g3 d5 cxd5 Nxd5 Bg2', 'Inglesa: Dragão Invertido'],
  ['c4 c5 Nc3 Nc6 g3 g6 Bg2 Bg7', 'Inglesa Simétrica: Variante Duplo Fianqueto'],
  ['c4 e6 Nf3 d5 g3 Nf6 Bg2', 'Inglesa: Neo-Catalã'],
  ['c4 f5', 'Inglesa: Defesa Holandesa'],
  ['c4 g6', 'Inglesa: Defesa Moderna'],
  ['Nf3 d5 g3', 'Réti: Ataque Índia do Rei (g3)'],
  ['Nf3 c5', 'Réti: Variante Siciliana'],
  ['Nf3 d5 c4 d4', 'Réti: Avanço d4'],
  ['b3 e5 Bb2 Nc6 e3', 'Abertura Larsen: Linha Principal'],
  ['f4 d5 Nf3 Nf6 e3', 'Abertura Bird: Linha Principal'],
  ['f4 e5', 'Gambito From'],
  ['g4', 'Abertura Grob'],
  ['a3', 'Abertura Anderssen'],
  ['h3', 'Abertura Clemenz'],
  ['Nh3', 'Abertura Amar'],
  ['Na3', 'Abertura Durkin'],
];
var LINES = OPENINGS.map(function (o) { return { seq: o[0].split(' ').map(strip), name: o[1] }; });
function strip(s) { return s.replace(/[+#]/g, ''); }
function stripAll(a) { return a.map(strip); }

/* nome da abertura mais específica que já foi jogada, ou null */
function name(sans) {
  sans = stripAll(sans);
  var best = null, bl = 0;
  LINES.forEach(function (l) {
    if (l.seq.length > sans.length || l.seq.length <= bl) return;
    for (var i = 0; i < l.seq.length; i++) if (sans[i] !== l.seq[i]) return;
    best = l.name; bl = l.seq.length;
  });
  return best;
}

/* a sequência inteira (começando da posição inicial) ainda é teoria conhecida? */
function isBook(sans) {
  sans = stripAll(sans);
  if (!sans.length) return false;
  return LINES.some(function (l) {
    if (sans.length > l.seq.length) return false;
    for (var i = 0; i < sans.length; i++) if (sans[i] !== l.seq[i]) return false;
    return true;
  });
}

/* repertório do computador: sequência jogada até aqui -> opções de resposta */
var PLAY = {
  '': ['e4', 'e4', 'd4', 'd4', 'c4', 'Nf3'],
  'e4': ['e5', 'c5', 'e6', 'c6'],
  'd4': ['d5', 'Nf6', 'd5'],
  'c4': ['e5', 'Nf6', 'c5'],
  'Nf3': ['d5', 'Nf6', 'c5'],
  'e4 e5': ['Nf3', 'Nf3', 'Nc3', 'Bc4'],
  'e4 c5': ['Nf3', 'Nf3', 'c3'],
  'e4 e6': ['d4'], 'e4 c6': ['d4'],
  'd4 d5': ['c4', 'Nf3', 'Bf4'],
  'd4 Nf6': ['c4', 'Nf3', 'Bg5'],
  'e4 e5 Nf3': ['Nc6', 'Nc6', 'Nf6'],
  'e4 e5 Nf3 Nc6': ['Bb5', 'Bc4', 'd4'],
  'e4 c5 Nf3': ['d6', 'Nc6', 'e6'],
  'd4 d5 c4': ['e6', 'c6', 'dxc4'],
  'd4 Nf6 c4': ['e6', 'g6']
};
function playMove(pos, sanList) {
  var opts = PLAY[stripAll(sanList).join(' ')];
  if (!opts) return 0;
  var want = opts[Math.floor(Math.random() * opts.length)], ms = pos.legalMoves();
  for (var i = 0; i < ms.length; i++) if (pos.san(ms[i]) === want) return ms[i];
  return 0;
}

C.Book = { OPENINGS: OPENINGS, name: name, isBook: isBook, playMove: playMove };
})(typeof self !== 'undefined' ? self : globalThis);
