/* Ponte entre a interface e o motor.
   Tenta, nesta ordem: (1) Web Worker a partir de js/worker/engine-worker.js,
   (2) Worker montado em um Blob com o texto dos scripts <script data-engine>,
   (3) motor na própria thread (a página fica "travada" durante buscas longas).
   Abrindo o index.html direto do disco (file://) o navegador costuma bloquear 1 e 2:
   rode um servidor estático (ex.: python3 -m http.server) para ter os workers.

   Uso:  var w = App.engine.create();
         var h = w.run({ type:'analyze', ... }, onInfo);   // h.promise -> resultado | null (cancelado)
         h.cancel();  /  w.cancel(); */
(function () {
'use strict';
var App = window.App;
var WORKER_URL = 'js/worker/engine-worker.js';
var mode = 'main', blobUrl = null, uid = 0;

function probeWorker(url, ms) {
  return new Promise(function (resolve) {
    var w, done = false, timer;
    function finish(ok) { if (done) return; done = true; clearTimeout(timer); try { w.terminate(); } catch (e) {} resolve(ok); }
    try { w = new Worker(url); } catch (e) { resolve(false); return; }
    w.onmessage = function (e) { finish(e.data && e.data.type === 'pong'); };
    w.onerror = function () { finish(false); };
    timer = setTimeout(function () { finish(false); }, ms);
    w.postMessage({ type: 'ping' });
  });
}

function buildBlob() {
  var tags = App.$$('script[data-engine]'), urls = tags.map(function (t) { return t.getAttribute('src'); });
  return Promise.all(urls.concat(['js/worker/handler.js']).map(function (u) { return fetch(u).then(function (r) { if (!r.ok) throw new Error(u); return r.text(); }); }))
    .then(function (texts) { return URL.createObjectURL(new Blob([texts.join('\n;\n')], { type: 'text/javascript' })); });
}

var ready = probeWorker(WORKER_URL, 2500).then(function (ok) {
  if (ok) { mode = 'worker'; return; }
  return buildBlob().then(function (u) { return probeWorker(u, 2500).then(function (ok2) { if (ok2) { mode = 'blob'; blobUrl = u; } }); }).catch(function () {});
}).then(function () { if (mode === 'main') console.info('[xadrez] motor rodando na thread principal (sem Web Worker)'); });

/* na thread principal reduzimos os orçamentos para a página não travar por muito tempo */
function budget(task) {
  var t = Object.assign({}, task);
  if (t.type === 'analyze') { t.depth = Math.min(t.depth || 8, 8); t.timeMs = Math.min(t.timeMs || 300, 300); t.second = false; }
  return t;
}

function EngineWorker() { this.w = null; this.cur = null; }
EngineWorker.prototype._spawn = function () {
  var self = this, w = new Worker(mode === 'blob' ? blobUrl : WORKER_URL);
  w.onmessage = function (e) {
    var d = e.data, c = self.cur;
    if (!c || d.id !== c.id) return;
    if (d.type === 'info') { if (c.onInfo) c.onInfo(d); return; }
    self.cur = null; c.resolve(d.error ? null : d);
  };
  w.onerror = function () { var c = self.cur; self.cur = null; if (c) c.resolve(null); };
  this.w = w; return w;
};
EngineWorker.prototype.run = function (task, onInfo) {
  var self = this;
  this.cancel();
  var h = { id: ++uid, onInfo: onInfo };
  h.promise = new Promise(function (res) { h.resolve = res; });
  h.cancel = function () { if (self.cur === h) self.cancel(); };
  task.id = h.id;
  this.cur = h;
  ready.then(function () {
    if (self.cur !== h) return;
    if (mode === 'main') {
      setTimeout(function () {
        if (self.cur !== h) return;
        var res;
        try { res = Chess.runTask(budget(task), function (info) { if (self.cur === h && h.onInfo) h.onInfo(info); }); } catch (e) { res = null; }
        if (self.cur === h) { self.cur = null; h.resolve(res && !res.error ? res : null); }
      }, 15);
      return;
    }
    (self.w || self._spawn()).postMessage(task);
  });
  return h;
};
/* cancela a tarefa em andamento (no Worker isso reinicia o worker; no modo "main" só ignora o resultado) */
EngineWorker.prototype.cancel = function () {
  var c = this.cur;
  if (!c) return;
  this.cur = null; c.resolve(null);
  if (this.w) { this.w.terminate(); this.w = null; }
};

App.engine = {
  ready: ready,
  mode: function () { return mode; },
  create: function () { return new EngineWorker(); },
  /* quantos workers em paralelo faz sentido usar na revisão */
  poolSize: function () {
    if (mode === 'main') return 1;
    return Math.max(1, Math.min(4, (navigator.hardwareConcurrency || 2) - 1));
  }
};
})();
