# neochess (React + TypeScript)

A engine continua em JavaScript (`src/engine/`), sem alterações.

## Como rodar
`npm install` e `npm run dev`. Para publicar: `npm run build` (gera `dist/`).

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

## Como o estado funciona
O estado da partida (`app/state.ts`) é mutável, como a engine. Depois de alterar, chame `emit()`;
componentes que usam `useGame()` são redesenhados. O relógio tem um canal próprio (`clockStore`).
