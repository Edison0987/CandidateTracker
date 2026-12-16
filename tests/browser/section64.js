// Browser checks for QA2's review of changelog 64 (not part of `npm test`: needs Chrome).
// Run:  node tests/browser/section64.js <scratch folder>
// Uses the CDP helper in qa/round3/browser/cdp3.js (headless Chrome, outside hosts blocked). Nothing is sent; the
// "saved" email files are caught in the page and decoded, so nothing lands in Downloads either.
const path = require('path'), fs = require('fs');
const ROOT = path.resolve(__dirname, '..', '..');
const { launch, openPage, sleep } = require(path.join(ROOT, 'qa/round3/browser/cdp3.js'));
const out = process.argv[2] || path.join(require('os').tmpdir(), 'section64'); fs.mkdirSync(out, { recursive: true });
setTimeout(() => { console.log('TIME LIMIT'); process.exit(2); }, 170000).unref();
const results = []; const check = (name, ok, info) => { results.push(!!ok); console.log((ok ? 'PASS ' : 'FAIL ') + name + (ok ? '' : '  ' + (typeof info === 'string' ? info : JSON.stringify(info) || '').slice(0, 900))); };
const H = 'Candidate Name,Email,Job Title,Hiring Manager,Status,Status Date,Assessment Score\n';
const KIM = 'Kim,,Tech,Dana Wu,Assessment Completed,2026-11-01,105', MAX = 'Max,,Tech,Dana Wu,Offer Sent,2027-01-03,', DAN = 'Dan,,Tech,Dana Wu,On Hold,2026-11-04,', ANN = 'Ann,,Tech,Dana Wu,Offer Sent,2023-11-04,', ADA = 'Ada,a@example.com,Tech,Dana Wu,Offer Sent,2026-11-01,';
(async () => {
  const { proc, port } = await launch(path.join(out, 'profile'), 9398);
  const page = await openPage(port, 'file:///' + ROOT.replace(/\\/g, '/') + '/index.html');
  const go = async (b, ms) => { await page.click(b); await sleep(ms || 450); };
  const js = async (code, ms) => { const v = await page.eval(code); await sleep(ms || 150); return v; };
  const title = () => page.eval(`fixTitle.textContent`), text = () => page.eval(`fixBody.innerText`), err = () => page.eval(`fixError.textContent`);
  const groups = () => page.eval(`JSON.stringify(Object.fromEntries([...document.querySelectorAll('.pc-group')].map(g => [g.dataset.group, [...g.querySelectorAll('tr[data-key]')].map(t => t.querySelector('b').textContent).join()])))`).then(JSON.parse);
  const boxIn = (group, name, sel) => `[...document.querySelectorAll('[data-group=${group}] tr[data-key]')].find(t => t.querySelector('b').textContent === '${name}').querySelector('${sel}')`;
  const fresh = async () => {
    await page.eval(`localStorage.clear(); localStorage.setItem('stuckCandidates.tourOff','1'); localStorage.setItem('stuckCandidates.pdfFolder', JSON.stringify({use:'downloads'})); localStorage.setItem('stuckCandidates.sendWith','save'); location.reload()`); await sleep(1100);
    await page.eval(`(() => { window.blobs = []; const real = URL.createObjectURL; URL.createObjectURL = (b) => { if (b.type === 'message/rfc822') window.blobs.push(b); return real.call(URL, b); }; HTMLAnchorElement.prototype.click = function () {}; reportDate.value = '2026-12-01'; reportDate.dispatchEvent(new Event('change', { bubbles: true })); })()`);
  };
  const up = async (f, kinds) => {
    if (!f.endsWith('.csv')) { const p = path.join(out, 'case.csv'); fs.writeFileSync(p, H + f + '\n'); f = p; }
    await fresh(); await page.send('DOM.getDocument', { depth: -1 }); await page.upload('#file', f);
    await page.waitFor(`logDialog.open && logClose.textContent === 'Review Data' && /Finished/.test(logTitle.textContent)`, 30000); await sleep(300); await go('#logClose', 600);
    if (await page.eval(`!!document.querySelector('.choice[data-kind]')`)) { await js(`document.querySelectorAll('.choice[data-kind]').forEach(c => { if (${JSON.stringify(kinds || 'all')} === 'all' || ${JSON.stringify(kinds || [])}.includes(c.dataset.kind)) c.querySelector('input[value=fill]').click(); })`); await go('#fixSave', 600); }
  };
  const summary = async () => { for (let i = 0; i < 5 && await page.eval(`!fixSave.classList.contains('hidden')`); i++) await go('#fixSave', 600); };
  const draft = async () => { await go('#fixCreate', 600); await js(`window.blobs = []`); await go('#sendNow', 900); const eml = await page.eval(`window.blobs[0] ? window.blobs[0].text() : ''`); return [...eml.matchAll(/Content-Type: text\/plain[^]*?\r?\n\r?\n([A-Za-z0-9+/=\r\n]+)/g)].map((m) => Buffer.from(m[1], 'base64').toString('utf8')).join('\n'); };
  const asked = (mail, name) => (mail.split(/\n(?=\d+\. |- )/).find((l) => new RegExp('^(\\d+\\. |- )' + name).test(l)) || '').split('\n\n')[0].replace(/\s+/g, ' ');
  try {
    // 1. A missing email with each of the four other problems.
    await up([KIM, MAX, DAN, ANN, ADA].join('\n'));
    let g = await groups();
    check('1: all four are in the email group', g.email === 'Kim,Max,Dan,Ann', g);
    check('1: and each in the group of their other problem', g.score === 'Kim' && g.date === 'Max' && g.unknown === 'Dan' && g.old === 'Ann', g);
    check('1: the office-only group comes first', Object.keys(g)[0] === 'unknown', g);
    check('1: each candidate is counted once', await page.eval(`fixShown.textContent`) === '4 candidates' && /Please check \(4\)/.test(await page.eval(`fixSteps.innerText`)), await page.eval(`fixSteps.innerText`));
    await page.screenshot(path.join(out, '1-overlap.png'));
    await js(`${boxIn('score', 'Kim', '[data-f=score]')}.value = '88'; ${boxIn('date', 'Max', '.fix-in')}.value = '2026-11-03'; ${boxIn('unknown', 'Dan', '.att-status')}.value = 'offer sent'; ${boxIn('old', 'Ann', '.fix-ok')}.click()`);
    await go('#fixSave', 700);
    check('1: the other answers are saved in one go, with the emails blank', await title() === 'Hiring managers', await title() + await err());
    await go('#fixBack', 700); g = await groups();
    check('1: Back: the answered groups are marked fixed', await page.eval(`['score','date','unknown','old'].every(k => /1 fixed/.test(document.querySelector('[data-group=' + k + '] .pc-title').innerText))`), g);
    await summary(); let s = await text();
    check('1: the summary lists each answer', /Kim[^\n]*88/.test(s) && /Max[^\n]*3 Nov 2026/.test(s) && /Dan[^\n]*Offer Sent/.test(s) && /Ann[^\n]*confirmed as correct/.test(s), s);
    let m = await draft();
    for (const n of ['Kim', 'Max', 'Dan', 'Ann']) check('1: the email asks only for the email of ' + n, /Please reply with their email address/.test(asked(m, n)) && !/date|score \(|status and/.test(asked(m, n).split('Please reply')[1] || ''), asked(m, n));

    // 1b. The other way round: only the email is given; the rest is asked of the manager, or stays with the office.
    await up([KIM, MAX, DAN, ANN, ADA].join('\n'));
    for (const n of ['Kim', 'Max', 'Dan', 'Ann']) await js(`${boxIn('email', n, '[data-f=email]')}.value = '${n.toLowerCase()}@example.com'`, 50);
    await summary(); s = await text();
    check('1b: Dan still needs the office, for the status', /1 candidate needs you: Dan/.test(s), s);
    await go('#sumFixThem', 600); if (await page.eval(`!!document.querySelector('.choice[data-kind]')`)) await go('#fixSave', 600);
    check('1b: Fix it goes to the status', /Dan/.test((await groups()).unknown || ''), await groups());
    await summary(); m = await draft();
    check('1b: the email asks for what is left', /correct status date/.test(asked(m, 'Max')) && /correct score/.test(asked(m, 'Kim')) && /correct status date/.test(asked(m, 'Ann')) && !/email address/.test(m) && !/Dan \(Tech\) \|/.test(m), m);

    // 1c. Three problems on one candidate, and only the kinds the office chose.
    await up(['Zoe,not-an-email,Tech,Dana Wu,On Hold,2027-01-03,140', ADA].join('\n')); g = await groups();
    check('1c: four problems, four groups', ['unknown', 'date', 'email', 'score'].every((k) => g[k] === 'Zoe') && await page.eval(`fixShown.textContent`) === '1 candidate', g);
    await up([MAX, KIM, ADA].join('\n'), ['email']); g = await groups();
    check('1c: a kind left to the hiring manager is not shown', Object.keys(g).join() === 'email', g);

    // 2. A mistake hidden by a search, and by a folded group.
    await up(ROOT + '/data/sample.csv');
    const firstName = await page.eval(`document.querySelector('[data-group=date] tr[data-key] b').textContent`);
    await js(`(() => { const b = document.querySelectorAll('[data-group=date] .fix-in'); b[0].value = '2026-12-25'; b[1].value = '2026-11-27'; fixFilter.value = 'Quinn'; fixFilter.dispatchEvent(new Event('input')); })()`);
    const shown = () => page.eval(`(() => { const i = document.querySelector('#fixBody .invalid'), r = i.getBoundingClientRect(), f = document.querySelector('.fix-foot').getBoundingClientRect(); return i.offsetHeight > 0 && document.activeElement === i && r.top > 0 && r.bottom <= f.top; })()`);
    await go('#fixSave', 600);
    check('2: search: the mistake is shown, in view, with the cursor in it', await shown());
    check('2: the message names the candidate and the box', (await err()).startsWith(firstName + ' needs fixing. Date: after the report date.'), await err());
    check('2: the other answer is still there', await page.eval(`document.querySelectorAll('[data-group=date] .fix-in')[1].value`) === '2026-11-27');
    await page.screenshot(path.join(out, '2-error.png'));
    await js(`document.querySelector('[data-group=date] .pc-fold').click(); fixOnlyPossible.click()`);
    await go('#fixSave', 600); check('2: folded group: opened and shown', await shown());
    await js(`document.querySelector('[data-group=date] .fix-in').value = ''`); await go('#fixSave', 600);
    check('2: cleared: saved', await title() === 'Hiring managers');
    await js(`document.querySelector('.em-in').value = 'nope'; fixFilter.value = 'rosa'; fixFilter.dispatchEvent(new Event('input'))`); await go('#fixSave', 600);
    check('2: the same on Hiring managers', await shown() && /needs fixing\. Email address: not an email address/.test(await err()), await err());

    // 3. A narrow screen.
    await page.send('Emulation.setDeviceMetricsOverride', { width: 420, height: 800, deviceScaleFactor: 1, mobile: false });
    await up(ROOT + '/data/owner-tests/messy-100-records.csv');
    check('3: 420 px: nothing to scroll sideways', await page.eval(`(() => { const w = document.querySelector('.att-wrap'), d = fixDialog; return w.scrollWidth <= w.clientWidth + 1 && d.scrollWidth <= d.clientWidth + 1; })()`), await page.eval(`JSON.stringify([document.querySelector('.att-wrap').scrollWidth, document.querySelector('.att-wrap').clientWidth, fixDialog.scrollWidth, fixDialog.clientWidth])`));
    check('3: 420 px: every box is under its candidate\'s name and inside the window', await page.eval(`[...document.querySelectorAll('.att-table tr[data-key]')].every(t => { const n = t.querySelector('b').getBoundingClientRect(), i = t.querySelector('.pc-part input, .pc-part select').getBoundingClientRect(); return i.top > n.bottom && i.right < 420; })`));
    await page.screenshot(path.join(out, '3-narrow-top.png'));
    await js(`document.querySelectorAll('[data-group=date] tr[data-key]')[5].scrollIntoView({ block: 'center' })`, 300); await page.screenshot(path.join(out, '3-narrow-scrolled.png'));
    check('3: 420 px: the title of the group stays in view', await page.eval(`(() => { const t = document.querySelector('[data-group=date] .pc-title').getBoundingClientRect(), d = fixDialog.getBoundingClientRect(); return t.top >= d.top - 1 && t.bottom < d.top + 80; })()`));
    await js(`document.querySelector('[data-group=date] .fix-in').value = '2027-12-25'`); await go('#fixSave', 600);
    check('3: 420 px: a mistake is brought into view too', await shown()); await page.screenshot(path.join(out, '3-narrow-error.png'));
    await js(`document.querySelector('[data-group=date] .pc-fold').click()`); check('3: 420 px: folding works', await page.eval(`document.querySelector('[data-group=date] tr[data-key]').offsetHeight === 0`));
    check('no page errors', !page.errors.length, page.errors);
  } catch (e) { console.error('FAILED', e.message, JSON.stringify(page.errors), await title(), (await text()).slice(0, 300)); results.push(false); await page.screenshot(path.join(out, 'err.png')); }
  proc.kill();
  console.log(results.filter(Boolean).length + ' of ' + results.length + ' passed');
  process.exit(results.every(Boolean) ? 0 : 1);
})();
