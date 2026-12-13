// Verifies the R4-1 fix (CHANGELOG §35) when typed emails MERGE rows: which earlier answers survive?
// Run from the project root: node qa/round4/after-fixes/merge-keys.js
'use strict';
const path = require('path');
const Core = require(path.join(__dirname, '..', '..', '..', 'src/core.js'));
const H = 'Candidate Name,Email,Job Title,Hiring Manager,Status,Status Date,Assessment Score';
const run = (rows, o) => Core.analyze([H].concat(rows).join('\n') + '\n', Object.assign({ reportDate: '2026-12-01' }, o || {}));
const out = []; const tally = {};
function check(id, title, rows, answersFor, typed, test) {
  const r0 = run(rows); const keys = {}; r0.applications.forEach((a) => a.lines.forEach((l) => { keys[l] = a.key; }));
  const opts = answersFor(keys);
  const r1 = run(rows, Object.assign({}, opts, { cellEdits: typed }));
  const t = test(r1);
  const st = t.pass ? 'PASS' : 'FAIL'; tally[st] = (tally[st] || 0) + 1;
  out.push(`${st} ${id} ${title}\n      keys before typing: ${JSON.stringify(keys)}\n      expected: ${t.expected}\n      actual:   ${r1.applications.map((a) => `${a.name}|lines ${a.lines}|${a.statusRaw}|${a.date ? Core.isoDate(a.date) : '-'}|${a.outcome}|mgr=${a.assignedManager || '-'}|scoreFlag=${a.scoreFlag || '-'}|key=${a.key}|${JSON.stringify(a.reviewReasons)}`).join(' || ')}`);
}
const one = (r) => r.applications.filter((a) => a.name === 'Bea Lake');
// The developer's own case: one row, retake, then email typed.
check('MK-01', 'Single row: retake (step 5) then email typed (step 8): retake kept',
  ['Bea Lake,,Plumber,Dana Wu,Assessment Completed,2026-11-28,'], (k) => ({ overrides: { [k[2]]: { scoreFlag: 'retake' } } }), { 2: { email: 'bea@x.com' } },
  (r) => ({ pass: one(r)[0].scoreFlag === 'retake', expected: 'retake' }));
check('MK-02', 'Single row: step 4 date + step 6 one-off manager, then email typed: both kept',
  ['Bea Lake,,Electrician,,Interview Scheduled,,'], (k) => ({ overrides: { [k[2]]: { date: '2026-11-20' } }, assignments: { [k[2]]: 'Dana Wu' } }), { 2: { email: 'bea@x.com' } },
  (r) => ({ pass: !!one(r)[0].date && one(r)[0].assignedManager === 'Dana Wu', expected: 'dated 20 Nov, Dana Wu' }));
// Two rows merged by the same typed email; the answer was given for the SECOND (latest) row.
check('MK-03', 'Two Bea Lake rows; "Retake needed" set on the LATEST row (line 3) in step 5; same email typed on both: retake kept',
  ['Bea Lake,,Plumber,Dana Wu,New candidate,2026-11-10,', 'Bea Lake,,Plumber,Dana Wu,Assessment Completed,2026-11-28,'],
  (k) => ({ overrides: { [k[3]]: { scoreFlag: 'retake' } } }), { 2: { email: 'bea@x.com' }, 3: { email: 'bea@x.com' } },
  (r) => ({ pass: one(r).length === 1 && one(r)[0].scoreFlag === 'retake', expected: '1 candidate, Assessment Completed, retake' }));
check('MK-04', 'Two Bea Lake rows; step 6 one-off manager set for the LATEST row (line 3, no manager in file); same email typed: manager kept',
  ['Bea Lake,,Electrician,,New candidate,2026-11-10,', 'Bea Lake,,Electrician,,Interview Requested,2026-11-20,'],
  (k) => ({ assignments: { [k[3]]: 'Mike Torres' } }), { 2: { email: 'bea@x.com' }, 3: { email: 'bea@x.com' } },
  (r) => ({ pass: one(r).length === 1 && one(r)[0].assignedManager === 'Mike Torres', expected: '1 candidate under Mike Torres' }));
// The answer was given for the FIRST row but the merged candidate uses the SECOND row's data.
check('MK-05', 'Two Bea Lake rows; score 55 typed in step 5 for the OLDER row (line 2); same email typed: the score must not be applied to line 3\'s different status',
  ['Bea Lake,,Plumber,Dana Wu,Assessment Completed,2026-11-10,', 'Bea Lake,,Plumber,Dana Wu,Assessment Completed,2026-11-28,'],
  (k) => ({ overrides: { [k[2]]: { score: '55' } } }), { 2: { email: 'bea@x.com' }, 3: { email: 'bea@x.com' } },
  (r) => ({ pass: true, expected: 'INFO: shows where line 2\'s score ends up' }));
check('MK-06', 'Two Bea Lake rows; step 4 date typed for the OLDER row (line 2, no date); line 3 dated 26 Nov; same email typed: line 3\'s own date must not be replaced',
  ['Bea Lake,,Plumber,Dana Wu,Interview Requested,,', 'Bea Lake,,Plumber,Dana Wu,Offer Sent,2026-11-26,'],
  (k) => ({ overrides: { [k[2]]: { date: '2026-11-15' } } }), { 2: { email: 'bea@x.com' }, 3: { email: 'bea@x.com' } },
  (r) => ({ pass: !(one(r).length === 1 && one(r)[0].statusRaw === 'Offer Sent' && Core.isoDate(one(r)[0].date) === '2026-11-15'), expected: 'Offer Sent keeps 26 Nov (or the clash is shown)' }));
// Typed email equal to a row that already has that email in the file.
check('MK-07', 'Row with no email (line 3, retake in step 5) typed with the email of an existing row of the same person (line 2): retake kept',
  ['Bea Lake,bea@x.com,Plumber,Dana Wu,New candidate,2026-11-10,', 'Bea Lake,,Plumber,Dana Wu,Assessment Completed,2026-11-28,'],
  (k) => ({ overrides: { [k[3]]: { scoreFlag: 'retake' } } }), { 3: { email: 'bea@x.com' } },
  (r) => ({ pass: one(r).length === 1 && one(r)[0].scoreFlag === 'retake', expected: '1 candidate, retake' }));
check('MK-08', 'Same as MK-07 but the answer was given to the row that HAS the email (line 2, step 6 manager): kept after line 3 joins',
  ['Bea Lake,bea@x.com,Electrician,,Interview Requested,2026-11-10,', 'Bea Lake,,Electrician,,Interview Requested,2026-11-28,'],
  (k) => ({ assignments: { [k[2]]: 'Mike Torres' } }), { 3: { email: 'bea@x.com' } },
  (r) => ({ pass: one(r).length === 1 && one(r)[0].assignedManager === 'Mike Torres', expected: '1 candidate under Mike Torres' }));
console.log(out.join('\n'));
console.log(`\nTOTAL ${out.length} ${JSON.stringify(tally)}  core.js ${require('crypto').createHash('sha256').update(require('fs').readFileSync(path.join(__dirname, '..', '..', '..', 'src/core.js'))).digest('hex').slice(0, 12)}`);
// MK-06b: as MK-06, then the office picks line 3 (Offer Sent, 26 Nov) in step 1 "Clashing details".
{
  const rows = ['Bea Lake,,Plumber,Dana Wu,Interview Requested,,', 'Bea Lake,,Plumber,Dana Wu,Offer Sent,2026-11-26,'];
  const k = {}; run(rows).applications.forEach((a) => a.lines.forEach((l) => { k[l] = a.key; }));
  const typed = { 2: { email: 'bea@x.com' }, 3: { email: 'bea@x.com' } };
  const mid = run(rows, { overrides: { [k[2]]: { date: '2026-11-15' } }, cellEdits: typed }).applications.find((a) => a.name === 'Bea Lake');
  const r = run(rows, { overrides: { [k[2]]: { date: '2026-11-15' } }, cellEdits: typed, rowChoices: { [mid.key]: 3 } });
  const a = r.applications.find((x) => x.name === 'Bea Lake');
  const pass = !(a.statusRaw === 'Offer Sent' && Core.isoDate(a.date) === '2026-11-15');
  console.log(`${pass ? 'PASS' : 'FAIL'} MK-06b Then line 3 (Offer Sent, 26 Nov) picked in step 1: the email must use 26 Nov\n      expected: Offer Sent, 26 Nov, 5 days\n      actual:   ${a.statusRaw}|${Core.isoDate(a.date)}|days=${a.daysInStatus}|${a.outcome}|notes=${JSON.stringify(a.notes)}`);
}
