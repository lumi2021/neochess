# neochess (React + TypeScript)

A engine continua em JavaScript (`src/engine/`).

## Como rodar
`npm install` e `npm run dev`. Para publicar: `npm run build` (gera `dist/`). Testes da engine: `npm test`.

Abrir o `index.html` direto do disco não funciona mais: use `npm run dev` ou `npm run preview`.

## Estrutura
```
index.html  package.json  tsconfig.json  vite.config.ts
src/
  main.tsx  App.tsx  chess.d.ts  load-engine.js
  app/         types store config state sound cls opening actions
               engine-client board-model game live coach coach-text review puzzle read train router  (.ts)
  components/  Board Players EvalBar Panel MovesPane CoachPane CoachCard
               ReviewPane NewGamePane OptionsPane PuzzlePane ReadPane OpeningPane controls icons pieces  (.tsx)
  i18n/        index.ts  pt.ts  en.ts
  worker/      engine-worker.js  handler.js
  engine/      (os mesmos arquivos de antes)
  styles/      (os mesmos CSS de antes)
```

## Idiomas
Português e inglês, escolhidos em Opções (na primeira visita, segue o idioma do navegador).
- Os textos ficam em `src/i18n/pt.ts` (referência) e `src/i18n/en.ts`. Se faltar uma frase, `npm run typecheck` acusa.
- Na interface, use `t()`. Para textos guardados no estado (recados, resultado, momentos), use `loc(() => ...)` ao criar e `tr(...)` ao mostrar, para a troca de idioma valer na hora.
- A engine não tem texto de interface: erros de FEN/PGN são códigos, traduzidos por `errorText`.
- Nomes das aberturas: campos `name` (português) e `en` em `src/engine/book.json`.
- Novo idioma: crie o dicionário, registre em `src/i18n/index.ts` e acrescente o campo no `book.json` e em `book.js`.

## Treinador
O critério do que vale um aviso fica em `src/engine/coach.js` (limiares em `STYLES`).

## Força do computador
Os deslizes dos níveis 1 a 3 ficam em `src/engine/human.js`; a chance (`lapse`) e a perda máxima (`maxLoss`) de cada nível, em `C.LEVELS` (`src/engine/tasks.js`).

## Revisão
Fases em `src/engine/report.js`; precisão por fase e momentos em `src/app/report.ts`; gráficos em `src/components/ReviewCharts.tsx`.

## Puzzles
**Ler o tabuleiro** (`src/app/read.ts`): dois bots jogam (`BOT_LEVELS`), a partida para num lance aleatório e você marca
xeques, ameaças ativas e passivas, defesas, cravadas e peças sem defesa, dos dois lados. O gabarito e a pontuação
ficam em `src/engine/puzzle.js` (`reading`, `grade`, `score`).
- Ameaça ativa: captura que o lado da vez pode fazer agora ganhando material. Passiva: qualquer outra captura possível.
- Sem defesa: peça (fora o rei) que nenhuma peça da mesma cor pode recapturar.
- Pontos (0 a 1000): porcentagem de acerto (marcas erradas contam contra) vezes o fator de tempo, que só cai abaixo de 1
  depois de `20 s + 3 s por item` e não fica abaixo de 0,5.

**Encontrar o lance** (`src/app/puzzle.ts`): banco fixo em `src/app/puzzles.json`.
Para gerar mais: `node scripts/make-puzzles.mjs 10 7` (minutos e semente); aumente `GOAL` no script.

## Treino de aberturas
Cada caminho completo do `book.json` é uma **linha**; treinar uma abertura inclui as linhas das variantes dela
(`src/app/train.ts`). *Aprender* mostra o lance com uma seta; em *Praticar*, terminar sem erro nem dica marca a
linha como dominada (guardado no navegador). Qualquer lance que leve a outra linha da mesma abertura é aceito.
Abertura nova no `book.json` aparece no treino sozinha.

## Endereços
| URL | Página |
| --- | --- |
| `/` | partida |
| `/puzzles`, `/puzzles/read`, `mate`, `capture`, `fork`, `brilliant` | puzzles |
| `/openings`, `/openings/sicilian-defense` | treino de aberturas (nome em inglês) |

Sem biblioteca de rotas: `src/app/router.ts`. `npm run dev` e `preview` já respondem `index.html` em qualquer endereço;
outros servidores estáticos precisam ser configurados para isso (fallback de SPA).

### GitHub Pages
1. Envie o projeto para o repositório, com o `package.json` na raiz, no branch `main`.
2. Em *Settings → Pages → Build and deployment*, escolha **Source: GitHub Actions**.
3. Cada push roda `.github/workflows/deploy.yml`, que testa, compila com o caminho do repositório (`BASE_PATH`)
   e copia `index.html` para `404.html`.

O Pages não reescreve endereços: ao abrir ou recarregar `/puzzles/mate` ele entrega o `404.html`, que é o próprio app.
A página funciona, mas a resposta HTTP é 404 (buscadores e prévias de link podem ignorá-la).

## Como o estado funciona
O estado da partida (`app/state.ts`) é mutável, como a engine. Depois de alterar, chame `emit()`;
componentes que usam `useGame()` são redesenhados. O relógio tem um canal próprio (`clockStore`).
