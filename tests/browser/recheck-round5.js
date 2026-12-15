// Browser checks for the QA round 5 recheck (not part of `npm test`: needs Chrome).
// Run:  node tests/browser/recheck-round5.js <scratch folder>
// Uses the CDP helper in qa/round3/browser/cdp3.js (headless Chrome, outside hosts blocked). Nothing is sent or saved to Downloads.
const path = require('path'), fs = require('fs');
const ROOT = path.resolve(__dirname, '..', '..');
const { launch, openPage, sleep } = require(path.join(ROOT, 'qa/round3/browser/cdp3.js'));
const out = process.argv[2] || path.join(require('os').tmpdir(), 'recheck-round5'); fs.mkdirSync(out, { recursive: true });
setTimeout(() => { console.log('TIME LIMIT'); process.exit(2); }, 105000).unref();
let guardN = 0; const guard = () => ++guardN < 60;
const results = []; const check = (name, ok, info) => { results.push(ok); console.log((ok ? 'PASS ' : 'FAIL ') + name + (ok ? '' : '  ' + (info || ''))); };
const tmpCsv = (name, text) => { const p = path.join(out, name); fs.writeFileSync(p, text); return p; };
const H = 'Candidate Name,Email,Job Title,Hiring Manager,Status,Status Date,Assessment Score\n';
(async () => {
  const { proc, port } = await launch(path.join(out, 'profile'), 9391);
  const page = await openPage(port, 'file:///' + ROOT.replace(/\\/g, '/') + '/index.html');
  const go = async (b, ms) => { await page.click(b); await sleep(ms || 700); };
  const up = async (f) => { await page.send('DOM.getDocument', { depth: -1 }); await page.upload('#file', f); await page.waitFor(`logDialog.open && logClose.textContent === 'Review Data' && /Finished/.test(logTitle.textContent)`, 30000); await sleep(300); await go('#logClose', 800); };
  const step = async () => { if (await page.eval(`fixSave.classList.contains('hidden')`)) await go('#fixCreate', 800); else await go('#fixSave', 800); };
  const fresh = async () => { await page.eval(`localStorage.clear(); localStorage.setItem('stuckCandidates.tourOff','1'); localStorage.setItem('stuckCandidates.pdfFolder', JSON.stringify({use:'downloads'})); localStorage.setItem('stuckCandidates.sendWith','gmail'); location.reload()`); await sleep(1300); await page.eval(`(() => { HTMLAnchorElement.prototype.click = function () {}; window.open = () => ({ focus() {}, closed: false }); window.alert = () => {}; })()`); };
  const settings = () => page.eval(`JSON.parse(localStorage.getItem('stuckCandidates.settings.v1') || '{}')`);
  const clip = (ok) => page.eval(`Object.defineProperty(navigator, 'clipboard', { value: { write: () => ${ok ? 'Promise.resolve()' : 'Promise.reject(new Error("no"))'}, writeText: () => Promise.resolve() }, configurable: true })`);
  try {
    // 1. Set all, then put one candidate back on skip: nine are saved, one stays unassigned, no job rule.
    await fresh(); await sleep(500);
    await up(ROOT + '/data/sample.csv'); await go('#fixSave', 800);
    await page.eval(`(() => { const g = document.querySelector('select.grp-sel'); g.value = 'Dana Wu'; g.dispatchEvent(new Event('change', { bubbles: true })); })()`); await sleep(300);
    await page.eval(`(() => { const s = document.querySelector('tr[data-key] select.fix-in'); s.value = ''; s.dispatchEvent(new Event('change', { bubbles: true })); })()`); await sleep(300);
    check('group box follows an individual skip', await page.eval(`document.querySelector('select.grp-sel').value === ''`));
    await go('#fixSave', 900);
    const s1 = await settings();
    check('explicit skip kept: 9 assigned one by one, no job rule', Object.keys(s1.assignments || {}).length === 9 && Object.keys(s1.jobDefaults || {}).length === 0, JSON.stringify([Object.keys(s1.assignments || {}).length, s1.jobDefaults]));
    check('red bar still names the skipped candidate', await page.eval(`!fixNoMgr.classList.contains('hidden')`));

    // 2. A picked row that is deleted: no "undefined", and a note stays until confirmed.
    await fresh(); await sleep(500);
    await up(tmpCsv('pick-delete.csv', H + 'Ada Tech,ada@x.com,Plumber,Dana Wu,Rejected,2026-10-01,\nAda Tech,ada@x.com,Plumber,Mike Torres,New candidate,2026-11-01,\nAl Bo,al@x.com,Plumber,Mike Torres,Offer Sent,2026-11-02,\n'));
    await page.eval(`document.querySelector('.fix-pick input[type=radio][value="3"]').click()`); await go('#fixSave', 900);
    while (guard() && await page.eval(`!document.querySelector('.asm-open[data-cat=multi]')`)) await step();
    await page.eval(`document.querySelector('.asm-open[data-cat=multi]').click()`); await sleep(700);
    await page.eval(`(() => { const r = document.querySelector('.multi-line[data-line="3"] input[value=delete]'); r.click(); })()`); await sleep(200);
    await go('#fixSave', 900);
    while (guard() && await page.eval(`!document.getElementById('sumDroppedOk') && !fixCreate.classList.contains('hidden') && !/Send the/.test(fixTitle.textContent)`)) await step();
    const body = await page.eval(`document.getElementById('fixBody').innerText`);
    check('summary has no "undefined"', !/undefined/.test(body), body.slice(0, 300));
    check('summary says the picked row was removed', /you removed the row you had picked/.test(body), body.slice(0, 300));
    await go('#sumDroppedOk', 600);
    check('note goes away when confirmed', await page.eval(`!document.getElementById('sumDroppedOk')`));

    // 3. A changed recipient address removes the sent mark.
    await fresh(); await sleep(500);
    await up(tmpCsv('one-manager.csv', H + 'Al Bo,al@x.com,Plumber,Dana Wu,Offer Sent,2026-11-02,\n'));
    while (guard() && await page.eval(`!/^Send the/.test(fixTitle.textContent)`)) { if (await page.eval(`fixSave.classList.contains('hidden')`)) await step(); else await go('#fixSave', 800); }
    await page.eval(`(() => { const i = document.querySelector('#sendAddEmail'); })()`);
    await go('#sendAddEmail', 800);
    await page.eval(`(() => { const i = document.querySelector('.em-in'); i.value = 'old@example.com'; i.dispatchEvent(new Event('input', { bubbles: true })); })()`); await go('#fixSave', 900);
    while (guard() && await page.eval(`!/^Send the/.test(fixTitle.textContent)`)) await step();
    await clip(true); await go('#sendNow', 1500); await page.eval(`document.querySelectorAll('dialog[open]').forEach(d => { if (d.id !== 'fixDialog') d.close(); })`);
    check('sent mark is set for old@', await page.eval(`/Sent ✓/.test(document.querySelector('.send-actions').textContent)`));
    for (let i = 0; i < 4 && await page.eval('fixTitle.textContent !== "Hiring managers"'); i++) await go('#fixBack', 700);
    check('went back to Hiring managers', await page.eval('fixTitle.textContent === "Hiring managers"'));
    await page.eval("(() => { const i = document.querySelector('.em-in'); i.value = 'new@example.com'; i.dispatchEvent(new Event('input', { bubbles: true })); })()"); await go('#fixSave', 900);
    for (let i = 0; i < 6 && await page.eval('!/^Send the/.test(fixTitle.textContent)'); i++) await go('#fixCreate', 800);
    const act = await page.eval("document.querySelector('.send-actions').textContent");
    check('a new address is not marked as sent', /Not sent yet/.test(act) && !/Sent ✓/.test(act), act);
    console.log('errors', JSON.stringify(page.errors), JSON.stringify(page.console));
    check('no page errors', !page.errors.length);
  } catch (e) { console.error('FAILED', e.message, JSON.stringify(page.errors)); results.push(false); await page.screenshot(path.join(out, 'err.png')); }
  proc.kill();
  process.exit(results.every(Boolean) ? 0 : 1);
})();
