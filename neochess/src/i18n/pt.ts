/* Português (idioma de referência: este arquivo define o formato do dicionário). */
import type { ClsName, Phase, PuzzleKind, Who } from '../app/types';

const PIECE = ['', 'peão', 'cavalo', 'bispo', 'torre', 'dama', 'rei'];
const fem = (t: number) => t === 4 || t === 5;
const the = (t: number) => (fem(t) ? 'a ' : 'o ') + PIECE[t];
const bySuffix = (t: number) => (fem(t) ? 'pela ' : 'pelo ') + PIECE[t];
const material = (cp: number) => (cp >= 850 ? 'a dama' : cp >= 450 ? 'uma torre' : cp >= 280 ? 'uma peça' : cp >= 150 ? 'a qualidade' : 'um peão');
const lossWord = (cp: number) => (cp >= 800 ? 'a dama' : cp >= 400 ? 'uma torre' : cp >= 200 ? 'uma peça' : cp >= 150 ? 'a qualidade' : 'um peão');

/* de quem é o lance, para conjugar as frases */
const PERSON: Record<Who, { subj: string; low: string; them: string; p: boolean }> = {
  you: { subj: 'Você', low: 'você', them: 'você', p: false },
  cpu: { subj: 'O computador', low: 'o computador', them: 'ele', p: false },
  white: { subj: 'As brancas', low: 'as brancas', them: 'elas', p: true },
  black: { subj: 'As pretas', low: 'as pretas', them: 'elas', p: true },
};
const verb = (who: Who, one: string, many: string) => (PERSON[who].p ? many : one);

const reason: Record<string, string> = {
  checkmate: 'por xeque-mate', timeout: 'por tempo esgotado', resign: 'por desistência', stalemate: 'por afogamento',
  insufficient: 'por material insuficiente', fifty: 'pela regra dos 50 lances', threefold: 'por tripla repetição',
  agreement: 'por acordo', pgn: 'segundo o PGN', timeinsuf: 'tempo esgotado, mas o adversário não tem material para dar mate',
};

export const pt = {
  white: 'Brancas', black: 'Pretas', you: 'Você', computer: 'Computador', cancel: 'Cancelar', draw: 'Empate',
  noClock: 'Sem relógio',
  levelNames: ['', 'Iniciante', 'Fácil', 'Médio', 'Difícil', 'Mestre'],
  levelHints: ['',
    'Joga rápido e comete erros grosseiros. Bom para aprender os movimentos.',
    'Vê ameaças simples, mas ainda deixa peças penduradas.',
    'Calcula poucos lances à frente e raramente erra no básico.',
    'Calcula vários lances com busca profunda. Exige atenção.',
    'Pensa mais tempo e busca mais fundo. Joga sem erros táticos simples.'],
  presets: { fast: 'Rápida', deep: 'Profunda' },
  reason,
  cls: {
    brilliant: 'Brilhante', great: 'Ótimo', best: 'Melhor', excellent: 'Excelente', good: 'Bom', book: 'Teórico',
    inaccuracy: 'Imprecisão', mistake: 'Erro', miss: 'Chance perdida', blunder: 'Erro grave', forced: 'Forçado',
  } as Record<ClsName, string>,
  app: {
    shortcuts: 'Atalhos', newGame: 'Nova partida', flipTitle: 'Girar tabuleiro (F)', flip: 'Girar tabuleiro', sound: 'Som', options: 'Opções',
    board: 'Tabuleiro', panel: 'Painel da partida', evalBar: 'Barra de avaliação',
  },
  nav: { game: 'Jogar', puzzles: 'Puzzles', openings: 'Aberturas' },
  train: {
    title: 'Treino de aberturas', intro: 'Escolha uma abertura. Treinar uma delas inclui as variantes que ficam abaixo na lista. A partida em andamento fica em pausa.',
    search: 'Buscar por nome ou lances', noResult: 'Nenhuma abertura encontrada.', progressTitle: 'Linhas dominadas', back: 'Aberturas',
    progress: (a: number, b: number) => a + ' de ' + b + (b === 1 ? ' linha dominada' : ' linhas dominadas'),
    learn: 'Aprender', practice: 'Praticar', asWhite: 'De brancas', asBlack: 'De pretas',
    learnHint: 'A seta mostra o lance da linha. Quando decorar, passe para Praticar.',
    practiceHint: 'Jogue de memória. A linha conta como dominada se você terminar sem erros e sem dicas.',
    yourMove: (learn: boolean): string => (learn ? 'Sua vez: siga a seta.' : 'Sua vez: qual é o lance?'), wait: 'Aguarde a resposta…', done: 'Fim da linha.',
    wrong: (san: string) => san + ' não faz parte desta abertura. Tente de novo.',
    mastered: 'Sem nenhum erro: linha dominada!', learned: 'Linha concluída. Agora tente em Praticar.',
    finished: (n: number) => 'Linha concluída com ' + n + (n === 1 ? ' erro ou dica.' : ' erros ou dicas.') + ' Repita para dominá-la.',
    hint: 'Dica', restart: 'Recomeçar', next: 'Outra linha',
  },
  tabs: { moves: 'Lances', coach: 'Treinador', review: 'Revisão', new: 'Novo', info: 'Opções' },
  newGame: {
    mode: 'Modo', vsComputer: 'Contra o computador', twoPlayers: 'Dois jogadores', playAs: 'Jogar com', random: 'Aleatório',
    level: 'Nível do computador', time: 'Controle de tempo', play: 'Jogar', note: 'O treinador e a análise em tempo real são ajustados na aba Treinador.',
  },
  options: {
    board: 'Tabuleiro', boards: { laranja: 'Laranja', verde: 'Verde', azul: 'Azul' }, moveSound: 'Som dos lances', live: 'Análise em tempo real', coach: 'Treinador',
    fen: 'FEN da posição', copyFen: 'Copiar FEN', copyPgn: 'Copiar PGN', loadFen: 'Carregar posição (FEN)', fenPlaceholder: 'Cole um FEN aqui', load: 'Carregar',
    invalidFen: (msg: string) => 'FEN inválido: ' + msg, selected: 'Selecionado: use Ctrl+C para copiar.', copied: 'Copiado.',
    shortcuts: 'Atalhos: setas do teclado navegam pelos lances, F gira o tabuleiro, H pede uma dica. Arraste as peças ou clique na peça e depois na casa de destino.',
    pgnEvent: 'Partida casual', pgnSite: 'Mini xadrez', pgnComputer: (level: number) => 'Computador (nível ' + level + ')',
  },
  coachPane: {
    style: 'Estilo do treinador', calm: 'Tranquilo', normal: 'Normal', strict: 'Exigente',
    hints: {
      calm: 'Só avisa de peça perdida, mate ou queda muito grande.',
      normal: 'Avisa de material perdido (até um peão), mate, ganho de peça desperdiçado e queda grande.',
      strict: 'Comenta todos os lances, inclusive imprecisões.',
    },
    threats: 'Mostrar ameaças no tabuleiro', threatsLabel: 'Mostrar ameaças', hint: 'Dica (H)', best: 'Melhor lance',
    comments: 'Comentários', empty: 'Os comentários do treinador aparecem aqui conforme você joga.', you: 'você', computer: 'computador',
    liveOff: 'A análise em tempo real está desligada.', analysing: 'Analisando a posição…', over: 'Fim de jogo: não há mais lances a analisar.',
    engine: (depth: number) => 'Motor · profundidade ' + depth,
  },
  moves: {
    empty: 'Nenhum lance ainda.', emptyHint: 'Arraste uma peça ou toque nela e depois na casa de destino.', list: 'Lista de lances',
    drawn: 'Empate', won: (white: boolean) => (white ? 'Brancas' : 'Pretas') + ' venceram', timeInsufficient: 'por tempo (material insuficiente)',
    retry: 'Tentar de novo · encontre um lance melhor', drawnGame: 'Partida empatada', gameOver: (r: string) => 'Fim de jogo · ' + r,
    reviewing: (k: number, n: number) => 'Revisando o lance ' + k + ' de ' + n, choose: 'Escolha: tentar de novo ou continuar',
    coachThinking: 'Treinador analisando seu lance…', cpuThinking: 'Computador pensando…', yourTurn: 'Sua vez',
    turnOf: (white: boolean) => 'Vez das ' + (white ? 'Brancas' : 'Pretas'), check: 'Xeque!',
    resignAsk: 'Desistir da partida?', resignAskPvp: (white: boolean) => (white ? 'Brancas' : 'Pretas') + ' desistem?', resign: 'Desistir',
    acceptAsk: 'Aceitam o empate?', accept: 'Aceitar', decline: 'Recusar', undo: 'Desfazer', flip: 'Girar',
    first: 'Primeiro lance', prev: 'Lance anterior', next: 'Próximo lance', last: 'Último lance',
    custom: 'Posição personalizada', outOfBook: 'Fora do repertório conhecido', start: 'Posição inicial',
  },
  players: { level: (n: number, name: string) => 'Nível ' + n + ' · ' + name, thinking: 'pensando…', player: (n: number) => 'Jogador ' + n },
  board: {
    pieces: ['', '', 'Cavalo', 'Bispo', 'Torre', 'Dama'], rematch: 'Revanche', review: 'Revisar partida', newGame: 'Nova partida', view: 'Ver tabuleiro',
  },
  game: {
    youWon: 'Você venceu!', youLost: 'Você perdeu', wins: (white: boolean): string => (white ? 'Brancas vencem' : 'Pretas vencem'),
    result: (winner: number, kind: string) => (winner === -1 ? (kind === 'timeinsuf' ? 'Empate: ' : 'Empate ') + reason[kind] : (winner === 0 ? 'Brancas' : 'Pretas') + ' venceram ' + reason[kind]),
    waitDraw: 'Aguarde o computador jogar para propor o empate.', drawOffered: 'Empate proposto…', drawRefused: 'O computador recusou o empate.',
  },
  coach: {
    title: 'Treinador', welcome: 'Só vou interromper quando um lance trouxer um problema de verdade. Boa partida!',
    retry: 'Tentar de novo', seeBest: 'Ver melhor lance', keep: 'Continuar assim', attention: 'Atenção',
    computerMove: (san: string) => 'Computador: ' + san, opening: (name: string) => 'Abertura: ' + name + '.',
    played: (san: string, label: string) => 'Jogou ' + san + ' (' + label.toLowerCase() + ').',
    againTitle: 'Tente de novo', againText: 'Lance desfeito. Procure uma alternativa melhor. Se precisar, peça uma dica.',
    best: (san: string) => 'Melhor: ' + san + '.', stillAnalysing: 'O motor ainda está analisando. Tente de novo em instantes.',
    needLive: 'Ligue a análise em tempo real para pedir dicas.', hint: 'Dica', askAgain: 'Peça de novo para ver o lance.',
  },
  /* frases montadas a partir dos fatos calculados pela engine */
  say: {
    mates: 'dá xeque-mate', captures: (t: number) => 'captura ' + the(t), promotes: 'promove o peão', castles: 'faz o roque', checks: 'dá xeque', and: ' e ',
    allowsMate: (n: number, san: string) => 'Isso permite mate em ' + n + ': ' + san + '.',
    hanging: (who: Who, type: number, sq: string, capture: string, gain: number) =>
      (who === 'you' ? (fem(type) ? 'Sua ' : 'Seu ') : (fem(type) ? 'A ' : 'O ')) + PIECE[type] + ' em ' + sq + ' fica ' +
      (fem(type) ? 'desprotegida' : 'desprotegido') + (capture ? ': ' + capture + ' ganha ' + material(gain) : '') + '.',
    replyCheck: (who: Who, san: string) => (who === 'you' ? 'O adversário responde com ' : 'A resposta é ') + san + ', dando xeque e ganhando a iniciativa.',
    hadMate: (who: Who, n: number, san: string) => PERSON[who].subj + verb(who, ' tinha', ' tinham') + ' mate em ' + n + ' com ' + san + '.',
    couldWin: (who: Who, gain: number, san: string) => PERSON[who].subj + verb(who, ' podia', ' podiam') + ' ganhar ' + material(gain) + ' com ' + san + '.',
    wasCheck: (san: string) => san + ' dava xeque e era mais forte.',
    bestWas: (san: string) => 'O melhor era ' + san + '.',
    evalWent: (a: string, b: string) => 'A avaliação foi de ' + a + ' para ' + b + '.',
    brilliant: (who: Who, gain: number, forcesMate: boolean) => 'Lance brilhante! ' + PERSON[who].subj + verb(who, ' entregou ', ' entregaram ') + material(gain) +
      (forcesMate ? ' para forçar o mate.' : ' e a posição continua ótima para ' + PERSON[who].them + '.'),
    great: (winBefore: number) => 'Ótimo lance! Era o único que ' + (winBefore >= 60 ? 'mantinha a vantagem.' : winBefore >= 40 ? 'mantinha o equilíbrio.' : 'segurava a posição.'),
    bestMove: (what: string) => 'Melhor lance' + (what ? ': ' + what : '') + '.',
    excellent: (best: string) => 'Excelente! Quase tão bom quanto o melhor' + (best ? ' (' + best + ')' : '') + '.',
    good: (best: string) => 'Bom lance.' + (best ? ' ' + best + ' era um pouco mais preciso.' : ''),
    book: (name: string) => 'Lance teórico' + (name ? ': ' + name + '.' : '.'),
    forced: 'Lance forçado: era a única jogada legal.',
    miss: (opponent: Who, who: Who, why: string) => (opponent === 'you' ? 'Você errou' : PERSON[opponent].subj + verb(opponent, ' errou', ' erraram')) +
      ', mas ' + PERSON[who].low + verb(who, ' deixou', ' deixaram') + ' a chance passar. ' + why,
    inaccuracy: (why: string) => 'Imprecisão. ' + why,
    mistake: (why: string) => 'Erro. ' + why,
    blunder: (why: string) => 'Erro grave! ' + why,
    hasMate: (who: Who, n: number) => PERSON[who].subj + verb(who, ' tem', ' têm') + ' mate forçado em ' + n + '.',
    cpuErred: (san: string) => 'O computador errou com ' + san + '.',
    youHaveMate: (n: number, san: string) => 'Você tem mate em ' + n + ': ' + san + '!',
    takeIt: (san: string, gain: number) => 'Aproveite: ' + san + ' ganha ' + material(gain) + '.',
    keepsPressure: (san: string) => san + ' dá xeque e mantém a pressão.',
    bestNow: (san: string) => 'O melhor lance agora é ' + san + '.',
    cpuTitle: (label: string) => 'Computador: ' + label.toLowerCase(),
    threats: (list: { victim: number; to: string; attacker: number; from: string }[], prefix: boolean) => {
      const s = list.map((x) => (fem(x.victim) ? 'sua ' : 'seu ') + PIECE[x.victim] + ' em ' + x.to + ' pode ser ' +
        (fem(x.victim) ? 'capturada ' : 'capturado ') + bySuffix(x.attacker) + ' em ' + x.from).join('; ') + '.';
      return prefix ? 'Atenção: ' + s : s[0].toUpperCase() + s.slice(1);
    },
    hintPiece: (type: number, sq: string) => 'Tente mover ' + the(type) + ' em ' + sq + '.',
    hintMove: (san: string, what: string) => 'Dica: ' + san + (what ? ' (' + what + ')' : '') + '.',
    problemTitles: {
      mated: 'Cuidado com o mate', missedMate: 'Mate perdido', material: 'Isso perde material',
      missedMaterial: 'Chance perdida', draw: 'Empate à vista', position: 'Atenção à posição',
    },
    mated: (n: number, reply: string) => 'Isso permite mate em ' + n + (reply ? ': ' + reply : '') + '.',
    missedMate: (n: number, best: string) => 'Você tinha mate em ' + n + ' com ' + best + '.',
    losesMaterial: (lost: number, line: string) => 'Isso perde ' + lossWord(lost) + (line ? ': o adversário joga ' + line : '') + '.',
    missedMaterial: (lost: number, best: string) => 'Você podia ganhar ' + lossWord(lost) + ' com ' + best + '.',
    throwsAway: (kind: string) => 'Isso empata a partida ' + reason[kind] + ', e você estava ganhando.',
    losesCastling: 'Você perdeu o direito ao roque, e seu rei pode ficar exposto.',
    losesShield: 'Esse peão protegia seu rei.',
    gettingWorse: 'Sua posição piora bastante.',
    mayReply: (san: string) => 'O adversário pode responder ' + san + '.',
  },
  review: {
    intro: 'O motor analisa cada posição da partida e classifica seus lances: brilhante, ótimo, melhor, excelente, bom, imprecisão, erro e erro grave.',
    depth: 'Profundidade', depthHint: (main: boolean) => 'Rápida leva alguns segundos; profunda é mais precisa e demora ' + (main ? 'bem mais.' : 'cerca de 3 a 4 vezes mais.'),
    start: 'Analisar partida', needMoves: 'Jogue alguns lances ou carregue um PGN.',
    noWorkers: 'Web Workers indisponíveis neste navegador: a análise vai rodar na thread principal e será menos profunda.',
    running: (n: number) => 'Analisando a partida com ' + n + ' worker(s)…', progress: (a: number, b: number) => a + ' de ' + b + ' posições',
    again: 'Analisar de novo', select: 'Selecione um lance na lista, ou clique no gráfico, para ver a análise dele.',
    yourMove: 'Seu lance', cpuMove: 'Lance do computador', moveOf: (white: boolean) => 'Lance das ' + (white ? 'brancas' : 'pretas'), notAnalysed: 'fora da análise',
    bestButton: (san: string) => 'Melhor: ' + san, retry: 'Tentar de novo',
    sides: 'Lances analisados', onlyMine: 'Só os meus', withComputer: 'Incluir o computador', both: 'Ambos',
    accuracy: 'precisão', advantage: 'Vantagem', phase: 'Fase', phases: { opening: 'Abertura', middle: 'Meio-jogo', end: 'Final' } as Record<Phase, string>,
    moments: 'Momentos da partida', all: 'Todos', good: 'Melhores', bad: 'Erros', noMoments: 'Nenhum lance nesta categoria.',
    prevMoment: 'Momento anterior', nextMoment: 'Próximo momento', noMoreAfter: 'Não há mais momentos adiante.', noMoreBefore: 'Não há momentos antes deste lance.',
    evalGraph: 'Gráfico da avaliação ao longo da partida', accTitle: 'Precisão ao longo da partida', accGraph: 'Gráfico da precisão ao longo da partida',
    accFoot: (floor: number, window: number) => 'Escala de ' + floor + ' a 100%, média dos últimos ' + window + ' lances · linhas tracejadas separam as fases',
    openingMoment: (name: string) => (name ? 'Abertura: ' + name : 'Início da partida'), middleStarts: 'Começa o meio-jogo', endStarts: 'Começa o final',
    brilliantMoment: 'Lance brilhante', greatMoment: 'Ótimo lance', criticalMoment: 'Melhor lance num momento crítico', bestMoment: 'Melhor lance',
    gameEnd: (winner: number, kind: string) => 'Fim da partida: ' + (winner === -1 ? 'Empate' : (winner === 0 ? 'Brancas' : 'Pretas') + ' vencem') + (reason[kind] ? ' ' + reason[kind] : ''),
    lastAnalysed: 'Último lance analisado',
    pgnLabel: 'Analisar uma partida (PGN)', pgnPlaceholder: 'Cole o PGN aqui\n1. e4 e5 2. Nf3 …', pgnAnalyse: 'Analisar PGN', pgnFile: 'Abrir arquivo .pgn',
    pgnInvalid: (msg: string) => 'PGN inválido: ' + msg, pgnRead: 'Não foi possível ler o arquivo.',
  },
  retry: {
    title: 'Tentar de novo', analysing: 'Analisando…', done: 'Muito bem!', fail: 'Ainda não', solution: 'Solução',
    back: 'Voltar à revisão', show: 'Mostrar solução', leave: 'Sair',
    prompt: (who: Who, san: string, label: string) => PERSON[who].subj + verb(who, ' jogou ', ' jogaram ') + san + ' (' + label.toLowerCase() + '). Encontre um lance melhor.',
    isBest: 'É o melhor lance da posição.', checking: (san: string) => 'Conferindo ' + san + '…',
    alsoWorks: 'Não é o primeiro da lista do motor, mas também funciona bem.', solves: (san: string, why: string) => san + ' resolve o problema. ' + why,
    failed: (san: string, mate: boolean) => san + ' não resolve' + (mate ? ': permite mate.' : '.') + ' Voltando a posição, tente outro lance.',
    bestWas: (san: string) => 'O melhor lance era ' + san + '.',
  },
  puzzle: {
    paused: 'A partida em andamento fica em pausa enquanto você resolve.', reading: 'Ler o tabuleiro', tactics: 'Encontrar o lance',
    progress: (a: number, b: number) => a + ' de ' + b,
    kinds: {
      read: { name: 'Ler o tabuleiro', task: 'Marque tudo o que está acontecendo na posição, para os dois lados.', why: '' },
      mate: { name: 'Xeque-mate', task: 'Encontre o xeque-mate.', why: '' },
      capture: { name: 'Captura', task: 'Encontre a captura que ganha material.', why: '' },
      fork: { name: 'Garfo', task: 'Encontre o garfo: um lance que ataca duas coisas ao mesmo tempo.', why: '' },
      brilliant: { name: 'Lance brilhante', task: 'Encontre o sacrifício que ganha.', why: '' },
    } as Record<PuzzleKind, { name: string; task: string; why: string }>,
    mateIn: (n: number) => 'Dê xeque-mate em ' + (n === 1 ? '1 lance.' : n + ' lances.'),
    playing: (white: boolean) => 'Você joga de ' + (white ? 'brancas' : 'pretas'),
    marked: (n: number) => n + (n === 1 ? ' marcação.' : ' marcações.'),
    howTo: 'Escolha o tipo à esquerda do tabuleiro. Nas setas, arraste (ou toque) da peça que faz até a peça que sofre. Na cravada, vá até o alvo final, atravessando a peça cravada. Em "Sem defesa", toque na peça. Repita para apagar.',
    palette: 'Tipo de marcação', clear: 'Limpar',
    tools: { check: 'Xeque', active: 'Ameaça ativa', passive: 'Ameaça passiva', defense: 'Defesa', pin: 'Cravada', loose: 'Sem defesa' } as Record<ChessNS.RelType, string>,
    toolHints: {
      check: 'Quem está dando xeque no rei', active: 'Captura que o lado da vez faz agora ganhando material',
      passive: 'Qualquer outra captura possível, dos dois lados', defense: 'Peça que protege outra da mesma cor',
      pin: 'Da peça que crava, atravessando a cravada, até o alvo', loose: 'Peça que ninguém protege (o rei não conta)',
    } as Record<ChessNS.RelType, string>,
    pieces: ['', 'peão', 'cavalo', 'bispo', 'torre', 'dama', 'rei'],
    watching: 'Os bots estão jogando. A partida vai parar a qualquer momento: fique de olho.',
    moveCount: (n: number) => 'Lance ' + n,
    toMove: (white: boolean) => (white ? 'Brancas' : 'Pretas') + ' jogam agora',
    time: (s: number) => Math.floor(s / 60) + ':' + String(Math.floor(s % 60)).padStart(2, '0'),
    points: 'pontos', accuracy: (pct: number) => pct + '% de acerto', took: (time: string, par: string) => 'em ' + time + ' (referência ' + par + ')',
    session: (rounds: number, total: number) => rounds + (rounds === 1 ? ' posição · ' : ' posições · ') + total + ' pontos nesta sessão',
    best: (n: number) => 'recorde: ' + n, type: 'Tipo', found: 'Acertos', extra: 'Erradas',
    filter: 'Toque num tipo da paleta para ver só as setas dele. No tabuleiro: ✓ certa, ? faltou, ✕ errada.',
    keepWatching: 'Continuar a partida',
    categories: 'Categorias', check: 'Conferir', hint: 'Dica', reveal: 'Ver solução', repeat: 'Repetir', skip: 'Pular', next: 'Próximo',
    notIt: (san: string) => san + ' não resolve. Tente outra vez.', goOn: (san: string) => san + ' é o caminho. Agora termine o serviço.',
    mated: 'Xeque-mate!', solved: (san: string, rest: string) => 'Isso! ' + san + (rest ? '. A sequência é ' + rest + '.' : '.'),
    look: 'Olhe para a peça marcada.',
    solution: (line: string) => 'A solução era ' + line + '.',
  },
  errors: {
    'fen.incomplete': () => 'FEN incompleto', 'fen.ranks': () => 'FEN deve ter 8 fileiras', 'fen.piece': (ch: string) => 'Peça inválida no FEN: ' + ch,
    'fen.rank': (n: number) => 'Fileira ' + n + ' do FEN não tem 8 casas', 'fen.turn': () => 'Lado a jogar inválido',
    'fen.kings': () => 'Cada lado precisa de exatamente um rei', 'fen.illegal': () => 'Posição ilegal: o rei adversário está em xeque',
    'pgn.comment': () => 'comentário sem "}"', 'pgn.empty': () => 'nenhum lance encontrado',
    'pgn.move': (token: string, n: number, white: boolean) => `lance "${token}" não reconhecido ou ilegal (${n}º lance das ${white ? 'brancas' : 'pretas'})`,
  },
};
export type Messages = typeof pt;
