// Decision 68 (product owner, 15 Dec): details the office does not fill in are passed to the hiring
// manager. The candidate is stuck, in the manager's list, and the email asks for what is missing.
const test = require('node:test');
const assert = require('node:assert/strict');
const Core = require('../src/core.js');

const H = 'Candidate Name,Email,Job Title,Hiring Manager,Status,Status Date,Assessment Score\n';
const run = (rows, opts) => Core.analyze(H + rows.join('\n') + '\n', Object.assign({ reportDate: '2026-12-15', guess: true, askManager: true }, opts));
const at = (r, line) => r.applications.find((a) => a.lines.includes(line));
const ROWS = [
  'Nora Dateless,n@x.com,Plumber,Mike Torres,Offer Sent,,',            // 2
  'Ash Statusless,a@x.com,Plumber,Mike Torres,,2026-12-01,',           // 3
  ',anon@x.com,Plumber,Mike Torres,New candidate,2026-11-20,',         // 4: 25 days, limit 7
  'Bea Mailless,,Plumber,Mike Torres,Interview Scheduled,2026-12-14,', // 5: 1 day, limit 7
  'Cole Badmail,not-an-email,Plumber,Mike Torres,Offer Sent,2026-12-01,', // 6
  'Max Score,m@x.com,Plumber,Mike Torres,Assessment Completed,2026-12-01,101', // 7
  'Juno Old,j@x.com,Plumber,Mike Torres,Offer Sent,2024-02-29,',       // 8
  'Both Gone,g@x.com,Plumber,Mike Torres,,,',                         // 9
  'Fine Fred,f@x.com,Plumber,Mike Torres,Offer Sent,2026-12-14,'       // 10
];
const ASKS = {
  2: 'Please reply with the date they reached this status', 3: 'Please reply with their current status', 4: 'Please reply with their name',
  5: 'Please reply with their email address', 6: 'Please reply with the correct email address',
  7: 'Please reply with the correct score (the file says 101)', 8: 'Please reply with the correct status date',
  9: 'Please reply with their current status and the date they reached it'
};

test('every kind of missing detail is stuck (or on track, if within the limit), in the list, and asked for', () => {
  const r = run(ROWS), m = r.managers[0];
  assert.deepEqual([r.counts.stuck, r.counts.review, r.counts.onTrack], [7, 0, 2]);   // decision 72: line 5 is within its limit
  const model = Core.emailModel(m, r.reportDate, {}), em = Core.buildEmail(m, r.reportDate, {});
  for (const line of Object.keys(ASKS)) {
    const a = at(r, Number(line)), i = m.stuck.indexOf(a);
    if (line === '5') { assert.equal(a.outcome, 'on-track'); assert.equal(model.onTrack[m.onTrack.indexOf(a)].notes[0], ASKS[line]); assert.ok(em.body.includes(ASKS[line])); continue; }
    assert.equal(a.outcome, 'stuck', line);
    assert.equal(model.stuck[i].notes[0], ASKS[line], line);
    assert.ok(em.body.includes(ASKS[line]), line);
  }
  assert.deepEqual(at(r, 10).asks, []);
  assert.match(em.body, /For 7 of them|We are missing details for all of them: please reply/);
  assert.doesNotMatch(em.body, /Also checking/);
  for (const t of [em.body, em.html, JSON.stringify(model)]) assert.doesNotMatch(t, /NaN|undefined|\bnull\b/);
});

test('days are shown when they are known, and "unknown" when they are not', () => {
  const r = run(ROWS), m = r.managers[0], model = Core.emailModel(m, r.reportDate, {});
  const row = (line) => { const s = model.stuck[m.stuck.indexOf(at(r, line))]; return [s.status, s.statusDate, s.wait, s.overdue]; };
  assert.deepEqual(row(4), ['New candidate', '20 Nov 2026', '25 days', '18 days']);
  assert.equal(at(r, 5).outcome, 'on-track', 'still within the limit: on track, with the missing email asked for (decision 72)');
  assert.deepEqual(row(3), ['No status on file', '1 Dec 2026', '14 days', 'unknown']);
  assert.deepEqual(row(8), ['Offer Sent', 'Check date: 29 Feb 2024', 'unknown', 'unknown']);
  assert.deepEqual(row(9), ['No status on file', 'No date on file', 'unknown', 'unknown']);
  // Known days first, then the unknown ones.
  const unknown = m.stuck.map((a) => a.overdueDays === null);
  assert.deepEqual(unknown, unknown.slice().sort());
});

test('what a manager cannot clear up still waits for the office', () => {
  const r = run(['Odd One,o@x.com,Plumber,Mike Torres,On Hold,2026-12-01,', 'Smith, Joe,joe@x.com,Plumber,Mike Torres,Offer Sent,2026-11-10,', ',odd@x.com,Plumber,Mike Torres,On Hold,,']);
  assert.ok(r.applications.every((a) => a.outcome === 'review' && !a.passedOn && !a.asks.length));
});

test('a finished candidate with a missing name is still finished', () => {
  assert.equal(run([',z@x.com,Plumber,Mike Torres,Rejected,2026-12-01,']).applications[0].outcome, 'closed');
});

test('once the office fills the detail in, nothing is asked', () => {
  const key = at(run(ROWS), 3).key;
  const a = at(run(ROWS, { overrides: { [key]: { status: 'offer sent' } } }), 3);
  assert.deepEqual([a.outcome, a.passedOn, a.asks], ['stuck', false, []]);
  const b = at(run(ROWS, { cellEdits: { 5: { email: 'bea@x.com' } } }), 5);
  assert.deepEqual([b.outcome, b.asks], ['on-track', []]);
});

test('without the option, these candidates are held for checking as before', () => {
  const r = run(ROWS, { askManager: false });
  for (const line of [3, 4, 5, 6, 7, 8, 9]) assert.equal(at(r, line).outcome, 'review', String(line));
  assert.deepEqual([at(r, 2).outcome, at(r, 2).asks], ['stuck', []]);
});
