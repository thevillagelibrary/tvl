// Drives a real Chrome over its debugging connection. No packages needed (Node 22+).
// Usage: node drive.mjs <steps.mjs> <evidence folder> [base url]
// steps.mjs: export default async ({ goto, click, text, eval, shot, check, setDate, mockSheet, phone, desktop, problems, wait }) => { ... }
import { spawn } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const [stepsFile, outArg, base = 'http://localhost:5199'] = process.argv.slice(2);
if (!stepsFile || !outArg) {
  console.error('Usage: node drive.mjs <steps.mjs> <evidence folder> [base url]');
  process.exit(2);
}
const out = resolve(outArg);
mkdirSync(out, { recursive: true });
const chromePath = [
  process.env.CHROME_PATH,
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/usr/bin/google-chrome',
].find((p) => p && existsSync(p));
if (!chromePath) {
  console.error('Chrome not found. Set CHROME_PATH.');
  process.exit(2);
}

const wait = (ms) => new Promise((r) => setTimeout(r, ms));
// Google Sheets URLs carry the API key and sheet ID: never print them.
const redact = (s) =>
  String(s).replace(/([?&]key=)[^&\s"')]+/g, '$1REDACTED').replace(/(\/spreadsheets\/)[^/\s"')]+/g, '$1REDACTED');
// The message plus the first line of our own code in the stack.
const brief = (s) => {
  const at = s.match(/\/(src\/[^\s?:)]+)[^\s:)]*:(\d+)/);
  return s.split('\n')[0].slice(0, 250) + (at ? ` (${at[1]}, served line ${at[2]})` : '');
};
const profile = mkdtempSync(join(tmpdir(), 'verify-chrome-'));
const chrome = spawn(chromePath, [
  '--headless=new', '--remote-debugging-port=0', `--user-data-dir=${profile}`,
  '--no-first-run', '--window-size=1280,900', 'about:blank',
]);
const browserUrl = new Promise((ok, fail) => {
  let log = '';
  chrome.stderr.on('data', (d) => {
    log += d;
    const m = log.match(/ws:\/\/[^\s]+/);
    if (m) ok(m[0]);
  });
  chrome.on('exit', () => fail(new Error('Chrome exited before it was ready')));
  setTimeout(() => fail(new Error('Chrome did not start in 20s')), 20000).unref();
});

let failed = 0;
let ws;
const problems = [];
try {
  const port = new URL(await browserUrl).port;
  const tabs = await (await fetch(`http://127.0.0.1:${port}/json`)).json();
  ws = new WebSocket(tabs.find((t) => t.type === 'page').webSocketDebuggerUrl);
  await new Promise((r) => (ws.onopen = r));
  let id = 0;
  let mocks = {};
  let dateScript;
  const pending = {};
  const send = (method, params = {}) =>
    new Promise((ok, fail) => {
      pending[++id] = { ok, fail };
      ws.send(JSON.stringify({ id, method, params }));
    });

  // Answers a Sheets request from the mocked tabs; an unmocked tab in the same request is empty.
  async function answer({ requestId, request }) {
    const url = new URL(request.url);
    const ranges = url.searchParams.getAll('ranges');
    const single = decodeURIComponent(url.pathname.split('/values/')[1] ?? '');
    const names = ranges.length ? ranges : [single];
    if (!names.some((n) => n in mocks)) return send('Fetch.continueRequest', { requestId });
    const mock = names.map((n) => mocks[n]).find((v) => v === 'offline' || typeof v === 'number');
    if (mock === 'offline') return send('Fetch.failRequest', { requestId, errorReason: 'InternetDisconnected' });
    const value = (n) => (mocks[n] === undefined ? {} : { values: mocks[n] });
    const body = mock ? {} : ranges.length ? { valueRanges: names.map(value) } : value(single);
    return send('Fetch.fulfillRequest', {
      requestId,
      responseCode: mock ?? 200,
      responseHeaders: [
        { name: 'Content-Type', value: 'application/json' },
        { name: 'Access-Control-Allow-Origin', value: '*' },
      ],
      body: Buffer.from(JSON.stringify(body)).toString('base64'),
    });
  }

  ws.onmessage = ({ data }) => {
    const m = JSON.parse(data);
    if (m.id) {
      const p = pending[m.id];
      delete pending[m.id];
      return m.error ? p.fail(new Error(`${m.error.message}`)) : p.ok(m.result);
    }
    const p = m.params;
    if (m.method === 'Fetch.requestPaused') answer(p).catch((e) => problems.push(`mock: ${e.message}`));
    if (m.method === 'Runtime.exceptionThrown')
      problems.push(redact(`exception: ${p.exceptionDetails.exception?.description ?? p.exceptionDetails.text}`));
    if (m.method === 'Runtime.consoleAPICalled' && ['error', 'warning'].includes(p.type))
      problems.push(redact(`console ${p.type}: ${p.args.map((a) => a.value ?? a.description).join(' ')}`));
    if (m.method === 'Network.responseReceived' && p.response.status >= 400)
      problems.push(redact(`HTTP ${p.response.status}: ${p.response.url}`));
    if (m.method === 'Network.loadingFailed' && !p.canceled) problems.push(`request failed: ${p.errorText}`);
  };
  await Promise.all(['Page', 'Runtime', 'Network'].map((d) => send(`${d}.enable`)));
  await send('Fetch.enable', { patterns: [{ urlPattern: 'https://sheets.googleapis.com/*' }] });

  const evaluate = async (expression) => {
    const r = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true });
    if (r.exceptionDetails) throw new Error(redact(r.exceptionDetails.exception?.description ?? r.exceptionDetails.text));
    return r.result.value;
  };
  // Waits until the page's text has stopped changing.
  const settle = async () => {
    let last;
    let same = 0;
    for (let i = 0; i < 60 && same < 4; i++) {
      await wait(150);
      const now = await evaluate('document.readyState + (document.getElementById("root")?.innerText ?? "")').catch(() => undefined);
      same = now !== undefined && now === last && now.startsWith('complete') ? same + 1 : 0;
      last = now;
    }
    if (same < 4) problems.push('page did not settle within 9s');
  };
  const view = (width, height, mobile) =>
    send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile });

  const tools = {
    wait,
    problems,
    eval: evaluate,
    desktop: () => view(1280, 900, false),
    phone: () => view(375, 740, true),
    goto: async (path) => {
      const r = await send('Page.navigate', { url: new URL(path, base).href });
      if (r.errorText) throw new Error(`${path}: ${r.errorText}`);
      await settle();
    },
    // Clicks like a person: scrolls to the element and sends real mouse events at its centre.
    click: async (selector, label) => {
      const at = await evaluate(`(() => {
        const e = [...document.querySelectorAll(${JSON.stringify(selector)})]
          .find((e) => e.getClientRects().length && (${JSON.stringify(label ?? '')} === '' || e.textContent.trim() === ${JSON.stringify(label ?? '')}));
        if (!e) return null;
        e.scrollIntoView({ block: 'center', behavior: 'instant' });
        const b = e.getBoundingClientRect();
        const x = b.x + b.width / 2, y = b.y + b.height / 2;
        const top = document.elementFromPoint(x, y);
        return { x, y, covered: !(top && (e.contains(top) || top.contains(e))) };
      })()`);
      if (!at) throw new Error(`nothing visible to click: ${selector} ${label ?? ''}`);
      if (at.covered) throw new Error(`covered by another element: ${selector} ${label ?? ''}`);
      for (const type of ['mousePressed', 'mouseReleased'])
        await send('Input.dispatchMouseEvent', { type, x: at.x, y: at.y, button: 'left', clickCount: 1 });
      await settle();
    },
    text: (selector = 'body') =>
      evaluate(`[...document.querySelectorAll(${JSON.stringify(selector)})].map((e) => e.innerText).join('\\n')`),
    // Fakes the browser's date from the next goto on. Pass null to go back to the real date.
    setDate: async (iso) => {
      if (dateScript) await send('Page.removeScriptToEvaluateOnNewDocument', { identifier: dateScript });
      dateScript = undefined;
      if (!iso) return;
      const { identifier } = await send('Page.addScriptToEvaluateOnNewDocument', {
        source: `(() => { const R = Date, shift = new R(${JSON.stringify(iso)}).getTime() - R.now();
          const F = function (...a) { if (!new.target) return new F().toString(); return Reflect.construct(R, a.length ? a : [F.now()], new.target); };
          F.prototype = R.prototype; F.now = () => R.now() + shift; F.parse = R.parse; F.UTC = R.UTC; window.Date = F; })()`,
      });
      dateScript = identifier;
    },
    // { TabName: rows | HTTP status | 'offline' }. Pass nothing to go back to the live sheet (read only).
    mockSheet: (tabs = {}) => (mocks = tabs),
    // With a selector, scrolls that element to the top of the picture first.
    shot: async (name, selector) => {
      if (selector) {
        const found = await evaluate(`(() => { const e = document.querySelector(${JSON.stringify(selector)}); e?.scrollIntoView({ block: 'start', behavior: 'instant' }); return !!e; })()`);
        if (!found) throw new Error(`nothing to photograph: ${selector}`);
        await wait(200);
      }
      const { data } = await send('Page.captureScreenshot');
      writeFileSync(join(out, `${name}.png`), Buffer.from(data, 'base64'));
      console.log(`shot  ${join(out, `${name}.png`)}`);
    },
    check: (name, ok, seen = '') => {
      if (!ok) failed++;
      console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${seen === '' ? '' : `\n      saw: ${redact(JSON.stringify(seen)).slice(0, 400)}`}`);
    },
  };
  await tools.desktop();
  await (await import(pathToFileURL(resolve(stepsFile)).href)).default(tools);
} catch (e) {
  failed++;
  console.log(`FAIL  script stopped: ${redact(e.stack)}`);
} finally {
  ws?.close();
  const gone = new Promise((r) => chrome.once('exit', r));
  if (chrome.exitCode === null && chrome.kill()) await Promise.race([gone, wait(5000)]);
  try {
    rmSync(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
  } catch {}
}
console.log(problems.length ? `\nBrowser problems (${problems.length}, repeats removed):\n${[...new Set(problems.map(brief))].map((p) => '- ' + p).join('\n')}` : '\nBrowser problems: none');
console.log(failed ? `\n${failed} FAILED` : '\nAll checks passed');
process.exit(failed ? 1 : 0);
