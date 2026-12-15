// QA round 5 fixes (product owner answers, 15 Dec): decisions 70 to 73.
const test = require('node:test');
const assert = require('node:assert/strict');
const Core = require('../src/core.js');

const H = 'Candidate Name,Email,Job Title,Hiring Manager,Status,Status Date,Assessment Score\n';
const run = (rows, opts) => Core.analyze(H + rows.join('\n') + '\n', Object.assign({ reportDate: '2026-12-15', guess: true, askManager: true }, opts));

test('decision 70: someone finished who applied again later is active again (newer row wins)', () => {
  const r = run(['Ada,ada@x.com,Plumber,Dana Wu,Rejected,2026-10-01,', 'Ada,ada@x.com,Plumber,Dana Wu,Interview Requested,2026-11-01,']);
  const a = r.applications[0];
  assert.equal(a.outcome, 'stuck');
  assert.equal(a.statusRaw, 'Interview Requested');
  assert.ok(a.autoConflict && a.autoConflict.again);
  assert.match(Core.buildEmail(r.managers[0], r.reportDate, {}).body, /applied again after being finished/);
});

test('decision 70: a finished row that is newer, or on the same day, still wins', () => {
  assert.equal(run(['Ada,ada@x.com,Plumber,Dana Wu,New candidate,2026-10-01,', 'Ada,ada@x.com,Plumber,Dana Wu,Rejected,2026-11-01,']).applications[0].outcome, 'closed');
  assert.equal(run(['Ada,ada@x.com,Plumber,Dana Wu,New candidate,2026-11-01,', 'Ada,ada@x.com,Plumber,Dana Wu,Rejected,2026-11-01,']).applications[0].outcome, 'closed');
});

test('decision 71: rows naming different managers are never guessed; the office picks', () => {
  const rows = ['Alex,alex@x.com,Plumber,Mike Torres,Offer Sent,2026-11-10,', 'Alex,alex@x.com,Plumber,Dana Wu,Interview Requested,2026-11-25,'];
  const a = run(rows).applications[0];
  assert.equal(a.conflict, true);
  assert.equal(a.outcome, 'review');
  const pick = run(rows, { rowChoices: { [a.key]: 3 } }).applications[0];
  assert.equal(pick.outcome, 'stuck');
  assert.equal(pick.manager, 'Dana Wu');
});

test('decision 71: rows with the same manager are still decided by the tool', () => {
  const a = run(['Alex,alex@x.com,Plumber,Mike Torres,Offer Sent,2026-11-10,', 'Alex,alex@x.com,Plumber,Mike Torres,Interview Requested,2026-11-25,']).applications[0];
  assert.equal(a.conflict, false);
});

test('decision 72: within the time limit, a missing detail leaves the candidate On track, and the email asks', () => {
  const r = run(['Bea,,Plumber,Mike Torres,Interview Scheduled,2026-12-14,', 'Cal,c@x.com,Plumber,Mike Torres,Interview Scheduled,,']);
  const bea = r.applications.find((a) => a.name === 'Bea'), cal = r.applications.find((a) => a.name === 'Cal');
  assert.equal(bea.outcome, 'on-track');
  assert.deepEqual(bea.asks, ['their email address']);
  assert.match(Core.buildEmail(r.managers[0], r.reportDate, {}).body, /Please reply with their email address/);
  assert.equal(cal.outcome, 'stuck', 'no date at all: nobody can tell, so stuck');
});

test('decision 73: two rows with no email and the same name and job are asked of the office, not the manager', () => {
  const r = run(['Bea Lake,,Plumber,Mike Torres,Offer Sent,2026-11-01,', 'Bea Lake,,Plumber,Mike Torres,Offer Sent,2026-11-05,', 'Solo,,Plumber,Mike Torres,Offer Sent,2026-11-05,']);
  assert.deepEqual(r.applications.map((a) => a.outcome), ['review', 'review', 'stuck']);
  assert.equal(r.applications[2].passedOn, true);
});

// ---- QA round 5, second recheck (15 Dec) ----
const bodyOf = (r, name) => Core.buildEmail(r.managers.find((m) => m.name === name), r.reportDate, {}).body;

test('recheck 2: a candidate held for a manager pick is named in nobody\'s email, then only under the chosen manager', () => {
  const rows = ['Ada Tech,ada@x.com,Tech,Dana Wu,Offer Sent,2026-11-30,', 'Ada Tech,ada@x.com,Tech,Mike Torres,New candidate,2026-11-20,',
    'Zed Other,zed@x.com,Tech,Dana Wu,Offer Sent,2026-11-01,', 'Yan Other,yan@x.com,Tech,Mike Torres,Offer Sent,2026-11-01,'];
  const r = run(rows);
  const ada = r.applications.find((a) => a.name === 'Ada Tech');
  assert.equal(ada.outcome, 'review');
  assert.equal(r.held.length, 1);
  for (const m of ['Dana Wu', 'Mike Torres']) assert.doesNotMatch(bodyOf(r, m), /Ada/, m);
  const picked = run(rows, { rowChoices: { [ada.key]: 3 } });   // line 3: Mike Torres' row
  assert.match(bodyOf(picked, 'Mike Torres'), /Ada Tech/);
  assert.doesNotMatch(bodyOf(picked, 'Dana Wu'), /Ada/);
  assert.equal(picked.held.length, 0);
});

test('recheck 4: a broken address is not an identity: unrelated candidates are not named in each other\'s email', () => {
  const r = run(['Ann Lee,not-an-email,Tech,Dana Wu,Offer Sent,2026-11-01,', 'Bob Ray,not-an-email,Tech,Mike Torres,Offer Sent,2026-11-01,']);
  assert.doesNotMatch(bodyOf(r, 'Dana Wu'), /Bob Ray/);
  assert.doesNotMatch(bodyOf(r, 'Mike Torres'), /Ann Lee/);
});

test('recheck 5: when one of two same-name rows is given an email, both stay with the office', () => {
  const rows = ['Bea Lake,,Plumber,Mike Torres,Offer Sent,2026-11-01,', 'Bea Lake,,Plumber,Mike Torres,Offer Sent,2026-11-05,'];
  const half = run(rows, { cellEdits: { 2: { email: 'bea@example.com' } } });
  assert.deepEqual(half.applications.map((a) => a.outcome).sort(), ['review', 'review']);
  const both = run(rows, { cellEdits: { 2: { email: 'bea@example.com' }, 3: { email: 'bea@example.com' } } });
  assert.equal(both.applications.length, 1);
  const none = run(rows);
  const text = Core.buildEmail(none.managers[0], none.reportDate, {}).body;
  assert.equal((text.match(/Bea Lake \(Plumber\)/g) || []).length, 1, 'named once in the footer');
});

test('recheck follow-up: an on-track candidate with a missing detail is asked about, with a plain subject and the email shown', () => {
  const r = run([',n@x.com,Plumber,Mike Torres,Interview Scheduled,2026-12-14,']);
  const em = Core.buildEmail(r.managers[0], r.reportDate, {});
  assert.match(em.subject, /Details needed for 1 candidate/);
  assert.match(em.body, /n@x\.com/);
  assert.match(em.body, /Please reply with their name/);
  assert.doesNotMatch(em.body, /Good news/);
});

// ---- QA review of changelog 58: QA2's own reproductions (qa/round5/second/section58/identity.cjs) ----
const row = (name = 'Alex Lee', email = 'not-an-email', job = 'Tech', mgr = 'Dana Wu', status = 'Offer Sent', date = '2026-11-01') => [name, email, job, mgr, status, date, ''].join(',');
const run58 = (rows, opts) => run(rows, Object.assign({ reportDate: '2026-12-01' }, opts));
/** Everything a manager can be sent: the text, the HTML, and the model the picture and the PDF are drawn from. */
const sentTo = (r, name) => {
  const m = r.managers.find((x) => x.name === name);
  if (!m) return '';
  const em = Core.buildEmail(m, r.reportDate, {});
  return [em.subject, em.body, em.html, JSON.stringify(Core.emailModel(m, r.reportDate, {}))].join('\n');
};

test('section 58, 1: a skip beats the saved rule for the job; the rule still covers the others', () => {
  const rows = [row('Rosa Smith', 'rosa@x.com', 'Electrician', ''), row('Bo Ng', 'bo@x.com', 'Electrician', '')];
  const opts = { jobDefaults: { electrician: 'Dana Wu' } };
  assert.match(sentTo(run58(rows, opts), 'Dana Wu'), /Rosa Smith/);
  const rosa = run58(rows, opts).applications.find((a) => a.name === 'Rosa Smith');
  const r = run58(rows, Object.assign({ skips: { [rosa.key]: true } }, opts));
  assert.doesNotMatch(sentTo(r, 'Dana Wu'), /Rosa/);
  assert.match(sentTo(r, 'Dana Wu'), /Bo Ng/);
  assert.deepEqual(r.unassigned.map((a) => a.name), ['Rosa Smith']);
  // A manager written in the file is not something the office skipped.
  const inFile = run58([row('Rosa Smith', 'rosa@x.com', 'Electrician', 'Mike Torres')], { skips: { [rosa.key]: true } });
  assert.equal(inFile.applications[0].assignedManager, 'Mike Torres');
});

test('section 58, 2: a shared-address note never names a held candidate', () => {
  const rows = [row('Alex Lee', 'alex@example.com'), row('Alex Lee', 'alex@example.com', 'Tech', 'Mike Torres', 'New candidate', '2026-11-20'), row('Bob', 'alex@example.com', 'Tech', 'Chris')];
  const r = run58(rows), alex = r.applications.find((a) => a.name === 'Alex Lee');
  assert.equal(r.held.length, 1);
  for (const m of ['Dana Wu', 'Mike Torres', 'Chris']) assert.doesNotMatch(sentTo(r, m), /Alex/, m);
  assert.match(sentTo(r, 'Chris'), /Bob/);
  // Picked: Alex is an ordinary candidate of Mike Torres, so Chris is told about the shared address again.
  const p = run58(rows, { rowChoices: { [alex.key]: 3 } });
  assert.match(sentTo(p, 'Mike Torres'), /Alex Lee/);
  assert.match(sentTo(p, 'Chris'), /Shares the email alex@example\.com and job with Alex Lee/);
  assert.doesNotMatch(sentTo(p, 'Dana Wu'), /Alex/);
});

test('section 58, 3: a broken address does not link one name across two jobs', () => {
  const r = run58([row(), row('Alex Lee', undefined, 'Driver', 'Mike Torres')]);
  assert.equal(r.applications.length, 2);
  assert.doesNotMatch(sentTo(r, 'Dana Wu'), /Driver|Mike Torres|Also applied/);
  assert.doesNotMatch(sentTo(r, 'Mike Torres'), /\bTech\b|Dana Wu|Also applied/);
  assert.equal(r.multiJobCandidates.length, 0);
  assert.equal(r.multiRow.length, 0);
});

test('section 58, 3: a broken address does not merge two rows for one job; the office is asked about both', () => {
  const rows = [row(), row('Alex Lee', undefined, 'Tech', 'Dana Wu', 'Rejected', '2026-11-20')];
  const r = run58(rows);
  assert.deepEqual(r.applications.map((a) => [a.lines, a.outcome]), [[[2], 'review'], [[3], 'review']]);
  assert.notEqual(r.applications[0].key, r.applications[1].key);
  assert.ok(r.applications.every((a) => a.detailIssues.includes('email')), 'both can be answered');
  // One person: the same real address on both joins them, and the later rejection counts.
  const one = run58(rows, { cellEdits: { 2: { email: 'alex@example.com' }, 3: { email: 'alex@example.com' } } });
  assert.deepEqual(one.applications.map((a) => a.outcome), ['closed']);
  // Two people: different addresses, or "Keep as is" on both.
  for (const cellEdits of [{ 2: { email: 'a@example.com' }, 3: { email: 'b@example.com' } }, { 2: { keepId: true }, 3: { keepId: true } }]) {
    assert.deepEqual(run58(rows, { cellEdits }).applications.map((a) => a.outcome).sort(), ['closed', 'stuck']);
  }
  assert.ok(run58([row('Alex Lee', undefined, 'Tech', 'Dana Wu', 'Rejected'), row('Alex Lee', undefined, 'Tech', 'Dana Wu', 'Hired')]).applications.every((a) => a.outcome === 'closed'), 'both finished: nothing to ask');
});

test('section 58: a half-answered pair stays with the office as a whole, and is named once per manager at most', () => {
  const rows = [row('Alex Lee', ''), row('Alex Lee', '', 'Tech', 'Mike Torres', 'New candidate', '2026-11-20')];
  const half = run58(rows, { cellEdits: { 2: { email: 'alex@example.com' } } });
  assert.deepEqual(half.applications.map((a) => a.outcome), ['review', 'review']);
  assert.ok(half.managers.every((m) => !m.stuck.length && !m.onTrack.length));
  const same = run58([rows[0], rows[0].replace('11-01', '11-05')], { cellEdits: { 2: { email: 'alex@example.com' } } });
  assert.equal((bodyOf(same, 'Dana Wu').match(/Alex Lee/g) || []).length, 1);
  const apart = run58(rows, { cellEdits: { 2: { email: 'alex@example.com' }, 3: { email: 'other@example.com' } } });
  assert.deepEqual(apart.applications.map((a) => a.outcome), ['stuck', 'stuck']);
  const three = run58(rows.concat(row('Alex Lee', '', 'Tech', 'Chris')), { cellEdits: { 2: { email: 'alex@example.com' }, 3: { email: 'alex@example.com' } } });
  assert.ok(three.applications.every((a) => a.outcome === 'review'), 'the third row is still open');
});

test('section 58: after the picked row is removed, the row that is left is held until the office confirms it', () => {
  const ada = [row('Ada', 'a@example.com'), row('Ada', 'a@example.com', 'Tech', 'Mike Torres', 'New candidate', '2026-11-20'), row('Bea', 'b@example.com')];
  const r = run58(ada, { removedLines: { 3: true }, unconfirmedLines: { 2: true, 3: true } });
  assert.equal(r.applications.find((a) => a.name === 'Ada').outcome, 'review');
  assert.equal(r.held.length, 1);
  assert.doesNotMatch(sentTo(r, 'Dana Wu'), /Ada/);
  assert.match(sentTo(r, 'Dana Wu'), /Bea/);
  const left = Core.managerBreakdown(r).reduce((n, m) => n + m.inFile, 0);
  assert.equal(left, 3, 'every row is still accounted for');
  assert.match(sentTo(run58(ada, { removedLines: { 3: true } }), 'Dana Wu'), /Ada/);
  // A finished row that is left is held too, not quietly closed.
  const done = run58([row('Ada', 'a@example.com', 'Tech', 'Dana Wu', 'Rejected')], { unconfirmedLines: { 2: true } });
  assert.equal(done.applications[0].outcome, 'review');
});

// ---- QA review of changelog 59 ----
test('section 59, 2: a pair still waiting for the office is not named in another job\'s note; once settled it can be', () => {
  const rows = [row('Alex Lee', ''), row('Alex Lee', '', 'Tech', 'Dana Wu', 'New candidate', '2026-11-03'), row('Alex Lee', 'alex@example.com', 'Driver', 'Chris')];
  const chris = (cellEdits) => sentTo(run58(rows, { cellEdits }), 'Chris');
  const half = run58(rows, { cellEdits: { 2: { email: 'alex@example.com' } } });
  assert.deepEqual(half.applications.filter((a) => a.job === 'Tech').map((a) => a.outcome), ['review', 'review']);
  for (const open of [undefined, { 2: { email: 'alex@example.com' } }, { 3: { email: 'alex@example.com' } }]) {
    assert.doesNotMatch(chris(open), /Tech|Dana Wu|Also applied/, JSON.stringify(open));
    assert.match(chris(open), /Alex Lee/);
  }
  // Settled: the same address (one Tech application), or two people of whom one is Chris's candidate.
  for (const done of [{ 2: { email: 'alex@example.com' }, 3: { email: 'alex@example.com' } }, { 2: { email: 'alex@example.com' }, 3: { email: 'other@example.com' } }]) {
    assert.match(chris(done), /Also applied for Tech \(Dana Wu/, JSON.stringify(done));
  }
  // "Keep as is": still no address, so nothing says this is the same person.
  assert.doesNotMatch(chris({ 2: { keepId: true }, 3: { keepId: true } }), /Tech|Dana Wu|Also applied/);
});
