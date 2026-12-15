// Browser checks for QA2's review of changelog 59 (not part of `npm test`: needs Chrome).
// Run:  node tests/browser/section59.js <scratch folder>
// Uses the CDP helper in qa/round3/browser/cdp3.js (headless Chrome, outside hosts blocked). Nothing is sent; the
// "saved" email files are caught in the page and decoded, so nothing lands in Downloads either.
const path = require('path'), fs = require('fs');
const ROOT = path.resolve(__dirname, '..', '..');
const { launch, openPage, sleep } = require(path.join(ROOT, 'qa/round3/browser/cdp3.js'));
const out = process.argv[2] || path.join(require('os').tmpdir(), 'section59'); fs.mkdirSync(out, { recursive: true });
setTimeout(() => { console.log('TIME LIMIT'); process.exit(2); }, 170000).unref();
const results = []; const check = (name, ok, info) => { results.push(!!ok); console.log((ok ? 'PASS ' : 'FAIL ') + name + (ok ? '' : '  ' + String(info || '').slice(0, 700))); };
const H = 'Candidate Name,Email,Job Title,Hiring Manager,Status,Status Date,Assessment Score\n';
const bob = 'Bob,bob@example.com,Tech,Dana Wu,Offer Sent,2026-11-01,';
const ada = (email, job) => 'Ada,' + email + ',' + job + ',,Offer Sent,2026-11-01,';
(async () => {
  const { proc, port } = await launch(path.join(out, 'profile'), 9393);
  const page = await openPage(port, 'file:///' + ROOT.replace(/\\/g, '/') + '/index.html');
  const go = async (b, ms) => { await page.click(b); await sleep(ms || 500); };
  const js = (code, ms) => page.eval(code).then(async (v) => { await sleep(ms || 400); return v; });
  const text = () => page.eval(`document.getElementById('fixBody').innerText`);
  const steps = () => page.eval(`fixSteps.innerText`);
  const title = () => page.eval(`fixTitle.textContent`);
  const fresh = async () => {
    await page.eval(`localStorage.clear(); localStorage.setItem('stuckCandidates.tourOff','1'); localStorage.setItem('stuckCandidates.pdfFolder', JSON.stringify({use:'downloads'})); localStorage.setItem('stuckCandidates.sendWith','save'); location.reload()`); await sleep(1100);
    await page.eval(`(() => { window.blobs = []; const real = URL.createObjectURL; URL.createObjectURL = (b) => { if (b.type === 'message/rfc822') window.blobs.push(b); return real.call(URL, b); }; HTMLAnchorElement.prototype.click = function () {}; })()`);
  };
  const date = (d) => js(`reportDate.value = '${d}'; reportDate.dispatchEvent(new Event('change', { bubbles: true }))`);
  const up = async (rows) => {
    const p = path.join(out, 'case.csv'); fs.writeFileSync(p, H + rows.join('\n') + '\n');
    await page.send('DOM.getDocument', { depth: -1 }); await page.upload('#file', p);
    await page.waitFor(`logDialog.open && logClose.textContent === 'Review Data' && /Finished/.test(logTitle.textContent)`, 30000); await sleep(300); await go('#logClose', 600); await date('2026-12-01');
  };
  const onScreen = async (name) => { for (let i = 0; i < 6 && !(await title()).startsWith(name); i++) await go(await page.eval(`fixSave.classList.contains('hidden')`) ? '#fixCreate' : '#fixSave', 600); };
  const firstPick = () => page.eval(`document.querySelector('tr[data-key] select.fix-in').value`);
  const sendThis = async () => {
    await page.eval(`window.blobs = []`); await go('#sendNow', 1000);
    const eml = await page.eval(`window.blobs[0] ? window.blobs[0].text() : ''`);
    return [...eml.matchAll(/Content-Type: text\/[^]*?\r?\n\r?\n([A-Za-z0-9+/=\r\n]+)/g)].map((m) => Buffer.from(m[1], 'base64').toString('utf8')).join('\n');
  };
  const pickDana = () => js(`(() => { document.querySelector('.grp-remember').checked = false; const s = document.querySelector('tr[data-key] select.fix-in'); s.value = 'Dana Wu'; s.dispatchEvent(new Event('change', { bubbles: true })); })()`);
  const startAgain = async () => { for (let i = 0; i < 6 && await page.eval(`!document.getElementById('startAgain')`); i++) await go('#fixCreate', 500); await go('#startAgain'); if (await page.eval(`!!document.getElementById('startYes')`)) await go('#startYes'); };
  try {
    // 1. A manager or a skip chosen for a row-only candidate stays with its file.
    for (const [label, first, second] of [['broken address', 'not-an-email', 'different-invalid'], ['blank address', '', '']]) {
      for (const how of ['Start again', 'direct upload']) {
        await fresh(); await up([ada(first, 'Tech'), bob]); await onScreen('Hiring managers'); await pickDana(); await onScreen('Ready');
        await onScreen('Send the');
        check(`1: ${label}, ${how}: the choice works in its own file`, /Ada/.test(await sendThis()));
        if (how === 'Start again') await startAgain(); else await go('#fixLater');
        await up([ada(second, 'Driver'), bob]); await onScreen('Hiring managers');
        check(`1: ${label}, ${how}: Ada in the next file has no manager`, await firstPick() === '', await firstPick());
        await onScreen('Ready'); await onScreen('Send the');
        const mail = await sendThis();
        check(`1: ${label}, ${how}: Dana's saved email has Bob and not Ada`, /Bob/.test(mail) && !/Ada/.test(mail), mail);
      }
    }
    // A skip against a rule: also only for its own file.
    await fresh(); await up([ada('not-an-email', 'Tech'), bob]); await onScreen('Hiring managers');
    await js(`(() => { document.querySelector('.grp-remember').checked = true; const s = document.querySelector('tr[data-key] select.fix-in'); s.value = 'Dana Wu'; s.dispatchEvent(new Event('change', { bubbles: true })); })()`); await onScreen('Ready');
    await go('#fixBack'); await js(`(() => { const s = document.querySelector('tr[data-key] select.fix-in'); s.value = ''; s.dispatchEvent(new Event('change', { bubbles: true })); })()`); await onScreen('Ready');
    await go('#fixLater'); await up([ada('other-invalid', 'Tech'), bob]); await onScreen('Hiring managers');
    check('1: a row-only skip does not carry over; the job rule does', await firstPick() === 'Dana Wu', await firstPick());
    // A real address: the one-off choice is meant to be remembered.
    for (const how of ['Start again', 'direct upload']) {
      await fresh(); await up([ada('ada@example.com', 'Tech'), bob]); await onScreen('Hiring managers'); await pickDana(); await onScreen('Ready');
      if (how === 'Start again') await startAgain(); else await go('#fixLater');
      await up([bob, ada('ada@example.com', 'Tech')]); await onScreen('Hiring managers');
      check(`1: a real address, ${how}: the choice is remembered`, await firstPick() === 'Dana Wu', await firstPick());
    }

    // 2. A half-answered pair is not named in the email about the same person's other job.
    await fresh(); await up(['Alex Lee,,Tech,Dana Wu,Offer Sent,2026-11-01,', 'Alex Lee,,Tech,Dana Wu,New candidate,2026-11-03,', 'Alex Lee,alex@example.com,Driver,Chris,Offer Sent,2026-11-01,']);
    await js(`document.querySelector('#fixBody input[data-f=email]').value = 'alex@example.com'`); await onScreen('Ready');
    check('2: the summary: both rows wait', /2 candidates need you: Alex Lee, Alex Lee\. These candidates are in no manager's list/.test(await text()), await text());
    await onScreen('Send the');
    const chris = await sendThis();
    check('2: Chris\'s saved email has Alex (Driver) and nothing about Tech or Dana', /Driver/.test(chris) && !/Tech|Dana|Also applied/.test(chris), chris);

    // 3. An email that changed after it was sent.
    await fresh(); await up([bob]); await onScreen('Ready'); await onScreen('Send the'); await sendThis();
    await go('#fixCreate');
    check('3: sent and unchanged: completed', /You have completed the process/.test(await text()) && await title() === 'All done', await text());
    await go('#fixBack');
    const fixDate = (d) => js(`fixDate.value = '${d}'; fixDate.dispatchEvent(new Event('change', { bubbles: true }))`, 600);
    await fixDate('2026-12-03');
    check('3: Send screen says it changed, and it no longer counts as sent', /Changed since sent/.test(await text()) && /\(0 of 1 sent\)/.test(await steps()), await steps() + await text());
    await page.screenshot(path.join(out, 'changed.png'));
    await go('#fixCreate');
    const last = await text();
    check('3: last screen: not completed, names the manager, offers Review', !/completed/.test(last) && /1 email has changed since you sent it/.test(last) && /For Dana Wu\./.test(last) && /Review/.test(last) && /0 of 1 email sent/.test(last) && await title() === 'Almost done', last);
    await page.screenshot(path.join(out, 'last.png'));
    await go('#startAgain'); check('3: Start again asks first', /without sending the changed email/.test(await text())); await go('#startNo');
    await js(`document.querySelector('.send-open').click()`);
    await go('#sendAccept'); check('3: accepted: counts as sent again', /You said the one you sent is fine/.test(await text()) && /\(1 of 1 sent\)/.test(await steps()), await text());
    await go('#fixCreate'); check('3: accepted: completed', /You have completed the process/.test(await text()));
    await go('#fixBack'); await fixDate('2026-12-04'); await go('#fixCreate');
    check('3: another change ends the acceptance', !/completed/.test(await text()) && /1 email has changed/.test(await text()), await text());
    await js(`document.querySelector('.send-open').click()`); await sendThis(); await go('#fixCreate');
    check('3: sent again: completed', /You have completed the process/.test(await text()), await text());
    await go('#fixBack'); await fixDate('2026-12-05'); await fixDate('2026-12-04');
    check('3: back to the version that was sent: nothing to do', !/Changed since sent/.test(await text()) && /\(1 of 1 sent\)/.test(await steps()));
    // The wording (sign-off in Settings), not only the date.
    await js(`signature.value = 'Alex Reviewer'; signature.dispatchEvent(new Event('input', { bubbles: true })); signature.dispatchEvent(new Event('change', { bubbles: true })); signature.dispatchEvent(new Event('blur'))`);
    await go('#fixLater'); await go('#continueBtn'); await onScreen('Send the'); for (let i = 0; i < 3 && await page.eval(`!document.getElementById('doneNote')`); i++) await go('#fixCreate');
    check('3: a new sign-off: not completed', /1 email has changed/.test(await text()), await title() + await text());
    // An accepted email, then a new address: a new send is needed.
    await js(`document.querySelector('.send-open').click()`); await go('#sendAccept');
    for (let i = 0; i < 4 && await title() !== 'Hiring managers'; i++) await go('#fixBack');
    await js(`document.querySelector('.em-in').value = 'new@example.com'`); await onScreen('Ready');
    for (let i = 0; i < 3 && await page.eval(`!document.getElementById('doneNote')`); i++) await go('#fixCreate');
    check('3: a new address after accepting: not sent', /1 email is not marked as sent yet/.test(await text()), await title() + await text());
    check('no page errors', !page.errors.length, JSON.stringify(page.errors));
  } catch (e) { console.error('FAILED', e.message, JSON.stringify(page.errors), await title(), (await text()).slice(0, 400)); results.push(false); await page.screenshot(path.join(out, 'err.png')); }
  proc.kill();
  console.log(results.filter(Boolean).length + ' of ' + results.length + ' passed');
  process.exit(results.every(Boolean) ? 0 : 1);
})();
