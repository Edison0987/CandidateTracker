// Round 2 browser tests: drives the real index.html (opened from disk) in headless Chrome.
// Round 2 browser suite, rerun on the round 3 build. Only changes: paths, and the log button text "See results" -> "Review Data" (renamed in CHANGELOG §16).
// Also: screen match /date/i -> /status dates/i (the new step 2 title "...same candidate" contains "date").
// Usage (project root): node qa/round2/browser/run-ui.js
// Writes qa/round2/browser/ui-results.json, ui-output.txt and screenshots in qa/round2/browser/shots/.
'use strict';
const fs = require('fs');
const path = require('path');
const os = require('os');
const { launch, openPage, sleep } = require('../../round2/browser/cdp');

const ROOT = path.resolve(__dirname, '..', '..', '..');
const URL = 'file:///' + path.join(ROOT, 'index.html').replace(/\\/g, '/');
const SHOTS = path.join(__dirname, 'shots-r2-suite');
fs.mkdirSync(SHOTS, { recursive: true });
const PROFILE = path.join(os.tmpdir(), 'qa-round3-r2suite-profile');
const results = [];
function record(id, title, pass, expected, actual) {
  results.push({ id, title, status: pass ? 'PASS' : 'FAIL', expected, actual });
  console.log(`${pass ? 'PASS' : 'FAIL'} ${id} ${title}\n      expected: ${expected}\n      actual:   ${actual}`);
}

// Helpers injected into the page.
const HELPERS = `
window.__qa = {
  text: s => { const e = document.querySelector(s); return e ? e.textContent.replace(/\\s+/g, ' ').trim() : null; },
  open: id => { const d = document.getElementById(id); return !!(d && d.open); },
  visible: id => { const e = document.getElementById(id); return !!(e && !e.classList.contains('hidden') && e.offsetParent !== null); },
  setDate: d => { const i = document.getElementById('reportDate'); i.value = d; i.dispatchEvent(new Event('change', { bubbles: true })); },
  settle: () => new Promise(r => requestAnimationFrame(() => setTimeout(r, 0))),
  async timeClick(sel) { const t0 = performance.now(); document.querySelector(sel).click(); await this.settle(); return Math.round(performance.now() - t0); },
  wiz: () => ({ open: !!document.getElementById('fixDialog').open, title: (document.getElementById('fixTitle')||{}).textContent,
    rows: document.querySelectorAll('#fixBody tr[data-key], #fixBody tr[data-pick]').length,
    shown: (document.getElementById('fixShown')||{}).textContent, error: (document.getElementById('fixError')||{}).textContent,
    summary: !document.getElementById('fixCreate').classList.contains('hidden') }),
  store: () => JSON.parse(localStorage.getItem('stuckCandidates.settings.v1') || '{}'),
  toast: () => (document.getElementById('toast')||{}).textContent,
  // Visible 'No hiring manager' names (the section's old HTML stays in the DOM while it is hidden).
  unassignedNames: () => document.getElementById('unassignedWrap').classList.contains('hidden') ? [] : [...document.querySelectorAll('#unassigned tr')].slice(1).map(t => t.cells[0].textContent)
};
true`;

async function fresh(page, { log = false, date = '2026-12-01', store = null } = {}) {
  await page.eval(`localStorage.clear(); localStorage.setItem('stuckCandidates.showUploadLog', '${log ? '1' : '0'}');` +
    (store ? `localStorage.setItem('stuckCandidates.settings.v1', ${JSON.stringify(JSON.stringify(store))});` : '') + 'true');
  await page.send('Page.reload');
  await sleep(300);
  await page.waitFor('document.readyState === "complete" && !!window.StuckCore', 10000);
  await page.eval(HELPERS);
  if (date) await page.eval(`__qa.setDate('${date}'); true`);
}
async function uploadAndSettle(page, file) {
  const t0 = Date.now();
  await page.upload('#file', file);
  await page.waitFor(`!!(document.getElementById('filename').textContent.indexOf(${JSON.stringify(path.basename(file))}) !== -1)`, 30000, 'file loaded');
  await page.eval('__qa.settle()');
  return Date.now() - t0;
}
async function closeWizardIfOpen(page) {
  if (await page.eval(`__qa.open('fixDialog')`)) await page.eval(`document.getElementById('fixLater').click(); true`);
}

(async () => {
  const { proc, port } = await launch(PROFILE);
  let page;
  try {
    page = await openPage(port, URL);
    await page.waitFor('document.readyState === "complete"', 10000);

    // ---------- U-01: sample, full flow with the upload log ----------
    await fresh(page, { log: true });
    await uploadAndSettle(page, path.join(ROOT, 'data', 'sample.csv'));
    const logShown = await page.eval(`__qa.open('logDialog')`);
    await page.waitFor(`document.getElementById('logClose').textContent === 'Review Data'`, 30000, 'log finished');
    const logText = await page.eval(`__qa.text('#logList')`);
    await page.screenshot(path.join(SHOTS, 'U01-upload-log.png'));
    await page.eval(`document.getElementById('logClose').click(); true`);
    await page.eval('__qa.settle()');
    const w0 = await page.eval('__qa.wiz()');
    record('U-01', 'Sample: upload → log → fix window opens automatically', logShown && /accounted for/.test(logText) && w0.open,
      'log shown and ends with an "accounted for" line; fix window opens after "See results"', `log=${logShown}; last log text: …${logText.slice(-160)}; fix window open=${w0.open}, first screen "${w0.title}" (${w0.rows} rows)`);

    // Walk the screens, recording each one.
    const screens = [];
    let guard = 0;
    let backTested = false, errTested = false, findTested = false;
    while (guard++ < 10) {
      const w = await page.eval('__qa.wiz()');
      if (!w.open || w.summary) break;
      screens.push(`${w.title} (${w.rows})`);
      if (/status dates/i.test(w.title) && !errTested) {
        // Row error: a date after the report date must block saving.
        await page.eval(`(() => { const i = document.querySelector('#fixBody input.fix-in[type=date]'); i.value = '2026-12-05'; return true; })()`);
        await page.eval(`document.getElementById('fixSave').click(); true`);
        const we = await page.eval('__qa.wiz()');
        record('U-02', 'Fix window: a date after the report date blocks saving', /status dates/i.test(we.title) && /fixing/.test(we.error),
          'stays on the same screen, red row, message', `title="${we.title}" error="${we.error}" rowMsg="${await page.eval(`__qa.text('#fixBody .row-err')`)}"`);
        errTested = true;
        // Find box.
        await page.eval(`(() => { const f = document.getElementById('fixFilter'); f.value = 'lena'; f.dispatchEvent(new Event('input')); return true; })()`);
        const shown = await page.eval(`__qa.text('#fixShown')`);
        const visibleRows = await page.eval(`[...document.querySelectorAll('#fixBody tr[data-key]')].filter(t => !t.classList.contains('hidden')).map(t => t.textContent.slice(0, 30))`);
        // Fill blank rows applies to visible rows only.
        await page.eval(`(() => { document.querySelector('#fixBody input.fix-in[type=date]').value = ''; const b = document.getElementById('fixBulk'); b.value = '2026-11-20'; document.getElementById('fixBulkApply').click(); return true; })()`);
        const filled = await page.eval(`[...document.querySelectorAll('#fixBody tr[data-key]')].map(t => ({ hidden: t.classList.contains('hidden'), v: t.querySelector('.fix-in').value }))`);
        const okFill = filled.every(f => f.hidden ? f.v === '' : f.v === '2026-11-20');
        record('U-03', 'Fix window: find box narrows the list; "Fill blank rows" fills only visible blank rows', /of \d+ shown/.test(shown) && visibleRows.length >= 1 && okFill,
          'e.g. "1 of 5 shown"; only visible rows filled', `shown="${shown}" visible=${JSON.stringify(visibleRows)} fill=${JSON.stringify(filled)}`);
        await page.screenshot(path.join(SHOTS, 'U03-find-and-fill.png'));
        // Clear filter, keep the fill on Lena, save, then go Back and check the entry is kept.
        await page.eval(`(() => { const f = document.getElementById('fixFilter'); f.value = ''; f.dispatchEvent(new Event('input')); return true; })()`);
        await page.eval(`document.getElementById('fixSave').click(); true`);
        await page.eval('__qa.settle()');
        const after = await page.eval('__qa.wiz()');
        await page.eval(`document.getElementById('fixBack').click(); true`);
        await page.eval('__qa.settle()');
        const back = await page.eval(`[...document.querySelectorAll('#fixBody tr[data-key]')].map(t => t.querySelector('.fix-in').value)`);
        record('U-04', 'Fix window: Back returns to the previous screen with entries kept', back.includes('2026-11-20'),
          'the date typed for Lena Lee is still there', `after save went to "${after.title}"; values on Back: ${JSON.stringify(back)}`);
        backTested = true;
        findTested = true;
      }
      await page.eval(`document.getElementById('fixSave').click(); true`);
      await page.eval('__qa.settle()');
    }
    const wEnd = await page.eval('__qa.wiz()');
    await page.screenshot(path.join(SHOTS, 'U05-fix-summary.png'));
    if (wEnd.summary) await page.eval(`document.getElementById('fixCreate').click(); true`);
    await page.eval('__qa.settle()');
    record('U-05', 'Sample: fix window screens, then "Create the lists"', wEnd.summary, 'reaches summary', `screens: ${screens.join(' → ')}; summary=${wEnd.summary}`);

    // Tie at 10 days overdue: the tool puts longer waiting first (Sam 17 d before Omar 12 d), as core.js documents.
    // Page numbers vs the independent oracle (with the one date filled for Lena Lee, HVAC → 20 Nov, 11 days, stuck).
    const reconcile = await page.eval(`__qa.text('#reconcile')`);
    const emailsText = await page.eval(`__qa.text('#emails')`);
    const danaOrder = await page.eval(`(() => { const cards = [...document.querySelectorAll('#emails > *')]; const c = cards.find(x => /Dana Wu/.test(x.textContent)); if (!c) return null;
      const t = c.querySelector('table'); return t ? [...t.querySelectorAll('tr')].slice(1).map(r => r.children[0].textContent.trim()) : null; })()`);
    const expectDana = ['Kai Lopez', 'Ana Kim', 'Pia Patel', 'Nia Brown', 'Sam Santos', 'Omar Patel', 'Dev Garcia', 'Carla Garcia', 'Tara Lee', 'Ana Patel', 'Ivan Santos', 'Lena Smith', 'Carla Patel'];
    const danaOk = danaOrder && expectDana.every((n, i) => (danaOrder[i] || '').startsWith(n));
    record('U-06', 'Sample: page reconciles 47 lines → 44 applications; Dana Wu email stuck table in oracle order (most overdue first)', /47 lines → 47 candidate rows → 44 applications/.test(reconcile) && danaOk,
      '47→47→44; Dana order = oracle', `reconcile="${reconcile}"; Dana order=${JSON.stringify(danaOrder)}`);
    const onTrack = await page.eval(`(() => { const c = [...document.querySelectorAll('#emails > *')].find(x => /Dana Wu/.test(x.textContent)); const t = c ? [...c.querySelectorAll('table')].find(x => /Time left/.test(x.rows[0].textContent)) : null; return t ? [...t.querySelectorAll('tr')].slice(1).map(r => r.lastElementChild.textContent) : null; })()`);
    const leftNums = (onTrack || []).map(x => x === 'last day' ? 0 : parseInt(x, 10));
    record('U-07', 'Sample: Dana Wu on-track table sorted by time left (least first)', onTrack && leftNums.every((v, i) => i === 0 || leftNums[i - 1] <= v),
      'ascending time left', JSON.stringify(onTrack));
    const sendAssess = /Check it was sent; chase it/.test(emailsText) && !/Assessment sent but/.test(emailsText);
    const intSched = /Check date; record outcome/.test(emailsText);
    record('U-08', 'Email wording: Send Assessment / Interview Scheduled next steps use the new wording', sendAssess && intSched, 'new wording, no "Assessment sent"', `sendAssessment=${sendAssess} interviewScheduled=${intSched}`);
    await page.screenshot(path.join(SHOTS, 'U06-sample-results.png'));
    record('U-09', 'Sample flow: no JavaScript errors', page.errors.length === 0, 'none', JSON.stringify(page.errors));

    // ---------- U-10: every file in tests/fixtures ----------
    const fx = fs.readdirSync(path.join(ROOT, 'tests', 'fixtures')).filter(f => f.endsWith('.csv'));
    const fxOut = [];
    for (const f of fx) {
      await fresh(page, {});
      const before = page.errors.length;
      await uploadAndSettle(page, path.join(ROOT, 'tests', 'fixtures', f));
      await closeWizardIfOpen(page);
      const fatal = await page.eval(`__qa.visible('fatal') ? __qa.text('#fatal') : ''`);
      const rec = await page.eval(`__qa.text('#reconcile') || ''`);
      fxOut.push({ f, fatal: fatal.slice(0, 90), reconcile: rec.slice(0, 140), jsErrors: page.errors.slice(before) });
      await page.screenshot(path.join(SHOTS, `U10-${f.replace('.csv', '')}.png`));
    }
    const fxBad = fxOut.filter(x => x.jsErrors.length || (!x.fatal && !/accounted for|does not add up/.test(x.reconcile)));
    record('U-10', `Every file in tests/fixtures (${fx.length}) loads with a clear message or a reconciled report, no JS errors`, fxBad.length === 0, 'all clear', JSON.stringify(fxOut));

    // ---------- U-11: Windows-1252 ----------
    await fresh(page, {});
    await uploadAndSettle(page, path.join(ROOT, 'tests', 'fixtures', 'windows-1252.csv'));
    await closeWizardIfOpen(page);
    const allTxt = await page.eval(`(() => { document.getElementById('allDetails').open = true; document.getElementById('allDetails').dispatchEvent(new Event('toggle')); return document.body.textContent; })()`);
    record('U-11', 'windows-1252.csv shows "José Peña" (and "Zoë Müller")', allTxt.includes('José Peña') && allTxt.includes('Zoë Müller'), 'both names intact', `José Peña=${allTxt.includes('José Peña')} Zoë Müller=${allTxt.includes('Zoë Müller')} mojibake=${/Jos�|JosÃ/.test(allTxt)}`);

    // ---------- U-12: Settings → finished statuses ----------
    await fresh(page, {});
    await uploadAndSettle(page, path.join(ROOT, 'tests', 'fixtures', 'qa-mix.csv'));
    await closeWizardIfOpen(page);
    const olaBefore = await page.eval(`(() => { document.getElementById('allDetails').open = true; document.getElementById('allDetails').dispatchEvent(new Event('toggle')); const r = [...document.querySelectorAll('#allTable tr')].find(t => /Ola Hold/.test(t.textContent)); return r ? r.textContent.replace(/\\s+/g,' ') : null; })()`);
    await page.eval(`document.querySelector('a[data-target="settingsWrap"]').click(); true`);
    await page.eval(`(() => { document.getElementById('finNew').value = '  on   HOLD '; document.getElementById('finAdd').click(); return true; })()`);
    const finRows1 = await page.eval(`[...document.querySelectorAll('#ruleTable .finDel')].map(b => b.getAttribute('data-label'))`);
    await page.eval(`(() => { document.getElementById('finNew').value = 'Offer Sent'; document.getElementById('finAdd').click(); return true; })()`);
    const toastActive = await page.eval('__qa.toast()');
    await page.eval(`[...document.querySelectorAll('#ruleTable .finDel')].find(b => b.getAttribute('data-label') === 'Rejected').click(); true`);
    const finRows2 = await page.eval(`[...document.querySelectorAll('#ruleTable .finDel')].map(b => b.getAttribute('data-label'))`);
    await page.screenshot(path.join(SHOTS, 'U12-settings-finished.png'));
    await page.eval(`document.getElementById('backToReport').click(); true`);
    await page.eval('__qa.settle()');
    const stats1 = await page.eval(`__qa.text('#reconcile')`);
    await page.eval(`document.querySelector('a[data-target="settingsWrap"]').click(); document.getElementById('resetRules').click(); true`);
    const finRows3 = await page.eval(`[...document.querySelectorAll('#ruleTable .finDel')].map(b => b.getAttribute('data-label'))`);
    await page.eval(`document.getElementById('backToReport').click(); true`);
    record('U-12', 'Settings: add " on   HOLD " (normalised), refuse an active status, remove Rejected, Reset to defaults',
      finRows1.includes('on HOLD') && /active status/.test(toastActive) && !finRows2.includes('Rejected') && JSON.stringify(finRows3) === JSON.stringify(['Rejected', 'Hired', 'Withdrawn']),
      'added as one finished status; "Offer Sent" refused; Rejected removed; reset → Rejected, Hired, Withdrawn',
      `Ola before: ${olaBefore}; after add: ${JSON.stringify(finRows1)}; toast on Offer Sent: "${toastActive}"; after remove: ${JSON.stringify(finRows2)}; report then: "${stats1.slice(-90)}"; after reset: ${JSON.stringify(finRows3)}`);

    // ---------- U-13: manager pick for a no-email candidate is not kept after reload ----------
    const noEmailFile = path.join(ROOT, 'qa', 'acceptance', 'fixtures', 'E04a-line-key-week1.csv');
    const withEmailFile = path.join(ROOT, 'qa', 'acceptance', 'fixtures', 'E09-unassigned-on-track.csv');
    await fresh(page, { store: { managers: [{ name: 'Mike Torres', email: '' }] } });
    await uploadAndSettle(page, noEmailFile);
    await closeWizardIfOpen(page);
    await page.eval(`(() => { const s = document.querySelector('#unassigned select.oneSel'); s.value = 'Mike Torres'; s.dispatchEvent(new Event('change', { bubbles: true })); return true; })()`);
    await page.eval('__qa.settle()');
    const inSession = await page.eval(`!__qa.unassignedNames().some(n => /Jo King/.test(n))`);
    const stored = await page.eval('__qa.store()');
    await page.send('Page.reload'); await sleep(300); await page.waitFor('!!window.StuckCore'); await page.eval(HELPERS); await page.eval(`__qa.setDate('2026-12-01'); true`);
    await uploadAndSettle(page, noEmailFile);
    await closeWizardIfOpen(page);
    const afterReload = await page.eval(`__qa.unassignedNames().some(n => /Jo King/.test(n))`);
    // Control: a candidate WITH an email keeps the pick across a reload.
    await uploadAndSettle(page, withEmailFile);
    await closeWizardIfOpen(page);
    await page.eval(`(() => { const s = document.querySelector('#unassigned select.oneSel'); s.value = 'Mike Torres'; s.dispatchEvent(new Event('change', { bubbles: true })); return true; })()`);
    await page.send('Page.reload'); await sleep(300); await page.waitFor('!!window.StuckCore'); await page.eval(HELPERS); await page.eval(`__qa.setDate('2026-12-01'); true`);
    await uploadAndSettle(page, withEmailFile);
    await closeWizardIfOpen(page);
    const controlKept = await page.eval(`!__qa.unassignedNames().some(n => /Bo Bell/.test(n))`);
    record('U-13', 'Manager pick for a no-email candidate: works this session, gone after reload; a pick for a candidate with an email is kept',
      inSession && afterReload && !Object.keys(stored.assignments || {}).some(k => k.startsWith('line:')) && controlKept,
      'in session: in Mike Torres email; stored without line: keys; after reload: unassigned again; control kept',
      `inSession=${inSession}; stored keys=${JSON.stringify(Object.keys(stored.assignments || {}))}; unassigned after reload=${afterReload}; email-candidate pick kept=${controlKept}`);

    // ---------- U-14: saved-pick pruning (30 days) and old-format keys ----------
    const iso = d => new Date(Date.now() - d * 864e5).toISOString().slice(0, 10);
    await fresh(page, { store: {
      managers: [{ name: 'Mike Torres', email: '' }],
      assignments: { 'bo@x.com|electrician': 'Old Format Pick', 'gone31@x.com|plumber|gone31': 'Mike Torres', 'gone29@x.com|plumber|gone29': 'Mike Torres', 'bo@x.com|electrician|bo bell': 'Mike Torres' },
      assignmentSeen: { 'bo@x.com|electrician': iso(40), 'gone31@x.com|plumber|gone31': iso(31), 'gone29@x.com|plumber|gone29': iso(29), 'bo@x.com|electrician|bo bell': iso(100) }
    } });
    await uploadAndSettle(page, withEmailFile); // contains only Bo Bell (bo@x.com, Electrician)
    await closeWizardIfOpen(page);
    const st = await page.eval('__qa.store()');
    const keys = Object.keys(st.assignments || {});
    const boAssigned = await page.eval(`!__qa.unassignedNames().some(n => /Bo Bell/.test(n))`);
    record('U-14', 'Saved picks: old-format key (40 days) pruned; unseen 31 days pruned; unseen 29 days kept; a pick seen in this export kept even if last seen 100 days ago',
      !keys.includes('bo@x.com|electrician') && !keys.includes('gone31@x.com|plumber|gone31') && keys.includes('gone29@x.com|plumber|gone29') && keys.includes('bo@x.com|electrician|bo bell') && boAssigned,
      'kept: gone29, bo bell (new key); removed: old-format, gone31', `remaining keys=${JSON.stringify(keys)}; Bo Bell assigned=${boAssigned}`);

    // ---------- U-15: regressions found in core, seen in the page ----------
    const tmp = path.join(__dirname, 'tmp'); fs.mkdirSync(tmp, { recursive: true });
    const H = 'Candidate Name,Email,Job Title,Hiring Manager,Status,Status Date,Assessment Score';
    fs.writeFileSync(path.join(tmp, 'notes-linebreak.csv'), H + ',Notes\nA B,a@x.com,Plumber,Mike Torres,Offer Sent,2026-11-10,,"Called twice,\nleft voicemail"\nC D,c@x.com,Plumber,Mike Torres,Offer Sent,2026-11-10,,ok\n');
    fs.writeFileSync(path.join(tmp, 'trailing-commas.csv'), H + '\nA B,a@x.com,Plumber,Mike Torres,Offer Sent,2026-11-10,70,\nC D,c@x.com,Plumber,Mike Torres,Interview Requested,2026-11-20,,\n');
    for (const [f, id, title] of [['notes-linebreak.csv', 'U-15a', 'Notes column with a quoted line break'], ['trailing-commas.csv', 'U-15b', 'Trailing comma on every row']]) {
      await fresh(page, {});
      await uploadAndSettle(page, path.join(tmp, f));
      await closeWizardIfOpen(page);
      const rec = await page.eval(`__qa.text('#reconcile')`);
      const notes = await page.eval(`__qa.text('#fileNotes') || ''`);
      await page.screenshot(path.join(SHOTS, `${id}-${f.replace('.csv', '')}.png`));
      record(id, `${title}: candidates reach the manager's email (regression check)`, /^.*\b2 stuck\b/.test(rec), '2 stuck, no warning',
        `reconcile="${rec}" notes="${notes.slice(0, 300)}"`);
    }

    // ---------- U-16: long mailto warning ----------
    await fresh(page, {});
    await uploadAndSettle(page, path.join(ROOT, 'qa', 'acceptance', 'fixtures', 'E34-mailto-length-40-stuck.csv'));
    await closeWizardIfOpen(page);
    await page.eval(`(() => { window.__opened = []; window.open = u => { window.__opened.push(u); return null; }; const a = window.location; return true; })()`);
    await page.send('Page.setInterceptFileChooserDialog', { enabled: false }).catch(() => {});
    await page.eval(`(() => { const b = document.querySelector('.act-mailto'); b.click(); return true; })()`).catch(() => {});
    await sleep(200);
    const t16 = await page.eval('__qa.toast()').catch(() => '(page navigated)');
    record('U-16', '"Open in email app" with 40 stuck candidates warns that the email may be cut off', /Long email/.test(t16 || ''), 'toast "Long email…"', `toast="${t16}"`);

    // ---------- U-19: what the upload log says about swallowed lines ----------
    await fresh(page, { log: true });
    await uploadAndSettle(page, path.join(ROOT, 'tests', 'fixtures', 'stray-quote.csv'));
    await page.waitFor(`document.getElementById('logClose').textContent === 'Review Data'`, 30000, 'log finished');
    const log19 = await page.eval(`[...document.querySelectorAll('#logList li')].map(li => li.className + ': ' + li.textContent.replace(/\\s+/g, ' ').trim())`);
    await page.screenshot(path.join(SHOTS, 'U19-log-stray-quote.png'));
    await page.eval(`document.getElementById('logClose').click(); true`);
    await closeWizardIfOpen(page);
    const rec19 = await page.eval(`__qa.text('#reconcile')`);
    const lastLine = log19[log19.length - 1] || '';
    const warned = log19.some(l => /^warn|^bad/.test(l) && /swallow|quote/i.test(l));
    record('U-19', 'Upload log for a file with an unclosed quote warns about swallowed lines and does not end with a green "every row accounted for"',
      warned && !/^ok: \W*Every row accounted for/.test(lastLine), 'amber warning about swallowed lines; final line not a green all-clear',
      `warned=${warned}; last log line="${lastLine}"; page line="${rec19}"`);

    // ---------- U-17: large file timings ----------
    await page.eval('true');
    await fresh(page, {});
    const tUpload = await uploadAndSettle(page, path.join(ROOT, 'data', 'large-12000.csv'));
    await page.eval('__qa.settle()');
    const tOpenAuto = await page.waitFor(`__qa.open('fixDialog')`, 20000).catch(() => -1);
    const timings = [];
    const sessionT0 = Date.now();
    let g = 0;
    while (g++ < 10) {
      const w = await page.eval('__qa.wiz()');
      if (!w.open || w.summary) break;
      // Find-box responsiveness on the biggest table.
      const tFind = await page.eval(`(async () => { const f = document.getElementById('fixFilter'); const t0 = performance.now(); f.value = 'cand'; f.dispatchEvent(new Event('input')); await __qa.settle(); const t1 = performance.now(); f.value=''; f.dispatchEvent(new Event('input')); return Math.round(t1 - t0); })()`);
      const tSave = await page.eval(`__qa.timeClick('#fixSave')`);
      timings.push({ screen: w.title, rows: w.rows, findMs: tFind, saveAndOpenNextMs: tSave });
    }
    const tCreate = await page.eval(`(async () => { if (document.getElementById('fixCreate').classList.contains('hidden')) return -1; return __qa.timeClick('#fixCreate'); })()`);
    const sessionMs = Date.now() - sessionT0;
    const rec12 = await page.eval(`__qa.text('#reconcile')`);
    await page.screenshot(path.join(SHOTS, 'U17-large-12000.png'));
    const worst = Math.max(...timings.map(t => t.saveAndOpenNextMs), tCreate);
    record('U-17', 'data/large-12000.csv: each fix-window screen saves + opens the next in < 1 s; whole session ~4 s', worst < 1000 && sessionMs < 8000,
      'each < 1000 ms (developer claim), session ≈ 4 s', `upload→ready ${tUpload} ms; screens=${JSON.stringify(timings)}; create lists ${tCreate} ms; session ${sessionMs} ms (includes CDP overhead); reconcile="${rec12.slice(0, 160)}"`);
    record('U-18', 'No JavaScript errors in the whole UI run', page.errors.length === 0, 'none', JSON.stringify(page.errors.slice(0, 5)));
  } catch (e) {
    record('U-ERR', 'UI run aborted', false, 'no abort', e.stack);
    if (page) await page.screenshot(path.join(SHOTS, 'ERROR.png')).catch(() => {});
  } finally {
    fs.writeFileSync(path.join(__dirname, 'ui-r2-suite-results.json'), JSON.stringify(results, null, 2));
    const t = results.reduce((a, r) => (a[r.status] = (a[r.status] || 0) + 1, a), {});
    console.log('\nTOTAL', results.length, JSON.stringify(t), new Date().toISOString());
    if (page) page.close();
    proc.kill();
  }
})();
