// Minimal Chrome DevTools Protocol client (Node 22+: global fetch + WebSocket). No dependencies.
'use strict';
const { spawn } = require('child_process');
const fs = require('fs');
const path = require('path');

const CHROME = process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe';

async function launch(profileDir, port = 9333) {
  fs.rmSync(profileDir, { recursive: true, force: true });
  fs.mkdirSync(profileDir, { recursive: true });
  const proc = spawn(CHROME, ['--headless=new', `--remote-debugging-port=${port}`, `--user-data-dir=${profileDir}`,
    '--no-first-run', '--no-default-browser-check', '--disable-extensions', '--window-size=1366,900', 'about:blank'], { stdio: 'ignore' });
  for (let i = 0; i < 100; i++) {
    try { const r = await fetch(`http://127.0.0.1:${port}/json/version`); if (r.ok) break; } catch (e) { /* not up yet */ }
    await sleep(100);
  }
  return { proc, port };
}

async function openPage(port, url) {
  const r = await fetch(`http://127.0.0.1:${port}/json/new?${encodeURI(url)}`, { method: 'PUT' });
  const info = await r.json();
  return connect(info.webSocketDebuggerUrl);
}

function connect(wsUrl) {
  return new Promise((resolve, reject) => {
    const ws = new WebSocket(wsUrl);
    let id = 0; const pending = new Map(); const listeners = [];
    const page = {
      errors: [], console: [],
      send(method, params = {}) {
        return new Promise((res, rej) => { const i = ++id; pending.set(i, { res, rej, method }); ws.send(JSON.stringify({ id: i, method, params })); });
      },
      on(fn) { listeners.push(fn); },
      async eval(expr) {
        const r = await page.send('Runtime.evaluate', { expression: expr, awaitPromise: true, returnByValue: true });
        if (r.exceptionDetails) throw new Error('eval failed: ' + (r.exceptionDetails.exception?.description || r.exceptionDetails.text) + '\n  in: ' + expr.slice(0, 200));
        return r.result.value;
      },
      async waitFor(expr, timeoutMs = 15000, label = expr) {
        const t0 = Date.now();
        while (Date.now() - t0 < timeoutMs) { if (await page.eval(expr)) return Date.now() - t0; await sleep(25); }
        throw new Error('timeout waiting for: ' + label);
      },
      async upload(selector, file) {
        const doc = await page.send('DOM.getDocument', { depth: 0 });
        const q = await page.send('DOM.querySelector', { nodeId: doc.root.nodeId, selector });
        await page.send('DOM.setFileInputFiles', { nodeId: q.nodeId, files: [path.resolve(file)] });
      },
      async screenshot(file) {
        const r = await page.send('Page.captureScreenshot', { format: 'png', captureBeyondViewport: false });
        fs.writeFileSync(file, Buffer.from(r.data, 'base64'));
      },
      close() { ws.close(); }
    };
    ws.onmessage = ev => {
      const m = JSON.parse(ev.data);
      if (m.id && pending.has(m.id)) {
        const p = pending.get(m.id); pending.delete(m.id);
        if (m.error) p.rej(new Error(p.method + ': ' + m.error.message)); else p.res(m.result);
      } else if (m.method) {
        if (m.method === 'Runtime.exceptionThrown') page.errors.push(m.params.exceptionDetails.exception?.description || m.params.exceptionDetails.text);
        if (m.method === 'Runtime.consoleAPICalled' && (m.params.type === 'error' || m.params.type === 'warning')) page.console.push(m.params.type + ': ' + m.params.args.map(a => a.value ?? a.description).join(' '));
        listeners.forEach(fn => fn(m));
      }
    };
    ws.onopen = async () => {
      await page.send('Page.enable'); await page.send('Runtime.enable'); await page.send('DOM.enable');
      resolve(page);
    };
    ws.onerror = e => reject(new Error('websocket error ' + (e.message || '')));
  });
}

const sleep = ms => new Promise(r => setTimeout(r, ms));
module.exports = { launch, openPage, sleep };
