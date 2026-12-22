/* Ponte entre a interface e a engine: Web Worker e, se ele não existir, a thread principal.
   Uso:  const w = createWorker();
         const h = w.run({ type: 'analyze', ... }, onInfo);   // h.promise -> resultado | null (cancelado) */
type OnInfo = (info: ChessNS.Info) => void;
interface Handle {
  id: number;
  onInfo?: OnInfo;
  resolve: (r: ChessNS.Result | null) => void;
  promise: Promise<ChessNS.Result | null>;
}

let mode: 'main' | 'worker' = 'main';
let uid = 0;

const spawn = () => new Worker(new URL('../worker/engine-worker.js', import.meta.url), { type: 'module' });

function probeWorker(ms: number) {
  return new Promise<boolean>((resolve) => {
    let w: Worker, done = false, timer = 0;
    const finish = (ok: boolean) => { if (done) return; done = true; clearTimeout(timer); w.terminate(); resolve(ok); };
    try { w = spawn(); } catch { resolve(false); return; }
    w.onmessage = (e) => finish(e.data?.type === 'pong');
    w.onerror = () => finish(false);
    timer = window.setTimeout(() => finish(false), ms);
    w.postMessage({ type: 'ping' });
  });
}

/* folga maior que no original: no modo dev o Vite serve cada módulo do worker separadamente */
const ready = probeWorker(8000).then((ok) => {
  if (ok) mode = 'worker';
  else console.info('[xadrez] motor rodando na thread principal (sem Web Worker)');
});

/* na thread principal reduzimos os orçamentos para a página não travar por muito tempo */
function budget(task: ChessNS.Task): ChessNS.Task {
  if (task.type !== 'analyze') return task;
  return { ...task, depth: Math.min(task.depth || 8, 8), timeMs: Math.min(task.timeMs || 300, 300), second: false };
}

export class EngineWorker {
  private w: Worker | null = null;
  private cur: Handle | null = null;

  private spawn() {
    const w = spawn();
    w.onmessage = (e) => {
      const d = e.data, c = this.cur;
      if (!c || d.id !== c.id) return;
      if (d.type === 'info') { c.onInfo?.(d); return; }
      this.cur = null; c.resolve(d.error ? null : d);
    };
    w.onerror = () => { const c = this.cur; this.cur = null; c?.resolve(null); };
    return (this.w = w);
  }

  run(task: ChessNS.Task, onInfo?: OnInfo) {
    this.cancel();
    let resolve!: Handle['resolve'];
    const promise = new Promise<ChessNS.Result | null>((r) => { resolve = r; });
    const h = { id: ++uid, onInfo, resolve, promise, cancel: () => { if (this.cur === h) this.cancel(); } };
    this.cur = h;
    const job = { ...task, id: h.id };
    ready.then(() => {
      if (this.cur !== h) return;
      if (mode === 'worker') { (this.w || this.spawn()).postMessage(job); return; }
      setTimeout(() => {
        if (this.cur !== h) return;
        let res: ChessNS.Result | null;
        try { res = Chess.runTask(budget(job), (info) => { if (this.cur === h) h.onInfo?.(info); }); } catch { res = null; }
        if (this.cur === h) { this.cur = null; h.resolve(res && !res.error ? res : null); }
      }, 15);
    });
    return h;
  }

  /* cancela a tarefa em andamento (no Worker isso reinicia o worker) */
  cancel() {
    const c = this.cur;
    if (!c) return;
    this.cur = null; c.resolve(null);
    if (this.w) { this.w.terminate(); this.w = null; }
  }
}

export const createWorker = () => new EngineWorker();
export const engineMode = () => mode;
/* quantos workers em paralelo faz sentido usar na revisão */
export const poolSize = () => (mode === 'main' ? 1 : Math.max(1, Math.min(4, (navigator.hardwareConcurrency || 2) - 1)));
