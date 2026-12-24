/* Paleta da leitura do tabuleiro: que tipo de seta ou marca o próximo gesto cria.
   Depois da correção, serve de filtro (mostra um tipo por vez). */
import { currentTool, setTool, TOOLS } from '../app/read';
import { S } from '../app/state';
import { useGame } from '../app/store';
import { t } from '../i18n';

const SIGN = { check: '+', active: '!', passive: '→', defense: '⛨', pin: '◆', loose: '○' };

export function Palette() {
  useGame();
  const m = t().puzzle, r = S.puzzle!.read!;
  return (
    <div className="palette" role="toolbar" aria-orientation="vertical" aria-label={m.palette}>
      {TOOLS.map((tool, i) => (
        <button key={tool} aria-pressed={r.result ? r.focus === tool : !r.watching && currentTool() === tool} disabled={r.watching}
          title={m.toolHints[tool] + ' (' + (i + 1) + ')'} onClick={() => setTool(tool)}>
          <i className={tool} aria-hidden="true">{SIGN[tool]}</i>{m.tools[tool]}
        </button>
      ))}
    </div>
  );
}
