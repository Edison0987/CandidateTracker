/*
 * Automated checks for the stuck-candidate logic.
 * Run:  node --test tests/
 * Uses only Node's built-in test runner (Node 18+); nothing to install.
 */
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const Core = require('../src/core.js');
const { makeLargeCsv } = require('./make-large-file.js');

const ROOT = path.join(__dirname, '..');
const read = (p) => fs.readFileSync(path.join(ROOT, p), 'utf8');
const REPORT = '2026-12-01';
const run = (p, opts) => Core.analyze(read(p), Object.assign({ reportDate: REPORT }, opts));
const find = (r, name, job) => r.applications.find((a) => a.name === name && (!job || a.job === job));

// "No application may be silently discarded": every non-blank data row must end
// up in exactly one application, and every application in exactly one outcome.
function assertNothingDropped(r) {
  // Rows the office manager deleted are the only ones allowed outside an application.
  const lines = r.applications.flatMap((a) => a.lines).concat((r.removed || []).map((x) => x.line));
  assert.equal(r.counts.removedRows || 0, (r.removed || []).length, 'removed rows are counted');
  assert.equal(lines.length, r.counts.dataRows, 'every data row belongs to an application or was removed by the user');
  assert.equal(new Set(lines).size, lines.length, 'no row is counted twice');
  const c = r.counts;
  assert.equal(c.stuck + c.onTrack + c.closed + c.review, c.applications, 'every application has exactly one outcome');
  // Every application that is not closed is listed somewhere: under its manager, or in "No hiring manager".
  const listed = r.managers.reduce((n, m) => n + m.stuck.length + m.review.length + m.onTrack.length, 0) + r.unassigned.length;
  assert.equal(listed, c.stuck + c.review + c.onTrack, 'every open application is in a manager list or the unassigned list');
  // Every line of the file is a data row, a blank row, or a line swallowed into a row.
  assert.equal(c.dataRows + c.blankRows + c.mergedLines + (c.wrappedLines || 0), c.linesAfterHeader, 'every line of the file is accounted for');
}

// ---------------------------------------------------------------- sample file
test('sample export: counts and nothing dropped', () => {
  const r = run('data/sample.csv');
  assert.equal(r.fatal, null);
  assert.deepEqual(r.counts, {
    dataRows: 47, blankRows: 0, duplicateRowsMerged: 1, removedRows: 0, applications: 44,
    stuck: 28, onTrack: 10, closed: 4, review: 2,   // the 5 without a status date are stuck (decision 64)
    unassigned: 10,            // 6 stuck/to check + 4 on track, all Electrician
    mergedLines: 0, wrappedLines: 0, linesAfterHeader: 47
  });
  assertNothingDropped(r);
  assert.deepEqual(r.managers.map((m) => [m.name, m.stuck.length]), [['Dana Wu', 15], ['Mike Torres', 7]]);
});

test('sample export: reading facts for the upload log add up', () => {
  const r = run('data/sample.csv');
  const s = r.stats;
  assert.equal(s.delimiter, ',');
  assert.equal(s.physicalRows, 48); // header + 47 rows
  assert.deepEqual(s.dateProblems, { missing: 5 });
  const formats = Object.values(s.dateFormats).reduce((a, b) => a + b, 0);
  assert.equal(formats + 5, r.counts.dataRows, 'every row has either a read date or a date problem');
  assert.ok(s.dateFormats['YYYY-MM-DD'] && s.dateFormats['MM/DD/YYYY'] && s.dateFormats['D Mon YYYY']);
});

test('sample export: hand-checked candidates', () => {
  const r = run('data/sample.csv');
  // 2026-11-10 -> 2026-12-01 = 21 days, Interview Scheduled (>7) => stuck
  const kai = find(r, 'Kai Lopez');
  assert.equal(kai.outcome, 'stuck'); assert.equal(kai.daysInStatus, 21); assert.equal(kai.assignedManager, 'Dana Wu');
  // 11/12/2026 is month-first: 12 Nov => 19 days
  assert.equal(find(r, 'Nia Brown').daysInStatus, 19);
  // "12 Nov 2026" written-month format, and exact duplicate (lines 5 and 47) merged
  const hana = find(r, 'Hana Lee');
  assert.deepEqual(hana.lines, [5, 47]); assert.equal(hana.outcome, 'stuck');
  // Assessment Completed 28 Nov => 3 days > 2 => stuck
  assert.equal(find(r, 'Carla Patel').outcome, 'stuck');
  // Interview Scheduled 25 Nov => 6 days => on track
  assert.equal(find(r, 'Ivan Santos', 'Plumber').outcome, 'on-track');
  // Rejected is never stuck
  assert.equal(find(r, 'Jade Lee').outcome, 'closed');
});

test('sample export: backwards status moves go to review, not to a manager list', () => {
  const r = run('data/sample.csv');
  const tara = find(r, 'Tara Reyes');
  assert.equal(tara.outcome, 'review');
  assert.match(tara.reviewReasons[0], /went backwards.*Offer Sent.*New candidate/);
  const rosa = find(r, 'Rosa Lopez', 'Plumber');
  assert.equal(rosa.outcome, 'review');
  assert.deepEqual(rosa.lines, [6, 48]);
  // ...but her separate HVAC application is still judged on its own
  assert.equal(find(r, 'Rosa Lopez', 'HVAC Technician').outcome, 'stuck');
});

test('sample export: missing dates count as stuck, with no invented day count (decision 64)', () => {
  const r = run('data/sample.csv');
  for (const name of ['Lena Lee', 'Carla Nguyen', 'Pia Lee', 'Quinn Santos']) {
    const app = r.applications.find((a) => a.name === name && !a.dateRaw);
    assert.equal(app.outcome, 'stuck', name);
    assert.equal(app.undated, true, name);
    assert.equal(app.daysInStatus, null, name);
    assert.equal(app.overdueDays, null, name);
  }
});

test('sample export: all Electrician rows have no manager and are listed as unassigned', () => {
  const r = run('data/sample.csv');
  assert.ok(r.unassigned.length > 0);
  assert.ok(r.unassigned.every((a) => a.job === 'Electrician'));
  assert.ok(r.unassigned.some((a) => a.outcome === 'on-track'), 'on-track candidates with no manager are listed, not just counted');
  assert.ok(r.unassigned.some((a) => a.undated), 'candidates without a date or a manager are listed too');
});

test('sample export: score/status mismatches are flagged without changing the verdict', () => {
  const r = run('data/sample.csv');
  const nia = find(r, 'Nia Brown');
  assert.equal(nia.outcome, 'stuck');
  assert.match(nia.warnings.join(), /assessment score \(72\).*Send Assessment/);
  assert.match(find(r, 'Rosa Lopez', 'HVAC Technician').warnings.join(), /no assessment score/);
});

test('sample export: same person applying to several jobs is reported and each job judged separately', () => {
  const r = run('data/sample.csv');
  const lena = r.multiJobCandidates.find((m) => m.name === 'Lena Lee');
  assert.deepEqual(lena.jobs.sort(), ['Electrician', 'HVAC Technician', 'Plumber']);
  assert.equal(r.applications.filter((a) => a.name === 'Lena Lee').length, 3);
});

test('columns in a different order give the same result', () => {
  const parsed = Core.parseCsv(read('data/sample.csv'));
  const order = [6, 3, 0, 5, 2, 4, 1]; // shuffled
  const shuffled = parsed.rows.map((row) => order.map((i) => row[i] || '').map((v) => (/[",]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v)).join(',')).join('\n');
  const a = run('data/sample.csv');
  const b = Core.analyze(shuffled, { reportDate: REPORT });
  assert.deepEqual(b.counts, a.counts);
  assert.deepEqual(b.managers.map((m) => m.stuck.map((x) => x.name)), a.managers.map((m) => m.stuck.map((x) => x.name)));
});

// ---------------------------------------------------------------- thresholds
test('threshold boundary: exactly 7 days is not stuck, 8 days is', () => {
  const csv = 'Candidate Name,Email,Job Title,Hiring Manager,Status,Status Date\n' +
    'Seven,s@x.com,Plumber,M,New candidate,2026-11-24\n' +
    'Eight,e@x.com,Plumber,M,New candidate,2026-11-23\n' +
    'Two,t@x.com,Plumber,M,Assessment Completed,2026-11-29\n' +
    'Three,h@x.com,Plumber,M,Assessment Completed,2026-11-28\n' +
    'IR3,i3@x.com,Plumber,M,Interview Requested,2026-11-28\n' +
    'IR4,i4@x.com,Plumber,M,Interview Requested,2026-11-27\n' +
    'Today,d@x.com,Plumber,M,Assessment Completed,2026-12-01\n';
  const r = Core.analyze(csv, { reportDate: REPORT });
  const out = Object.fromEntries(r.applications.map((a) => [a.name, a.outcome]));
  assert.deepEqual(out, { Seven: 'on-track', Eight: 'stuck', Two: 'on-track', Three: 'stuck', IR3: 'on-track', IR4: 'stuck', Today: 'on-track' });
});

test('thresholds can be changed', () => {
  const rules = Core.cloneRules(Core.DEFAULT_RULES);
  rules.statuses['assessment completed'].thresholdDays = 10;
  const r = run('data/sample.csv', { rules });
  assert.equal(find(r, 'Carla Patel').outcome, 'on-track');
  assert.equal(find(r, 'Omar Patel').outcome, 'stuck'); // 12 days
  // defaults untouched
  assert.equal(Core.DEFAULT_RULES.statuses['assessment completed'].thresholdDays, 2);
});

test('report date defaults to today and can be changed', () => {
  const today = Core.toReportDate();
  const now = new Date();
  assert.equal(Core.isoDate(today), `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`);
  const early = run('data/sample.csv', { reportDate: '2026-11-20' });
  assert.equal(find(early, 'Kai Lopez').daysInStatus, 10);
  assert.equal(find(early, 'Tara Smith').undated, true, 'a date after the report date is never counted in days');
});

// ---------------------------------------------------------------- dates
test('date formats', () => {
  const cases = {
    '2026-11-10': '2026-11-10', '2026/11/10': '2026-11-10', '11/10/2026': '2026-11-10', '1/5/2026': '2026-01-05',
    '11/12/26': '2026-11-12', '12 Nov 2026': '2026-11-12', '12-Nov-2026': '2026-11-12', '12 November 2026': '2026-11-12',
    'Nov 12, 2026': '2026-11-12', 'November 12th, 2026': '2026-11-12', 'Thu, 12 Nov 2026': '2026-11-12',
    '2026-11-10T14:05:00Z': '2026-11-10', '2026-11-10 09:30': '2026-11-10', ' 2026-11-10 ': '2026-11-10'
  };
  for (const [input, want] of Object.entries(cases)) {
    assert.equal(Core.isoDate(Core.parseDate(input).date), want, input);
  }
  assert.equal(Core.parseDate('').problem, 'missing');
  assert.equal(Core.parseDate('25/11/2026').problem, 'day-first');
  assert.equal(Core.parseDate('31/02/2026').problem, 'invalid');
  assert.equal(Core.parseDate('2026-02-30').problem, 'invalid');
  assert.equal(Core.parseDate('next tuesday').problem, 'unrecognised');
  assert.equal(Core.parseDate('46336').problem, 'unrecognised');
});

// ---------------------------------------------------------------- messy file
test('messy file: reordered/extra columns, BOM, quotes, blank lines, bad rows', () => {
  const r = run('tests/fixtures/messy.csv');
  assert.equal(r.fatal, null);
  assertNothingDropped(r);
  assert.equal(r.counts.blankRows, 1);
  assert.match(r.fileNotes.join(), /ignored.*Source/);
  assert.match(r.fileNotes.join(), /Mike Torres \/ mike torres/);
  // quoted comma inside a name survives
  assert.equal(find(r, 'Smith, Jr., Joe').outcome, 'stuck');
  // manager spelling variants are one manager, shown with the usual spelling
  assert.equal(find(r, 'Amy Wong').assignedManager, 'Mike Torres');
  assert.equal(r.managers.filter((m) => /mike torres/i.test(m.name)).length, 1);
  // status with odd case/spaces is understood
  assert.equal(find(r, 'Amy Wong').statusLabel, 'Assessment Completed');
});

test('messy file: problems go to review with a plain reason', () => {
  const r = run('tests/fixtures/messy.csv');
  const reason = (n) => find(r, n).reviewReasons.join(' ');
  // 25/11/2026 in a month-first file can only be 25 Nov: read, with a note (decision 45).
  assert.notEqual(find(r, 'Di Evans').outcome, 'review');
  assert.match(find(r, 'Di Evans').notes.join(' '), /read as 25 Nov 2026/);
  // No usable date: stuck, with the plain reason kept (decision 64).
  assert.match(find(r, 'Ed Ford').dateIssue.text, /not a real date/);
  assert.match(find(r, 'Flo Gray').dateIssue.text, /does not recognise/);
  assert.match(find(r, 'Gus Hill').dateIssue.text, /after the report date/);
  for (const n of ['Ed Ford', 'Flo Gray', 'Gus Hill']) assert.ok(find(r, n).outcome === 'stuck' && find(r, n).undated, n);
  assert.match(reason('Hal Ito'), /Unknown status "On Hold"/);
  assert.match(reason('Ida Jones'), /No status/);
  assert.match(reason('Ned Oh'), /Conflicting rows.*do not show which is current/);
  for (const n of ['Hal Ito', 'Ida Jones', 'Ned Oh']) {
    assert.equal(find(r, n).outcome, 'review', n);
  }
  // Rejected with no date is still simply closed (no date needed)
  assert.equal(find(r, 'Max Ng').outcome, 'closed');
});

test('messy file: duplicates and identity rules', () => {
  const r = run('tests/fixtures/messy.csv');
  // same email+job, differing only by spaces/case => merged
  const lu = r.applications.filter((a) => a.email === 'lu.moe@example.com');
  assert.equal(lu.length, 1); assert.deepEqual(lu[0].lines, [16, 17]);
  // forward progression on different dates => latest wins, noted
  const ola = find(r, 'Ola Pak');
  assert.equal(ola.statusLabel, 'Assessment Completed'); assert.match(ola.notes.join(), /replaced by the latest/);
  // no email => never auto-merged, but warned as a possible duplicate
  const jo = r.applications.filter((a) => a.name === 'Jo King');
  assert.equal(jo.length, 2);
  assert.ok(jo.every((a) => /Possibly the same person/.test(a.warnings.join())));
  // no job title => not merged, noted
  assert.match(find(r, 'Kim Lam').notes.join(), /No job title/);
});

test('messy file: short and long rows are kept and explained', () => {
  const r = run('tests/fixtures/messy.csv');
  assert.match(find(r, 'Pat Qi').notes.join(), /fewer values/);
  assert.match(find(r, 'Ray Ru').notes.join(), /more values/);
  assert.ok(r.unassigned.includes(find(r, 'Pat Qi')));
});

// ---------------------------------------------------------------- bad files
test('empty, blank, header-only and wrong files give a clear message, never a crash', () => {
  assert.match(run('tests/fixtures/empty.csv').fatal, /empty/);
  assert.match(run('tests/fixtures/whitespace-only.csv').fatal, /empty/);
  assert.match(run('tests/fixtures/header-only.csv').fatal, /headings but no candidate rows/);
  assert.match(run('tests/fixtures/missing-columns.csv').fatal, /missing these columns: Status Date/);
  assert.match(Core.analyze('PK\u0003\u0004binary', {}).fatal, /Excel/);
  assert.match(Core.analyze(null, {}).fatal, /empty/);
});

test('semicolon-separated export is read', () => {
  const r = run('tests/fixtures/semicolon.csv');
  assert.equal(r.fatal, null);
  assert.equal(find(r, 'Ana Kim').outcome, 'stuck');
  assert.match(r.fileNotes.join(), /semicolons/);
});

test('CSV parser handles quotes, escaped quotes and line breaks inside fields', () => {
  const p = Core.parseCsv('a,b\r\n"x, y","he said ""hi"""\n"multi\nline",z');
  assert.deepEqual(p.rows, [['a', 'b'], ['x, y', 'he said "hi"'], ['multi\nline', 'z']]);
  assert.deepEqual(p.lines, [1, 2, 3]);
});

// ---------------------------------------------------------------- managers
test('manual assignment and job defaults fill blanks but never override the file', () => {
  const base = run('data/sample.csv');
  const ben = find(base, 'Ben Kim');
  const withJob = run('data/sample.csv', { jobDefaults: { electrician: 'Sam Ortiz' } });
  assert.equal(withJob.counts.unassigned, 0);
  assert.equal(find(withJob, 'Ben Kim').assignedManager, 'Sam Ortiz');
  assert.equal(find(withJob, 'Ben Kim').managerSource, 'job-default');
  assert.equal(find(withJob, 'Kai Lopez').assignedManager, 'Dana Wu', 'file value kept');
  assert.ok(withJob.managers.some((m) => m.name === 'Sam Ortiz' && m.stuck.length === 6));

  const one = run('data/sample.csv', { assignments: { [ben.key]: 'Dana Wu' }, jobDefaults: { electrician: 'Sam Ortiz' } });
  assert.equal(find(one, 'Ben Kim').assignedManager, 'Dana Wu', 'one-off pick beats job default');
  assert.equal(find(one, 'Ben Kim').managerSource, 'assigned');
});

// ---------------------------------------------------------------- corrections
test('corrections fill missing fields without touching the file, and change the verdict', () => {
  const base = run('data/sample.csv');
  const carla = find(base, 'Carla Nguyen');           // Interview Scheduled, no date -> stuck, days unknown
  const rosa = find(base, 'Rosa Lopez', 'HVAC Technician'); // Assessment Completed, no score
  assert.equal(carla.undated, true);

  const fixed = run('data/sample.csv', {
    overrides: {
      [carla.key]: { date: '2026-11-20' },
      [rosa.key]: { score: '77' }
    }
  });
  const carla2 = find(fixed, 'Carla Nguyen');
  assert.equal(carla2.outcome, 'stuck');
  assert.equal(carla2.undated, false);
  assert.equal(carla2.daysInStatus, 11);
  assert.deepEqual(carla2.corrected, ['status date']);
  assert.equal(carla2.original.dateRaw, '', 'what the file said is kept');
  const rosa2 = find(fixed, 'Rosa Lopez', 'HVAC Technician');
  assert.equal(rosa2.scoreRaw, '77');
  assert.ok(!rosa2.warnings.some((w) => /no assessment score/.test(w)), 'warning gone once a score is given');
  assert.equal(fixed.counts.stuck, base.counts.stuck, 'stuck before and after, now with a day count');
  assertNothingDropped(fixed);
  // other candidates untouched
  assert.deepEqual(find(fixed, 'Kai Lopez').corrected, []);
});

test('corrections: missing status can be filled in', () => {
  const base = run('tests/fixtures/messy.csv');
  const ida = find(base, 'Ida Jones'); // no status
  assert.match(ida.reviewReasons.join(), /No status/);
  const fixed = run('tests/fixtures/messy.csv', { overrides: { [ida.key]: { status: 'new candidate' } } });
  const ida2 = find(fixed, 'Ida Jones');
  assert.equal(ida2.statusLabel, 'New candidate');
  assert.equal(ida2.outcome, 'stuck'); // 2026-11-10 -> 21 days
  assert.deepEqual(ida2.corrected, ['status']);
  // an invalid typed date is ignored rather than guessed
  const bad = run('tests/fixtures/messy.csv', { overrides: { [find(base, 'Flo Gray').key]: { date: 'soon' } } });
  assert.equal(find(bad, 'Flo Gray').undated, true);
});

test('rows that disagree: offered as choices, and the picked row is used', () => {
  const base = run('data/sample.csv');
  const rosa = find(base, 'Rosa Lopez', 'Plumber');
  assert.equal(rosa.conflict, true);
  assert.deepEqual(rosa.conflictRows.map((r) => [r.line, r.statusRaw]), [[6, 'Interview Scheduled'], [48, 'New candidate']]);

  // Pick the older row (line 6): Interview Scheduled on 17 Nov -> 14 days -> stuck.
  const fixed = run('data/sample.csv', { rowChoices: { [rosa.key]: 6 } });
  const rosa2 = find(fixed, 'Rosa Lopez', 'Plumber');
  assert.equal(rosa2.conflict, false);
  assert.equal(rosa2.outcome, 'stuck');
  assert.equal(rosa2.statusLabel, 'Interview Scheduled');
  assert.equal(rosa2.daysInStatus, 14);
  assert.deepEqual(rosa2.lines, [6, 48], 'both rows still accounted for');
  assert.equal(fixed.counts.review, base.counts.review - 1);
  assertNothingDropped(fixed);
  // The manager's email says which record was used.
  const mike = fixed.managers.find((m) => m.name === 'Mike Torres');
  const em = Core.buildEmail(mike, fixed.reportDate);
  assert.match(em.body, /Rosa Lopez \(Plumber\)[^\n]*\n {3}Note: 2 records found; using Interview Scheduled \(17 Nov 2026\)/);
  assert.match(em.html, /2 records found; using Interview Scheduled \(17 Nov 2026\)/);

  // Pick the newer row for Tara (line 24): New candidate on 30 Nov -> 1 day -> on track.
  const tara = find(base, 'Tara Reyes');
  const t2 = find(run('data/sample.csv', { rowChoices: { [tara.key]: 24 } }), 'Tara Reyes');
  assert.equal(t2.outcome, 'on-track');
  assert.equal(t2.statusLabel, 'New candidate');

  // A line that is not one of the rows is ignored (still needs a check).
  assert.equal(find(run('data/sample.csv', { rowChoices: { [tara.key]: 3 } }), 'Tara Reyes').outcome, 'review');
});

test('people with more than one row are grouped, with what the tool did with each row', () => {
  const r = run('data/sample.csv');
  const byName = Object.fromEntries(r.multiRow.map((p) => [p.name, p]));
  assert.deepEqual(Object.keys(byName), ['Eli Kim', 'Hana Lee', 'Ivan Santos', 'Lena Lee', 'Pia Lee', 'Rosa Lopez', 'Tara Reyes']);
  assert.equal(byName['Lena Lee'].apps.length, 3);
  assert.equal(byName['Hana Lee'].apps[0].rowHandling.kind, 'merged');
  assert.match(byName['Hana Lee'].apps[0].rowHandling.text, /2 identical rows merged into 1 \(lines 5, 47\)/);
  assert.equal(byName['Tara Reyes'].apps[0].rowHandling.kind, 'conflict');
  const rosa = byName['Rosa Lopez'];
  assert.equal(rosa.rowCount, 3);
  assert.deepEqual(rosa.apps.map((a) => a.rowHandling.kind).sort(), ['conflict', 'separate']);
  // Everyone with a single row is left out.
  assert.ok(!byName['Kai Lopez']);
  // Once a row is picked, the conflict shows as resolved.
  const key = rosa.apps.find((a) => a.job === 'Plumber').key;
  const r2 = run('data/sample.csv', { rowChoices: { [key]: 6 } });
  assert.equal(r2.multiRow.find((p) => p.name === 'Rosa Lopez').apps.find((a) => a.job === 'Plumber').rowHandling.kind, 'resolved');
});

test('every row of a person with several rows is listed for review, with possible errors marked', () => {
  const r = run('data/sample.csv');
  const byName = Object.fromEntries(r.multiRow.map((p) => [p.name, p]));
  const lines = (p) => byName[p].rows.map((x) => x.line);
  assert.deepEqual(lines('Hana Lee'), [5, 47]);
  assert.deepEqual(lines('Rosa Lopez'), [6, 7, 48]);
  const hana = byName['Hana Lee'].rows;
  assert.equal(hana[0].possible, false);
  assert.match(hana[0].note, /line 47 is a copy/);
  assert.equal(hana[0].kind, 'used');
  assert.equal(hana[1].possible, true);
  assert.match(hana[1].note, /Exact copy of line 5/);
  assert.equal(hana[1].suggestDelete, true);
  // Disagreeing rows are possible errors; separate jobs are not.
  assert.deepEqual(byName['Rosa Lopez'].rows.map((x) => x.possible), [true, false, true]);
  assert.ok(byName['Lena Lee'].rows.every((x) => !x.possible && x.kind === 'separate' && x.note === ''));
  // Disagreeing rows are not suggested for deletion until a row is picked.
  assert.ok(byName['Rosa Lopez'].rows.every((x) => !x.suggestDelete));
  // Once line 6 is picked, it is "your choice" and line 48 is suggested for deletion.
  const key = r.applications.find((a) => a.name === 'Rosa Lopez' && a.job === 'Plumber').key;
  const rosa = run('data/sample.csv', { rowChoices: { [key]: 6 } }).multiRow.find((p) => p.name === 'Rosa Lopez').rows;
  assert.deepEqual(rosa.map((x) => [x.line, x.chosen, x.possible, x.suggestDelete]),
    [[6, true, false, false], [7, false, false, false], [48, false, true, true]]);
  assert.match(rosa[2].note, /Not picked under "Clashing details" \(you picked line 6, Interview Scheduled\)/);
  assert.deepEqual(rosa.map((x) => x.kind), ['chosen', 'separate', 'not-chosen']);
});

test('a deleted row is left out of the lists but still counted and listed as removed', () => {
  // Delete Tara Reyes's "New candidate" row (line 24): the disagreement is gone and
  // the remaining Offer Sent row is judged on its own.
  const r = run('data/sample.csv', { removedLines: { 24: true } });
  assert.equal(r.counts.removedRows, 1);
  assert.equal(r.counts.dataRows, 47);
  assertNothingDropped(r);
  const tara = r.applications.filter((a) => a.name === 'Tara Reyes');
  assert.equal(tara.length, 1);
  assert.deepEqual(tara[0].lines, [25]);
  assert.notEqual(tara[0].outcome, 'review');
  assert.equal(r.removed.map((x) => x.line).join(), '24');
  // She stays in the multiple-rows list, with the removed row shown for undo.
  const p = r.multiRow.find((x) => x.name === 'Tara Reyes');
  assert.ok(p);
  assert.deepEqual(p.rows.map((x) => [x.line, x.removed]), [[24, true], [25, false]]);
  assert.match(p.rows[0].note, /Removed by you/);
  // Deleting an exact copy changes nothing except the counts.
  const r2 = run('data/sample.csv', { removedLines: { 47: true } });
  assert.equal(r2.counts.duplicateRowsMerged, 0);
  assert.equal(r2.counts.applications, 44);
  assert.equal(r2.counts.stuck, run('data/sample.csv').counts.stuck);
  // Removing every row is explained, not a blank page.
  const all = {}; for (let i = 2; i <= 48; i++) all[i] = true;
  assert.match(run('data/sample.csv', { removedLines: all }).fatal, /Every candidate row has been removed/);
});

test('"also applied for" names the other job, its manager and where it stands', () => {
  const r = run('data/sample.csv');
  const ivan = r.applications.find((a) => a.name === 'Ivan Santos' && a.job === 'Plumber');
  assert.deepEqual(Core.otherJobNotes(ivan), ['Also applied for Office Assistant (Dana Wu · Assessment Completed, 5 days)']);
  const lena = r.applications.find((a) => a.name === 'Lena Lee' && a.job === 'Plumber');
  assert.deepEqual(Core.otherJobNotes(lena), [
    'Also applied for HVAC Technician (Mike Torres · Interview Requested, no clear status date)',
    'Also applied for Electrician (no hiring manager yet · Interview Scheduled, 11 days)'
  ]);
});

// ---------------------------------------------------------------- email
test('stuck lists are sorted most overdue first (days past the limit, then days waiting)', () => {
  const r = run('data/sample.csv');
  for (const m of r.managers) {
    for (let i = 1; i < m.stuck.length; i++) {
      const a = m.stuck[i - 1], b = m.stuck[i];
      assert.ok(a.overdueDays > b.overdueDays || (a.overdueDays === b.overdueDays && a.daysInStatus >= b.daysInStatus),
        `${m.name}: ${a.name} (${a.overdueDays}) before ${b.name} (${b.overdueDays})`);
    }
  }
  const dana = r.managers.find((m) => m.name === 'Dana Wu');
  // Kai Lopez: Interview Scheduled 21 days, limit 7 -> 14 overdue (most overdue)
  assert.equal(dana.stuck[0].name, 'Kai Lopez');
  assert.equal(dana.stuck[0].overdueDays, 14);
  // Omar Patel: Assessment Completed 12 days, limit 2 -> 10 overdue: ranks above Tara Lee (Send Assessment 12 days -> 5)
  const names = dana.stuck.map((a) => a.name);
  assert.ok(names.indexOf('Omar Patel') < names.indexOf('Tara Lee'));
});

test('on-track candidates are grouped under their manager, least time left first', () => {
  const r = run('data/sample.csv');
  const dana = r.managers.find((m) => m.name === 'Dana Wu');
  assert.deepEqual(dana.onTrack.map((a) => [a.name, a.daysLeft]), [['Marco Garcia', 4], ['Marco Reyes', 4], ['Eli Kim', 5], ['Tara Smith', 5]]);
  assert.ok(dana.onTrack.every((a) => a.outcome === 'on-track'));
  // A manager with nobody stuck still gets the on-track list and a "good news" line.
  const em = Core.buildEmail({ name: 'Zed Q', stuck: [], review: [], onTrack: dana.onTrack }, r.reportDate);
  assert.match(em.body, /Good news: none of your candidates are stuck as of 1 Dec 2026\. 4 candidates are on track/);
  assert.match(em.html, /Time left/);
});

test('email: compact table (HTML) and one line per candidate (plain text), most overdue first', () => {
  const r = run('data/sample.csv');
  const mike = r.managers.find((m) => m.name === 'Mike Torres');
  const em = Core.buildEmail(mike, r.reportDate, { to: 'mike@example.com', signature: 'Office' });
  assert.equal(em.to, 'mike@example.com');
  assert.equal(em.subject, 'Follow-up needed: 7 candidates (as of 1 Dec 2026)');
  // plain text: short lines in overdue order
  assert.match(em.body, /^Hi Mike,\n\n7 candidates need a next step, most overdue first \(as of 1 Dec 2026\)\. 2 have a missing or unclear status date and are listed last\./);
  assert.match(em.body, /\n1\. Kai Brown \(Plumber\) \| Interview Requested since 11 Nov 2026, 20d, 17d overdue \| Get the interview booked\n/);
  assert.match(em.body, /\n2\. Rosa Lopez \(HVAC Technician\) \| Assessment Completed since 12 Nov 2026, 19d, 17d overdue \| Review results and call\n {3}Note: No score on file; Also applied for Plumber \(Mike Torres · record being checked\)\n/);
  assert.match(em.body, /Also checking 2 records before they can be judged: Rosa Lopez \(Plumber\): conflicting records; Tara Reyes \(HVAC Technician\): conflicting records\./);
  assert.match(em.body, /Thanks,\nOffice\n$/);
  // One line per candidate (+ a note line where needed) plus a fixed handful of greeting/heading lines.
  const noteLines = (em.body.match(/\n {3}Note:/g) || []).length;
  assert.ok(em.body.split('\n').length <= mike.stuck.length + mike.onTrack.length + noteLines + 12, 'plain text stays short');
  // HTML: a table with a header and one row per candidate, in the same order
  assert.match(em.html, /<table[^>]*>/);
  assert.match(em.html, /<th[^>]*>Overdue by<\/th>/);
  const firstTable = em.html.split("</table>")[0];
  assert.equal((firstTable.match(/<tr>/g) || []).length, 1 + 7, "stuck table: header + 7 rows");
  // On track: listed below the stuck table, least time left first.
  assert.match(em.body, /2 other candidates are on track \(listed below, no action needed yet\)/);
  assert.match(em.body, /On track \(no action needed yet\):\n- Hana Lopez \(HVAC Technician\) \| Send Assessment since 25 Nov 2026, 6d, 1 day left\n- Ivan Santos \(Plumber\) \| Interview Scheduled since 25 Nov 2026, 6d, 1 day left\n/);
  assert.match(em.html, /<th[^>]*>Time left<\/th>/);
  // Status date column, and "Total wait time" instead of "Waiting", in both tables.
  assert.equal((em.html.match(/<th[^>]*>Status date<\/th>/g) || []).length, 2);
  assert.equal((em.html.match(/<th[^>]*>Total wait time<\/th>/g) || []).length, 2);
  assert.ok(!/>Waiting</.test(em.html));
  assert.match(em.html, /Interview Requested<\/td><td[^>]*>11 Nov 2026<\/td><td[^>]*>20 days<\/td>/);
  // Dates from the file carry no mark and no footnote.
  assert.ok(!/added by the office/.test(em.body + em.html));
  assert.ok(em.html.indexOf("Hana Lopez") > em.html.indexOf("Pia Kim"), "on-track table comes after the stuck table");
  assert.ok(em.html.indexOf('Kai Brown') < em.html.indexOf('Rosa Lopez'));
  assert.ok(em.html.indexOf('Rosa Lopez') < em.html.indexOf('Pia Kim'));
  // text is escaped in the HTML
  const evil = Core.buildEmail({ name: 'Zed', stuck: [Object.assign({}, mike.stuck[0], { name: '<b>x</b>' })], review: [] }, r.reportDate);
  assert.ok(!evil.html.includes('<b>x</b>') && evil.html.includes('&lt;b&gt;x&lt;/b&gt;'));
  const empty = Core.buildEmail({ name: 'Zed', stuck: [], review: [] }, r.reportDate);
  assert.match(empty.body, /none of your candidates are stuck/);
  assert.ok(!empty.html.includes('<table'));
});

test('email: a status date typed in by the office is marked with * and explained', () => {
  const base = run('data/sample.csv');
  const lena = base.applications.find((a) => a.name === 'Lena Lee' && a.job === 'HVAC Technician');
  const r = run('data/sample.csv', { overrides: { [lena.key]: { date: '2026-11-20' } } });
  const mike = r.managers.find((m) => m.name === 'Mike Torres');
  const em = Core.buildEmail(mike, r.reportDate, {});
  assert.match(em.html, /20 Nov 2026\*<\/td>/);
  assert.match(em.body, /Lena Lee \(HVAC Technician\) \| Interview Requested since 20 Nov 2026\*, 11d/);
  assert.match(em.body, /\* Status date added by the office; it is not in Discovered\./);
  assert.match(em.html, /\* Status date added by the office; it is not in Discovered\./);
});

test('missing score: "Retake needed" puts the candidate on the list now; "Score not found" is noted', () => {
  const base = run('data/sample.csv');
  const pia = base.applications.find((a) => a.name === 'Pia Lee' && a.job === 'Electrician');
  assert.equal(pia.outcome, 'on-track', 'Assessment Completed 1 day ago: not yet stuck');
  // Retake: stuck now, with its own next step and the office's reason.
  const r1 = run('data/sample.csv', { overrides: { [pia.key]: { scoreFlag: 'retake', scoreNote: 'test crashed' } } });
  const p1 = r1.applications.find((a) => a.key === pia.key);
  assert.equal(p1.outcome, 'stuck');
  assert.equal(p1.shortAction, 'Arrange a retake');
  assert.equal(p1.overdueDays, 0);
  assert.deepEqual(p1.corrected, ['retake needed']);
  const em = Core.buildEmail({ name: 'Zed', stuck: [p1], review: [] }, r1.reportDate);
  assert.match(em.html, /Retake suggested by the office: test crashed/);
  assert.match(em.html, /Arrange a retake/);
  assert.match(em.html, /bold;">—<\/td>/, 'not late yet: no "0 days" overdue');
  assert.match(em.body, /Assessment Completed since 30 Nov 2026, 1d \| Arrange a retake/);
  assertNothingDropped(r1);
  // Score not found: judged as usual, with a note.
  const r2 = run('data/sample.csv', { overrides: { [pia.key]: { scoreFlag: 'notfound' } } });
  const p2 = r2.applications.find((a) => a.key === pia.key);
  assert.equal(p2.outcome, 'on-track');
  assert.ok(p2.warnings.includes('Score not found in Discovered'));
  // A typed score wins over a flag.
  const r3 = run('data/sample.csv', { overrides: { [pia.key]: { score: '70', scoreFlag: 'retake' } } });
  assert.equal(r3.applications.find((a) => a.key === pia.key).scoreFlag, undefined);
});

// ---------------------------------------------------------------- large file
test('large file (12,000 rows) is processed quickly and nothing is dropped', () => {
  const csv = makeLargeCsv(12000);
  const t0 = Date.now();
  const r = Core.analyze(csv, { reportDate: REPORT });
  const ms = Date.now() - t0;
  assert.equal(r.fatal, null);
  assert.equal(r.counts.dataRows, 12000);
  assertNothingDropped(r);
  assert.ok(r.counts.duplicateRowsMerged > 100);
  assert.ok(ms < 3000, `took ${ms} ms`);
  console.log(`    12,000 rows analysed in ${ms} ms: ${JSON.stringify(r.counts)}`);
});
