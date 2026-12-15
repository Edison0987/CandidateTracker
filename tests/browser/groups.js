// Browser checks for "Please check" in groups, decision 80 (not part of `npm test`: needs Chrome).
// Run:  node tests/browser/groups.js <scratch folder>
// Uses the CDP helper in qa/round3/browser/cdp3.js (headless Chrome, outside hosts blocked). Nothing is sent or saved.
const path = require('path'), fs = require('fs');
const ROOT = path.resolve(__dirname, '..', '..');
const { launch, openPage, sleep } = require(path.join(ROOT, 'qa/round3/browser/cdp3.js'));
const out = process.argv[2] || path.join(require('os').tmpdir(), 'groups'); fs.mkdirSync(out, { recursive: true });
setTimeout(() => { console.log('TIME LIMIT'); process.exit(2); }, 110000).unref();
const results = []; const check = (name, ok, info) => { results.push(!!ok); console.log((ok ? 'PASS ' : 'FAIL ') + name + (ok ? '' : '  ' + String(info || '').slice(0, 900))); };
const H = 'Candidate Name,Email,Job Title,Hiring Manager,Status,Status Date,Assessment Score\n';
(async () => {
  const { proc, port } = await launch(path.join(out, 'profile'), 9396);
  const page = await openPage(port, 'file:///' + ROOT.replace(/\\/g, '/') + '/index.html');
  const go = async (b, ms) => { await page.click(b); await sleep(ms || 500); };
  const js = async (code, ms) => { const v = await page.eval(code); await sleep(ms || 150); return v; };
  const title = () => page.eval(`fixTitle.textContent`);
  const groups = () => page.eval(`JSON.stringify([...document.querySelectorAll('.pc-group')].map(g => [g.dataset.group, g.querySelector('.pc-title').innerText.replace(/\\s+/g, ' ').trim(), [...g.querySelectorAll('tr[data-key]')].map(t => t.querySelector('b').textContent)]))`).then(JSON.parse);
  const fresh = async () => { await page.eval(`localStorage.clear(); localStorage.setItem('stuckCandidates.tourOff','1'); location.reload()`); await sleep(1100); };
  const up = async (f) => {
    if (!f.endsWith('.csv')) { const p = path.join(out, 'case.csv'); fs.writeFileSync(p, H + f); f = p; }
    await page.send('DOM.getDocument', { depth: -1 }); await page.upload('#file', f);
    await page.waitFor(`logDialog.open && logClose.textContent === 'Review Data' && /Finished/.test(logTitle.textContent)`, 30000); await sleep(300); await go('#logClose', 600);
    await js(`fixDate.value = '2026-12-16'; fixDate.dispatchEvent(new Event('change', { bubbles: true }))`, 500);
  };
  const fillAll = async () => { if (await page.eval(`!!document.querySelector('.choice[data-kind]')`)) { await js(`document.querySelectorAll('.choice input[value=fill]').forEach(i => i.click())`); await go('#fixSave', 700); } };
  try {
    // 1. The owner's 100 rows, everything filled in by the office.
    await fresh(); await up(ROOT + '/data/owner-tests/messy-100-records.csv'); await fillAll();
    let g = await groups(); const by = Object.fromEntries(g.map((x) => [x[0], x]));
    check('1: the group only the office can fix comes first, with a red label', g[0][0] === 'email' && /\(3\) 2 need you/.test(g[0][1]), g[0]);
    check('1: every candidate without a clear date is in one group', by.date && by.date[2].length === 11 && ['Finn Gray', 'Nora West', 'Liam Moss', 'Ezra Fox'].every((n) => by.date[2].includes(n)), by.date);
    check('1: very old dates, odd scores, names and statuses have their own groups', ['old', 'score', 'name', 'status'].every((k) => by[k] && by[k][2].length === 1), Object.keys(by));
    check('1: the long help is said once per group', await page.eval(`(fixBody.innerText.match(/Look up the address in Discovered/g) || []).length === 1`));
    check('1: the count is of candidates', /^18 candidates$/.test(await page.eval(`fixShown.textContent`)), await page.eval(`fixShown.textContent`));
    await page.screenshot(path.join(out, '1-top.png'));
    await js(`document.querySelector('[data-group=date] tr[data-key]:nth-child(6)').scrollIntoView({ block: 'center' })`, 300); await page.screenshot(path.join(out, '2-scrolled.png'));
    check('1: the title of the group stays in view while scrolling', await page.eval(`(() => { const w = document.querySelector('.fix-table-wrap').getBoundingClientRect(), t = document.querySelector('[data-group=date] .pc-title td').getBoundingClientRect(); return t.top >= w.top && t.bottom < w.top + 110; })()`));
    // Fill, for one group only.
    await js(`fixBulkDate.value = '2026-12-10'; document.querySelector('.fixBulkApply[data-group=date]').click()`);
    check('1: Fill fills every blank date of its group and no other', await page.eval(`[...document.querySelectorAll('[data-group=date] .fix-in')].every(i => i.value === '2026-12-10') && document.querySelector('[data-group=old] .fix-in').value === ''`));
    // Fold, with a mistake inside.
    await js(`document.querySelector('[data-group=date] .fix-in').value = '2027-01-01'; document.querySelector('[data-group=date] .pc-fold').click()`);
    check('1: a folded group shows only its title', await page.eval(`document.querySelector('[data-group=date] tr[data-key]').offsetHeight === 0 && document.querySelector('[data-group=date] .pc-title').offsetHeight > 0`));
    await page.screenshot(path.join(out, '3-folded.png'));
    await go('#fixSave', 500);
    check('1: a mistake opens its folded group and stops the save', await title() === 'Please check' && await page.eval(`!document.querySelector('[data-group=date]').classList.contains('folded')`) && /fixing/.test(await page.eval(`fixError.textContent`)));
    await js(`document.querySelector('[data-group=date] .fix-in').value = '2026-12-10'`);
    // Search.
    await js(`fixFilter.value = 'bea lake'; fixFilter.dispatchEvent(new Event('input'))`);
    check('1: a search leaves only the groups with a match', await page.eval(`[...document.querySelectorAll('.pc-group:not(.hidden)')].map(x => x.dataset.group).join()`) === 'email' && /^2 of 18/.test(await page.eval(`fixShown.textContent`)), await page.eval(`fixShown.textContent`));
    await js(`fixFilter.value = ''; fixFilter.dispatchEvent(new Event('input'))`);
    await go('#fixSave', 800);
    check('1: saved, and on to the next screen', await title() === 'Hiring managers', await title());
    await go('#fixBack', 700);
    g = await groups();
    check('1: back: the answered dates are marked fixed in their group', /11 fixed/.test((g.find((x) => x[0] === 'date') || [])[1]), JSON.stringify(g));
    await page.screenshot(path.join(out, '4-back.png'));

    // 2. One candidate with two problems, and one row missing both an email and a name.
    await fresh(); await up(['Two Gone,t@example.com,Tech,Dana Wu,,,', ',,Tech,Dana Wu,Offer Sent,2026-11-01,', 'Odd One,o@example.com,Tech,Dana Wu,On Hold,2026-11-01,', 'Al Bo,al@example.com,Tech,Dana Wu,Offer Sent,2026-11-02,'].join('\n')); await fillAll();
    g = await groups(); const names = Object.fromEntries(g.map((x) => [x[0], x[2]]));
    check('2: listed in each group it belongs to', names.date.join() === 'Two Gone' && names.status.join() === 'Two Gone' && names.email.join() === '(no name)' && names.name.join() === '(no name)', JSON.stringify(g));
    check('2: and each says where else', /Also under: No status date|Also under: No status/.test(await page.eval(`document.querySelector('[data-group=date]').innerText`)) && /Also under: No clear status date/.test(await page.eval(`document.querySelector('[data-group=status]').innerText`)));
    check('2: an unknown status comes first, as "Needs you"', g[0][0] === 'unknown' && /Needs you/.test(g[0][1]), JSON.stringify(g[0]));
    check('2: one box per row', await page.eval(`[...document.querySelectorAll('[data-group=email] tr[data-key], [data-group=name] tr[data-key]')].every(t => t.querySelectorAll('.att-d').length === 1)`));
    await js(`document.querySelector('[data-group=email] .att-keep').click()`);
    check('2: "Keep as is" is about the row: ticked in both groups', await page.eval(`document.querySelector('[data-group=name] .att-keep').checked && document.querySelector('[data-group=name] .att-d').disabled`));
    await js(`document.querySelector('[data-group=name] .att-keep').click()`);
    await js(`document.querySelector('[data-group=email] .att-d').value = 'sam@example.com'; document.querySelector('[data-group=name] .att-d').value = 'Sam Roe'; document.querySelector('[data-group=status] .fix-in').value = 'offer sent'; document.querySelector('[data-group=date] .fix-in').value = '2026-11-03'; document.querySelector('.att-status').value = 'offer sent'`);
    await go('#fixSave', 900); for (let i = 0; i < 4 && await page.eval(`!fixSave.classList.contains('hidden')`); i++) await go('#fixSave', 700);
    const sum = await page.eval(`fixBody.innerText`);
    check('2: every answer is used, from both groups of each candidate', /Sam Roe/.test(sum) && /Email → sam@example.com/.test(sum) && /Status → Offer Sent/.test(sum) && /Status date → 3 Nov 2026/.test(sum) && /4 stuck \+ 0 to check/.test(sum), sum);

    // 2b. Damaged rows and unknown statuses: the screen opens at its first group.
    await fresh(); await up(ROOT + '/tests/fixtures/messy.csv'); await fillAll();
    g = await groups();
    check('2b: damaged rows, then unknown statuses, then the email pair, come first', g.slice(0, 3).map((x) => x[0]).join() === 'row,unknown,email' && g.slice(0, 3).every((x) => /need/i.test(x[1])), JSON.stringify(g));
    check('2b: the screen opens at its top', await page.eval(`document.querySelector('.fix-table-wrap').scrollTop === 0 && document.activeElement.className === 'att-edit-btn'`));
    await page.screenshot(path.join(out, '4b-messy.png'));

    // 3. Only the kind the office chose: the missing name is left to the hiring manager.
    await fresh(); await up([',,Tech,Dana Wu,Offer Sent,2026-11-01,', 'Al Bo,al@example.com,Tech,Dana Wu,Offer Sent,2026-11-02,'].join('\n'));
    await js(`document.querySelector('[data-kind=email] input[value=fill]').click()`); await go('#fixSave', 700);
    g = await groups(); check('3: only the email group is shown', g.map((x) => x[0]).join() === 'email', JSON.stringify(g));
    await page.send('Emulation.setDeviceMetricsOverride', { width: 420, height: 800, deviceScaleFactor: 1, mobile: false }); await sleep(400); await page.screenshot(path.join(out, '5-narrow.png'));
    check('no page errors', !page.errors.length, JSON.stringify(page.errors));
  } catch (e) { console.error('FAILED', e.message, JSON.stringify(page.errors), await title()); results.push(false); await page.screenshot(path.join(out, 'err.png')); }
  proc.kill();
  console.log(results.filter(Boolean).length + ' of ' + results.length + ' passed');
  process.exit(results.every(Boolean) ? 0 : 1);
})();
