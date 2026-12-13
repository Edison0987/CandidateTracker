// Tests for the 13 Dec changes: the majority date rule (QA N4/N5), dates that could be read
// either way held for the office (QA N11), "date is correct" for old dates, and managers whose
// candidates are all finished (decision 34, as changed by the product owner).
'use strict';
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const Core = require('../src/core.js');

const H = 'Candidate Name,Email,Job Title,Hiring Manager,Status,Status Date,Assessment Score\n';
const rows = (dates) => H + dates.map((d, i) => `P${i},p${i}@x.com,Plumber,Mike Torres,Offer Sent,${d},`).join('\n') + '\n';
const run = (text, opts) => Core.analyze(text, Object.assign({ reportDate: '2026-12-12' }, opts || {}));
const iso = (a) => (a.date ? Core.isoDate(a.date) : null);

test('N4: day-first dates with a time count as day-first', () => {
  const r = run(rows(['13/11/2026 09:00', '20/11/2026 10:30', '25/11/2026 14:00', '05/11/2026 08:15']));
  assert.equal(r.stats.dateConvention, 'dmy');
  assert.equal(iso(r.applications.find((a) => a.dateRaw.startsWith('05/11'))), '2026-11-05');
});

test('N5: a day-first file with one month-first typo is still read day-first', () => {
  const r = run(rows(['13/11/2026', '14/11/2026', '15/11/2026', '16/11/2026', '17/11/2026', '11/23/2026']));
  assert.equal(r.stats.dateConvention, 'dmy-suspect');
  assert.equal(r.applications.filter((a) => a.date).length, 5, 'the five day-first dates are read');
  const typo = r.applications.find((a) => a.dateRaw === '11/23/2026');
  assert.equal(typo.outcome, 'review');
  assert.equal(typo.dateProblem, 'month-first');
  assert.deepEqual(typo.dateReadings, ['2026-11-23']);
  assert.match(typo.reviewReasons.join(' '), /would be 23 Nov 2026/);
});

test('a tie, or no evidence, stays month-first', () => {
  assert.equal(run(rows(['11/13/2026', '11/14/2026', '11/15/2026', '13/11/2026', '14/11/2026', '15/11/2026'])).stats.dateConvention, 'mdy-suspect');
  assert.equal(run(rows(['11/05/2026', '10/04/2026'])).stats.dateConvention, 'mdy');
  // Only 2 day-first dates are typos (decision 18), even with no month-first ones.
  assert.equal(run(rows(['13/11/2026', '14/11/2026', '11/05/2026'])).stats.dateConvention, 'mdy-suspect');
});

test('N11: an either-way date in a file that writes dates both ways is not guessed and stays out of the email', () => {
  const r = run(rows(['11/13/2026', '25/11/2026', '05/11/2026']));
  const a = r.applications.find((x) => x.dateRaw === '05/11/2026');
  assert.equal(a.outcome, 'review');
  assert.equal(a.dateProblem, 'ambiguous');
  assert.deepEqual(a.dateReadings, ['2026-05-11', '2026-11-05'], 'month-first reading first in a month-first file');
  const m = r.managers[0];
  assert.ok(!m.stuck.includes(a) && !m.onTrack.includes(a));
  const body = Core.buildEmail(m, r.reportDate, {}).body;
  assert.doesNotMatch(body, /Check the date/);
  assert.match(body, /date being confirmed/);
  // In a pure month-first file the same date is simply read month-first.
  assert.equal(iso(run(rows(['11/13/2026', '05/11/2026'])).applications[1]), '2026-05-11');
});

test('the office picks a date: the candidate is judged on it', () => {
  const text = rows(['11/13/2026', '25/11/2026', '05/11/2026']);
  const key = run(text).applications.find((x) => x.dateRaw === '05/11/2026').key;
  const a = run(text, { overrides: { [key]: { date: '2026-11-05' } } }).applications.find((x) => x.key === key);
  assert.equal(iso(a), '2026-11-05');
  assert.equal(a.dateReadings, null);
  assert.equal(a.outcome, 'stuck');
  assert.ok(a.corrected.includes('status date'));
});

test('an old date the office says is correct is judged normally', () => {
  const text = H + 'Old One,o@x.com,Plumber,Mike Torres,Interview Requested,2025-06-01,\n';
  const before = run(text).applications[0];
  assert.equal(before.outcome, 'review');
  const after = run(text, { overrides: { [before.key]: { dateOk: true } } }).applications[0];
  assert.equal(after.outcome, 'stuck');
  assert.ok(after.daysInStatus > 365);
  assert.ok(after.corrected.includes('old date confirmed'));
});

test('decision 34: a manager whose candidates are all finished gets no email but is listed', () => {
  const r = run(fs.readFileSync(path.join(__dirname, 'fixtures', 'attention.csv'), 'utf8'));
  assert.ok(!r.managers.some((m) => m.name === 'Lisa Park'));
  assert.deepEqual(r.finishedManagers.map((m) => [m.name, m.finished.length]), [['Lisa Park', 2]]);
  // A manager with any open candidate is not in the finished list.
  assert.ok(!r.finishedManagers.some((m) => m.name === 'Dana Wu' || m.name === 'Mike Torres'));
});

test('file notes use the new section name', () => {
  const r = run(rows(['11/13/2026', '25/11/2026', '05/11/2026']));
  assert.ok(r.fileNotes.some((n) => /"Needs your attention"/.test(n)));
  assert.ok(!r.fileNotes.some((n) => /human check/.test(n)));
});
