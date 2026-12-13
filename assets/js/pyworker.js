/* Math Notebook: runs lab code with Pyodide in a Web Worker, so an infinite loop
 * cannot freeze the page (the main thread terminates the worker after a timeout).
 *
 * in:  {id, code, tests}      tests: optional Python run in the same namespace after code
 * out: {type:'ready'} once; per job: started / status / out / err / done {ok, error, phase}
 */
const PYODIDE = 'https://cdn.jsdelivr.net/pyodide/v0.27.2/full/';
importScripts(PYODIDE + 'pyodide.js');

const pyReady = loadPyodide({ indexURL: PYODIDE }).then(py => { self.postMessage({ type: 'ready' }); return py; });

// Keep only the frames that belong to the learner's code ("<exec>"), not Pyodide internals.
function cleanError(msg) {
  const lines = String(msg).split('\n');
  const first = lines.findIndex(l => l.includes('File "<exec>"'));
  if (first < 0) return lines.filter(l => l.trim()).slice(-3).join('\n');
  return lines.slice(first).join('\n').replace(/File "<exec>", /g, '').trim();
}

let chain = Promise.resolve();
self.onmessage = ev => { chain = chain.then(() => run(ev.data)); };

async function run({ id, code, tests }) {
  const py = await pyReady;
  const post = (type, extra) => self.postMessage(Object.assign({ id, type }, extra));
  py.setStdout({ batched: text => post('out', { text }) });
  py.setStderr({ batched: text => post('err', { text }) });
  let phase = 'code';
  let ns = null;
  try {
    await py.loadPackagesFromImports(code + '\n' + (tests || ''), {
      messageCallback: m => { if (/^Loading /.test(m)) post('status', { text: m }); },
      errorCallback: m => post('status', { text: m }),
    });
    ns = py.globals.get('dict')();
    post('started');
    await py.runPythonAsync(code, { globals: ns });
    if (tests) { phase = 'tests'; await py.runPythonAsync(tests, { globals: ns }); }
    post('done', { ok: true });
  } catch (e) {
    post('done', { ok: false, phase, error: cleanError(e && e.message || e) });
  } finally {
    if (ns) ns.destroy();
  }
}
