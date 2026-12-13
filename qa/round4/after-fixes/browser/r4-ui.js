// QA round 4: the new fix-window behaviour in Chrome (CHANGELOG §27–34).
// Drives index.html from disk with the Chrome DevTools Protocol. Outside network is blocked.
// Writes only under qa/round4/. Run from the project root:  node qa/round4/browser/r4-ui.js [letters]
'use strict';
const fs = require('fs');
const path = require('path');
const os = require('os');
const crypto = require('crypto');
const { launch, openPage, instrumentBrowser, sleep } = require('../../../round3/browser/cdp3');

const ROOT = path.resolve(__dirname, '..', '..', '..', '..');
const URL = 'file:///' + path.join(ROOT, 'index.html').replace(/\\/g, '/');
const SHOTS = path.join(__dirname, 'shots');
const DL = path.join(__dirname, 'downloads');
const FILES = path.join(__dirname, '..', 'files');
const PROFILE = path.join(os.tmpdir(), 'qa-round4b-chrome-profile');
const ONLY = process.argv[2] || null;
fs.mkdirSync(SHOTS, { recursive: true }); fs.mkdirSync(FILES, { recursive: true });
fs.rmSync(DL, { recursive: true, force: true }); fs.mkdirSync(DL, { recursive: true });

const H = 'Candidate Name,Email,Job Title,Hiring Manager,Status,Status Date,Assessment Score';
const results = [];
function record(id, title, status, expected, actual) {
  results.push({ id, title, status, expected, actual });
  console.log(`${status} ${id} ${title}\n      expected: ${expected}\n      actual:   ${actual}`);
}
function file(name, rows) { const f = path.join(FILES, name); fs.writeFileSync(f, [H].concat(rows).join('\r\n') + '\r\n'); return f; }

const HELPERS = `
window.__qa = {
  text: s => { const e = document.querySelector(s); return e ? e.textContent.replace(/\\s+/g, ' ').trim() : null; },
  setDate: d => { const i = document.getElementById('reportDate'); i.value = d; i.dispatchEvent(new Event('change', { bubbles: true })); },
  settle: () => new Promise(r => requestAnimationFrame(() => setTimeout(r, 0))),
  wiz: () => ({ open: !!document.getElementById('fixDialog').open, title: (document.getElementById('fixTitle')||{}).textContent,
    error: (document.getElementById('fixError')||{}).textContent, save: !document.getElementById('fixSave').classList.contains('hidden') }),
  steps: () => [...document.querySelectorAll('#fixSteps .fix-step')].map(e => e.textContent),
  stats: () => [...document.querySelectorAll('#fixBody .ms-stat')].map(e => e.textContent),
  toast: () => (document.getElementById('toast')||{}).textContent,
  settings: () => JSON.parse(localStorage.getItem('stuckCandidates.settings.v1') || '{}'),
  // The page as the office manager sees it, to compare before/after undo.
  snap: () => { const t = s => { const e = document.querySelector(s); return e ? e.textContent.replace(/\\s+/g, ' ').trim() : ''; };
    return { stats: t('#stats'), reconcile: t('#reconcile'), nav: ['navFixCount','navCountAll','navCountUnassigned','navCountReview','navCountStuck','navCountMulti'].map(id => t('#' + id)).join(' / '),
      managers: t('#navManagers'), review: t('#reviewWrap'), emails: t('#emailsWrap'), unassigned: t('#unassignedWrap') }; },
  attRows: () => [...document.querySelectorAll('#fixBody tr[data-key]')].map(tr => ({
    key: tr.getAttribute('data-key'), name: (tr.querySelector('td b')||{}).textContent, fixed: !!tr.querySelector('.tag.good'),
    sub: (tr.querySelector('td .muted.small')||{}).textContent, why: (tr.querySelector('.att-why')||{}).textContent,
    kind: tr.querySelector('.att-edit') ? 'row' : tr.querySelector('.att-status') ? 'status' : tr.querySelector('.att-details') ? 'details' : tr.querySelector('input.fix-in') ? 'date' : 'next',
    date: (tr.querySelector('input.fix-in')||{}).value, ok: !!(tr.querySelector('.fix-ok')||{}).checked, sel: (tr.querySelector('.att-status')||{}).value,
    keep: !!(tr.querySelector('.att-keep')||{}).checked, remove: !!(tr.querySelector('.att-remove')||{}).checked,
    details: [...tr.querySelectorAll('.att-d')].map(i => i.getAttribute('data-f') + '=' + i.value), editing: !!tr.getAttribute('data-editing'),
    picks: [...tr.querySelectorAll('.att-pick')].map(b => b.getAttribute('data-v') + ' "' + b.textContent + '"'), didYouMean: (tr.querySelector('.att-pick-status')||{}).textContent || '',
    err: (tr.querySelector('.row-err')||{}).textContent })),
  row: (name, n) => [...document.querySelectorAll('#fixBody tr[data-key]')].filter(tr => (tr.querySelector('td b')||{}).textContent === name)[n || 0],
  setIn: (el, v) => { el.value = v; el.dispatchEvent(new Event('input', { bubbles: true })); el.dispatchEvent(new Event('change', { bubbles: true })); return true; },
  recon: () => { const d = document.querySelector('#fixBody details.send-recon'); if (!d) return null; d.open = true;
    return { line: d.querySelector('summary').textContent.replace(/\\s+/g, ' ').trim(), head: (document.querySelector('.send-head .fix-name')||{}).textContent,
      rows: [...d.querySelectorAll('tbody tr')].map(tr => [...tr.children].map(td => td.textContent.replace(/\\s+/g, ' ').trim())), foot: (d.querySelector('p.small')||{}).textContent,
      alt: (document.querySelector('.send-preview img')||{}).alt || '' }; },
  chips: () => [...document.querySelectorAll('#fixBody .send-chip')].map(b => b.textContent.replace(/\\s+/g, ' ').trim())
};
true`;

let page, browser, tabs = [];
const settle = () => page.eval('__qa.settle()');
const wiz = () => page.eval('__qa.wiz()');
async function fresh(date = '2026-12-01', extra = '') {
  await page.eval(`localStorage.clear(); localStorage.setItem('stuckCandidates.showUploadLog', '0'); ${extra} true`);
  await page.send('Page.reload'); await sleep(300);
  await page.waitFor('document.readyState === "complete" && !!window.StuckCore', 10000);
  await page.eval(HELPERS);
  if (date) await page.eval(`__qa.setDate('${date}'); true`);
}
async function reloadKeepSettings(date = '2026-12-01') {
  await page.send('Page.reload'); await sleep(300);
  await page.waitFor('document.readyState === "complete" && !!window.StuckCore', 10000);
  await page.eval(HELPERS);
  if (date) await page.eval(`__qa.setDate('${date}'); true`);
}
async function upload(f) {
  await page.upload('#file', f);
  await page.waitFor(`document.getElementById('filename').textContent.indexOf(${JSON.stringify(path.basename(f))}) !== -1`, 60000, 'file loaded');
  await settle(); await sleep(100);
}
async function openFix() { if (!(await wiz()).open) { await page.click('#navFix'); await settle(); } }
async function save() { await page.click('#fixSave'); await settle(); await sleep(50); }
async function back() { await page.click('#fixBack'); await settle(); await sleep(50); }
/** Save (blank) on every screen until the title matches. */
async function goTo(title, max = 12) {
  await openFix();
  const seen = [];
  for (let i = 0; i < max; i++) {
    const w = await wiz();
    seen.push(w.title);
    if (w.title === title) return seen;
    if (!w.save) break;
    await save();
  }
  return seen;
}
async function shot(name) { try { await page.screenshot(path.join(SHOTS, name + '.png'), true); } catch (e) { /* ignore */ } }
const J = (x) => JSON.stringify(x);
function firstDiff(a, b) { let i = 0; while (i < a.length && a[i] === b[i]) i++; return `at char ${i}: before "…${a.slice(Math.max(0, i - 60), i + 140)}" after "…${b.slice(Math.max(0, i - 60), i + 140)}"`; }
async function scenario(letter, name, fn) {
  if (ONLY && !ONLY.includes(letter)) return;
  console.log(`\n=== ${letter}: ${name}`);
  try { await fn(); } catch (e) { record(letter + '-ERR', name + ' (script stopped)', 'ERROR', 'scenario runs', e.message.split('\n')[0]); await shot(letter + '-error'); }
}
/** Check every manager on the Send screen: the count line adds up, equals the stuck tag, lists the right rows. */
async function checkSendScreens(label) {
  await page.click('#fixCreate'); await settle(); await sleep(200);   // "Next: send the emails"
  const chips = await page.eval('__qa.chips()');
  const out = []; const bad = [];
  for (let j = 0; j < chips.length; j++) {
    await page.click(`#fixBody .send-chip[data-j="${j}"]`); await settle(); await sleep(80);
    const r = await page.eval('__qa.recon()');
    if (!r) { bad.push(`${chips[j]}: no "From the file to this email" box`); continue; }
    const m = /(\d+) rows? in the file(.*?)= (\d+) stuck/.exec(r.line);
    if (!m) { bad.push(`${chips[j]}: count line unreadable "${r.line}"`); continue; }
    let total = +m[1];
    (m[2].match(/[−+] \d+/g) || []).forEach((t) => { total += (t[0] === '+' ? 1 : -1) * +t.slice(2); });
    const stuckTag = /(\d+) stuck/.exec(r.head || '');
    const listed = /Show the (\d+) rows?/.exec(r.line);
    if (total !== +m[3]) bad.push(`${chips[j]}: line does not add up (${r.line})`);
    if (stuckTag && +stuckTag[1] !== +m[3]) bad.push(`${chips[j]}: line says ${m[3]} stuck, heading says ${stuckTag[1]}`);
    if (listed && +listed[1] !== r.rows.length) bad.push(`${chips[j]}: says ${listed[1]} rows, table has ${r.rows.length}`);
    out.push({ manager: chips[j], line: r.line, head: r.head, rows: r.rows, foot: r.foot });
  }
  fs.writeFileSync(path.join(__dirname, `send-recon-${label}.json`), JSON.stringify(out, null, 1));
  return { chips, out, bad };
}

(async () => {
  const L0 = await launch(PROFILE, 9361);
  browser = L0.browser;
  await instrumentBrowser(browser, DL, tabs);
  try {
    page = await openPage(L0.port, URL);
    await page.send('Emulation.setFocusEmulationEnabled', { enabled: true });
    await page.send('Emulation.setDeviceMetricsOverride', { width: 1400, height: 1000, deviceScaleFactor: 1, mobile: false });
    await page.waitFor('document.readyState === "complete"', 10000);
    console.log('Chrome ' + L0.version + '  page ' + URL);

    // =================================================================== P: attention.csv, answer, back, change, clear
    await scenario('P', 'tests/fixtures/attention.csv: answer every row in step 8, go back, change and clear answers', async () => {
      await fresh();
      await upload(path.join(ROOT, 'tests/fixtures/attention.csv'));
      const baseline = await page.eval('__qa.snap()');
      const seen = await goTo('Needs your attention');
      const rows0 = await page.eval('__qa.attRows()');
      await shot('P-01-step8-first-visit');
      record('P-01', 'Step 8 lists the candidates the steps before it do not cover, each with what is wrong and a fix or next step', 'INFO', 'see list',
        `screens ${seen.join(' → ')} | ${rows0.map((r) => `${r.name} [${r.kind}] ${r.why.slice(0, 90)}${r.didYouMean ? ' / ' + r.didYouMean : ''}${r.picks.length ? ' picks ' + r.picks.join(' | ') : ''}`).join(' || ')}`);
      // Answer everything that has a control.
      const did = await page.eval(`(() => { const out = [];
        for (const tr of document.querySelectorAll('#fixBody tr[data-key]')) {
          const name = tr.querySelector('td b').textContent;
          const pick = tr.querySelector('.att-pick'); const inp = tr.querySelector('input.fix-in'); const ok = tr.querySelector('.fix-ok');
          const dym = tr.querySelector('.att-pick-status'); const sel = tr.querySelector('.att-status'); const edit = tr.querySelector('.att-edit-btn');
          if (dym) { dym.click(); out.push(name + ': Did you mean → ' + sel.value); }
          else if (sel) { __qa.setIn(sel, '__new'); __qa.setIn(tr.querySelector('.att-days'), '5'); __qa.setIn(tr.querySelector('.att-action'), 'Chase the hold'); out.push(name + ': new status 5 days'); }
          else if (edit) { edit.click(); out.push(name + ': Edit this row (guess kept) ' + [...tr.querySelectorAll('.att-f')].map(i => i.value).join('|')); }
          else if (ok) { ok.click(); out.push(name + ': Date is correct'); }
          else if (pick) { pick.click(); out.push(name + ': picked ' + inp.value); }
          else if (inp) { __qa.setIn(inp, '2026-11-15'); out.push(name + ': typed 2026-11-15'); }
        } return out; })()`, true);
      await save();
      const sum1 = { title: (await wiz()).title, steps: await page.eval('__qa.steps()'), stats: await page.eval('__qa.stats()'), body: await page.eval(`__qa.text('#fixBody')`) };
      const set1 = await page.eval('__qa.settings()');
      const snap1 = await page.eval('__qa.snap()');
      await shot('P-02-summary-after-answers');
      record('P-02', 'Saving step 8 applies every answer: the summary lists them; Settings remember the spelling and the new status', set1.statusAliases && Object.keys(set1.statusAliases).length && set1.extraStatuses && set1.extraStatuses.length ? 'PASS' : 'FAIL',
        'alias and new status in Settings; review count lower', `did: ${did.join('; ')} | title "${sum1.title}" | stats ${J(sum1.stats)} | chips ${J(sum1.steps)} | aliases ${J(set1.statusAliases)} extra ${J(set1.extraStatuses)} | page review ${snap1.nav}`);
      // Back: are the answers shown?
      await back();
      const rows1 = await page.eval('__qa.attRows()');
      await shot('P-03-step8-back');
      const allFixed = rows1.filter((r) => did.some((d) => d.startsWith(r.name + ':'))).every((r) => r.fixed);
      record('P-03', 'Back to step 8: every answered row is marked "fixed ✓" and its control holds the answer', allFixed ? 'PASS' : 'FAIL', 'all answered rows fixed ✓ with their values',
        rows1.map((r) => `${r.name} fixed=${r.fixed} [${r.kind}] date=${r.date || ''} ok=${r.ok} sel=${r.sel || ''} editing=${r.editing} why="${r.why.slice(0, 60)}"`).join(' || '));
      // Clear every answer: dates blank, untick, "leave for now", cancel edit.
      const cleared = await page.eval(`(() => { const out = [];
        for (const tr of document.querySelectorAll('#fixBody tr[data-key]')) {
          const name = tr.querySelector('td b').textContent;
          const inp = tr.querySelector('input.fix-in'); const ok = tr.querySelector('.fix-ok'); const sel = tr.querySelector('.att-status'); const edit = tr.querySelector('.att-edit-btn');
          if (sel && sel.value) { __qa.setIn(sel, ''); out.push(name + ': leave for now'); }
          if (edit && tr.getAttribute('data-editing')) { edit.click(); out.push(name + ': Cancel edit (' + edit.textContent + ', editing=' + tr.getAttribute('data-editing') + ')'); }
          if (ok && ok.checked) { ok.click(); out.push(name + ': untick Date is correct'); }
          if (inp && inp.value) { __qa.setIn(inp, ''); out.push(name + ': date cleared'); }
        } return out; })()`, true);
      await save();
      const set2 = await page.eval('__qa.settings()');
      const snap2 = await page.eval('__qa.snap()');
      const diffs = Object.keys(baseline).filter((k) => baseline[k] !== snap2[k]);
      record('P-04', 'Clearing every answer in step 8 undoes it: the page is back to exactly what the file alone gives, and Settings forget the spelling and the new status',
        diffs.length === 0 && !Object.keys(set2.statusAliases || {}).length && !(set2.extraStatuses || []).length ? 'PASS' : 'FAIL',
        'page identical to the first upload; no alias or new status left in Settings',
        `cleared: ${cleared.join('; ')} | differs from first upload in: ${diffs.join(', ') || 'nothing'} ${diffs.map((k) => `\n         ${k}: ${firstDiff(baseline[k], snap2[k])}`).join('')} | aliases ${J(set2.statusAliases)} extra ${J(set2.extraStatuses)}`);
      // Back again: does step 8 still list the cleared rows?
      await back();
      const rows2 = await page.eval('__qa.attRows()');
      record('P-05', 'Back once more: the cleared rows are listed again as not fixed', rows2.length === rows0.length && rows2.every((r) => !r.fixed) ? 'PASS' : 'FAIL', `${rows0.length} rows, none fixed`,
        rows2.map((r) => `${r.name} fixed=${r.fixed}`).join(', '));
    });

    // =================================================================== Q: owner-like messy file: details, Bea Lake, remove, keep, back, partial undo
    await scenario('Q', 'Owner-like messy file: missing/broken details in step 8, Bea Lake ×2, remove, keep, back and undo', async () => {
      await fresh();
      const f = path.join(FILES, 'owner-like-messy.csv');
      await upload(f);
      const baseline = await page.eval('__qa.snap()');
      const seen = await goTo('Needs your attention');
      const rows0 = await page.eval('__qa.attRows()');
      await shot('Q-01-step8');
      record('Q-01', 'Step 8 on the owner-like file', 'INFO', 'nameless row, Cole Lake, Max Bell, both Bea Lake rows listed with boxes',
        `screens ${seen.join(' → ')} | ${rows0.map((r) => `${r.name} [${r.kind}] ${r.details.join(',')} ${r.sub}`).join(' || ')}`);
      // Score 150 for Max Bell is refused.
      await page.eval(`(() => { const tr = __qa.row('Max Bell'); __qa.setIn(tr.querySelector('.att-d[data-f="score"]'), '150'); return true; })()`);
      await save();
      const w150 = await wiz(); const maxErr = await page.eval(`(__qa.row('Max Bell')||{querySelector:()=>null}).querySelector('.row-err') ? __qa.row('Max Bell').querySelector('.row-err').textContent : '(row gone)'`);
      record('Q-02', 'A typed score of 150 is refused and nothing is saved', w150.title === 'Needs your attention' && /0 to 100/.test(maxErr) ? 'PASS' : 'FAIL', 'stays on step 8 with "Enter a score from 0 to 100"', `title "${w150.title}" error "${w150.error}" row "${maxErr}"`);
      // Now the real answers.
      const did = await page.eval(`(() => { const out = [];
        const b0 = __qa.row('Bea Lake', 0), b1 = __qa.row('Bea Lake', 1);
        if (b0) { __qa.setIn(b0.querySelector('.att-d[data-f="email"]'), 'bea@x.com'); out.push('Bea #1 email'); }
        if (b1) { __qa.setIn(b1.querySelector('.att-d[data-f="email"]'), 'bea@x.com'); out.push('Bea #2 email'); }
        const cole = __qa.row('Cole Lake'); if (cole) { cole.querySelector('.att-keep').click(); out.push('Cole keep'); }
        const max = __qa.row('Max Bell'); if (max) { __qa.setIn(max.querySelector('.att-d[data-f="score"]'), '85'); out.push('Max 85'); }
        const nn = __qa.row('(no name)'); if (nn && nn.querySelector('.att-remove')) { nn.querySelector('.att-remove').click(); out.push('nameless removed'); }
        return out; })()`, true);
      await save();
      const sum = { stats: await page.eval('__qa.stats()'), body: await page.eval(`__qa.text('#fixBody')`) };
      const snap1 = await page.eval('__qa.snap()');
      await shot('Q-03-summary');
      // The email cards are hidden until the lists are created, so check the summary instead (corrected after my first run).
      const beaOne = /Line 2 \(Assessment Completed\) combined into line 3 \(Offer Sent\)/.test(sum.body) && !/Bea Lake/.test(snap1.review) && /Kept as is \(line 5\)/.test(sum.body) && /Score → 85/.test(sum.body);
      record('Q-03', 'After saving: Bea Lake is one candidate (Offer Sent, 26 Nov) in Dana Wu\'s email; the nameless row is removed; Cole kept; Max 85', beaOne ? 'PASS' : 'FAIL', 'as described',
        `did ${did.join(', ')} | stats ${J(sum.stats)} | nav ${snap1.nav} | summary mentions: ${(sum.body.match(/(Bea Lake[^|]{0,80})/g) || []).slice(0, 3).join(' / ')}`);
      // Back: what does step 8 show now?
      await back();
      const rows1 = await page.eval('__qa.attRows()');
      await shot('Q-04-step8-back');
      const bea = rows1.filter((r) => r.name === 'Bea Lake');
      const nameless = rows1.filter((r) => r.name === '(no name)');
      record('Q-04', 'Back to step 8: both Bea Lake rows (two lines of the file, two typed emails) are shown with their answers', bea.length === 2 ? 'PASS' : 'FAIL', '2 Bea Lake rows, each with bea@x.com',
        `${bea.length} Bea Lake row(s): ${bea.map((r) => `${r.sub} fixed=${r.fixed} ${r.details.join(',')}`).join(' | ')}`);
      record('Q-05', 'Back to step 8: the removed nameless row is still shown, so "Remove this row" can be unticked', nameless.length === 1 && nameless[0].remove ? 'PASS' : 'FAIL', 'row shown with "Remove this row" ticked',
        `${nameless.length} nameless row(s) shown; all rows: ${rows1.map((r) => r.name + (r.fixed ? ' ✓' : '')).join(', ')}`);
      // Clear the Bea Lake email that is shown, and untick Keep for Cole, clear Max.
      await page.eval(`(() => { for (const tr of document.querySelectorAll('#fixBody tr[data-key]')) {
          for (const i of tr.querySelectorAll('.att-d')) if (i.value) __qa.setIn(i, '');
          const k = tr.querySelector('.att-keep'); if (k && k.checked) k.click();
          const rm = tr.querySelector('.att-remove'); if (rm && rm.checked) rm.click(); }
        return true; })()`, true);
      await save();
      const snap2 = await page.eval('__qa.snap()');
      const diffs = Object.keys(baseline).filter((k) => baseline[k] !== snap2[k]);
      const sumBody = await page.eval(`__qa.text('#fixBody')`);
      record('Q-06', 'Clearing every answer shown in step 8 undoes them all (both Bea Lake emails, Keep, score, removal)', diffs.length === 0 ? 'PASS' : 'FAIL', 'page identical to the first upload',
        `differs in: ${diffs.join(', ') || 'nothing'} | summary still lists: ${(sumBody.match(/(Email → [^)]*\))|(Kept as is \(line \d+\))|(Score → [^)]*\))/g) || []).join('; ') || '-'} | nav before ${baseline.nav} after ${snap2.nav}` +
        diffs.map((k) => `\n         ${k}: ${firstDiff(baseline[k], snap2[k])}`).join(''));
    });

    // =================================================================== R: answers from earlier steps survive a typed email (AT-01/02 in the page)
    await scenario('R', 'A candidate with no email, no date and no manager: date in step 4, manager in step 6, email in step 8', async () => {
      await fresh();
      const f = file('chain-no-email.csv', ['Bea Lake,,Electrician,,Interview Scheduled,,', 'Al Bo,al@x.com,Plumber,Dana Wu,Offer Sent,2026-11-02,']);
      await upload(f);
      let seen = await goTo('Missing status dates');
      await page.eval(`(() => { const i = document.querySelector('#fixBody input.fix-in'); __qa.setIn(i, '2026-11-20'); return true; })()`);
      await save();
      seen = seen.concat(await goTo('No managers assigned'));
      const opt = await page.eval(`(() => { const s = document.querySelector('#fixBody tr[data-key] select.fix-in'); const o = [...s.options].find(o => o.value === 'Dana Wu' || o.textContent === 'Dana Wu'); if (!o) return [...s.options].map(o => o.value).join('|'); __qa.setIn(s, o.value); return 'ok'; })()`);
      await save();
      seen = seen.concat(await goTo('Needs your attention'));
      const rowsA = await page.eval('__qa.attRows()');
      await page.eval(`(() => { const tr = __qa.row('Bea Lake'); __qa.setIn(tr.querySelector('.att-d[data-f="email"]'), 'bea@x.com'); return true; })()`);
      await save();
      const w = await wiz(); const steps = await page.eval('__qa.steps()'); const stats = await page.eval('__qa.stats()');
      const snap = await page.eval('__qa.snap()');
      await shot('R-01-after-typed-email');
      const lostDate = /Missing status dates \(1/.test(steps.join()) || /no status date/i.test(snap.review);
      const lostMgr = /No managers assigned \(1/.test(steps.join()) || /Bea Lake/.test(snap.unassigned);
      record('R-01', 'After typing Bea\'s email in step 8, the date typed in step 4 and the manager picked in step 6 still apply', !lostDate && !lostMgr ? 'PASS' : 'FAIL',
        'Bea Lake dated 20 Nov, under Dana Wu, judged (stuck)',
        `screens ${seen.join(' → ')} | step 6 pick ${opt} | step 8 row ${rowsA.map((r) => r.name + ' [' + r.kind + ']').join(', ')} | now "${w.title}" chips ${J(steps)} stats ${J(stats)} | date lost=${lostDate} manager lost=${lostMgr} | page: unassigned "${snap.unassigned.slice(0, 160)}" review "${snap.review.slice(0, 200)}"`);
    });

    // =================================================================== S: date rule in the page: no clue at all, tie, 2-vs-1
    await scenario('S', 'Either-way dates with no majority: step 8 picks and "Use the file\'s usual reading for all"', async () => {
      for (const [label, rows] of [
        ['all-days-1-12', ['A A,a@x.com,Plumber,Mike Torres,Offer Sent,11/02/2026,', 'B B,b@x.com,Plumber,Mike Torres,Interview Requested,11/09/2026,', 'C C,c@x.com,Plumber,Dana Wu,Offer Sent,12/01/2026,', 'D D,d@x.com,Plumber,Dana Wu,Interview Scheduled,11/05/2026,', 'E E,e@x.com,Plumber,Dana Wu,Offer Sent,2026-11-20,']],
        ['two-dayfirst-one-monthfirst', ['A A,a@x.com,Plumber,Mike Torres,Offer Sent,25/11/2026,', 'B B,b@x.com,Plumber,Mike Torres,Offer Sent,26/11/2026,', 'C C,c@x.com,Plumber,Dana Wu,Offer Sent,11/27/2026,', 'D D,d@x.com,Plumber,Dana Wu,Interview Scheduled,05/11/2026,', 'E E,e@x.com,Plumber,Dana Wu,Interview Scheduled,03/11/2026,']]]) {
        await fresh();
        await upload(file(label + '.csv', rows));
        const note = await page.eval(`__qa.text('#fileNotes') || __qa.text('.file-notes') || ''`);
        await goTo('Needs your attention');
        const rows0 = await page.eval('__qa.attRows()');
        const btn = await page.eval(`(document.getElementById('fixPickAll')||{}).textContent || ''`);
        await page.click('#fixPickAll'); await settle();
        const filled = await page.eval('__qa.attRows()');
        const toast = await page.eval('__qa.toast()');
        await shot('S-' + label);
        record('S-' + label, `${label}: what step 8 offers, and what "Use the file's usual reading for all" fills in`, 'INFO', 'see actual',
          `note "${note.slice(0, 260)}" | rows: ${rows0.map((r) => `${r.name}: ${r.why.slice(0, 80)} picks ${r.picks.join(' / ')}`).join(' || ')} | button "${btn}" → ${filled.map((r) => r.name + '=' + r.date).join(', ')} | toast "${toast}"`);
        // Pick the after-report-date reading where one is offered, and save.
        const fut = await page.eval(`(() => { for (const tr of document.querySelectorAll('#fixBody tr[data-key]')) { for (const b of tr.querySelectorAll('.att-pick')) { if (b.getAttribute('data-v') > '2026-12-01') { b.click(); return tr.querySelector('td b').textContent + ' ' + b.textContent; } } } return ''; })()`, true);
        if (fut) {
          await save();
          const w = await wiz(); const errs = await page.eval(`[...document.querySelectorAll('#fixBody .row-err')].map(e => e.textContent).filter(Boolean)`);
          record('S-' + label + '-future', `${label}: a reading after the report date is offered as a one-click pick; clicking it then saving`, 'INFO', 'only possible dates offered', `picked ${fut} → "${w.title}" error "${w.error}" ${J(errs)}`);
        }
      }
    });

    // =================================================================== T: unknown status remembered across files; N6 row offered as a "status"
    await scenario('T', 'Unknown status: Did you mean / keep as new; remembered for the next file; removable in Settings. N6 row in step 8', async () => {
      await fresh();
      const f1 = file('unknown-status.csv', ['Zoe Hill,z@x.com,Plumber,Mike Torres,Assessment completedd,2026-11-20,80', 'Fay Lim,f@x.com,Plumber,Mike Torres,On Hold,2026-11-20,', 'Ann Lo,ann@x.com,Plumber,Offer Sent,2026-11-10,70']);
      await upload(f1);
      await goTo('Needs your attention');
      const rows0 = await page.eval('__qa.attRows()');
      record('T-01', 'N6 row (manager value missing in the middle, "2026-11-10" read as its status) — what step 8 offers for it', rows0.some((r) => r.name === 'Ann Lo' && r.kind === 'status') ? 'FAIL' : 'PASS',
        'offered "Edit this row" (it is damaged), not "keep as a new status"', rows0.map((r) => `${r.name} [${r.kind}] ${r.why.slice(0, 120)} ${r.didYouMean}`).join(' || '));
      await shot('T-01-step8');
      await page.eval(`(() => { const z = __qa.row('Zoe Hill'); z.querySelector('.att-pick-status').click();
        const fy = __qa.row('Fay Lim'); __qa.setIn(fy.querySelector('.att-status'), '__new'); __qa.setIn(fy.querySelector('.att-days'), '5'); __qa.setIn(fy.querySelector('.att-action'), 'Chase');
        return true; })()`, true);
      await save();
      const s1 = await page.eval('__qa.settings()');
      // Next file with the same spellings: no step 8 for them.
      await reloadKeepSettings();
      await upload(f1);
      await openFix();
      const seen = await goTo('Needs your attention');
      const rows1 = await page.eval('__qa.attRows()');
      record('T-02', 'Uploading again: the remembered spelling and the new status apply straight away', !rows1.some((r) => r.name === 'Zoe Hill' || r.name === 'Fay Lim') ? 'PASS' : 'FAIL', 'Zoe and Fay not in step 8',
        `settings after save ${J({ a: s1.statusAliases, e: s1.extraStatuses })} | screens ${seen.join(' → ')} | step 8 now: ${rows1.map((r) => r.name).join(', ') || '(none)'}`);
      // Settings: remove both.
      await page.eval(`(() => { const d = document.getElementById('fixDialog'); if (d.open) d.close(); return true; })()`);
      const removed = await page.eval(`(() => { const out = []; for (const b of document.querySelectorAll('.aliasDel, button[data-del], .extraDel, .statusDel')) { out.push(b.className); } return out.join(','); })()`);
      record('T-03', 'Settings lists the remembered spelling and the added status with remove buttons', /alias/i.test(removed) ? 'PASS' : 'INFO', 'remove buttons present', `buttons found: ${removed || '(none — Settings panel may need opening)'}`);
    });

    // =================================================================== U: Send screens: "From the file to this email" adds up for every manager
    await scenario('U', 'Send screen "From the file to this email": every manager, several files and answer sets', async () => {
      const cases = [['sample-skip', path.join(ROOT, 'data/sample.csv'), null], ['messy', path.join(ROOT, 'tests/fixtures/messy.csv'), null],
        ['attention', path.join(ROOT, 'tests/fixtures/attention.csv'), null], ['qa-mix', path.join(ROOT, 'tests/fixtures/qa-mix.csv'), null],
        ['owner-like', path.join(FILES, 'owner-like-messy.csv'), 'answers'], ['sample-owner-sequence', path.join(ROOT, 'data/sample.csv'), 'owner']];
      for (const [label, f, mode] of cases) {
        await fresh('2026-12-12');
        await upload(f);
        await openFix();
        if (mode === 'owner') {
          // Step 1 pick line 6 for Rosa; step 2 delete all suggested; step 6 put Electrician on Mike Torres for all.
          const w0 = await wiz();
          if (w0.title === 'Clashing details') { await page.eval(`(() => { const r = [...document.querySelectorAll('#fixBody input[type=radio]')].find(i => i.value === '6'); if (r) r.click(); return true; })()`, true); await save(); }
          if ((await wiz()).title.startsWith('Multiple')) { await page.click('#fixDeleteSuggested'); await settle(); await save(); }
          await goTo('No managers assigned');
          await page.eval(`(() => { const g = document.querySelector('#fixBody .grp-sel'); if (g) { const o = [...g.options].find(o => /Mike Torres/.test(o.textContent)); if (o) __qa.setIn(g, o.value); } return true; })()`);
          await save();
        }
        if (mode === 'answers') {
          await goTo('Needs your attention');
          await page.eval(`(() => { const b0 = __qa.row('Bea Lake', 0), b1 = __qa.row('Bea Lake', 1);
            if (b0) __qa.setIn(b0.querySelector('.att-d[data-f="email"]'), 'bea@x.com'); if (b1) __qa.setIn(b1.querySelector('.att-d[data-f="email"]'), 'bea@x.com');
            const nn = __qa.row('(no name)'); if (nn && nn.querySelector('.att-remove')) nn.querySelector('.att-remove').click();
            const g = __qa.row('Gus Tan'); if (g && g.querySelector('.att-edit-btn')) g.querySelector('.att-edit-btn').click(); return true; })()`, true);
          await save();
        }
        // to the summary
        for (let i = 0; i < 12; i++) { const w = await wiz(); if (!w.save) break; await save(); }
        const t0 = Date.now();
        const res = await checkSendScreens(label);
        const ms = Date.now() - t0;
        await shot('U-' + label);
        record('U-' + label, `${label}: every manager's "From the file to this email" adds up, equals the stuck count in the heading, and lists as many rows as it says`,
          res.bad.length ? 'FAIL' : 'PASS', '0 problems', `${res.chips.length} managers (${ms} ms): ${res.bad.length ? res.bad.join(' || ') : res.out.map((o) => o.line.replace(/ Show the.*/, '')).join(' || ')}`);
        await page.eval(`(() => { const d = document.getElementById('fixDialog'); if (d.open) d.close(); return true; })()`);
      }
    });

    // =================================================================== V: large file: step 8, summary and per-manager breakdown timings
    await scenario('V', '12,000 rows: summary (with the per-manager table) and the Send screen breakdown', async () => {
      await fresh('2026-12-12');
      await upload(path.join(ROOT, 'data/large-12000.csv'));
      await openFix();
      const t = [];
      for (let i = 0; i < 12; i++) { const w = await wiz(); if (!w.save) break; const t0 = Date.now(); await save(); t.push(`${w.title} ${Date.now() - t0} ms`); }
      const t1 = Date.now(); const res = await checkSendScreens('large'); const ms = Date.now() - t1;
      record('V-01', '12,000 rows: Save on each screen; then every manager\'s Send screen breakdown adds up', res.bad.length ? 'FAIL' : 'PASS', '0 problems; screens under 1 s',
        `${t.join('; ')} | send screens ${res.chips.length} managers in ${ms} ms: ${res.bad.join(' || ') || res.out.map((o) => o.line.replace(/ Show the.*/, '')).join(' || ')}`);
    });

    // =================================================================== W: follow-ups on Q-03 and R-01
    await scenario('W', 'Follow-ups: where "Bea Lake" appears after Q\'s answers; R-01 with "remember for future" unticked', async () => {
      await fresh();
      await upload(path.join(FILES, 'owner-like-messy.csv'));
      await goTo('Needs your attention');
      await page.eval(`(() => { const b0 = __qa.row('Bea Lake', 0), b1 = __qa.row('Bea Lake', 1);
        __qa.setIn(b0.querySelector('.att-d[data-f="email"]'), 'bea@x.com'); __qa.setIn(b1.querySelector('.att-d[data-f="email"]'), 'bea@x.com'); return true; })()`);
      await save();
      const ctx = await page.eval(`(() => { const t = document.getElementById('reviewWrap').textContent.replace(/\\s+/g, ' '); const i = t.indexOf('Bea Lake'); return i < 0 ? '(not in reviewWrap)' : t.slice(Math.max(0, i - 160), i + 120); })()`);
      record('W-01', 'Where "Bea Lake" appears in the "Needs your attention" section after her emails were typed (explains Q-03)', 'INFO', 'context', ctx);
      // R-01 again, with "remember for future Electrician candidates" unticked (a one-off pick).
      await fresh();
      await upload(path.join(FILES, 'chain-no-email.csv'));
      await goTo('Missing status dates');
      await page.eval(`(() => { __qa.setIn(document.querySelector('#fixBody input.fix-in'), '2026-11-20'); return true; })()`);
      await save();
      await goTo('No managers assigned');
      const rememberDefault = await page.eval(`(() => { const r = document.querySelector('#fixBody .grp-remember'); return r ? r.checked : null; })()`);
      await page.eval(`(() => { const r = document.querySelector('#fixBody .grp-remember'); if (r && r.checked) r.click(); const s = document.querySelector('#fixBody tr[data-key] select.fix-in'); const o = [...s.options].find(o => o.value === 'Dana Wu'); __qa.setIn(s, o.value); return true; })()`, true);
      await save();
      const before = await page.eval('__qa.snap()');
      await goTo('Needs your attention');
      await page.eval(`(() => { __qa.setIn(__qa.row('Bea Lake').querySelector('.att-d[data-f="email"]'), 'bea@x.com'); return true; })()`);
      await save();
      const steps = await page.eval('__qa.steps()');
      const after = await page.eval('__qa.snap()');
      const sumBody = await page.eval(`__qa.text('#fixBody')`);
      await shot('W-02-one-off-manager-lost');
      record('W-02', 'Step 6 one-off pick (remember unticked) + step 4 date, then email typed in step 8: both still apply', /Missing status dates \(1|No managers assigned \(1/.test(steps.join()) ? 'FAIL' : 'PASS',
        'chips 4 and 6 ✓; Bea under Dana Wu, dated', `"remember" ticked by default: ${rememberDefault} | chips ${J(steps)} | nav before typing ${before.nav} after ${after.nav} | summary: ${sumBody.slice(0, 600)}`);
    });

    // =================================================================== X: typed name; row edit that changes name/email into another candidate; cancel
    await scenario('X', 'Typed name for a nameless row; "Edit this row" that turns Gus Tan into a copy of Jon Bell; back; cancel', async () => {
      await fresh();
      await upload(path.join(FILES, 'owner-like-messy.csv'));
      await goTo('Needs your attention');
      await page.eval(`(() => { __qa.setIn(__qa.row('(no name)').querySelector('.att-d[data-f="name"]'), 'Tess Ting'); return true; })()`);
      await save();
      const e1 = await page.eval('__qa.snap()'); const sum1 = await page.eval(`__qa.text('#fixBody')`);
      await back();
      const r1 = await page.eval('__qa.attRows()');
      const tess = r1.find((r) => r.name === 'Tess Ting');
      record('X-01', 'Typed name for the nameless row: used in the email; Back shows the row fixed ✓ with the typed name', /Name → Tess Ting/.test(sum1) && tess && tess.fixed && tess.details.join() === 'name=Tess Ting' ? 'PASS' : 'FAIL',
        'Tess Ting in Mike Torres\'s list; step 8 row fixed ✓ name=Tess Ting', `summary lists "Name → Tess Ting": ${/Name → Tess Ting/.test(sum1)} | nav ${e1.nav} | step 8: ${tess ? `${tess.name} fixed=${tess.fixed} ${tess.details.join()}` : 'not shown; rows ' + r1.map((r) => r.name).join(', ')}`);
      // attention.csv: edit Gus Tan into an exact copy of Jon Bell's row.
      await fresh();
      await upload(path.join(ROOT, 'tests/fixtures/attention.csv'));
      const base = await page.eval('__qa.snap()');
      await goTo('Needs your attention');
      await page.eval(`(() => { const tr = __qa.row('Gus Tan'); tr.querySelector('.att-edit-btn').click();
        const v = { name: 'Jon Bell', email: 'jon.bell@example.com', job: 'Plumber', manager: 'Dana Wu', status: 'Offer Sent', date: '11/21/2026', score: '' };
        for (const i of tr.querySelectorAll('.att-f')) __qa.setIn(i, v[i.getAttribute('data-f')]); return true; })()`, true);
      await save();
      const s1 = await page.eval('__qa.snap()');
      const sum = await page.eval(`__qa.text('#fixBody')`);
      await back();
      const r2 = await page.eval('__qa.attRows()');
      const g = r2.filter((r) => /Gus Tan|Jon Bell/.test(r.name));
      record('X-02', 'A corrected row that becomes a copy of another candidate: merged; Back still shows the corrected row', g.length === 1 && g[0].editing ? 'PASS' : 'FAIL', 'one row (line 8), fixed ✓, editing with the corrected values',
        `nav ${base.nav} → ${s1.nav} | summary mentions Jon Bell: ${(sum.match(/Jon Bell[^|]{0,120}/g) || []).slice(0, 2).join(' / ')} | step 8: ${g.map((r) => `${r.name} ${r.sub} fixed=${r.fixed} editing=${r.editing}`).join(' | ') || 'not shown'}`);
      await page.eval(`(() => { const tr = [...document.querySelectorAll('#fixBody tr[data-key]')].find(t => t.getAttribute('data-editing')); if (tr) tr.querySelector('.att-edit-btn').click(); return !!tr; })()`, true);
      await save();
      const s2 = await page.eval('__qa.snap()');
      const diffs = ['stats', 'reconcile', 'nav', 'emails', 'review'].filter((k) => base[k] !== s2[k]);
      record('X-03', 'Cancel edit on that row, save: the page is back to the file\'s values', diffs.length ? 'FAIL' : 'PASS', 'identical to the first upload', diffs.length ? diffs.map((k) => `${k} ${firstDiff(base[k], s2[k])}`).join(' || ') : 'identical');
    });

    // =================================================================== F: verify the developer's §35 fixes
    await scenario('F', 'CHANGELOG §35 claims: retake survives a typed email; Bea Lake undo; removed row stays; fill-all both ways; merge case', async () => {
      // F-01: developer's own Chrome check. Retake in step 5, email typed in step 8.
      await fresh();
      await upload(file('f-retake.csv', ['Bea Lake,,Plumber,Dana Wu,Assessment Completed,2026-11-30,', 'Al Bo,al@x.com,Plumber,Dana Wu,Offer Sent,2026-11-02,']));
      await goTo('Missing scores');
      await page.eval(`(() => { const s = document.querySelector('#fixBody select.score-flag'); __qa.setIn(s, 'retake'); return true; })()`);
      await save();
      await goTo('Needs your attention');
      await page.eval(`(() => { __qa.setIn(__qa.row('Bea Lake').querySelector('.att-d[data-f="email"]'), 'bea@x.com'); return true; })()`);
      await save();
      let sumBody = await page.eval(`__qa.text('#fixBody')`);
      let steps = await page.eval('__qa.steps()');
      await page.click('#fixCreate'); await settle(); await sleep(150);   // Next: send the emails
      const preview = await page.eval(`(() => { const i = document.querySelector('.send-preview img'); return (i && i.alt) || __qa.text('.send-preview'); })()`);
      // Close the window and create the lists to read the email text on the page.
      await page.eval(`(() => { const d = document.getElementById('fixDialog'); if (d.open) d.close(); return true; })()`);
      const card = await page.eval(`__qa.text('#emails')`);
      await shot('F-01-retake-after-email');
      record('F-01', 'Retake set in step 5, then email typed in step 8: Bea is still "Arrange a retake"', /retake/i.test(sumBody) && /Arrange a retake|retake/i.test(card + preview) && !/Missing scores \(1/.test(steps.join()) ? 'PASS' : 'FAIL',
        'retake kept; email says "Arrange a retake"', `chips ${J(steps)} | summary mentions retake: ${/retake/i.test(sumBody)} | preview "${String(preview).slice(0, 160)}" | cards "${card.slice(0, 300)}"`);

      // F-02: Bea Lake ×2 same email → Back → one row covering both → clear → both cleared, two rows back.
      await fresh();
      await upload(path.join(FILES, 'owner-like-messy.csv'));
      const base = await page.eval('__qa.snap()');
      await goTo('Needs your attention');
      await page.eval(`(() => { const b0 = __qa.row('Bea Lake', 0), b1 = __qa.row('Bea Lake', 1);
        __qa.setIn(b0.querySelector('.att-d[data-f="email"]'), 'bea@x.com'); __qa.setIn(b1.querySelector('.att-d[data-f="email"]'), 'bea@x.com');
        __qa.row('(no name)').querySelector('.att-remove').click(); return true; })()`, true);
      await save();
      await back();
      const rowsB = await page.eval('__qa.attRows()');
      const bea = rowsB.filter((r) => r.name === 'Bea Lake'); const nn = rowsB.filter((r) => r.name === '(no name)');
      record('F-02', 'Back: Bea Lake shown once with bea@x.com (one answer for both lines); the removed nameless row still listed, ticked "Remove this row"',
        bea.length === 1 && /bea@x.com/.test(bea[0].details.join()) && nn.length === 1 && nn[0].remove ? 'PASS' : 'FAIL', 'as §35 describes',
        `Bea: ${bea.map((r) => `${r.sub} ${r.details.join()} fixed=${r.fixed}`).join(' | ')} | nameless: ${nn.map((r) => `${r.sub} remove=${r.remove} fixed=${r.fixed} why="${r.why.slice(0, 60)}"`).join(' | ') || 'not shown'}`);
      await shot('F-02-back');
      await page.eval(`(() => { for (const tr of document.querySelectorAll('#fixBody tr[data-key]')) { for (const i of tr.querySelectorAll('.att-d')) if (i.value) __qa.setIn(i, ''); const rm = tr.querySelector('.att-remove'); if (rm && rm.checked) rm.click(); } return true; })()`, true);
      await save();
      const s2 = await page.eval('__qa.snap()');
      const diffs = Object.keys(base).filter((k) => base[k] !== s2[k]);
      await back();
      const rowsC = await page.eval('__qa.attRows()');
      record('F-03', 'Clear that email and untick "Remove this row", save: page identical to the first upload; Back shows two Bea Lake rows and the nameless row again',
        diffs.length === 0 && rowsC.filter((r) => r.name === 'Bea Lake').length === 2 && rowsC.some((r) => r.name === '(no name)' && !r.remove) ? 'PASS' : 'FAIL', 'identical; 2 Bea rows; nameless row unticked',
        `differs in: ${diffs.join(', ') || 'nothing'}${diffs.map((k) => ' | ' + k + ' ' + firstDiff(base[k], s2[k])).join('')} | step 8 now: ${rowsC.map((r) => r.name + (r.fixed ? ' ✓' : '')).join(', ')}`);

      // F-04: fill-all buttons on my two-dayfirst-one-monthfirst file (held: 05/11 and 03/11).
      await fresh();
      await upload(path.join(FILES, 'two-dayfirst-one-monthfirst.csv'));
      await goTo('Needs your attention');
      const btns = await page.eval(`[...document.querySelectorAll('#fixBody .fixPickAll, .fixPickAll')].map(b => b.textContent + ' [' + b.title + ']').join(' / ') + ' :: ' + (__qa.text('.fix-pickall') || '')`);
      const fill = async (i) => { await page.eval(`(() => { for (const tr of document.querySelectorAll('#fixBody tr[data-key]')) { const x = tr.querySelector('input.fix-in'); if (x) __qa.setIn(x, ''); } return true; })()`);
        await page.eval(`document.querySelectorAll('.fixPickAll')[${i}].click()`, true); await settle();
        return { rows: (await page.eval('__qa.attRows()')).map((r) => r.name + '=' + r.date).join(', '), toast: await page.eval('__qa.toast()') }; };
      const mf = await fill(0); const df = await fill(1);
      await shot('F-04-fill-all');
      await save();
      const after = await page.eval('__qa.snap()');
      record('F-04', 'Fill all blank dates: month-first fills 11 May / 11 Mar; day-first fills 5 Nov / 3 Nov; saving uses them', /2026-05-11.*2026-03-11/.test(mf.rows) && /2026-11-05.*2026-11-03/.test(df.rows) ? 'PASS' : 'FAIL',
        'D D 05/11, E E 03/11 → month-first 11 May, 11 Mar; day-first 5 Nov, 3 Nov', `buttons ${btns} | month-first: ${mf.rows} "${mf.toast}" | day-first: ${df.rows} "${df.toast}" | after saving day-first: ${after.nav}`);

      // F-05: the merge case in the page (core MK-03): retake on the LATEST Bea row, then the same email on both rows.
      await fresh();
      await upload(file('f-merge-retake.csv', ['Bea Lake,,Plumber,Dana Wu,New candidate,2026-11-10,', 'Bea Lake,,Plumber,Dana Wu,Assessment Completed,2026-11-28,', 'Al Bo,al@x.com,Plumber,Dana Wu,Offer Sent,2026-11-02,']));
      await goTo('Missing scores');
      await page.eval(`(() => { const s = document.querySelector('#fixBody select.score-flag'); __qa.setIn(s, 'retake'); return true; })()`);
      await save();
      await goTo('Needs your attention');
      await page.eval(`(() => { __qa.setIn(__qa.row('Bea Lake', 0).querySelector('.att-d[data-f="email"]'), 'bea@x.com'); __qa.setIn(__qa.row('Bea Lake', 1).querySelector('.att-d[data-f="email"]'), 'bea@x.com'); return true; })()`);
      await save();
      steps = await page.eval('__qa.steps()');
      sumBody = await page.eval(`__qa.text('#fixBody')`);
      await shot('F-05-merge-retake');
      record('F-05', 'Two Bea Lake rows: "Retake needed" on the latest row in step 5, then the same email on both in step 8: retake kept', /Missing scores \(1/.test(steps.join()) ? 'FAIL' : 'PASS',
        'chip 5 ✓; Bea still "Arrange a retake"', `chips ${J(steps)} | summary: ${(sumBody.match(/What you changed.{0,500}/) || [''])[0]}`);
    });

    // =================================================================== G: core MK-06b in the page: a date typed for one row ends up on the other
    await scenario('G', 'Step 4 date for the undated Bea row, same email on both rows, then pick the Offer Sent row in step 1: which date reaches the email?', async () => {
      await fresh();
      await upload(file('g-merge-date.csv', ['Bea Lake,,Plumber,Dana Wu,Interview Requested,,', 'Bea Lake,,Plumber,Dana Wu,Offer Sent,2026-11-26,', 'Al Bo,al@x.com,Plumber,Dana Wu,Offer Sent,2026-11-02,']));
      await goTo('Missing status dates');
      const s4 = await page.eval(`[...document.querySelectorAll('#fixBody tr[data-key]')].map(t => t.textContent.replace(/\\s+/g, ' ').slice(0, 80)).join(' | ')`);
      await page.eval(`(() => { __qa.setIn(document.querySelector('#fixBody input.fix-in'), '2026-11-15'); return true; })()`);
      await save();
      await goTo('Needs your attention');
      await page.eval(`(() => { __qa.setIn(__qa.row('Bea Lake', 0).querySelector('.att-d[data-f="email"]'), 'bea@x.com'); __qa.setIn(__qa.row('Bea Lake', 1).querySelector('.att-d[data-f="email"]'), 'bea@x.com'); return true; })()`);
      await save();
      const steps1 = await page.eval('__qa.steps()');
      // Close the window; use the page's "Choose the right row" to open step 1.
      await page.eval(`(() => { const d = document.getElementById('fixDialog'); if (d.open) d.close(); return true; })()`);
      const clicked = await page.click('#multiTable .multi-pick'); await settle(); await sleep(100);
      const w = await wiz();
      const opts = await page.eval(`[...document.querySelectorAll('#fixBody .pick-opt')].map(l => l.textContent.replace(/\\s+/g, ' ').trim())`);
      await page.eval(`(() => { const r = [...document.querySelectorAll('#fixBody input[type=radio]')].find(i => i.value === '3'); if (r) r.click(); return !!r; })()`, true);
      await save();
      for (let i = 0; i < 12; i++) { const x = await wiz(); if (!x.save) break; await save(); }
      await page.click('#fixCreate'); await settle(); await sleep(150);
      await page.eval(`(() => { const d = document.getElementById('fixDialog'); if (d.open) d.close(); return true; })()`);
      const card = await page.eval(`__qa.text('#emails')`);
      const bea = (card.match(/Bea Lake.{0,200}/) || [''])[0];
      await shot('G-01-merge-date');
      record('G-01', 'After picking line 3 (Offer Sent, 26 Nov), Bea\'s email line uses 26 Nov (5 days, on track) — not the 15 Nov typed for the other row', /15 Nov|16 days/.test(bea) ? 'FAIL' : 'PASS',
        'Offer Sent since 26 Nov, on track (or listed with 26 Nov)', `step 4 listed: ${s4} | chips after step 8: ${J(steps1)} | "Choose the right row" clicked=${clicked} → "${w.title}" options ${J(opts)} | Bea in emails: "${bea}"`);
    });

    const errs = page.errors.concat(page.console);
    record('Z-01', 'No JavaScript errors during the run', errs.length ? 'FAIL' : 'PASS', 'none', errs.length ? errs.slice(0, 5).join(' | ') : 'none');
  } finally {
    const counts = {}; results.forEach((r) => { counts[r.status] = (counts[r.status] || 0) + 1; });
    const h = (f) => crypto.createHash('sha256').update(fs.readFileSync(path.join(ROOT, f))).digest('hex').slice(0, 12);
    console.log(`\nTOTAL ${results.length} ${JSON.stringify(counts)}  run ${new Date().toISOString()}  app.js ${h('src/app.js')} core.js ${h('src/core.js')} index.html ${h('index.html')}`);
    fs.writeFileSync(path.join(__dirname, 'r4-ui-results.json'), JSON.stringify(results, null, 2));
    try { page && page.close(); browser && browser.close(); } catch (e) { /* ignore */ }
    L0.proc.kill();
    await sleep(500);
    try { fs.rmSync(PROFILE, { recursive: true, force: true }); } catch (e) { /* ignore */ }
    process.exit(0);
  }
})();
