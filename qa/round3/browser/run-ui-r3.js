// QA round 3 browser checks: drives the real index.html (opened from disk) in headless Chrome.
// Usage (project root): node qa/round3/browser/run-ui-r3.js [scenario letters, e.g. ABJ]
// Writes qa/round3/browser/ui-r3-results.json, downloads in qa/round3/browser/downloads/, screenshots in shots/.
// Outside network is blocked: the Gmail/Outlook tabs are recorded, never loaded.
'use strict';
const fs = require('fs');
const path = require('path');
const os = require('os');
const { launch, openPage, instrumentBrowser, sleep } = require('./cdp3');
const L = require('../lib');

const ROOT = path.resolve(__dirname, '..', '..', '..');
const URL = 'file:///' + path.join(ROOT, 'index.html').replace(/\\/g, '/');
const SHOTS = path.join(__dirname, 'shots');
const DL = path.join(__dirname, 'downloads');
const TMP = path.join(__dirname, '..', 'tmp');
const PROFILE = path.join(os.tmpdir(), 'qa-round3-chrome-profile');
const ONLY = (process.argv[2] || '').toUpperCase();
fs.mkdirSync(SHOTS, { recursive: true }); fs.mkdirSync(TMP, { recursive: true });
fs.rmSync(DL, { recursive: true, force: true }); fs.mkdirSync(DL, { recursive: true });

const results = [];
function record(id, title, status, expected, actual) {
  if (status === true) status = 'PASS'; else if (status === false) status = 'FAIL';
  results.push({ id, title, status, expected, actual });
  console.log(`${status} ${id} ${title}\n      expected: ${expected}\n      actual:   ${actual}`);
}

const H = 'Candidate Name,Email,Job Title,Hiring Manager,Status,Status Date,Assessment Score';
function tmpCsv(name, rows) { const f = path.join(TMP, name); fs.writeFileSync(f, [H].concat(rows).join('\r\n') + '\r\n'); return f; }

const HELPERS = `
window.__qa = {
  text: s => { const e = document.querySelector(s); return e ? e.textContent.replace(/\\s+/g, ' ').trim() : null; },
  open: id => { const d = document.getElementById(id); return !!(d && d.open); },
  vis: s => { const e = document.querySelector(s); return !!(e && !e.closest('.hidden') && e.getClientRects().length); },
  setDate: d => { const i = document.getElementById('reportDate'); i.value = d; i.dispatchEvent(new Event('change', { bubbles: true })); },
  settle: () => new Promise(r => requestAnimationFrame(() => setTimeout(r, 0))),
  wiz: () => ({ open: !!document.getElementById('fixDialog').open, title: (document.getElementById('fixTitle')||{}).textContent,
    rows: document.querySelectorAll('#fixBody tr[data-key], #fixBody tr[data-pick], #fixBody tbody[data-pick]').length,
    error: (document.getElementById('fixError')||{}).textContent, save: !document.getElementById('fixSave').classList.contains('hidden'),
    create: document.getElementById('fixCreate').classList.contains('hidden') ? null : document.getElementById('fixCreate').textContent }),
  steps: () => [...document.querySelectorAll('#fixSteps .fix-step')].map(e => e.textContent),
  stats: () => [...document.querySelectorAll('#fixBody .ms-stat')].map(e => e.textContent),
  toast: () => (document.getElementById('toast')||{}).textContent,
  set: (sel, v) => { const e = document.querySelector(sel); if (!e) return false; e.value = v; e.dispatchEvent(new Event('input', { bubbles: true })); e.dispatchEvent(new Event('change', { bubbles: true })); return true; },
  longTasks: [],
  watchLongTasks() { this.longTasks = []; try { new PerformanceObserver(l => l.getEntries().forEach(e => this.longTasks.push(Math.round(e.duration)))).observe({ type: 'longtask', buffered: false }); } catch (e) {} return true; },
  // Upload-log timing: from the file being chosen to the log's last line.
  watchLog() {
    const w = this.logWatch = { t0: null, t1: null };
    document.getElementById('file').addEventListener('change', () => { w.t0 = performance.now(); }, { capture: true, once: true });
    const mo = new MutationObserver(() => { if (w.t0 && !w.t1 && document.getElementById('logClose').textContent === 'Review Data') { w.t1 = performance.now(); mo.disconnect(); } });
    mo.observe(document.getElementById('logDialog'), { subtree: true, childList: true, characterData: true });
    return true;
  }
};
true`;

let page, browser, tabs = [], downloads;
async function fresh({ log = false, date = '2026-12-12', extra = '' } = {}) {
  await page.eval(`localStorage.clear(); localStorage.setItem('stuckCandidates.showUploadLog', '${log ? '1' : '0'}'); ${extra} true`);
  await page.send('Page.reload');
  await sleep(300);
  await page.waitFor('document.readyState === "complete" && !!window.StuckCore && !!window.StuckExport', 10000);
  await page.eval(HELPERS);
  if (date) await page.eval(`__qa.setDate('${date}'); true`);
}
async function upload(file) {
  await page.upload('#file', file);
  await page.waitFor(`document.getElementById('filename').textContent.indexOf(${JSON.stringify(path.basename(file))}) !== -1`, 60000, 'file loaded');
  await page.eval('__qa.settle()');
}
const settle = () => page.eval('__qa.settle()');
const wiz = () => page.eval('__qa.wiz()');
async function save() { await page.click('#fixSave'); await settle(); }
async function waitDownload(re, timeout = 20000) {
  const t0 = Date.now();
  while (Date.now() - t0 < timeout) {
    const f = fs.readdirSync(DL).filter((x) => re.test(x) && !/\.crdownload$/.test(x));
    if (f.length) { await sleep(150); return path.join(DL, f[f.length - 1]); }
    await sleep(100);
  }
  return null;
}
function clearDownloads() { fs.readdirSync(DL).forEach((f) => fs.rmSync(path.join(DL, f), { force: true })); }
async function clipboardHtml() {
  return page.eval(`(async () => { try { const items = await navigator.clipboard.read(); for (const it of items) { if (it.types.includes('text/html')) return await (await it.getType('text/html')).text(); } return '(no html on clipboard) types=' + items.map(i => i.types.join('+')).join(','); } catch (e) { return 'ERR ' + e.message; } })()`);
}
// Walk the fix window with Save on every screen (blank = skip) until the summary.
async function saveThrough(onScreen) {
  const seen = [];
  for (let i = 0; i < 12; i++) {
    const w = await wiz();
    if (!w.open || !w.save) break;
    seen.push(`${w.title} (${w.rows})`);
    if (onScreen) await onScreen(w);
    await save();
  }
  return seen;
}
const run = (letter) => !ONLY || ONLY.includes(letter);
async function scenario(letter, name, fn) {
  if (!run(letter)) return;
  console.log(`\n=== ${letter}: ${name}`);
  try { await fn(); } catch (e) { record(letter + '-ERR', name + ' (script stopped)', 'ERROR', 'scenario runs', e.message.split('\n')[0]); try { await page.screenshot(path.join(SHOTS, letter + '-error.png')); } catch (e2) { /* ignore */ } }
}

(async () => {
  const L0 = await launch(PROFILE, 9341);
  browser = L0.browser;
  downloads = await instrumentBrowser(browser, DL, tabs);
  try {
    page = await openPage(L0.port, URL);
    await page.send('Emulation.setFocusEmulationEnabled', { enabled: true });
    await page.waitFor('document.readyState === "complete"', 10000);
    console.log('Chrome ' + L0.version + '  page ' + URL);

    // ======================================================================= A: upload log
    await scenario('A', 'Upload log: 3-second finish, wording, N3', async () => {
      const cases = [['sample', path.join(ROOT, 'data/sample.csv'), 1], ['messy', path.join(ROOT, 'tests/fixtures/messy.csv'), 1], ['large-12000', path.join(ROOT, 'data/large-12000.csv'), 1],
        ['sample, CPU 4x slower', path.join(ROOT, 'data/sample.csv'), 4], ['large-12000, CPU 4x slower', path.join(ROOT, 'data/large-12000.csv'), 4]];
      for (const [label, file, cpu] of cases) {
        const times = [];
        let lines = 0, last = '';
        for (let k = 0; k < 3; k++) {
          await fresh({ log: true });
          await page.send('Emulation.setCPUThrottlingRate', { rate: cpu });
          await page.eval('__qa.watchLog()');
          await page.upload('#file', file);
          await page.waitFor(`document.getElementById('logClose').textContent === 'Review Data'`, 60000, 'log finished');
          const w = await page.eval('__qa.logWatch');
          times.push(Math.round(w.t1 - w.t0));
          const li = await page.eval(`[...document.querySelectorAll('#logList li')].map(l => l.textContent)`);
          lines = li.length; last = li[li.length - 1];
          await page.send('Emulation.setCPUThrottlingRate', { rate: 1 });
        }
        record('A-' + label, `Upload log finishes within 3 s: ${label}`, Math.max(...times) <= 3000, '≤ 3000 ms from choosing the file to the last line (owner, §16)', `${times.join(' / ')} ms over 3 runs; ${lines} lines; last line "${last}"`);
        if (label === 'sample') await page.screenshot(path.join(SHOTS, 'A-upload-log-sample.png'));
      }
      // N3: stray quote.
      await fresh({ log: true });
      await upload(path.join(ROOT, 'tests/fixtures/stray-quote.csv'));
      await page.waitFor(`document.getElementById('logClose').textContent === 'Review Data'`, 30000, 'log finished');
      const li = await page.eval(`[...document.querySelectorAll('#logList li')].map(l => l.className + ': ' + l.textContent)`);
      await page.screenshot(path.join(SHOTS, 'A-N3-stray-quote-log.png'));
      await page.click('#logClose'); await settle();
      const recon = await page.eval(`__qa.text('#reconcile')`);
      record('A-N3', 'N3: stray-quote.csv: the log\'s last line does not claim every row is accounted for', !/ok: .*Every row is accounted for/.test(li[li.length - 1]),
        'last line warns (or omits the all-clear) when lines were swallowed', `log: ${JSON.stringify(li)} | page line check: "${recon}"`);
    });

    // ======================================================================= M: N1 / N2 in the browser
    await scenario('M', 'N1 and N2 on this build', async () => {
      await fresh();
      await upload(path.join(ROOT, 'qa/round2/browser/tmp/notes-linebreak.csv'));
      const r1 = await page.eval(`(() => { const r = window.__lastResult; return null; })()`);
      const st1 = await page.eval(`__qa.text('#stats')`); const notes1 = await page.eval(`__qa.text('#fileNotes')`);
      const rev1 = await page.eval(`__qa.text('#reviewTable')`);
      record('M-N1', 'N1: quoted line break in a Notes value is a normal row', !/A B/.test(rev1 || '') && !/swallowed/.test(notes1 || ''),
        'A B stuck under Mike Torres; no "swallowed" warning', `stats: ${st1} | review table: ${(rev1 || '').slice(0, 200)} | notes: ${(notes1 || '').slice(0, 200)}`);
      await fresh();
      await upload(path.join(ROOT, 'qa/round2/browser/tmp/trailing-commas.csv'));
      const st2 = await page.eval(`__qa.text('#stats')`);
      record('M-N2', 'N2: trailing comma on every row (header without) is read normally', +((st2.match(/(\d+)stuck/) || [])[1]) === 2 && +((st2.match(/(\d+)need a human check/) || [])[1]) === 0,
        'A B stuck; C D stuck; nothing in review', `stats: ${st2}`);
    });

    // ======================================================================= B: owner walk-through + send step
    let bState = false;
    await scenario('B', 'Sample: owner sequence through all 8 steps, then send', async () => {
      await fresh();
      clearDownloads(); tabs.length = 0;
      await upload(path.join(ROOT, 'data/sample.csv'));
      let w = await wiz();
      record('B-01', 'Fix window opens on step 1 "Clashing details"', w.open && w.title === 'Clashing details', 'open, "Clashing details"', `${w.open} "${w.title}" rows=${w.rows}; chips=${JSON.stringify(await page.eval('__qa.steps()'))}`);
      // Step 1: pick line 6 for Rosa Lopez; leave Tara on skip.
      const picked = await page.eval(`(() => { const box = [...document.querySelectorAll('#fixBody .fix-pick')].find(b => /rosa/i.test(b.getAttribute('data-key'))); const r = box && box.querySelector('input[value="6"]'); if (!r) return false; r.click(); return true; })()`);
      await save();
      w = await wiz();
      const tags = await page.eval(`[...document.querySelectorAll('#fixBody .multi-line')].map(r => { const n = document.querySelector('.ml-note-row[data-for="' + r.dataset.line + '"]'); return r.dataset.line + ':' + (n ? n.textContent.trim().slice(0, 60) : ''); })`);
      const stats2 = await page.eval('__qa.stats()');
      record('B-02', 'Step 2 after picking line 6: line 6 "your choice", line 48 and the exact copy "suggested: delete", Tara\'s rows "check"', picked && w.title === 'Multiple applications for the same candidate' && tags.some((x) => /^6:your choice/.test(x)) && tags.some((x) => /^48:suggested: delete/.test(x)),
        'as described in §12', `picked=${picked}; title="${w.title}"; stats=${JSON.stringify(stats2)}; tags=${JSON.stringify(tags.filter((x) => x.split(':')[1]))}`);
      await page.screenshot(path.join(SHOTS, 'B-02-multiple-applications.png'));
      await page.click('#fixDeleteSuggested'); await settle();
      const delToast = await page.eval('__qa.toast()');
      const marked = await page.eval(`[...document.querySelectorAll('#fixBody .multi-line.is-removed')].map(r => r.dataset.line)`);
      await save();
      const savedToast = await page.eval('__qa.toast()');
      record('B-03', 'Delete all suggested marks only the suggested rows; Save removes them', marked.length === 2 && /2 rows removed/.test(savedToast),
        '2 rows set to Delete; toast "2 rows removed from this report"', `marked lines ${JSON.stringify(marked)}; toasts "${delToast}" / "${savedToast}"`);
      // Steps 3-7.
      const screens = [];
      for (let i = 0; i < 8; i++) {
        w = await wiz();
        if (!w.save) break;
        screens.push(`${w.title} (${w.rows})`);
        if (w.title === 'Missing status dates') {
          await page.eval(`(() => { const tr = [...document.querySelectorAll('#fixBody tr[data-key]')].find(t => /lena\\.lee/.test(t.dataset.key)); const i = tr && tr.querySelector('input.fix-in'); if (i) i.value = '2026-11-20'; return !!i; })()`);
        }
        if (w.title === 'Missing scores') {
          const sc = await page.eval(`(() => { const trs = [...document.querySelectorAll('#fixBody tr[data-key]')]; const out = [];
            const pick = (tr, flag, note) => { const s = tr.querySelector('select.score-flag'); s.value = flag; s.dispatchEvent(new Event('change')); if (note) tr.querySelector('input.score-note').value = note; out.push(tr.cells[0].textContent.split('@')[0].replace(/[a-z.]+$/, '') + '→' + flag); };
            if (trs[0]) pick(trs[0], 'retake', 'test crashed'); if (trs[1]) pick(trs[1], 'notfound', ''); if (trs[2]) { trs[2].querySelector('input.fix-in').value = '81'; out.push('typed 81'); }
            return { rows: trs.length, out, disabled: trs[0] ? trs[0].querySelector('input.fix-in').disabled : null }; })()`);
          screens.push('  score choices: ' + JSON.stringify(sc));
        }
        if (w.title === 'No managers assigned') {
          const n = await page.eval(`(() => { let n = 0; document.querySelectorAll('#fixBody select.fix-in').forEach(s => { s.value = 'Dana Wu'; s.dispatchEvent(new Event('change')); n++; }); return n; })()`);
          screens.push('  assigned Dana Wu to ' + n);
        }
        if (w.title === 'No manager email') {
          await page.eval(`(() => { const i = document.querySelector('#fixBody input.em-in'); i.value = 'not-an-email'; return true; })()`);
          await save();
          const we = await wiz();
          const rowErr = await page.eval(`__qa.text('#fixBody .row-err')`);
          const stored = await page.eval(`JSON.stringify(JSON.parse(localStorage.getItem('stuckCandidates.settings.v1')).managers)`);
          record('B-04', 'Step 7 refuses "not-an-email" and saves nothing', we.title === 'No manager email' && /fixing/.test(we.error) && !/not-an-email/.test(stored), 'stays, red row, nothing stored', `title="${we.title}" error="${we.error}" row="${rowErr}" stored=${stored}`);
          await page.eval(`(() => { document.querySelectorAll('#fixBody input.em-in').forEach(i => { i.value = /dana/i.test(i.dataset.mgr) ? 'dana@example.com' : "o'neil+mike@example.com"; }); return true; })()`);
        }
        await save();
      }
      w = await wiz();
      const sumText = await page.eval(`__qa.text('#fixBody')`);
      const stats = await page.eval('__qa.stats()');
      const chips = await page.eval('__qa.steps()');
      const sumRows = await page.eval(`[...document.querySelectorAll('#fixBody .sum-table tbody tr')].map(r => r.textContent.replace(/\\s+/g, ' ').trim())`);
      await page.screenshot(path.join(SHOTS, 'B-05-summary.png'));
      const missingStat = +((stats.join(' ').match(/(\d+) still missing/) || [])[1] || 0);
      const chipMissing = chips.filter((c) => !/No manager email/.test(c)).reduce((n, c) => n + +((c.match(/\((\d+) missing\)/) || [])[1] || 0), 0);
      record('B-05', 'Summary: no "?: row" lines, counts and step chips agree, removed rows listed', w.title === 'Ready to create the lists' && !/\?:|\? :|: row\b/.test(sumText) && missingStat === chipMissing && /Removed line 4[78]/.test(sumText),
        '"N still missing" = sum of "(N missing)" chips (steps 1-6); removed lines 47/48 listed', `screens: ${screens.join(' → ')} | stats=${JSON.stringify(stats)} | chips=${JSON.stringify(chips)} | rows=${JSON.stringify(sumRows)}`);
      // Step 8.
      await page.click('#fixCreate'); await settle();
      w = await wiz();
      const sendHead = await page.eval(`__qa.text('#fixBody .send-head')`);
      const prevImg = await page.eval(`(() => { const i = document.querySelector('#fixBody .send-preview img'); return i ? { src: i.src.slice(0, 22), w: i.naturalWidth, h: i.naturalHeight, alt: i.alt } : null; })()`);
      await page.screenshot(path.join(SHOTS, 'B-06-send-step.png'));
      record('B-06', 'Next: send the emails → manager 1 of 2 with To, subject and the picture preview', /1 of 2/.test(w.title) && /dana@example\.com/.test(sendHead) && prevImg && prevImg.src.startsWith('data:image/png'),
        '"Send the emails: 1 of 2", To dana@example.com, picture', `title="${w.title}" head="${sendHead}" img=${JSON.stringify(prevImg)}`);
      // Send → menu → Outlook desktop.
      await page.click('#sendNow'); await settle();
      const menuOpen = await page.eval(`__qa.open('sendDialog')`);
      await page.click('#sendDialog [data-app="outlook"]'); await settle();
      const emlFile = await waitDownload(/\.eml$/);
      const tipOpen = await page.eval(`__qa.open('emlTipDialog')`);
      const tipText = await page.eval(`__qa.text('#emlTipDialog')`);
      await page.screenshot(path.join(SHOTS, 'B-07-eml-tip.png'));
      await page.click('#emlTipOk'); await settle();
      const sentMark = await page.eval(`__qa.text('#fixBody .sent-mark')`);
      const chip8 = (await page.eval('__qa.steps()')).slice(-1)[0];
      record('B-07', 'First Send opens the menu; Outlook desktop downloads the .eml, shows the one-time tip, marks Sent ✓', menuOpen && !!emlFile && tipOpen && /Sent ✓/.test(sentMark) && /1 of 2 sent/.test(chip8),
        'menu, .eml, tip, Sent ✓, chip "1 of 2 sent"', `menu=${menuOpen} eml=${emlFile && path.basename(emlFile)} tip=${tipOpen} "${(tipText || '').slice(0, 160)}" mark="${sentMark}" chip="${chip8}"`);
      // Undo, then send again: remembered choice, no tip.
      await page.click('#sendUndo'); await settle();
      const afterUndo = await page.eval(`__qa.text('#fixBody .send-actions')`);
      clearDownloads();
      const label = await page.eval(`document.getElementById('sendNow').textContent`);
      await page.click('#sendNow'); await settle();
      const eml2 = await waitDownload(/\.eml$/);
      const tip2 = await page.eval(`__qa.open('emlTipDialog')`);
      const toast2 = await page.eval('__qa.toast()');
      record('B-08', 'Undo clears the mark; the button now reads "Send with Outlook" and goes straight there; no second tip', /Not sent yet/.test(afterUndo) && /Send with Outlook/.test(label) && !!eml2 && !tip2,
        'Not sent yet → "Send with Outlook" → .eml, no tip, toast', `after undo "${afterUndo}" label="${label}" eml=${!!eml2} tip=${tip2} toast="${toast2}"`);
      // Keep the files for structure checks.
      if (emlFile) fs.copyFileSync(emlFile, path.join(TMP, 'browser-dana.eml'));
      // Next manager → change → Gmail.
      await page.click('#fixCreate'); await settle();
      w = await wiz();
      clearDownloads(); tabs.length = 0;
      await page.click('#sendChange'); await settle();
      await page.click('#sendDialog [data-app="gmail"]');
      const pdfFile = await waitDownload(/\.pdf$/);
      await sleep(1200);
      const clip = await clipboardHtml();
      const toast3 = await page.eval('__qa.toast()');
      const tab = tabs[0];
      record('B-09', 'Manager 2, change → Gmail: PDF downloads, compose tab opens with to= and su=, the picture email is on the clipboard', !!pdfFile && tab && /mail\.google\.com\/mail\/\?view=cm&fs=1&to=o(?:'|%27)neil%2Bmike%40example\.com&su=Follow-up/.test(tab.url) && /<img[^>]+src="data:image\/png;base64,/.test(clip) && /Hi Mike,/.test(clip),
        'PDF; tab URL with encoded address and subject; clipboard HTML has greeting + data: PNG', `title="${w.title}" pdf=${pdfFile && path.basename(pdfFile)} tab=${tab ? tab.url : '(none)'} clipboard=${clip.slice(0, 160).replace(/base64,[A-Za-z0-9+/=]+/, 'base64,…')} (${clip.length} chars) toast="${toast3}"`);
      if (pdfFile) fs.copyFileSync(pdfFile, path.join(TMP, 'browser-mike.pdf'));
      fs.writeFileSync(path.join(TMP, 'browser-clipboard-mike.html'), clip);
      // All done.
      await page.click('#fixCreate'); await settle();
      w = await wiz();
      const doneText = await page.eval(`__qa.text('#fixBody')`);
      await page.click('#fixCreate'); await settle();
      const closeToast = await page.eval('__qa.toast()');
      const cardMarks = await page.eval(`[...document.querySelectorAll('#emails .card')].map(c => c.querySelector('h3').textContent.split(' ').slice(0, 2).join(' ') + ': ' + (c.querySelector('.sent-mark') ? 'Sent' : 'not sent'))`);
      record('B-10', '"All done" table, Close toast, Sent ✓ on the email cards', w.title === 'All done' && /2 of 2 emails sent/.test(doneText) && /2 of 2 emails sent/.test(closeToast) && cardMarks.every((x) => /Sent$/.test(x)),
        'All done, 2 of 2, cards marked', `title="${w.title}" text="${doneText.slice(0, 160)}" toast="${closeToast}" cards=${JSON.stringify(cardMarks)}`);
      bState = true;
    });

    // ======================================================================= D: Back from step 8 into step 6, reassign, forward again
    await scenario('D', 'Back from step 8 into step 6, reassign a manager, forward again', async () => {
      if (!bState) throw new Error('needs scenario B');
      await page.click('#sendGuide'); await settle();
      let w = await wiz();
      const before = await page.eval(`(() => [...document.querySelectorAll('#fixBody .send-chip')].map(b => b.textContent))()`);
      const mikeBefore = await page.eval(`window.__qaCount = null; [...document.querySelectorAll('#emails .card')].map(c => c.querySelector('h3').textContent.replace(/\\s+/g, ' '))`);
      await page.click('#fixBack'); await settle();   // to summary
      await page.click('#fixBack'); await settle();   // step 7
      w = await wiz();
      if (w.title === 'No manager email') { await page.click('#fixBack'); await settle(); }
      w = await wiz();
      const reassigned = await page.eval(`(() => { const s = [...document.querySelectorAll('#fixBody tr[data-key]')].find(t => /Electrician/.test(t.closest('table').textContent) && /eli\\.kim|electrician/i.test(t.textContent + t.dataset.job)); if (!s) return null; const sel = s.querySelector('select.fix-in'); sel.value = 'Mike Torres'; sel.dispatchEvent(new Event('change')); return s.cells[0].textContent.slice(0, 40); })()`);
      const atTitle = w.title;
      await save(); // step 6 → 7
      await save(); // step 7 → summary
      await page.click('#fixCreate'); await settle();
      w = await wiz();
      const chips = await page.eval(`[...document.querySelectorAll('#fixBody .send-chip')].map(b => b.textContent)`);
      const cards = await page.eval(`[...document.querySelectorAll('#emails .card')].map(c => c.querySelector('h3').textContent.replace(/\\s+/g, ' '))`);
      // Jump to Mike and check the preview contains the reassigned person.
      await page.eval(`(() => { const b = [...document.querySelectorAll('#fixBody .send-chip')].find(x => /Mike/.test(x.textContent)); b && b.click(); return true; })()`); await settle();
      const mikeAlt = await page.eval(`(() => { const i = document.querySelector('#fixBody .send-preview img'); return i ? i.alt : null; })()`);
      const mikeMark = await page.eval(`__qa.text('#fixBody .send-actions')`);
      record('D-01', 'After reassigning in step 6: lists and previews update; sent marks kept although the list changed', atTitle === 'No managers assigned' && !!reassigned && JSON.stringify(cards) !== JSON.stringify(mikeBefore),
        'Mike\'s count goes up; preview rebuilt; (sent mark: noted)', `back to "${atTitle}", reassigned ${reassigned}; cards before ${JSON.stringify(mikeBefore)} after ${JSON.stringify(cards)}; chips ${JSON.stringify(chips)}; Mike preview alt "${mikeAlt}"; Mike actions "${mikeMark}"`);
    });

    // ======================================================================= E: sent marks do not survive a new upload or a reload
    await scenario('E', 'Sent marks reset on a new upload and on reload', async () => {
      if (!bState) throw new Error('needs scenario B');
      const marks0 = await page.eval(`document.querySelectorAll('#emails .sent-mark').length`);
      await upload(path.join(ROOT, 'data/sample.csv'));
      await page.eval(`document.getElementById('fixDialog').open && document.getElementById('fixLater').click(); true`);
      await page.eval(`(() => { const b = document.getElementById('gateSkip'); b && b.click(); return true; })()`); await settle();
      const marks1 = await page.eval(`document.querySelectorAll('#emails .sent-mark').length`);
      const sendLabel = await page.eval(`(document.querySelector('#emails .act-send')||{}).textContent`);
      await page.send('Page.reload'); await sleep(400); await page.waitFor('document.readyState === "complete"'); await page.eval(HELPERS);
      const afterReload = await page.eval(`({ marks: document.querySelectorAll('.sent-mark').length, sendWith: localStorage.getItem('stuckCandidates.sendWith'), tip: localStorage.getItem('stuckCandidates.emlTipShown') })`);
      record('E-01', 'Sent marks: gone after a new upload and after reload (choice of app is remembered)', marks0 === 2 && marks1 === 0 && afterReload.marks === 0,
        '2 → 0 → 0', `before=${marks0} after new upload=${marks1} (button "${sendLabel}") after reload=${JSON.stringify(afterReload)}`);
      // Settings → Reset (thresholds/finished statuses) and the remembered app.
      await page.eval(`document.getElementById('resetRules').click(); true`);
      const afterReset = await page.eval(`({ sendWith: localStorage.getItem('stuckCandidates.sendWith'), tip: localStorage.getItem('stuckCandidates.emlTipShown') })`);
      record('E-02', 'Settings → Reset and the remembered email app / one-time tip', 'INFO', 'documented either way', `after Reset: ${JSON.stringify(afterReset)} (Reset restores thresholds and finished statuses only; the app choice is changed with "change"; the tip can never be shown again)`);
      // Corrupt values.
      await fresh({ extra: `localStorage.setItem('stuckCandidates.sendWith', '<img src=x onerror=alert(1)>'); localStorage.setItem('stuckCandidates.emlTipShown', '{bad');` });
      await upload(path.join(ROOT, 'data/sample.csv'));
      await page.eval(`document.getElementById('fixDialog').open && document.getElementById('fixLater').click(); (document.getElementById('gateSkip')||{click(){}}).click(); true`); await settle();
      const lbl = await page.eval(`(document.querySelector('#emails .act-send')||{}).textContent`);
      record('E-03', 'Corrupted remembered-app value is ignored safely', lbl === 'Send email…' && !page.errors.length, '"Send email…", no JS error', `label="${lbl}" errors=${JSON.stringify(page.errors)}`);
    });

    // ======================================================================= C: "Add it in step 7" returns to the same manager
    await scenario('C', '"Add it in step 7" returns to the same manager with the address', async () => {
      await fresh();
      await upload(path.join(ROOT, 'data/sample.csv'));
      await page.click('#fixSkipAll'); await settle();
      let w = await wiz();
      // Go to manager 2 (Mike Torres) so "same manager" is not trivially manager 1.
      await page.click('#fixCreate'); await settle();
      const who = await page.eval(`__qa.text('#fixBody .fix-name')`);
      const hasAdd = await page.eval(`!!document.getElementById('sendAddEmail')`);
      await page.click('#sendAddEmail'); await settle();
      w = await wiz();
      const stepTitle = w.title;
      await page.eval(`(() => { const i = [...document.querySelectorAll('#fixBody input.em-in')].find(x => /mike/i.test(x.dataset.mgr)); i.value = 'mike@example.com'; return true; })()`);
      await save();
      const w2 = await wiz();
      await page.click('#fixCreate'); await settle();
      const w3 = await wiz();
      const head = await page.eval(`__qa.text('#fixBody .send-head')`);
      record('C-01', 'Add it in step 7 → save → summary → Next returns to Mike Torres with his address', stepTitle === 'No manager email' && /Mike Torres/.test(head) && /mike@example\.com/.test(head),
        'step 7, then the same manager (2 of 2) with To filled', `from "${who}" (add link ${hasAdd}) → "${stepTitle}" → "${w2.title}" → "${w3.title}" head="${head}"`);
    });

    // ======================================================================= F: manager with only finished candidates
    await scenario('F', 'Manager whose candidates are all finished', async () => {
      await fresh();
      const f = tmpCsv('only-finished-manager.csv', ['Ann One,ann@x.com,Office Assistant,Dana Wu,Offer Sent,2026-11-20,', 'Ben Two,ben@x.com,Plumber,Mike Torres,Rejected,2026-11-20,', 'Cat Three,cat@x.com,Plumber,Mike Torres,Rejected,2026-11-25,']);
      await upload(f);
      const w0 = await wiz();
      if (w0.open && w0.save) await saveThrough();
      let w = await wiz();
      if (w.title !== 'Ready to create the lists' && w.open) { /* nothing to fix: straight to summary */ }
      // Step 7 wording.
      await page.eval(`(() => { const d = document.getElementById('fixDialog'); if (!d.open) document.getElementById('navFix').click(); return true; })()`); await settle();
      const step7 = await page.eval(`(() => { const s = [...document.querySelectorAll('#fixSteps .fix-step')]; return s.map(x => x.textContent); })()`);
      // Go to send.
      await page.eval(`(() => { const b = document.getElementById('fixSkipAll') || document.getElementById('fixCreate'); b.click(); return true; })()`); await settle();
      w = await wiz();
      const chips = await page.eval(`[...document.querySelectorAll('#fixBody .send-chip')].map(b => b.textContent)`);
      await page.eval(`(() => { const b = [...document.querySelectorAll('#fixBody .send-chip')].find(x => /Mike/.test(x.textContent)); b && b.click(); return true; })()`); await settle();
      const mike = await page.eval(`__qa.text('#fixBody .send-step')`);
      await page.screenshot(path.join(SHOTS, 'F-finished-only-manager.png'));
      // What step 7 says about him.
      await page.click('#sendAddEmail'); await settle();
      const s7 = await page.eval(`[...document.querySelectorAll('#fixBody tr[data-pick]')].map(t => t.textContent.replace(/\\s+/g, ' ').trim())`);
      record('F-01', 'A manager with only finished candidates: step 7 says "no email this week" — is an email still offered in step 8?', !chips.some((c) => /Mike/.test(c)),
        'consistent: either no email for him, or step 7 does not say "no email this week"', `send chips=${JSON.stringify(chips)}; Mike screen: "${(mike || '').slice(0, 260)}"; step 7 rows: ${JSON.stringify(s7)}`);
    });

    // ======================================================================= G: delete every row
    await scenario('G', 'Delete every row of the file', async () => {
      await fresh();
      const f = tmpCsv('every-row-multi.csv', ['Ann One,ann@x.com,Plumber,Mike Torres,Offer Sent,2026-11-20,', 'Ann One,ann@x.com,Plumber,Mike Torres,Offer Sent,2026-11-20,', 'Ben Two,ben@x.com,Plumber,Mike Torres,Offer Sent,2026-11-20,', 'Ben Two,ben@x.com,Electrician,Mike Torres,New candidate,2026-11-25,']);
      await upload(f);
      let w = await wiz();
      if (!w.open) { await page.eval(`document.getElementById('navFix').click(); true`); await settle(); w = await wiz(); }
      // Find step 2.
      for (let i = 0; i < 6 && w.title !== 'Multiple applications for the same candidate'; i++) { await save(); w = await wiz(); }
      const n = await page.eval(`(() => { let n = 0; document.querySelectorAll('#fixBody .multi-line input[value=delete]').forEach(r => { r.click(); n++; }); return n; })()`);
      await save();
      w = await wiz();
      const fatal = await page.eval(`__qa.text('#fatal')`);
      const undoVisible = await page.eval(`[...document.querySelectorAll('.corrRestore, #multiTable button, #multiWrap button')].filter(b => b.getClientRects().length && !b.closest('.hidden')).length`);
      const wizOpen = w.open;
      await page.screenshot(path.join(SHOTS, 'G-every-row-deleted.png'));
      if (wizOpen) await page.eval(`document.getElementById('fixLater').click(); true`);
      await page.eval(`document.getElementById('navFix').click(); true`); await settle();
      const reopen = await wiz();
      record('G-01', 'Deleting every row: the message says "Undo some of the removed rows" — can the user?', undoVisible > 0 || reopen.open,
        'an undo is reachable (page or fix window)', `deleted ${n} rows; fix window after save: open=${wizOpen} "${w.title}"; page: "${fatal}"; visible undo buttons=${undoVisible}; Fix missing details reopens=${reopen.open}`);
    });

    // ======================================================================= H: "?: row" checks
    await scenario('H', '"?: row" checks (the previous version showed "?: row")', async () => {
      // (b) delete every row of one application after picking it.
      await fresh();
      await upload(path.join(ROOT, 'data/sample.csv'));
      await page.eval(`(() => { const box = [...document.querySelectorAll('#fixBody .fix-pick')].find(b => /rosa/i.test(b.getAttribute('data-key'))); box.querySelector('input[value="6"]').click(); return true; })()`);
      await save();
      await page.eval(`(() => { ['6', '48'].forEach(l => { const r = document.querySelector('#fixBody .multi-line[data-line="' + l + '"] input[value=delete]'); r && r.click(); }); return true; })()`);
      await saveThrough();
      const sb = await page.eval(`__qa.text('#fixBody')`);
      const statsB = await page.eval('__qa.stats()');
      record('H-b', 'Pick Rosa\'s line 6, then delete both her Plumber rows: summary has no "?" lines and lists both removals', !/\?/.test(sb.replace(/\?\)/g, '')) && /Removed line 6/.test(sb) && /Removed line 48/.test(sb),
        'no "?"; "Removed line 6", "Removed line 48"', `stats=${JSON.stringify(statsB)} text="${sb.slice(0, 400)}"`);
      // (c) Back and change deletes.
      await fresh();
      await upload(path.join(ROOT, 'data/sample.csv'));
      await save(); // step 1 skip
      await page.eval(`(() => { const r = document.querySelector('#fixBody .multi-line[data-line="47"] input[value=delete]'); r && r.click(); return true; })()`);
      await save();
      await page.click('#fixBack'); await settle();
      const back = await page.eval(`[...document.querySelectorAll('#fixBody .multi-line.is-removed')].map(r => r.dataset.line)`);
      await page.eval(`(() => { document.querySelector('#fixBody .multi-line[data-line="47"] input[value=keep]').click(); const r = document.querySelector('#fixBody .multi-line[data-line="48"] input[value=delete]'); r && r.click(); return true; })()`);
      await saveThrough();
      const sc = await page.eval(`__qa.text('#fixBody')`);
      record('H-c', 'Delete line 47, Save, Back (47 still struck), keep 47 / delete 48: summary lists only line 48', JSON.stringify(back) === '["47"]' && /Removed line 48/.test(sc) && !/Removed line 47/.test(sc) && !/\?:/.test(sc),
        'Back shows 47 deleted; summary: only 48', `on Back: ${JSON.stringify(back)}; summary "${sc.slice(0, 300)}"`);
      // (d) deletes only.
      await fresh();
      await upload(path.join(ROOT, 'data/sample.csv'));
      await save();
      await page.click('#fixDeleteSuggested'); await settle();
      await saveThrough();
      const sd = await page.eval(`__qa.text('#fixBody')`);
      const statsD = await page.eval('__qa.stats()');
      const chipsD = await page.eval('__qa.steps()');
      record('H-d', 'Deletes only (everything else skipped): no "?" lines; "0 details filled in"; removed rows listed', !/\?:/.test(sd) && /0 details filled in/.test(statsD.join(' ')),
        'no "?"', `stats=${JSON.stringify(statsD)} chips=${JSON.stringify(chipsD)} text="${sd.slice(0, 300)}"`);
    });

    // ======================================================================= I: step chips vs "still missing"
    await scenario('I', 'Step chips "(N missing)" against "N still missing" on messy and qa-mix', async () => {
      for (const fx of ['messy.csv', 'qa-mix.csv']) {
        await fresh();
        await upload(path.join(ROOT, 'tests/fixtures', fx));
        let w = await wiz();
        if (!w.open) { await page.eval(`document.getElementById('navFix').click(); true`); await settle(); }
        const screens = await saveThrough();
        w = await wiz();
        const stats = await page.eval('__qa.stats()');
        const chips = await page.eval('__qa.steps()');
        const missingStat = +((stats.join(' ').match(/(\d+) still missing/) || [])[1] || 0);
        const chipMissing = chips.filter((c) => !/No manager email|Send emails/.test(c)).reduce((n, c) => n + +((c.match(/\((\d+) missing\)/) || [])[1] || 0), 0);
        const gate = await page.eval(`(() => { const left = []; return document.getElementById('navFixCount') ? document.getElementById('navFixCount').textContent : ''; })()`);
        record('I-' + fx, `${fx}: summary "still missing" equals the step chips`, w.title === 'Ready to create the lists' && missingStat === chipMissing,
          'equal', `screens ${screens.join(' → ')} | stats ${JSON.stringify(stats)} | chips ${JSON.stringify(chips)} | sidebar count "${gate}"`);
      }
    });

    // ======================================================================= K: pop-up blocked
    await scenario('K', 'Gmail with the pop-up blocked', async () => {
      await fresh({ extra: `localStorage.setItem('stuckCandidates.sendWith', 'gmail');` });
      await upload(path.join(ROOT, 'data/sample.csv'));
      await page.click('#fixSkipAll'); await settle();
      // Test instrumentation only: simulate a pop-up blocker (window.open returns null), as Chrome does when pop-ups are blocked.
      await page.eval(`window.open = function () { return null; }; true`);
      await page.click('#sendNow');
      await sleep(1500);
      const toast = await page.eval('__qa.toast()');
      const mark = await page.eval(`__qa.text('#fixBody .send-actions')`);
      record('K-01', 'Pop-up blocked: user is told; is the manager still marked Sent ✓?', /blocked/.test(toast) && !/Sent ✓/.test(mark),
        'told; not marked as sent (nothing was opened)', `toast="${toast}" actions="${mark}"`);
    });

    // ======================================================================= J: 12,000 rows: PDF, picture, ready email, freezing
    await scenario('J', '12,000 rows: PDF (276 pages), picture, .eml; time and freezing', async () => {
      await fresh();
      clearDownloads();
      await upload(path.join(ROOT, 'data/large-12000.csv'));
      await page.eval('__qa.watchLongTasks()');
      let t0 = Date.now();
      await page.click('#fixSkipAll'); await settle();
      await page.waitFor(`!!document.querySelector('#fixBody .send-preview img, #fixBody .send-preview p')`, 60000);
      const toSend = Date.now() - t0;
      const lt1 = await page.eval('__qa.longTasks.slice()');
      const img = await page.eval(`(() => { const i = document.querySelector('#fixBody .send-preview img'); return i ? { w: i.naturalWidth, h: i.naturalHeight, kb: Math.round(i.src.length * 0.75 / 1024) } : null; })()`);
      // Back on the page: Download PDF for Dana Wu.
      await page.click('#fixLater'); await settle();
      await page.eval('__qa.watchLongTasks()');
      const timings = [];
      for (let k = 0; k < 3; k++) {
        clearDownloads();
        t0 = Date.now();
        const ms = await page.eval(`(() => { const t = performance.now(); document.querySelector('#emails .card .act-pdf').click(); return Math.round(performance.now() - t); })()`, true);
        const f = await waitDownload(/\.pdf$/, 30000);
        timings.push({ clickMs: ms, untilFileMs: Date.now() - t0, file: f && path.basename(f), size: f && fs.statSync(f).size });
        if (k === 0 && f) fs.copyFileSync(f, path.join(TMP, 'browser-large-dana.pdf'));
      }
      const toastPdf = await page.eval('__qa.toast()');
      const lt2 = await page.eval('__qa.longTasks.slice()');
      // Email preview (builds picture AND PDF) and Copy email.
      await page.eval('__qa.watchLongTasks()');
      const prevMs = await page.eval(`(() => { const t = performance.now(); const d = document.querySelector('#emails .card .email-preview'); d.open = true; d.dispatchEvent(new Event('toggle')); return Math.round(performance.now() - t); })()`);
      const copyMs = await page.eval(`(() => { const t = performance.now(); document.querySelector('#emails .card .act-copy').click(); return Math.round(performance.now() - t); })()`, true);
      // Ready email (.eml) for the large list.
      await page.eval(`localStorage.setItem('stuckCandidates.sendWith', 'outlook'); localStorage.setItem('stuckCandidates.emlTipShown', '1'); true`);
      clearDownloads();
      const emlMs = await page.eval(`(() => { const t = performance.now(); document.querySelector('#emails .card .act-send').click(); return Math.round(performance.now() - t); })()`, true);
      const emlF = await waitDownload(/\.eml$/, 30000);
      const lt3 = await page.eval('__qa.longTasks.slice()');
      const mem = await page.eval(`performance.memory ? Math.round(performance.memory.usedJSHeapSize / 1048576) + ' MB used heap' : 'n/a'`);
      record('J-01', '12k: opening the send step (builds picture + full PDF for the preview)', toSend < 3000, '< 3 s, no long freeze', `${toSend} ms; long tasks ${JSON.stringify(lt1)} ms; picture ${JSON.stringify(img)}`);
      record('J-02', '12k: Download PDF for Dana Wu (4,175 rows) — 3 runs', timings.every((t) => t.untilFileMs < 3000), '< 3 s each, file complete', `${JSON.stringify(timings)}; toast "${toastPdf}"; long tasks ${JSON.stringify(lt2)} ms`);
      record('J-03', '12k: Email preview / Copy email / ready email (.eml)', prevMs < 1500 && copyMs < 1500 && emlMs < 3000, 'each < 1.5 s (eml < 3 s)', `preview ${prevMs} ms, copy ${copyMs} ms, eml click ${emlMs} ms → ${emlF && path.basename(emlF)} ${emlF && (fs.statSync(emlF).size / 1048576).toFixed(1)} MB; long tasks ${JSON.stringify(lt3)} ms; ${mem}`);
      if (emlF) fs.copyFileSync(emlF, path.join(TMP, 'browser-large-dana.eml'));
    });

    // ======================================================================= N: N9 re-measure: each fix-window screen on 12,000 rows
    await scenario('N', 'N9: 12,000 rows, time to show each fix-window screen (3 runs)', async () => {
      const runs = [];
      for (let k = 0; k < 3; k++) {
        await fresh();
        await upload(path.join(ROOT, 'data/large-12000.csv'));
        const per = [];
        for (let i = 0; i < 10; i++) {
          const w = await wiz();
          if (!w.open || !w.save) break;
          const ms = await page.eval(`(async () => { const t = performance.now(); document.getElementById('fixSave').click(); await __qa.settle(); return Math.round(performance.now() - t); })()`, true);
          per.push(`${w.title} (${w.rows}) → ${ms} ms`);
        }
        const ms = await page.eval(`(async () => { const t = performance.now(); document.getElementById('fixCreate').click(); await __qa.settle(); return Math.round(performance.now() - t); })()`, true);
        per.push(`Next: send the emails → ${ms} ms`);
        runs.push(per.join('; '));
      }
      const nums = runs.join(' ').match(/(\d+) ms/g).map((x) => parseInt(x, 10));
      record('N-01', 'N9: 12k rows: Save on each screen (= time to show the next one) under 1 s (decision 20)', Math.max(...nums) < 1000, 'every step < 1000 ms', runs.map((r, i) => `run ${i + 1}: ${r}`).join(' || '));
    });

    // ======================================================================= Z: JS errors
    record('Z-01', 'No JavaScript errors during the run', !page.errors.length, 'none', JSON.stringify(page.errors.slice(0, 5)) + ' console: ' + JSON.stringify(page.console.slice(0, 5)));
  } catch (e) {
    console.error('STOPPED', e);
  } finally {
    fs.writeFileSync(path.join(__dirname, 'ui-r3-results.json'), JSON.stringify(results, null, 2));
    const tally = {}; results.forEach((r) => { tally[r.status] = (tally[r.status] || 0) + 1; });
    console.log('\nTOTAL ' + results.length + ' ' + JSON.stringify(tally) + '  run ' + new Date().toISOString());
    try { page && page.close(); browser && browser.close(); } catch (e) { /* ignore */ }
    L0.proc.kill();
    await sleep(500);
    fs.rmSync(PROFILE, { recursive: true, force: true });
  }
})();
