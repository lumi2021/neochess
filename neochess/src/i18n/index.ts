/* Localização. Cada idioma é um dicionário tipado (pt.ts define o formato; os outros precisam segui-lo).
   - t()        dicionário do idioma atual
   - loc(fn)    monta um texto em todos os idiomas, para recados que ficam guardados no estado
   - tr(texto)  escolhe a versão do idioma atual na hora de desenhar */
import { en } from './en';
import { pt, type Messages } from './pt';

export type Lang = 'pt' | 'en';
export type Text = Record<Lang, string>;
export const LANGS: { value: Lang; label: string }[] = [{ value: 'pt', label: 'Português' }, { value: 'en', label: 'English' }];
const DICT: Record<Lang, Messages> = { pt, en };
const KEY = 'minixadrez.lang';

function initial(): Lang {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) || 'null');
    if (saved === 'pt' || saved === 'en') return saved;
  } catch { /* sem armazenamento */ }
  return typeof navigator !== 'undefined' && navigator.language.toLowerCase().startsWith('pt') ? 'pt' : 'en';
}
let lang = initial();

export const getLang = () => lang;
export const t = () => DICT[lang];
export const tr = (x: Text) => x[lang];

function applyToDocument() { if (typeof document !== 'undefined') document.documentElement.lang = lang === 'pt' ? 'pt-BR' : 'en'; }
applyToDocument();

export function setLang(value: Lang) {
  lang = value;
  try { localStorage.setItem(KEY, JSON.stringify(value)); } catch { /* sem armazenamento */ }
  applyToDocument();
}

/* "build" precisa ser pura: roda uma vez por idioma */
export function loc(build: () => string): Text {
  const current = lang;
  const out = {} as Text;
  try { for (const l of Object.keys(DICT) as Lang[]) { lang = l; out[l] = build(); } }
  finally { lang = current; }
  return out;
}

export const decimal = (s: string) => (lang === 'pt' ? s.replace('.', ',') : s.replace(',', '.'));
export const fmtEval = (score: number | null) => decimal(Chess.Judge.fmt(score));

/* mensagem de um erro lançado com código (FEN, PGN) */
export function errorText(e: unknown) {
  const err = e as Error & { args?: unknown[] };
  const make = (t().errors as Record<string, (...a: any[]) => string>)[err.message];
  return make ? make(...(err.args ?? [])) : err.message;
}
