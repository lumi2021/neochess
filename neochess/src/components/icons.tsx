import type { ReactNode } from 'react';
import { CLS, type Glyph } from '../app/cls';
import type { ClsName } from '../app/types';
import { t } from '../i18n';

const IC = {
  board: <><rect x="4" y="4" width="16" height="16" rx="2" /><path d="M4 12h16M12 4v16" /></>,
  plus: <path d="M12 5v14M5 12h14" />,
  flip: <path d="M7 4v16M3.5 7.5L7 4l3.5 3.5M17 20V4M13.5 16.5L17 20l3.5-3.5" />,
  vol: <><path d="M4 9.5v5h3.5L12 18V6L7.5 9.5H4z" /><path d="M15.5 9a4.2 4.2 0 010 6M18.3 6.5a8 8 0 010 11" /></>,
  mute: <><path d="M4 9.5v5h3.5L12 18V6L7.5 9.5H4z" /><path d="M16 9.5l5 5M21 9.5l-5 5" /></>,
  gear: <><circle cx="12" cy="12" r="3" /><path d="M12 3v2.5M12 18.5V21M3 12h2.5M18.5 12H21M5.6 5.6l1.8 1.8M16.6 16.6l1.8 1.8M18.4 5.6l-1.8 1.8M7.4 16.6l-1.8 1.8" /></>,
  puzzle: <path d="M4 8h4a2.5 2.5 0 115 0h5v5a2.5 2.5 0 110 5v2H4v-5a2.5 2.5 0 100-5z" />,
  list: <path d="M9 6h11M9 12h11M9 18h11M4 6h.01M4 12h.01M4 18h.01" />,
  first: <path d="M6 5v14M19 5l-9 7 9 7z" />,
  prev: <path d="M15 5l-7 7 7 7" />,
  next: <path d="M9 5l7 7-7 7" />,
  last: <path d="M18 5v14M5 5l9 7-9 7z" />,
  flag: <path d="M5 21V4M5 4h11l-2.2 4L16 12H5" />,
  undo: <><path d="M9 14L4 9l5-5" /><path d="M4 9h10a6 6 0 010 12h-4" /></>,
  copy: <><rect x="9" y="9" width="11" height="11" rx="2" /><path d="M5 15V6a2 2 0 012-2h9" /></>,
  book: <><path d="M4 5a2 2 0 012-2h13v16H6a2 2 0 00-2 2V5z" /><path d="M4 19a2 2 0 012-2h13" /></>,
  bot: <><rect x="5" y="8" width="14" height="11" rx="3" /><path d="M12 8V4M9 13h.01M15 13h.01M9 16.5h6" /></>,
  user: <><circle cx="12" cy="8" r="4" /><path d="M4 21a8 8 0 0116 0" /></>,
  coach: <><path d="M12 4l9 4-9 4-9-4 9-4z" /><path d="M7 10.5v4c0 1.5 2.2 3 5 3s5-1.5 5-3v-4M21 8v5" /></>,
  chart: <path d="M4 20V10M10 20V4M16 20v-8M22 20H2" />,
  bulb: <path d="M9 18h6M10 21h4M12 3a6 6 0 00-3.5 10.9c.6.5 1 1.2 1 2.1h5c0-.9.4-1.6 1-2.1A6 6 0 0012 3z" />,
  retry: <><path d="M3 12a9 9 0 109-9 9 9 0 00-6.4 2.7L3 8" /><path d="M3 3v5h5" /></>,
  target: <><circle cx="12" cy="12" r="9" /><circle cx="12" cy="12" r="4" /><path d="M12 3v3M12 18v3M3 12h3M18 12h3" /></>,
} satisfies Record<string, ReactNode>;

export function Icon({ name }: { name: keyof typeof IC }) {
  return <svg className="ic" viewBox="0 0 24 24" aria-hidden="true">{IC[name]}</svg>;
}

const GLYPHS: Record<Glyph, string> = {
  star: 'M12 2.6l2.8 6.1 6.6.7-4.9 4.5 1.4 6.6L12 17.1 6.1 20.5l1.4-6.6L2.6 9.4l6.6-.7z',
  thumb: 'M2.5 10.5h3.8v10H2.5zM8 10.8l3.4-7.1c1.5-.2 2.8 1.2 2.4 2.7l-.7 2.6h5.6c1.5 0 2.6 1.4 2.2 2.9l-1.7 6.4c-.3 1.1-1.3 1.9-2.4 1.9H8z',
  check: 'M3.6 12.6l2.6-2.6 3.6 3.6 8-8 2.6 2.6-10.6 10.6z',
  book: 'M2.5 5.2c3.2-.9 6.3-.6 9 1.2v13.2c-2.7-1.7-5.8-2-9-1.1zM21.5 5.2c-3.2-.9-6.3-.6-9 1.2v13.2c2.7-1.7 5.8-2 9-1.1z',
  cross: 'M5.2 2.9L12 9.7l6.8-6.8 2.3 2.3-6.8 6.8 6.8 6.8-2.3 2.3-6.8-6.8-6.8 6.8-2.3-2.3 6.8-6.8-6.8-6.8z',
};
export function Badge({ cls }: { cls: ClsName }) {
  const c = CLS[cls];
  return (
    <span className="bdg" style={{ '--c': c.color } as React.CSSProperties} title={t().cls[cls]}>
      {c.svg ? <svg viewBox="0 0 24 24" fill="#fff" aria-hidden="true"><path d={GLYPHS[c.svg]} /></svg> : c.sym}
    </span>
  );
}
