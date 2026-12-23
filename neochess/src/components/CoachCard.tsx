import { coachFace } from '../app/cls';
import { S } from '../app/state';
import { tr } from '../i18n';
import { useGame } from '../app/store';
import { Badge } from './icons';

export function CoachCard() {
  useGame();
  const c = S.card;
  if (!c) return null;
  return (
    <div className={'coach cc-' + c.kind}>
      <div className="cc-av">
        {/* a key reinicia a animação quando o rosto muda */}
        <span className="cc-face" key={tr(c.title) + c.n + coachFace(c)}>{coachFace(c)}</span>
        {c.cls && <span className="cc-b"><Badge cls={c.cls} /></span>}
      </div>
      <div className="cc-body">
        <div className="cc-title">{tr(c.title)}{c.san && <> · <b>{c.san}</b></>}</div>
        <div className="cc-text">{tr(c.text)}</div>
        {!!c.actions?.length && (
          <div className="cc-actions">
            {c.actions.map((a) => (
              <button key={a.label.pt} className={'btn sm' + (a.primary ? ' primary-lite' : '')} onClick={a.act}>{tr(a.label)}</button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
