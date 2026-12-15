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
  assert.equal(r.applications.filter((a) => a.date).length, 6, 'all six dates are read');
  // 11/23/2026 can only be 23 Nov: read, with a note, not held (product owner, 13 Dec, decision 45).
  const typo = r.applications.find((a) => a.dateRaw === '11/23/2026');
  assert.equal(iso(typo), '2026-11-23');
  assert.notEqual(typo.outcome, 'review');
  assert.match(typo.notes.join(' '), /read as 23 Nov 2026: it is written month-first/);
});

test('no majority (a tie, no clue, or only 1-2 day-first dates): either-way dates are held (decision 47)', () => {
  assert.equal(run(rows(['11/13/2026', '11/14/2026', '11/15/2026', '13/11/2026', '14/11/2026', '15/11/2026'])).stats.dateConvention, 'unsure');
  const none = run(rows(['11/05/2026', '10/04/2026']));
  assert.equal(none.stats.dateConvention, 'unsure');
  assert.ok(none.applications.every((a) => a.undated && a.daysInStatus === null && a.dateReadings.length === 2));
  assert.ok(none.fileNotes.some((n) => /does not show whether its dates are written month-first/.test(n)));
  // Day-first needs at least 3 dates (decision 18); 2 against none is no majority.
  const two = run(rows(['13/11/2026', '14/11/2026', '11/05/2026']));
  assert.equal(two.stats.dateConvention, 'unsure');
  assert.equal(iso(two.applications[0]), '2026-11-13', 'a date that only works one way is still read');
  assert.match(two.applications[0].notes.join(' '), /the only date it can be/);
});

test('a clear majority decides dates that could be read either way (decision 47)', () => {
  // Month-first file with a few day-first dates: 11/12/2026 is read 12 Nov, with a note, and judged.
  const r = run(rows(['11/25/2026', '11/20/2026', '11/18/2026', '27/11/2026', '11/12/2026', '12/01/2026']));
  assert.equal(r.stats.dateConvention, 'mdy-suspect');
  const a = r.applications.find((x) => x.dateRaw === '11/12/2026');
  assert.equal(iso(a), '2026-11-12');
  assert.notEqual(a.outcome, 'review');
  assert.match(a.notes.join(' '), /read month-first as 12 Nov 2026, like most of this file/);
  assert.equal(iso(r.applications.find((x) => x.dateRaw === '12/01/2026')), '2026-12-01');
  // A plain month-first file: no note.
  assert.equal(run(rows(['11/25/2026', '11/05/2026'])).applications[1].notes.length, 0);
});

test('N11: an either-way date in a file that writes dates both ways is not guessed: stuck, with the date to check (decision 64)', () => {
  const r = run(rows(['11/13/2026', '25/11/2026', '05/11/2026']));
  const a = r.applications.find((x) => x.dateRaw === '05/11/2026');
  assert.equal(a.outcome, 'stuck');
  assert.equal(a.daysInStatus, null);
  assert.equal(a.dateProblem, 'ambiguous');
  assert.deepEqual(a.dateReadings, ['2026-05-11', '2026-11-05'], 'month-first reading first in a month-first file');
  const m = r.managers[0];
  assert.equal(m.stuck[m.stuck.length - 1], a, 'listed last');
  const body = Core.buildEmail(m, r.reportDate, {}).body;
  assert.match(body, /check date: 05\/11\/2026, waiting time unknown/);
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

// ---- 13 Dec (later): fixing unknown statuses and damaged rows in the tool (decisions 41–43) ----

test('a remembered spelling is read as the known status, with a note', () => {
  const text = H + 'Zoe Hill,z@x.com,Plumber,Mike Torres,Assessment completedd,2026-11-20,\n';
  assert.equal(run(text).applications[0].outcome, 'review');
  const rules = Core.cloneRules(Core.DEFAULT_RULES);
  rules.aliases = { 'assessment completedd': 'assessment completed' };
  const a = run(text, { rules }).applications[0];
  assert.equal(a.statusKey, 'assessment completed');
  assert.equal(a.statusLabel, 'Assessment Completed');
  assert.equal(a.outcome, 'stuck');
  assert.ok(a.notes.some((n) => /read as Assessment Completed/.test(n)));
});

test('a status added by the office (no rank) is judged on its own day limit', () => {
  const rules = Core.cloneRules(Core.DEFAULT_RULES);
  rules.statuses['on hold'] = { label: 'On Hold', rank: null, thresholdDays: 5, reason: 'No progress recorded in "On Hold"', action: 'Ask why', short: 'Ask why', custom: true };
  const r = run(H + 'Fay Lim,f@x.com,Plumber,Mike Torres,On Hold,2026-12-01,\nAl Bo,a@x.com,Plumber,Mike Torres,On Hold,2026-12-10,\n', { rules });
  assert.equal(r.applications.find((a) => a.name === 'Fay Lim').outcome, 'stuck');
  assert.equal(r.applications.find((a) => a.name === 'Fay Lim').action, 'Ask why');
  assert.equal(r.applications.find((a) => a.name === 'Al Bo').outcome, 'on-track');
  // Next to a known status, a status with no rank never counts as "went backwards".
  const two = run(H + 'Fay Lim,f@x.com,Plumber,Mike Torres,Offer Sent,2026-11-20,\nFay Lim,f@x.com,Plumber,Mike Torres,On Hold,2026-12-01,\n', { rules });
  assert.ok(!two.applications[0].reviewReasons.some((x) => /backwards/.test(x)));
});

test('a line break inside a name in an otherwise sound row becomes a space', () => {
  const r = run(H + '"Row With\nLine Break",r@x.com,Plumber,Mike Torres,Interview Requested,2026-11-20,\n');
  const a = r.applications[0];
  assert.equal(a.name, 'Row With Line Break');
  assert.equal(a.outcome, 'stuck');
  assert.equal(r.counts.mergedLines, 0);
  assert.equal(r.counts.wrappedLines, 1);
  assert.ok(a.notes.some((n) => /Name had a line break/.test(n)));
});

test('a damaged row gets a best guess, and the office can correct its values', () => {
  const text = H + 'Gus Tan,g@x.com,Plumber,Dana,Wu,Offer Sent,2026-11-19,\nShort Row,s@x.com,Plumber,Offer Sent,2026-11-19\nSound Row,o@x.com,Plumber,Mike Torres,Offer Sent,2026-11-19,\n';
  const r = run(text);
  const gus = r.applications.find((a) => a.name === 'Gus Tan');
  assert.equal(gus.outcome, 'review');
  assert.deepEqual(gus.rowGuess, { name: 'Gus Tan', email: 'g@x.com', job: 'Plumber', manager: 'Dana, Wu', status: 'Offer Sent', date: '2026-11-19', score: '' });
  assert.equal(r.applications.find((a) => a.name === 'Short Row').rowGuess.status, 'Offer Sent', 'a missing value goes in the optional column');
  const fixed = run(text, { rowEdits: { 2: { name: 'Gus Tan', email: 'g@x.com', job: 'Plumber', manager: 'Dana Wu', status: 'Offer Sent', date: '2026-11-19', score: '' } } });
  const g2 = fixed.applications.find((a) => a.name === 'Gus Tan');
  assert.equal(g2.outcome, 'stuck');
  assert.equal(g2.assignedManager, 'Dana Wu');
  assert.ok(g2.notes.some((n) => /corrected by you/.test(n)));
  // An edit for a line that isn't damaged is ignored.
  const ignored = run(text, { rowEdits: { 4: { name: 'X', email: 'x@x.com', job: 'J', manager: 'M', status: 'Offer Sent', date: '2026-11-19', score: '' } } });
  assert.ok(ignored.applications.some((a) => a.name === 'Sound Row'));
  assert.ok(!ignored.applications.some((a) => a.name === 'X'));
});

test('per-manager breakdown: every row in the file is accounted for, and "stuck" matches the email', () => {
  const files = ['messy.csv', 'attention.csv', 'qa-mix.csv'].map((f) => fs.readFileSync(path.join(__dirname, 'fixtures', f), 'utf8'));
  files.forEach((text) => {
    const r = run(text, { removedLines: { 3: true } });
    const b = Core.managerBreakdown(r);
    assert.equal(b.reduce((n, m) => n + m.inFile, 0), r.counts.dataRows);
    b.forEach((m) => {
      assert.equal(m.inFile - m.removed - m.combined - m.movedOut + m.movedIn, m.finished + m.review + m.onTrack + m.stuck, m.name);
      const em = r.managers.find((x) => x.key === m.key);
      if (em) assert.equal(m.stuck, em.stuck.length, m.name);
    });
  });
  // A removed row counts under the manager written on it; a manager added by the office is "moved in".
  const text = H + 'A,a@x.com,Plumber,Dana Wu,Offer Sent,2026-11-01,\n' +
    'B,b@x.com,Plumber,Dana Wu,Offer Sent,2026-11-01,\n' +
    'C,c@x.com,Plumber,,Offer Sent,2026-11-01,\n' +
    'D,d@x.com,Plumber,dana wu,Hired,2026-11-01,\n' +
    'A,a@x.com,Plumber,Dana Wu,Offer Sent,2026-11-01,\n';
  const r = run(text, { removedLines: { 3: true }, assignments: { 'c@x.com|plumber|c': 'Dana Wu' } });
  const dana = Core.managerBreakdown(r).find((m) => m.key === 'dana wu');
  assert.deepEqual([dana.inFile, dana.removed, dana.combined, dana.movedIn, dana.finished, dana.stuck], [4, 1, 1, 1, 1, 2]);
  const none = Core.managerBreakdown(r).find((m) => m.key === '');
  assert.deepEqual([none.inFile, none.movedOut], [1, 1]);
});

test('per-manager rows: each row not in the stuck list says why, with its spreadsheet row number', () => {
  const text = H + 'A,a@x.com,Plumber,Dana Wu,Offer Sent,2026-11-01,\n' +
    '"Two\nLines",t@x.com,Plumber,Dana Wu,Offer Sent,2026-11-01,\n' +   // spreadsheet row 3, file lines 3-4
    'B,b@x.com,Plumber,Dana Wu,Offer Sent,2026-11-01,\n' +              // row 4, line 5
    'C,c@x.com,Plumber,,Offer Sent,2026-11-01,\n' +                     // row 5, line 6
    'D,d@x.com,Plumber,Dana Wu,Hired,2026-11-01,\n' +                   // row 6, line 7
    'A,a@x.com,Plumber,Dana Wu,Offer Sent,2026-11-01,\n';               // row 7, line 8
  const r = run(text, { removedLines: { 5: true }, assignments: { 'c@x.com|plumber|c': 'Dana Wu' } });
  const dana = Core.managerBreakdown(r).find((m) => m.key === 'dana wu');
  const notStuck = dana.items.filter((i) => !(i.what === 'stuck' && !i.moved));
  assert.deepEqual(notStuck.map((i) => [i.what, i.row, i.line]), [['removed', 4, 5], ['stuck', 5, 6], ['finished', 6, 7], ['combined', 7, 8]]);
  assert.equal(notStuck[1].moved, true);
  assert.equal(notStuck[1].how, 'assigned');
  assert.equal(notStuck[3].intoRow, 2);
  assert.equal(dana.stuck, r.managers.find((m) => m.key === 'dana wu').stuck.length);
});

test('missing or broken email, missing name and a score outside 0-100 go to "Needs your attention" (decision 48)', () => {
  const text = H + ',n@x.com,Plumber,Mike Torres,New candidate,2026-11-12,70\n' +        // line 2: no name
    'Bea Lake,,Plumber,Dana Wu,Offer Sent,2026-11-26,82\n' +                                 // line 3: no email
    'Bea Lake,,Plumber,Dana Wu,Assessment Completed,2026-11-20,82\n' +                       // line 4: no email
    'Cole Lake,not-an-email,Plumber,Mike Torres,New candidate,2026-11-12,70\n' +             // line 5: broken email
    'Max Bell,max@x.com,Plumber,Mike Torres,New candidate,2026-11-25,101\n' +                // line 6: score 101
    'Ivy North,,Plumber,Dana Wu,Rejected,,\n';                                               // line 7: finished: not checked
  const r = run(text);
  const by = (n) => r.applications.filter((a) => a.name === n);
  assert.deepEqual(r.applications.find((a) => !a.name).detailIssues, ['name']);
  assert.ok(by('Bea Lake').every((a) => a.outcome === 'review' && a.detailIssues[0] === 'email'));
  assert.match(by('Cole Lake')[0].reviewReasons.join(' '), /does not look like an email address/);
  assert.match(by('Max Bell')[0].reviewReasons.join(' '), /Score 101 is not between 0 and 100/);
  assert.equal(by('Ivy North')[0].outcome, 'closed');
  const m = r.managers.find((x) => x.name === 'Mike Torres');
  assert.match(Core.buildEmail(m, r.reportDate, {}).body, /name missing|email missing or wrong|score to check/);
  // Typed in: the same email for both Bea Lake rows makes one candidate (latest row used);
  // "Keep as is" puts Cole Lake back in the email unchanged; a typed score replaces 101.
  const fixed = run(text, { cellEdits: { 3: { email: 'bea@x.com' }, 4: { email: 'bea@x.com' }, 5: { keep: true }, 6: { score: '85' } } });
  const bea = fixed.applications.filter((a) => a.name === 'Bea Lake');
  assert.equal(bea.length, 1);
  assert.equal(bea[0].statusLabel, 'Offer Sent');
  assert.equal(bea[0].outcome, 'stuck');
  assert.ok(bea[0].corrected.includes('email'));
  assert.equal(fixed.applications.find((a) => a.name === 'Cole Lake').outcome, 'stuck');
  const max = fixed.applications.find((a) => a.name === 'Max Bell');
  assert.equal(max.scoreRaw, '85');
  assert.notEqual(max.outcome, 'review');
  assert.match(max.notes.join(' '), /Score typed by you for this report \(the file has "101"\)/);
});

test('the properly capitalised spelling is used: managers, jobs and names (decision 49)', () => {
  const text = H + 'Jules King,j@x.com,Electrician,chris morgan,New candidate,2026-11-20,\n' +
    'Amara King,a@x.com,Electrician,Chris Morgan,New candidate,2026-11-20,\n' +
    'noah reed,NOAH@X.COM,plumber,Mike Torres,new CANDIDATE,2026-11-23,\n' +
    'Noah Reed,noah@x.com,Plumber,Mike Torres,New candidate,2026-11-23,\n';
  const r = run(text);
  assert.equal(r.managers.find((m) => m.key === 'chris morgan').name, 'Chris Morgan');
  assert.match(Core.buildEmail(r.managers.find((m) => m.key === 'chris morgan'), r.reportDate, {}).body, /^Hi Chris,/);
  const noah = r.applications.find((a) => a.email === 'noah@x.com');
  assert.equal(noah.job, 'Plumber');
  assert.equal(noah.name, 'Noah Reed');
});

test('typing an email or name in step 8 keeps the answers saved in other steps (QA)', () => {
  const text = H + 'Pat Doe,,Plumber,Dana Wu,Assessment Completed,2026-11-01,\n' +   // line 2: no email, no score
    'Sam Roe,,Plumber,,Offer Sent,,70\n';                                               // line 3: no email, no date, no manager
  const r0 = run(text);
  const [k2, k3] = r0.applications.map((a) => a.key);
  const opts = {
    overrides: { [k2]: { scoreFlag: 'retake' }, [k3]: { date: '2026-11-20' } },
    assignments: { [k3]: 'Mike Torres' },
    cellEdits: { 2: { email: 'pat@x.com' }, 3: { email: 'sam@x.com', name: 'Samuel Roe' } }
  };
  const r = run(text, opts);
  const pat = r.applications.find((a) => a.line === 2), sam = r.applications.find((a) => a.line === 3);
  assert.equal(pat.key, k2, 'same identity as before the email was typed');
  assert.equal(pat.email, 'pat@x.com');
  assert.equal(pat.scoreFlag, 'retake');
  assert.equal(pat.shortAction, 'Arrange a retake');
  assert.equal(sam.key, k3);
  assert.equal(sam.name, 'Samuel Roe');
  assert.equal(iso(sam), '2026-11-20');
  assert.equal(sam.assignedManager, 'Mike Torres');
});

test('rows joined by a typed email keep the answers given for each row (decision 51, QA merge-keys)', () => {
  const keysOf = (rows) => { const k = {}; run(H + rows.join('\n') + '\n').applications.forEach((a) => a.lines.forEach((l) => { k[l] = a.key; })); return k; };
  const both = { 2: { email: 'bea@x.com' }, 3: { email: 'bea@x.com' } };
  const bea = (r) => r.applications.filter((a) => a.name === 'Bea Lake');
  // A retake on the newer row is kept.
  let rows = ['Bea Lake,,Plumber,Dana Wu,New candidate,2026-11-10,', 'Bea Lake,,Plumber,Dana Wu,Assessment Completed,2026-11-28,'];
  let k = keysOf(rows);
  let r = run(H + rows.join('\n') + '\n', { overrides: { [k[3]]: { scoreFlag: 'retake' } }, cellEdits: both });
  assert.equal(bea(r).length, 1);
  assert.equal(bea(r)[0].shortAction, 'Arrange a retake');
  // A date typed for the undated row stays on that row: Offer Sent keeps its own 26 Nov.
  rows = ['Bea Lake,,Plumber,Dana Wu,Interview Requested,,', 'Bea Lake,,Plumber,Dana Wu,Offer Sent,2026-11-26,'];
  k = keysOf(rows);
  r = run(H + rows.join('\n') + '\n', { reportDate: '2026-12-01', overrides: { [k[2]]: { date: '2026-11-15' } }, cellEdits: both });
  assert.equal(bea(r)[0].statusLabel, 'Offer Sent');
  assert.equal(iso(bea(r)[0]), '2026-11-26');
  assert.equal(bea(r)[0].outcome, 'on-track');
  // A manager picked for the row that already had the email is kept when another row joins it.
  rows = ['Bea Lake,bea@x.com,Electrician,,Interview Requested,2026-11-10,', 'Bea Lake,,Electrician,,Interview Requested,2026-11-28,'];
  k = keysOf(rows);
  r = run(H + rows.join('\n') + '\n', { assignments: { [k[2]]: 'Mike Torres' }, cellEdits: { 3: { email: 'bea@x.com' } } });
  assert.equal(bea(r).length, 1);
  assert.equal(bea(r)[0].assignedManager, 'Mike Torres');
  // Two different managers picked for the joined rows: shown as a clash, not chosen silently.
  r = run(H + rows.join('\n') + '\n', { assignments: { [k[2]]: 'Mike Torres', [k[3]]: 'Dana Wu' }, cellEdits: { 3: { email: 'bea@x.com' } } });
  assert.equal(bea(r)[0].outcome, 'review');
  assert.match(bea(r)[0].reviewReasons.join(' '), /were given different hiring managers: Dana Wu and Mike Torres/);
  // An answer for the row that is not used is noted, not lost silently.
  rows = ['Bea Lake,,Plumber,Dana Wu,Assessment Completed,2026-11-10,', 'Bea Lake,,Plumber,Dana Wu,Assessment Completed,2026-11-28,'];
  k = keysOf(rows);
  r = run(H + rows.join('\n') + '\n', { overrides: { [k[2]]: { score: '55' } }, cellEdits: both });
  assert.match(bea(r)[0].notes.join(' '), /Your score 55 for line 2 is not used: line 3 is the current row/);
});

test('QA round 4 checks: scores and emails in every form, shifted short rows, job capitals, date wording', () => {
  const one = (row) => run(H + row + '\n').applications[0];
  for (const s of ['101%', '"1,000"']) assert.equal(one(`A,a@x.com,Plumber,M,New candidate,2026-11-20,${s}`).outcome, 'review', s);
  assert.notEqual(one('A,a@x.com,Plumber,M,New candidate,2026-11-20,85%').outcome, 'review');
  assert.equal(one('A,mailto:a@x.com,Plumber,M,New candidate,2026-11-20,').outcome, 'review');
  assert.notEqual(one('A,A.B@X.COM,Plumber,M,New candidate,2026-11-20,').outcome, 'review');
  // The manager left out in the middle (6 of 7 values): flagged as damaged, with a best guess.
  const n6 = one('Ann Lo,ann@x.com,Plumber,Offer Sent,2026-11-10,70');
  assert.ok(n6.malformed);
  assert.equal(n6.rowGuess.status, 'Offer Sent');
  // A row simply missing its last value is not damaged.
  assert.ok(!one('Ann Lo,ann@x.com,Plumber,M,Offer Sent,2026-11-10').malformed);
  // One spelling of a job across candidates.
  const r = run(H + 'A,a@x.com,plumber,M,New candidate,2026-11-20,\nB,b@x.com,Plumber,M,New candidate,2026-11-20,\n');
  assert.deepEqual(r.applications.map((a) => a.job), ['Plumber', 'Plumber']);
  // "25/11/2026, 14:00" counts as day-first evidence; no-majority wording.
  assert.equal(run(rows(['25/11/2026, 14:00', '26/11/2026, 14:00', '27/11/2026, 14:00', '05/11/2026, 14:00'])).stats.dateConvention, 'dmy');
  assert.match(run(rows(['11/02/2026'])).applications[0].dateIssue.text, /does not show which way it writes dates/);
});
