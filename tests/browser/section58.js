// Browser checks for QA2's review of changelog 58 (not part of `npm test`: needs Chrome).
// Run:  node tests/browser/section58.js <scratch folder>
// Uses the CDP helper in qa/round3/browser/cdp3.js (headless Chrome, outside hosts blocked). Nothing is sent; the
// "saved" email files are caught in the page and decoded, so nothing lands in Downloads either.
const path = require('path'), fs = require('fs');
const ROOT = path.resolve(__dirname, '..', '..');
const { launch, openPage, sleep } = require(path.join(ROOT, 'qa/round3/browser/cdp3.js'));
const out = process.argv[2] || path.join(require('os').tmpdir(), 'section58'); fs.mkdirSync(out, { recursive: true });
setTimeout(() => { console.log('TIME LIMIT'); process.exit(2); }, 170000).unref();
const results = []; const check = (name, ok, info) => { results.push(!!ok); console.log((ok ? 'PASS ' : 'FAIL ') + name + (ok ? '' : '  ' + String(info || '').slice(0, 600))); };
const H = 'Candidate Name,Email,Job Title,Hiring Manager,Status,Status Date,Assessment Score\n';
const alex = 'Alex Lee,alex@example.com,Tech,Dana Wu,Offer Sent,2026-11-01,', bad = alex.replace('alex@example.com', 'not-an-email'), none = alex.replace('alex@example.com', '');
(async () => {
  const { proc, port } = await launch(path.join(out, 'profile'), 9392);
  const page = await openPage(port, 'file:///' + ROOT.replace(/\\/g, '/') + '/index.html');
  const go = async (b, ms) => { await page.click(b); await sleep(ms || 500); };
  const text = () => page.eval(`document.getElementById('fixBody').innerText`);
  const title = () => page.eval(`fixTitle.textContent`);
  const reload = async () => {
    await page.eval(`location.reload()`); await sleep(1100);
    await page.eval(`(() => { window.blobs = []; const real = URL.createObjectURL; URL.createObjectURL = (b) => { if (b.type === 'message/rfc822') window.blobs.push(b); return real.call(URL, b); }; HTMLAnchorElement.prototype.click = function () {}; reportDate.value = '2026-12-01'; reportDate.dispatchEvent(new Event('change', { bubbles: true })); })()`); await sleep(200);
  };
  const fresh = async () => { await page.eval(`localStorage.clear(); localStorage.setItem('stuckCandidates.tourOff','1'); localStorage.setItem('stuckCandidates.pdfFolder', JSON.stringify({use:'downloads'})); localStorage.setItem('stuckCandidates.sendWith','save')`); await reload(); };
  const up = async (f) => {
    if (!f.endsWith('.csv')) { const p = path.join(out, 'case.csv'); fs.writeFileSync(p, H + f); f = p; }
    await page.send('DOM.getDocument', { depth: -1 }); await page.upload('#file', f);
    await page.waitFor(`logDialog.open && logClose.textContent === 'Review Data' && /Finished/.test(logTitle.textContent)`, 30000); await sleep(300); await go('#logClose', 600);
  };
  const save = () => go('#fixSave', 600);
  const summary = async () => { for (let i = 0; i < 6 && await page.eval(`!fixSave.classList.contains('hidden')`); i++) await save(); };
  const pickRow = (i, v) => page.eval(`(() => { const s = document.querySelectorAll('tr[data-key] select.fix-in')[${i}]; s.value = ${JSON.stringify(v)}; s.dispatchEvent(new Event('change', { bubbles: true })); return s.closest('tr').querySelector('b').textContent; })()`);
  /** Saves every manager's email from the Send screens; returns { manager: plain text + HTML of the saved file }. */
  const drafts = async () => {
    const found = {};
    if (await title() === 'Ready to create the lists') await go('#fixCreate', 700);
    for (let i = 0; i < 12 && /^Send the/.test(await title()); i++) {
      const who = await page.eval(`(document.querySelector('.send-head .fix-name').firstChild || {}).textContent.trim()`);
      if (await page.eval(`!!document.getElementById('sendNow')`)) {
        await page.eval(`window.blobs = []`); await go('#sendNow', 900);
        const eml = await page.eval(`window.blobs[0] ? window.blobs[0].text() : ''`);
        found[who] = [...eml.matchAll(/Content-Type: text\/[^]*?\r?\n\r?\n([A-Za-z0-9+/=\r\n]+)/g)].map((m) => Buffer.from(m[1], 'base64').toString('utf8')).join('\n');
      }
      await go('#fixCreate', 600);
    }
    return found;
  };
  const rule = () => page.eval(`JSON.stringify(Object.values(JSON.parse(localStorage.getItem('stuckCandidates.settings.v1')).jobDefaults).map(r => r.manager))`);
  try {
    // 1a. Save the rule, go Back, skip Rosa, save again.
    await fresh(); await up(ROOT + '/data/sample.csv'); await save();
    await page.eval(`(() => { const g = document.querySelector('select.grp-sel'); g.value = 'Dana Wu'; g.dispatchEvent(new Event('change', { bubbles: true })); })()`); await save();
    check('1: the job rule is saved', await rule() === '["Dana Wu"]', await rule());
    await go('#fixBack', 700);
    check('1: Rosa Smith is put back on skip', await pickRow(0, '') === 'Rosa Smith'); await save(); await summary();
    let d = await drafts();
    check('1: two saves: Rosa is not in Dana\'s saved email, the other nine are', d['Dana Wu'] && !/Rosa/.test(d['Dana Wu']) && /Electrician/.test(d['Dana Wu']), d['Dana Wu']);
    check('1: the rule stays for the others', await rule() === '["Dana Wu"]');
    // 1b. Another week: the page is opened again and the file uploaded again.
    await reload(); await up(ROOT + '/data/sample.csv'); await save();
    check('1: after a reload Rosa is still on skip, the others still follow the rule', await page.eval(`[...document.querySelectorAll('tr[data-key] select.fix-in')].map(s => s.value).join()`) === ',' + Array(9).fill('Dana Wu').join());
    await save(); await summary(); d = await drafts();
    check('1: after a reload Rosa is not in Dana\'s saved email', d['Dana Wu'] && !/Rosa/.test(d['Dana Wu']));
    // 1c. A rule from an earlier week, first skip now.
    await page.eval(`(() => { const s = JSON.parse(localStorage.getItem('stuckCandidates.settings.v1')); s.skips = {}; localStorage.setItem('stuckCandidates.settings.v1', JSON.stringify(s)); })()`);
    await reload(); await up(ROOT + '/data/sample.csv'); await save();
    check('1: an earlier week\'s rule fills in Rosa', await page.eval(`document.querySelector('tr[data-key] select.fix-in').value`) === 'Dana Wu');
    await pickRow(0, ''); await save(); await summary(); d = await drafts();
    check('1: an earlier week\'s rule: the skip wins', d['Dana Wu'] && !/Rosa/.test(d['Dana Wu']));
    // Choosing a manager again ends the skip.
    await page.eval(`fixNoMgrGo.click()`); await sleep(600); if (await title() === 'Hiring managers') { await pickRow(0, 'Mike Torres'); await save(); await summary(); }
    const kept = await page.eval(`(() => { const s = JSON.parse(localStorage.getItem('stuckCandidates.settings.v1')); return JSON.stringify([s.skips, Object.values(s.assignments), fixNoMgr.classList.contains('hidden')]); })()`);
    check('1: choosing a manager later ends the skip', kept === '[{},["Mike Torres"],true]', kept);

    // 2. A held candidate and another person on the same address.
    await fresh(); await up([alex, alex.replace('Dana Wu', 'Mike Torres').replace('Offer Sent', 'New candidate').replace('11-01', '11-20'), alex.replace('Alex Lee', 'Bob').replace('Dana Wu', 'Chris')].join('\n'));
    await page.screenshot(path.join(out, 'held.png'));
    await summary(); d = await drafts();
    check('2: Chris\'s saved email names Bob and not Alex', /Bob/.test(d.Chris || '') && !/Alex/.test(JSON.stringify(d)), JSON.stringify(d));

    // 3. Broken addresses.
    await fresh(); await up([bad, bad.replace('Tech,Dana Wu', 'Driver,Mike Torres')].join('\n')); await summary(); d = await drafts();
    check('3: two jobs: neither saved email mentions the other job or manager', d['Dana Wu'] && d['Mike Torres'] && !/Driver|Mike Torres/.test(d['Dana Wu']) && !/Dana Wu|\bTech\b/.test(d['Mike Torres']), JSON.stringify(d));
    await fresh(); await up([bad, bad.replace('Offer Sent,2026-11-01', 'Rejected,2026-11-20')].join('\n'));
    check('3: one job, two outcomes: both rows are asked about', (await page.eval(`document.querySelectorAll('#fixBody input[data-f=email]').length`)) === 2, await text());
    await page.screenshot(path.join(out, 'pair.png'));
    const typeEmails = (list) => page.eval(`(() => { const v = ${JSON.stringify(list)}; document.querySelectorAll('#fixBody input[data-f=email]').forEach((i, n) => { if (v[n] != null) i.value = v[n]; }); })()`);

    // 4. One of the pair answered: both stay with the office; then both answered.
    await fresh(); await up([none, none.replace('11-01', '11-05'), alex.replace('Alex Lee,alex@', 'Zed,zed@')].join('\n'));
    await typeEmails(['alex@example.com']); await save();
    await page.screenshot(path.join(out, 'half.png'));
    await summary();
    check('4: half answered: the summary names both as waiting', /2 candidates need you: Alex Lee, Alex Lee/.test(await text()), await text());
    d = await drafts();
    check('4: half answered: Alex is not in the list, and named once as being checked', (d['Dana Wu'].split('<')[0].match(/Alex Lee/g) || []).length === 1 && /Also checking 1 record/.test(d['Dana Wu']), d['Dana Wu']);
    await fresh(); await up([none, none.replace('11-01', '11-05'), alex.replace('Alex Lee,alex@', 'Zed,zed@')].join('\n'));
    await typeEmails(['alex@example.com', 'alex@example.com']); await save(); await summary(); d = await drafts();
    check('4: both answered the same: one entry, nothing being checked', (d['Dana Wu'].split('<')[0].match(/Alex Lee/g) || []).length === 1 && !/Also checking/.test(d['Dana Wu']), d['Dana Wu']);

    // 5. The picked row is removed: in no email until confirmed.
    const ada = alex.replace('Alex Lee,alex@', 'Ada,ada@');
    await fresh(); await up([ada, ada.replace('Offer Sent', 'New candidate').replace('Dana Wu', 'Mike Torres').replace('11-01', '11-20'), alex.replace('Alex Lee,alex@', 'Bea,bea@')].join('\n'));
    await page.eval(`document.querySelector('.fix-pick input[value="3"]').click()`); await save(); await summary();
    await page.eval(`document.querySelector('.asm-open[data-cat=multi]').click()`); await sleep(600);
    await page.eval(`document.querySelector('.multi-line[data-line="3"] input[value=delete]').click()`); await save();
    check('5: the summary says which row is left, and that it is in no email', /Ada: you removed the row you had picked\. The row that is left says Offer Sent, 1 Nov 2026, under Dana Wu\. This candidate is in no email until you confirm it/.test(await text()), await text());
    await page.screenshot(path.join(out, 'dropped.png'));
    d = await drafts();
    check('5: before confirming, Ada is in no saved email', d['Dana Wu'] && !/Ada/.test(JSON.stringify(d)), JSON.stringify(d));
    for (let i = 0; i < 6 && await title() !== 'Ready to create the lists'; i++) await go('#fixBack', 500);
    await page.eval(`document.querySelector('.dropped-ok').click()`); await sleep(500);
    check('5: the note goes once confirmed', !/you removed the row/.test(await text()));
    d = await drafts();
    check('5: after confirming, Ada is in Dana\'s saved email', /Ada/.test(d['Dana Wu'] || ''), JSON.stringify(d));
    check('no page errors', !page.errors.length, JSON.stringify(page.errors));
  } catch (e) { console.error('FAILED', e.message, JSON.stringify(page.errors), await title(), (await text()).slice(0, 400)); results.push(false); await page.screenshot(path.join(out, 'err.png')); }
  proc.kill();
  console.log(results.filter(Boolean).length + ' of ' + results.length + ' passed');
  process.exit(results.every(Boolean) ? 0 : 1);
})();
