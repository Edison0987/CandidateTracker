// Minimal Chrome DevTools Protocol client for QA round 3 (Node 22+: global fetch + WebSocket). No dependencies.
// Extends the round 2 client with: downloads saved to a folder, new-tab capture, clipboard permission,
// clicks that count as a user gesture, and all outside network blocked (nothing reaches Gmail/Outlook).
'use strict';
const { spawn } = require('child_process');
const fs = require('fs');
const path = require('path');

const CHROME = process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function launch(profileDir, port, extraArgs) {
  fs.rmSync(profileDir, { recursive: true, force: true });
  fs.mkdirSync(profileDir, { recursive: true });
  const args = ['--headless=new', `--remote-debugging-port=${port}`, `--user-data-dir=${profileDir}`,
    '--no-first-run', '--no-default-browser-check', '--disable-extensions', '--window-size=1366,900',
    // Block every outside host: the Gmail/Outlook tabs are recorded but never load.
    '--host-resolver-rules=MAP * ~NOTFOUND , EXCLUDE localhost'].concat(extraArgs || []).concat(['about:blank']);
  const proc = spawn(CHROME, args, { stdio: 'ignore' });
  let version;
  for (let i = 0; i < 150; i++) {
    try { const r = await fetch(`http://127.0.0.1:${port}/json/version`); if (r.ok) { version = await r.json(); break; } } catch (e) { /* not up */ }
    await sleep(100);
  }
  const browser = await connect(version.webSocketDebuggerUrl, false);
  return { proc, port, browser, version: version.Browser };
}

async function openPage(port, url) {
  const r = await fetch(`http://127.0.0.1:${port}/json/new?${encodeURI(url)}`, { method: 'PUT' });
  const info = await r.json();
  return connect(info.webSocketDebuggerUrl, true);
}

function connect(wsUrl, isPage) {
  return new Promise((resolve, reject) => {
    const ws = new WebSocket(wsUrl);
    let id = 0; const pending = new Map(); const listeners = [];
    const page = {
      errors: [], console: [],
      send(method, params = {}) {
        return new Promise((res, rej) => { const i = ++id; pending.set(i, { res, rej, method }); ws.send(JSON.stringify({ id: i, method, params })); });
      },
      on(fn) { listeners.push(fn); },
      async eval(expr, gesture) {
        const r = await page.send('Runtime.evaluate', { expression: expr, awaitPromise: true, returnByValue: true, userGesture: !!gesture });
        if (r.exceptionDetails) throw new Error('eval failed: ' + (r.exceptionDetails.exception?.description || r.exceptionDetails.text) + '\n  in: ' + expr.slice(0, 200));
        return r.result.value;
      },
      /** Click as a real user would (counts as a user gesture for pop-ups and the clipboard). */
      async click(selector) {
        return page.eval(`(() => { const e = document.querySelector(${JSON.stringify(selector)}); if (!e) return false; e.click(); return true; })()`, true);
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
      async screenshot(file, full) {
        const r = await page.send('Page.captureScreenshot', { format: 'png', captureBeyondViewport: !!full });
        fs.writeFileSync(file, Buffer.from(r.data, 'base64'));
      },
      close() { ws.close(); }
    };
    ws.onmessage = (ev) => {
      const m = JSON.parse(ev.data);
      if (m.id && pending.has(m.id)) {
        const p = pending.get(m.id); pending.delete(m.id);
        if (m.error) p.rej(new Error(p.method + ': ' + m.error.message)); else p.res(m.result);
      } else if (m.method) {
        if (m.method === 'Runtime.exceptionThrown') page.errors.push(m.params.exceptionDetails.exception?.description || m.params.exceptionDetails.text);
        if (m.method === 'Runtime.consoleAPICalled' && (m.params.type === 'error')) page.console.push(m.params.type + ': ' + m.params.args.map((a) => a.value ?? a.description).join(' '));
        listeners.forEach((fn) => fn(m));
      }
    };
    ws.onopen = async () => {
      if (isPage) { await page.send('Page.enable'); await page.send('Runtime.enable'); await page.send('DOM.enable'); }
      resolve(page);
    };
    ws.onerror = (e) => reject(new Error('websocket error ' + (e.message || '')));
  });
}

/** Downloads go to `dir`; new tabs are recorded in `tabs` (url) and closed. */
async function instrumentBrowser(browser, dir, tabs) {
  fs.mkdirSync(dir, { recursive: true });
  await browser.send('Browser.setDownloadBehavior', { behavior: 'allow', downloadPath: dir, eventsEnabled: true });
  await browser.send('Browser.grantPermissions', { permissions: ['clipboardReadWrite', 'clipboardSanitizedWrite'] });
  await browser.send('Target.setDiscoverTargets', { discover: true });
  const done = [];
  browser.on((m) => {
    if (m.method === 'Target.targetCreated' && m.params.targetInfo.type === 'page' && m.params.targetInfo.openerId) {
      tabs.push({ url: m.params.targetInfo.url, at: Date.now(), id: m.params.targetInfo.targetId });
    }
    if (m.method === 'Target.targetInfoChanged' && m.params.targetInfo.openerId) {
      const t = tabs.find((x) => x.id === m.params.targetInfo.targetId);
      if (t && m.params.targetInfo.url && m.params.targetInfo.url !== 'about:blank') t.url = m.params.targetInfo.url;
    }
    if (m.method === 'Browser.downloadWillBegin') done.push({ name: m.params.suggestedFilename, guid: m.params.guid, state: 'started' });
    if (m.method === 'Browser.downloadProgress') { const d = done.find((x) => x.guid === m.params.guid); if (d) d.state = m.params.state; }
  });
  return done;
}

module.exports = { launch, openPage, instrumentBrowser, sleep };
