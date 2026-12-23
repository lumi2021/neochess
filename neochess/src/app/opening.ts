import { getLang } from '../i18n';
import { S } from './state';

export function openingName() {
  if (S.startFen !== Chess.START_FEN) return null;
  return Chess.Book.name(S.plies.slice(0, S.view).map((p) => p.san), getLang());
}
