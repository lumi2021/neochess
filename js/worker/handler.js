/* Trata as mensagens do Web Worker. Pressupõe que os arquivos de js/engine/ já foram carregados. */
self.onmessage = function (e) {
  var task = e.data, res;
  if (task.type === 'ping') { self.postMessage({ type: 'pong' }); return; }
  try {
    res = self.Chess.runTask(task, function (info) { self.postMessage(info); });
  } catch (err) {
    res = { id: task.id, type: 'result', error: String(err && err.message || err) };
  }
  self.postMessage(res);
};
