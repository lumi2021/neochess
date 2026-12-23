# neochess (React + TypeScript)

A engine continua em JavaScript (`src/engine/`), sem alterações.

## Como rodar
`npm install` e `npm run dev`. Para publicar: `npm run build` (gera `dist/`). Testes da engine: `npm test`.

Abrir o `index.html` direto do disco não funciona mais: use `npm run dev` ou `npm run preview`.

## Estrutura
```
index.html  package.json  tsconfig.json  vite.config.ts
src/
  main.tsx  App.tsx  chess.d.ts  load-engine.js
  app/         types store config state sound cls opening actions
               engine-client board-model game live coach coach-text review  (.ts)
  components/  Board Players EvalBar Panel MovesPane CoachPane CoachCard
               ReviewPane NewGamePane OptionsPane controls icons pieces  (.tsx)
  worker/      engine-worker.js  handler.js
  engine/      (os mesmos arquivos de antes)
  styles/      (os mesmos CSS de antes)
```

## Treinador
O critério do que vale um aviso fica em `src/engine/coach.js` (limiares em `STYLES`).

## Força do computador
Os deslizes dos níveis 1 a 3 ficam em `src/engine/human.js`; a chance (`lapse`) e a perda máxima (`maxLoss`) de cada nível, em `C.LEVELS` (`src/engine/tasks.js`).

## Revisão
Fases em `src/engine/report.js`; precisão por fase e momentos em `src/app/report.ts`; gráficos em `src/components/ReviewCharts.tsx`.

## Como o estado funciona
O estado da partida (`app/state.ts`) é mutável, como a engine. Depois de alterar, chame `emit()`;
componentes que usam `useGame()` são redesenhados. O relógio tem um canal próprio (`clockStore`).
