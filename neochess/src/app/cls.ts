/* Metadados das classificações (a lógica que decide a classe está em engine/judge.js) */
import type { Card, CardKind, ClsName } from './types';

export type Glyph = 'star' | 'thumb' | 'check' | 'book' | 'cross';
export const CLS: Record<ClsName, { label: string; color: string; sym?: string; svg?: Glyph }> = {
  brilliant:  { label: 'Brilhante',      sym: '!!', color: '#1baca6' },
  great:      { label: 'Ótimo',          sym: '!',  color: '#3b8fd0' },
  best:       { label: 'Melhor',         svg: 'star',  color: '#68b21d' },
  excellent:  { label: 'Excelente',      svg: 'thumb', color: '#62b81a' },
  good:       { label: 'Bom',            svg: 'check', color: '#8cc152' },
  book:       { label: 'Teórico',        svg: 'book',  color: '#a8834f' },
  inaccuracy: { label: 'Imprecisão',     sym: '?!', color: '#f5c400' },
  mistake:    { label: 'Erro',           sym: '?',  color: '#f28c0b' },
  miss:       { label: 'Chance perdida', svg: 'cross', color: '#ff5a3c' },
  blunder:    { label: 'Erro grave',     sym: '??', color: '#d91111' },
  forced:     { label: 'Forçado',        sym: '→',  color: '#8d8576' },
};
export const CLS_ORDER: ClsName[] = ['brilliant', 'great', 'best', 'excellent', 'good', 'book', 'inaccuracy', 'mistake', 'miss', 'blunder'];
export const BAD_RANK: Partial<Record<ClsName, number>> = { inaccuracy: 1, mistake: 2, miss: 2, blunder: 3 };

/* rosto do treinador */
const FACES: Record<'mine' | 'cpu', Record<ClsName, string>> = {
  mine: { brilliant: '🤩', great: '😃', best: '😄', excellent: '😊', good: '🙂', book: '📖', inaccuracy: '🤨', mistake: '😟', miss: '😕', blunder: '😱', forced: '😐' },
  cpu:  { brilliant: '😮', great: '😯', best: '😐', excellent: '🙂', good: '🙂', book: '📖', inaccuracy: '😏', mistake: '😎', miss: '🤭', blunder: '🤩', forced: '😐' },
};
const KIND_FACES: Partial<Record<CardKind, string>> = { info: '😊', hint: '🤔', retry: '💪', alert: '😬' };
export function coachFace(c: Card) {
  if (c.face) return c.face;
  if (c.cls) return FACES[c.who === 'cpu' ? 'cpu' : 'mine'][c.cls] || '🙂';
  return KIND_FACES[c.kind] || '😊';
}
