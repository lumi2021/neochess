/* Assinatura mínima para o React. O estado do jogo é mutável (a engine também é);
   emit() avisa os componentes de que algo mudou. */
import { useSyncExternalStore } from 'react';

export function createEmitter() {
  let version = 0;
  const listeners = new Set<() => void>();
  return {
    emit() { version++; listeners.forEach((l) => l()); },
    subscribe(l: () => void) { listeners.add(l); return () => { listeners.delete(l); }; },
    version: () => version,
  };
}

export const gameStore = createEmitter();
/* o relógio atualiza 10x por segundo: fica separado para não redesenhar a tela inteira */
export const clockStore = createEmitter();

export const emit = gameStore.emit;
export const useGame = () => useSyncExternalStore(gameStore.subscribe, gameStore.version);
