// Helpers for the round 5 browser checks: real Chrome, index.html from disk (or a local server), outside network blocked.
'use strict';
const fs = require('fs'), path = require('path'), os = require('os'), http = require('http');
const { launch, openPage, instrumentBrowser, sleep } = require('../../round3/browser/cdp3');
const ROOT = path.resolve(__dirname, '..', '..', '..');
const SHOTS = path.join(__dirname, 'shots'), DL = path.join(__dirname, 'downloads'), FILES = path.join(__dirname, '..', 'files');
[SHOTS, DL, FILES].forEach((d) => fs.mkdirSync(d, { recursive: true }));
const URL_DISK = 'file:///' + path.join(ROOT, 'index.html').replace(/\\/g, '/').replace(/ /g, '%20');
const H = 'Candidate Name,Email,Job Title,Hiring Manager,Status,Status Date,Assessment Score';
const file = (n, rows) => { const f = path.join(FILES, n); fs.writeFileSync(f, [H].concat(rows).join('\r\n') + '\r\n'); return f; };
const IN_PAGE = `window.q = {
 t: s => { const e = typeof s === 'string' ? document.querySelector(s) : s; return e ? e.textContent.replace(/\\s+/g, ' ').trim() : null; },
 all: s => [...document.querySelectorAll(s)].map(e => e.textContent.replace(/\\s+/g, ' ').trim()),
 vis: s => { const e = document.querySelector(s); return !!(e && e.getClientRects().length && !e.closest('.hidden')); },
 set: (e, v) => { if (typeof e === 'string') e = document.querySelector(e); if (!e) return false; e.value = v; e.dispatchEvent(new Event('input', { bubbles: true })); e.dispatchEvent(new Event('change', { bubbles: true })); return true; },
 part: (name, part) => { const tr = [...document.querySelectorAll('#fixBody tr[data-key]')].find(r => r.querySelector('td b') && r.querySelector('td b').textContent === name); return tr && (part ? tr.querySelector('.pc-part[data-part="' + part + '"]') : tr); },
 w: () => ({ open: document.getElementById('fixDialog').open, title: q.t('#fixTitle'), steps: q.all('#fixSteps .fix-step'), err: q.t('#fixError'), date: q.t('#fixDateText'), note: q.vis('#fixDateNote') ? q.t('#fixDateNote') : '', warn: q.vis('#fixDateWarn') ? q.t('#fixDateWarn') : '', red: q.vis('#fixNoMgr') ? q.t('#fixNoMgrText') : '', save: q.vis('#fixSave') ? q.t('#fixSave') : '', next: q.vis('#fixCreate') ? q.t('#fixCreate') : '', back: q.vis('#fixBack') && !document.getElementById('fixBack').disabled, toast: document.getElementById('toast').classList.contains('show') ? q.t('#toast') : '' }),
 stats: () => q.all('.sum-stats > *'),
 choices: () => [...document.querySelectorAll('#fixBody .choice')].map(c => (c.dataset.kind || 'office') + ': ' + q.t(c.querySelector('.ch-what')) + ' [' + ((c.querySelector('input:checked') || {}).value || '-') + ']'),
 names: () => [...document.querySelectorAll('#fixBody tr[data-key]')].map(r => q.t(r.querySelector('td b')) + (r.querySelector('.tag.good') ? ' ✓' : '')),
 send: () => ({ head: q.t('.send-head .fix-name'), meta: q.all('.send-meta').join(' | '), mark: q.t('.send-actions'), chips: q.all('.send-chip'), how: q.t('.send-how'), img: (document.querySelector('.send-preview img') || {}).src, alt: (document.querySelector('.send-preview img') || {}).alt, recon: q.t('.send-recon summary') }),
 assumed: () => [...document.querySelectorAll('#sumAssumed tbody tr')].map(r => q.t(r)), changed: () => [...document.querySelectorAll('#sumTable tbody tr')].map(r => (r.classList.contains('sum-group') ? '## ' : '') + q.t(r)),
 cls: () => [...document.querySelectorAll('.ms-stat')].map(e => q.t(e))
}; true`;
class T {
  constructor(name) { this.name = name; this.out = []; }
  async start(url, opts) { const L = this.L = await launch(path.join(os.tmpdir(), 'qa-round5-' + this.name), 9300 + Math.floor(Math.random() * 600)); this.tabs = []; await instrumentBrowser(L.browser, DL, this.tabs); this.url = url || URL_DISK; this.page = await openPage(L.port, this.url); await this.page.send('Emulation.setFocusEmulationEnabled', { enabled: true }); await this.size((opts || {}).w || 1280, (opts || {}).h || 900); }
  async size(w, h) { await this.page.send('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: 1, mobile: false }); }
  ev(x, g) { return this.page.eval(x, g); }
  async settle(ms) { await this.ev('new Promise(r => requestAnimationFrame(() => setTimeout(r, 0)))'); await sleep(ms || 60); }
  /** Clean browser. o: { date, tour, log, downloads (default true: no folder question), store: {...} } */
  async fresh(o) { o = o || {}; const st = Object.assign({}, o.tour ? {} : { 'stuckCandidates.tourOff': '1' }, o.log ? {} : { 'stuckCandidates.showUploadLog': '0' }, o.downloads === false ? {} : { 'stuckCandidates.pdfFolder': '{"use":"downloads"}' }, o.store || {}); await this.ev(`localStorage.clear(); Object.entries(${JSON.stringify(st)}).forEach(([k, v]) => localStorage.setItem(k, v)); true`); await this.reload(o.date === undefined ? '2026-12-01' : o.date); }
  async reload(date) { await this.page.send('Page.reload'); await sleep(250); await this.page.waitFor('document.readyState === "complete" && !!window.StuckExport', 15000); await this.ev(IN_PAGE); if (date) await this.ev(`q.set('#reportDate', '${date}')`); }
  async upload(f) { await this.page.upload('#file', path.resolve(ROOT, f)); await this.page.waitFor(`document.getElementById('filename').textContent.includes(${JSON.stringify(path.basename(f))})`, 60000); await this.settle(80); }
  async click(s) { const r = await this.page.click(s); await this.settle(); if (!r) throw new Error('nothing to click: ' + s); return r; }
  w() { return this.ev('q.w()'); }
  async save() { await this.click('#fixSave'); }
  async to(title) { for (let i = 0; i < 8; i++) { const w = await this.w(); if (w.title === title) return w; if (w.save) await this.save(); else if (w.next) await this.click('#fixCreate'); else break; } const w = await this.w(); if (w.title !== title) throw new Error('did not reach ' + title + ', at ' + w.title); return w; }
  async choose(kinds, v) { for (const k of kinds) await this.click(`.choice[data-kind="${k}"] input[value="${v || 'fill'}"]`); }
  async shot(n, full) { await this.page.screenshot(path.join(SHOTS, n + '.png'), full); }
  rec(id, status, title, expected, actual) { if (typeof status === 'boolean') status = status ? 'PASS' : 'FAIL'; this.out.push({ id, status, title, expected, actual }); console.log(`${status} ${id} ${title}\n      expected: ${expected}\n      actual:   ${typeof actual === 'string' ? actual : JSON.stringify(actual)}`); }
  async scen(id, title, fn) { if (process.argv[2] && !process.argv[2].split(',').includes(id)) return; console.log('\n=== ' + id + ': ' + title); try { await fn(); } catch (e) { this.rec(id + '-ERR', 'ERROR', title, 'the script runs', e.message.split('\n').slice(0, 2).join(' ')); try { await this.shot(id + '-error'); } catch (x) { /* none */ } } }
  async end() { const e = this.page.errors.concat(this.page.console); this.rec(this.name + '-Z', !e.length, 'No errors in the page', 'none', e.slice(0, 2).join(' | ').slice(0, 900) || 'none'); const t = {}; this.out.forEach((r) => { t[r.status] = (t[r.status] || 0) + 1; }); console.log(`\nTOTAL ${this.out.length} ${JSON.stringify(t)} ${new Date().toISOString()}`); if (!process.argv[2]) fs.writeFileSync(path.join(__dirname, '..', 'out', this.name + '-results.json'), JSON.stringify(this.out, null, 1)); try { this.page.close(); this.L.browser.close(); } catch (x) { /* closed */ } this.L.proc.kill(); await sleep(400); process.exit(0); }
  async dl(re, ms) { const t0 = Date.now(); while (Date.now() - t0 < (ms || 8000)) { const f = fs.readdirSync(DL).filter((x) => re.test(x) && !/crdownload$/.test(x)); if (f.length) { await sleep(200); return path.join(DL, f[f.length - 1]); } await sleep(80); } return null; }
  clearDl() { fs.readdirSync(DL).forEach((f) => fs.rmSync(path.join(DL, f), { force: true })); }
}
function serve(port) { const types = { '.html': 'text/html', '.js': 'text/javascript' }; return new Promise((r) => { const s = http.createServer((q, a) => { const f = path.join(ROOT, decodeURIComponent(q.url.split('?')[0]).replace(/^\//, '') || 'index.html'); if (!f.startsWith(ROOT) || !fs.existsSync(f)) { a.writeHead(404); a.end(); return; } a.writeHead(200, { 'content-type': types[path.extname(f)] || 'application/octet-stream' }); a.end(fs.readFileSync(f)); }).listen(port, '127.0.0.1', () => r(s)); }); }
module.exports = { T, file, sleep, serve, ROOT, DL, FILES, SHOTS, H };
