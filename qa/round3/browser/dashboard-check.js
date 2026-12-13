// QA round 3, after CHANGELOG §24: do the summary's result boxes and line check match the page behind,
// including on the files behind the round 3 fixes (N1 Notes line break, N2 trailing commas, N3 stray quote)?
// Usage (project root): node qa/round3/browser/dashboard-check.js
'use strict';
const fs = require('fs');
const path = require('path');
const os = require('os');
const { launch, openPage, sleep } = require('./cdp3');

const ROOT = path.resolve(__dirname, '..', '..', '..');
const URL = 'file:///' + path.join(ROOT, 'index.html').replace(/\\/g, '/');
const PROFILE = path.join(os.tmpdir(), 'qa-round3-dashboard-profile');
const SHOTS = path.join(__dirname, 'shots');
const results = [];
function record(id, title, pass, expected, actual) {
  results.push({ id, title, status: pass ? 'PASS' : 'FAIL', expected, actual });
  console.log(`${pass ? 'PASS' : 'FAIL'} ${id} ${title}\n      expected: ${expected}\n      actual:   ${actual}`);
}
const FILES = [
  ['sample', 'data/sample.csv', 'owner'],
  ['sample, skip-all summary', 'data/sample.csv', 'skipall'],
  ['N1 notes line break', 'qa/round2/browser/tmp/notes-linebreak.csv', 'blank'],
  ['N2 trailing commas', 'qa/round2/browser/tmp/trailing-commas.csv', 'blank'],
  ['N3 stray quote', 'tests/fixtures/stray-quote.csv', 'blank'],
  ['messy', 'tests/fixtures/messy.csv', 'blank']
];

(async () => {
  const L0 = await launch(PROFILE, 9343);
  let page;
  try {
    page = await openPage(L0.port, URL);
    await page.waitFor('document.readyState === "complete"', 10000);
    for (const [label, rel, mode] of FILES) {
      await page.eval(`localStorage.clear(); localStorage.setItem('stuckCandidates.showUploadLog', '0'); true`);
      await page.send('Page.reload'); await sleep(300);
      await page.waitFor('document.readyState === "complete" && !!window.StuckCore', 10000);
      await page.eval(`(() => { const i = document.getElementById('reportDate'); i.value = '2026-12-12'; i.dispatchEvent(new Event('change', { bubbles: true })); return true; })()`);
      await page.upload('#file', path.join(ROOT, rel));
      await page.waitFor(`document.getElementById('filename').textContent.indexOf(${JSON.stringify(path.basename(rel))}) !== -1`, 30000);
      await sleep(200);
      // Files with nothing missing (N1/N2 after the fixes) don't open the fix window by themselves: open it from the menu.
      const autoOpened = await page.eval(`document.getElementById('fixDialog').open`);
      if (!autoOpened) { await page.click('#navFix'); await sleep(150); }
      if (mode === 'skipall') { await page.click('#fixSkipAll'); await sleep(200); await page.click('#fixBack'); await sleep(150); }
      // Walk to the summary: the owner's sequence on the sample (pick line 6, delete suggested, assign managers), Save on blank screens otherwise.
      for (let i = 0; i < 12; i++) {
        const st = await page.eval(`({ save: !document.getElementById('fixSave').classList.contains('hidden'), title: document.getElementById('fixTitle').textContent })`);
        if (!st.save || mode === 'skipall') break;
        if (mode === 'owner') {
          if (st.title === 'Clashing details') await page.eval(`(() => { const b = [...document.querySelectorAll('#fixBody .fix-pick')].find(x => /rosa/i.test(x.dataset.key)); b && b.querySelector('input[value="6"]').click(); return true; })()`);
          if (/^Multiple applications/.test(st.title)) await page.click('#fixDeleteSuggested');
          if (st.title === 'Missing status dates') await page.eval(`(() => { const tr = [...document.querySelectorAll('#fixBody tr[data-key]')].find(t => /lena\\.lee/.test(t.dataset.key)); tr && (tr.querySelector('input.fix-in').value = '2026-11-20'); return true; })()`);
          if (st.title === 'No managers assigned') await page.eval(`(() => { document.querySelectorAll('#fixBody select.fix-in').forEach(s => { s.value = 'Dana Wu'; s.dispatchEvent(new Event('change')); }); return true; })()`);
        }
        await page.click('#fixSave'); await sleep(80);
      }
      const d = await page.eval(`(() => {
        const body = document.getElementById('fixBody');
        const norm = s => s.replace(/\\s+/g, ' ').trim();
        const boxes = [...body.querySelectorAll('.stat')].map(e => norm(e.textContent));
        const recon = body.querySelector('.sum-reconcile');
        return { title: document.getElementById('fixTitle').textContent, boxes, recon: recon ? norm(recon.textContent) : null, reconNote: recon ? recon.classList.contains('note') : null,
          pageBoxes: [...document.querySelectorAll('#stats .stat')].map(e => norm(e.textContent)), pageRecon: norm(document.getElementById('reconcile').textContent),
          head: norm(body.textContent).slice(0, 60), msg: [...body.querySelectorAll('p')].map(p => norm(p.textContent)).filter(t => /changed anything|Nothing needed/.test(t)) };
      })()`);
      if (label === 'sample') await page.screenshot(path.join(SHOTS, 'DB-sample-summary-dashboard.png'));
      const same = d.boxes.length === 7 && JSON.stringify(d.boxes) === JSON.stringify(d.pageBoxes) && d.recon === d.pageRecon;
      let extra = true, want = 'boxes and line check identical to the page';
      if (/N1/.test(label)) { extra = /1 extra line inside quoted values/.test(d.recon || '') && /^Every line/.test(d.recon || '') && !d.reconNote; want += '; line check counts the wrapped line, no warning'; }
      if (/N2/.test(label)) { extra = d.boxes.some(b => /^2\s*stuck/.test(b)) && d.boxes.some(b => /^0\s*need a human check/.test(b)); want += '; 2 stuck, 0 to check'; }
      if (/N3/.test(label)) { extra = /swallowed/.test(d.recon || '') && d.reconNote; want += '; line check mentions the swallowed lines, amber'; }
      if (/skip-all/.test(label)) { extra = d.msg.length === 1 && /still missing/.test(d.msg[0]); want += '; says details are still missing (not "Nothing needed changing")'; }
      record('DB-' + label, label + ': summary result boxes match the page', d.title === 'Ready to create the lists' && same && extra, want,
        `title="${d.title}" boxes=${JSON.stringify(d.boxes)} line check="${d.recon}" (amber=${d.reconNote}) msg=${JSON.stringify(d.msg)} autoOpened=${autoOpened}${same ? '' : ' | PAGE boxes=' + JSON.stringify(d.pageBoxes) + ' page line check="' + d.pageRecon + '"'}`);
    }
    record('DB-errors', 'No JavaScript errors', !page.errors.length, 'none', JSON.stringify(page.errors.slice(0, 3)));
  } catch (e) {
    record('DB-ERR', 'script stopped', false, 'runs', e.message.split('\n')[0]);
  } finally {
    fs.writeFileSync(path.join(__dirname, 'dashboard-results.json'), JSON.stringify(results, null, 2));
    const t = {}; results.forEach(r => { t[r.status] = (t[r.status] || 0) + 1; });
    console.log('\nTOTAL ' + results.length + ' ' + JSON.stringify(t) + '  run ' + new Date().toISOString());
    try { page && page.close(); L0.browser.close(); } catch (e) { /* ignore */ }
    L0.proc.kill(); await sleep(500);
    fs.rmSync(PROFILE, { recursive: true, force: true });
  }
})();
