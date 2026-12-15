/*
 * Regression tests for the independent QA review (qa/TEST-PLAN.md, 12 Dec 2026).
 * One test per finding, named by the QA probe ID, so each case stays fixed.
 * Run:  npm test
 */
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const Core = require('../src/core.js');

const H = 'Candidate Name,Email,Job Title,Hiring Manager,Status,Status Date,Assessment Score\n';
const RD = '2026-12-01';
const run = (csv, opts) => Core.analyze(csv, Object.assign({ reportDate: RD }, opts));
const sample = fs.readFileSync(path.join(__dirname, '..', 'data', 'sample.csv'), 'utf8');

// ---------------------------------------------------------------- critical
test('CS-04: a stray quote mark in a name does not swallow the rows after it', () => {
  const rows = ['A B,a@x.com,Plumber,Mike Torres,Offer Sent,2026-11-10,', 'Pipe 5" Guy,p@x.com,Plumber,Mike Torres,Offer Sent,2026-11-10,']
    .concat(Array.from({ length: 20 }, (_, i) => `C${i} D,c${i}@x.com,Plumber,Mike Torres,Offer Sent,2026-11-10,`));
  const r = run(H + rows.join('\n') + '\n');
  assert.equal(r.counts.dataRows, 22);
  assert.equal(r.applications.find((a) => a.name.startsWith('Pipe')).name, 'Pipe 5" Guy', 'the quote is kept as text');
  assert.equal(r.counts.mergedLines, 0);
});

test('CS-04b: a quote that opens a value and never closes is reported, and swallowed lines are counted', () => {
  const rows = ['A B,a@x.com,Plumber,Mike Torres,Offer Sent,2026-11-10,', '"Broken,b@x.com,Plumber,Mike Torres,Offer Sent,2026-11-10,']
    .concat(Array.from({ length: 5 }, (_, i) => `C${i} D,c${i}@x.com,Plumber,Mike Torres,Offer Sent,2026-11-10,`));
  const r = run(H + rows.join('\n') + '\n');
  // 7 lines after the header: 1 good row + 1 row that swallowed the 5 after it.
  assert.equal(r.counts.linesAfterHeader, 7);
  assert.equal(r.counts.dataRows + r.counts.blankRows + r.counts.mergedLines, 7, 'every line accounted for');
  assert.ok(r.counts.mergedLines >= 5);
  assert.ok(r.fileNotes.some((n) => /swallowed/.test(n)));
  const broken = r.applications.find((a) => a.malformed);
  assert.equal(broken.outcome, 'review');
  assert.match(broken.reviewReasons.join(), /read as one row because of a quote mark/);
});

test('DU-02/03/04: different people sharing an email and job are kept apart and flagged', () => {
  const r1 = run(H + 'Ana Kim,family@x.com,Plumber,Mike Torres,Offer Sent,2026-11-20,\nBen Kim,family@x.com,Plumber,Mike Torres,Offer Sent,2026-11-20,\n');
  assert.equal(r1.applications.length, 2);
  assert.ok(r1.applications.every((a) => a.warnings.some((w) => /Shares the email family@x\.com/.test(w))));
  // "n/a" is a placeholder: treated as no email, so never merged.
  const r2 = run(H + 'Ana Kim,n/a,Plumber,Mike Torres,Interview Requested,2026-11-15,\nBen Ross,N/A,Plumber,Mike Torres,Offer Sent,2026-11-20,\n');
  assert.deepEqual(r2.applications.map((a) => a.name).sort(), ['Ana Kim', 'Ben Ross']);
  assert.ok(r2.applications.every((a) => a.email === ''));
  // Forward progression with different names is two people, not one person moving on.
  const r3 = run(H + 'Ana Kim,shared@x.com,Plumber,Mike Torres,New candidate,2026-11-10,\nBen Ross,shared@x.com,Plumber,Mike Torres,Interview Requested,2026-11-20,\n');
  assert.equal(r3.applications.length, 2);
});

test('DU-07: rows identical except one blank manager are merged, keeping the manager', () => {
  const a = run(H + 'X Y,xy@x.com,Plumber,Mike Torres,Offer Sent,2026-11-10,\nX Y,xy@x.com,Plumber,,Offer Sent,2026-11-10,\n').applications;
  assert.equal(a.length, 1);
  assert.equal(a[0].outcome, 'stuck');
  assert.equal(a[0].assignedManager, 'Mike Torres');
});

// ---------------------------------------------------------------- high
test('HM-06: a manager picked for a row with no email cannot land on a different person next week', () => {
  const k = run(H + 'Jo King,,Plumber,,Offer Sent,2026-11-10,\n').applications[0].key;
  const a = run(H + 'Someone New,,Electrician,,Offer Sent,2026-11-20,\n', { assignments: { [k]: 'Mike Torres' } }).applications[0];
  assert.notEqual(a.assignedManager, 'Mike Torres');
  // ...but the same person on the same line keeps it within the same file.
  const same = run(H + 'Jo King,,Plumber,,Offer Sent,2026-11-10,\n', { assignments: { [k]: 'Mike Torres' } }).applications[0];
  assert.equal(same.assignedManager, 'Mike Torres');
});

test('HM-01: placeholder managers (N/A, TBD, -, Unassigned, none) mean "no manager", not a person', () => {
  const r = run(H + ['N/A', 'TBD', '-', 'Unassigned', 'none'].map((m, i) => `P${i} Q,p${i}@x.com,Plumber,${m},Offer Sent,2026-11-10,`).join('\n') + '\n');
  assert.equal(r.managers.length, 0);
  assert.equal(r.unassigned.length, 5);
  assert.ok(r.fileNotes.some((n) => /5 values such as "N\/A"/.test(n) && /5 in Hiring Manager/.test(n)));
});

test('DT-22: dates in a day-first (DD/MM) file', () => {
  // Real day-first export: plenty of dates only valid day-first -> read day-first, either-way dates marked.
  const uk = run(H + ['25/11/2026', '13/11/2026', '20/11/2026', '05/11/2026'].map((d, i) => `P${i},p${i}@x.com,Plumber,M,New candidate,${d},`).join('\n') + '\n');
  const five = uk.applications.find((a) => a.dateRaw === '05/11/2026');
  assert.equal(Core.isoDate(five.date), '2026-11-05');
  assert.ok(five.warnings.some((w) => /read day-first/.test(w)));
  assert.ok(uk.fileNotes.some((n) => /written day-first/.test(n)));
  // Only one or two day-first dates (likely typos): month-first, but either-way dates are marked "check".
  const typo = run(H + 'A One,a@x.com,Plumber,Mike Torres,Offer Sent,25/11/2026,\nB Two,b@x.com,Plumber,Mike Torres,Offer Sent,05/11/2026,\n');
  const b = typo.applications.find((a) => a.name === 'B Two');
  assert.ok(b.undated || b.warnings.some((w) => /day-first|other way round/.test(w)));
  // 25/11/2026 can only be 25 Nov: read, not held (product owner, 13 Dec, decision 45; was dateProblem 'day-first').
  assert.equal(Core.isoDate(typo.applications.find((a) => a.name === 'A One').date), '2026-11-25');
  // Both kinds common: either-way dates are not guessed.
  const mixed = run(H + ['25/11/2026', '13/11/2026', '20/11/2026', '11/25/2026', '11/13/2026', '11/20/2026', '05/11/2026']
    .map((d, i) => `P${i},p${i}@x.com,Plumber,M,New candidate,${d},`).join('\n') + '\n');
  assert.equal(mixed.applications.find((a) => a.dateRaw === '05/11/2026').undated, true);
  // The sample (month-first, 11/30/2026) is unaffected.
  assert.equal(run(sample).stats.dateConvention, 'mdy');
});

test('DT-21: an implausibly old date (1/1/1970) is flagged, not 20,000 days overdue', () => {
  const a = run(H + 'Old Date,o@x.com,Plumber,M,Interview Requested,1/1/1970,\n').applications[0];
  assert.equal(a.outcome, 'review');
  assert.equal(a.daysInStatus, null);
  assert.match(a.reviewReasons.join(), /more than a year before the report date/);
  // A recent date is unaffected.
  assert.equal(run(H + 'Fine,f@x.com,Plumber,M,Interview Requested,2026-06-01,\n').applications[0].outcome, 'stuck');
});

test('DT-23: "11/12/0026" is not read as 2026 (only two-digit years mean 20xx)', () => {
  assert.equal(Core.parseDate('11/12/0026').date, null);
  assert.equal(Core.isoDate(Core.parseDate('11/12/26').date), '2026-11-12');
  assert.equal(Core.parseDate('12 Nov 0026').date, null);
});

test('CS-05: an unquoted comma in a name sends the row to review and creates no fake manager', () => {
  const r = run(H + 'Smith, Joe,joe@x.com,Plumber,Mike Torres,Offer Sent,2026-11-10,\n');
  const a = r.applications[0];
  assert.equal(a.outcome, 'review');
  assert.ok(a.notes.some((n) => /more values/.test(n)));
  assert.ok(!r.managers.some((m) => m.name === 'Plumber'), 'no "Plumber" manager');
  assert.equal(a.assignedManager, '');
  assert.equal(a.rawManager, 'Plumber', 'what the shifted column said is kept for reference');
});

test('CS-11: a "Hiring Manager Name" heading is recognised', () => {
  const r = run('Candidate Name,Email,Job Title,Hiring Manager Name,Status,Status Date\nA B,a@x.com,Plumber,Mike Torres,Offer Sent,2026-11-10\n');
  assert.equal(r.applications[0].assignedManager, 'Mike Torres');
  // ...but a manager EMAIL column is not mistaken for the manager.
  const r2 = run('Candidate Name,Email,Job Title,Hiring Manager Email,Status,Status Date\nA B,a@x.com,Plumber,mike@x.com,Offer Sent,2026-11-10\n');
  assert.equal(r2.applications[0].assignedManager, '');
});

test('D9: an "Assigned To" heading is read as the hiring manager', () => {
  const r = run('Candidate Name,Email,Job Title,Assigned To,Status,Status Date\nA B,a@x.com,Plumber,Mike Torres,Offer Sent,2026-11-10\n');
  assert.equal(r.applications[0].assignedManager, 'Mike Torres');
});

test('D11: "Interview Scheduled" does not assume the interview has happened (the export has no interview date)', () => {
  const rule = Core.DEFAULT_RULES.statuses['interview scheduled'];
  assert.doesNotMatch(rule.action, /^Confirm the interview happened/);
  assert.match(rule.action, /Check the interview date/);
});

test('HM-03: manager names differing only by punctuation are one person; look-alikes are warned about', () => {
  const r = run(H + 'A B,a@x.com,Plumber,Mike Torres,Offer Sent,2026-11-10,\nC D,c@x.com,Plumber,Mike Torres.,Offer Sent,2026-11-10,\n');
  assert.equal(r.managers.length, 1);
  const r2 = run(H + 'A B,a@x.com,Plumber,Mike Torres,Offer Sent,2026-11-10,\nC D,c@x.com,Plumber,M. Torres,Offer Sent,2026-11-10,\nE F,e@x.com,Plumber,"Torres, Mike",Offer Sent,2026-11-10,\n');
  assert.ok(r2.fileNotes.some((n) => /might be the same person: .*M\. Torres/.test(n)));
  assert.ok(r2.fileNotes.some((n) => /might be the same person: .*Torres, Mike/.test(n)));
});

test('Hired and Withdrawn are finished statuses by default, like Rejected', () => {
  const r = run(H + 'H I,h@x.com,Plumber,M,Hired,2026-11-10,\nW X,w@x.com,Plumber,M,Withdrawn,2026-11-10,\nR S,r@x.com,Plumber,M,Rejected,2026-11-10,\n');
  assert.deepEqual(r.applications.map((a) => a.outcome), ['closed', 'closed', 'closed']);
  // A status nobody has set up (On Hold) still goes to review.
  assert.equal(run(H + 'O P,o@x.com,Plumber,M,On Hold,2026-11-10,\n').applications[0].outcome, 'review');
});

// ---------------------------------------------------------------- medium
test('HM-07: on-track candidates with no manager are listed in "No hiring manager", not just counted', () => {
  const r = run(H + 'On Track,o@x.com,Plumber,,Offer Sent,2026-11-30,\n');
  assert.equal(r.applications[0].outcome, 'on-track');
  assert.ok(r.unassigned.includes(r.applications[0]));
});

test('EM-03: the email gives the real reason a record is being checked', () => {
  const r = run(sample);
  const em = Core.buildEmail(r.managers.find((m) => m.name === 'Mike Torres'), r.reportDate);
  const line = em.body.split('\n').find((l) => /Also checking/.test(l));
  assert.match(line, /Tara Reyes \(HVAC Technician\): conflicting records/);
  // Without a date she is in the stuck list now, not "being checked" (decision 64).
  assert.doesNotMatch(line, /Carla Nguyen/);
  assert.match(em.body, /\n\d+\. Carla Nguyen \(HVAC Technician\) \| Interview Scheduled, no date on file, waiting time unknown \|/);
  assert.doesNotMatch(line, /missing details/);
});

test('EM-04: "Send Assessment" does not claim the assessment was sent', () => {
  const rule = Core.DEFAULT_RULES.statuses['send assessment'];
  assert.doesNotMatch(rule.reason, /^Assessment sent/i);
  assert.match(rule.action, /Check the assessment invitation was sent/);
});

test('EM-05: a manager with nobody stuck gets a sensible subject', () => {
  const r = run(H + 'A B,a@x.com,Plumber,Mike Torres,Offer Sent,2026-11-30,\n');
  const em = Core.buildEmail(r.managers[0], r.reportDate);
  assert.equal(em.subject, 'No follow-ups needed: 1 candidate on track (as of 1 Dec 2026)');
});

test('EM-06: a manager written "Torres, Mike" is greeted "Hi Mike,"', () => {
  const r = run(H + 'A B,a@x.com,Plumber,"Torres, Mike",Offer Sent,2026-11-10,\n');
  assert.match(Core.buildEmail(r.managers[0], r.reportDate).body, /^Hi Mike,/);
});
