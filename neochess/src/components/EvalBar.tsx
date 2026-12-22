import { useRef } from 'react';
import { liveEnabled, whiteScore } from '../app/live';
import { S } from '../app/state';
import { useGame } from '../app/store';

export function EvalBar() {
  useGame();
  const last = useRef(0);   // mantém o último valor enquanto a posição nova é analisada
  const on = S.showEval && liveEnabled();
  const score = whiteScore(S.view) ?? last.current;
  last.current = score;
  const J = Chess.Judge;
  const pct = J.isMate(score) ? (score > 0 ? 100 : 0) : Math.max(3, Math.min(97, J.winPct(score)));
  const whiteAhead = score >= 0, atBottom = S.flipped ? !whiteAhead : whiteAhead;
  return (
    <div className={'eval' + (S.flipped ? ' flip' : '')} hidden={!on} aria-label="Barra de avaliação">
      <div className="eval-fill" style={{ height: pct + '%' }} />
      <span className={'eval-label ' + (atBottom ? 'bot' : 'top') + (whiteAhead ? ' on-light' : ' on-dark')}>
        {J.fmt(score).replace(/^[+-]/, '')}
      </span>
    </div>
  );
}
