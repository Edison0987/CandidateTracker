// Decision 64 (product owner, 15 Dec): a candidate with no usable status date (blank, unreadable,
// readable two ways, or after the report date) is stuck until the date is known. No day count is
// invented, and they come last in the manager's list.
const test = require('node:test');
const assert = require('node:assert/strict');
const Core = require('../src/core.js');
const X = require('../src/export.js');

const H = 'Candidate Name,Email,Job Title,Hiring Manager,Status,Status Date,Assessment Score\n';
const run = (rows, opts) => Core.analyze(H + rows.join('\n') + '\n', Object.assign({ reportDate: '2026-12-01', guess: true }, opts));
const find = (r, n) => r.applications.find((a) => a.name === n);

const ROWS = [
  'Bea Blank,b@x.com,Plumber,Mike Torres,Offer Sent,,',
  'Una Unreal,u@x.com,Plumber,Mike Torres,Interview Requested,2026-02-29,',
  'Finn Future,f@x.com,Plumber,Mike Torres,New candidate,2026-12-20,',
  'Late Larry,l@x.com,Plumber,Mike Torres,Offer Sent,2026-11-20,',
  'Very Vera,v@x.com,Plumber,Mike Torres,Offer Sent,2026-11-01,',
  'Ona Track,o@x.com,Plumber,Mike Torres,New candidate,2026-11-30,',
  'Rita Rejected,r@x.com,Plumber,Mike Torres,Rejected,,'
];

test('blank, unreadable and future dates are stuck with no day count; finished candidates are not', () => {
  const r = run(ROWS);
  for (const [n, kind] of [['Bea Blank', 'missing'], ['Una Unreal', 'unreadable'], ['Finn Future', 'future']]) {
    const a = find(r, n);
    assert.equal(a.outcome, 'stuck', n);
    assert.equal(a.undated, true, n);
    assert.equal(a.daysInStatus, null, n);
    assert.equal(a.overdueDays, null, n);
    assert.equal(a.dateIssue.kind, kind, n);
    assert.ok(a.action, 'the usual next step for the status');
  }
  assert.equal(find(r, 'Rita Rejected').outcome, 'closed');
  assert.equal(find(r, 'Ona Track').outcome, 'on-track');
  assert.deepEqual([r.counts.stuck, r.counts.review, r.counts.onTrack, r.counts.closed], [5, 0, 1, 1]);
});

test('they come last, after everyone whose days are known', () => {
  const m = run(ROWS).managers[0];
  assert.deepEqual(m.stuck.map((a) => a.name), ['Very Vera', 'Late Larry', 'Bea Blank', 'Finn Future', 'Una Unreal']);
});

test('the email says so in every form, and never shows "null" or a made-up number', () => {
  const r = run(ROWS), m = r.managers[0];
  const em = Core.buildEmail(m, r.reportDate, {});
  assert.equal(em.subject, 'Follow-up needed: 5 candidates (as of 1 Dec 2026)');
  assert.match(em.body, /3 have a missing or unclear status date and are listed last\./);
  assert.match(em.body, /3\. Bea Blank \(Plumber\) \| Offer Sent, no date on file, waiting time unknown \| /);
  assert.match(em.body, /Finn Future \(Plumber\) \| New candidate, check date: 20 Dec 2026, waiting time unknown/);
  assert.match(em.body, /Una Unreal \(Plumber\) \| Interview Requested, check date: 2026-02-29, waiting time unknown/);
  assert.doesNotMatch(em.body, /Also checking/);
  assert.match(em.html, /No date on file<\/td><td[^>]*>unknown<\/td><td[^>]*>unknown<\/td>/);
  const model = Core.emailModel(m, r.reportDate, {});
  const bea = model.stuck.find((s) => s.name === 'Bea Blank');
  assert.deepEqual([bea.statusDate, bea.wait, bea.overdue], ['No date on file', 'unknown', 'unknown']);
  for (const text of [em.body, em.html, JSON.stringify(model), X.buildPdf(model).data]) assert.doesNotMatch(text, /\bnull\b(?!\])|NaN|undefined/);
});

test('a manager with only undated candidates gets a sensible intro', () => {
  const r = run([ROWS[0]]);
  const em = Core.buildEmail(r.managers[0], r.reportDate, {});
  assert.match(em.body, /1 candidate needs a next step \(as of 1 Dec 2026\)\. The status date is missing or unclear, so the waiting time is not known\./);
  assert.doesNotMatch(em.body, /most overdue first/);
});

test('once the office types the date, the candidate is judged on it', () => {
  const key = find(run(ROWS), 'Bea Blank').key;
  const late = find(run(ROWS, { overrides: { [key]: { date: '2026-11-01' } } }), 'Bea Blank');
  assert.deepEqual([late.outcome, late.undated, late.daysInStatus], ['stuck', false, 30]);
  const recent = find(run(ROWS, { overrides: { [key]: { date: '2026-11-29' } } }), 'Bea Blank');
  assert.deepEqual([recent.outcome, recent.undated], ['on-track', false]);
});

test('a missing date never hides another problem: unknown status or no name is still checked first', () => {
  const r = run(['No Status,n@x.com,Plumber,Mike Torres,,,', ',anon@x.com,Plumber,Mike Torres,Offer Sent,,', 'Odd One,odd@x.com,Plumber,Mike Torres,On Hold,,']);
  assert.ok(r.applications.every((a) => a.outcome === 'review' && !a.undated));
  assert.ok(r.applications.every((a) => a.reviewReasons.some((x) => /No status date/.test(x))), 'the missing date is named too');
});

test('a retake with no date keeps its own next step', () => {
  const rows = ['Ray Retake,ray@x.com,Plumber,Mike Torres,Assessment Completed,,'];
  const key = run(rows).applications[0].key;
  const a = run(rows, { overrides: { [key]: { scoreFlag: 'retake' } } }).applications[0];
  assert.deepEqual([a.outcome, a.undated, a.shortAction], ['stuck', true, 'Arrange a retake']);
});
