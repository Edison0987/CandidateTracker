// QA round 4: checks against src/core.js for CHANGELOG §26–34 (decisions 36–49).
// Read-only: loads the app's core module, never writes outside qa/round4/.
// Run from the project root:  node qa/round4/r4-core.js
'use strict';
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { execFileSync } = require('child_process');
const ROOT = path.join(__dirname, '..', '..', '..');
const Core = require(path.join(ROOT, 'src/core.js'));
const OUT = path.join(__dirname, 'files');
fs.mkdirSync(OUT, { recursive: true });

const H = 'Candidate Name,Email,Job Title,Hiring Manager,Status,Status Date,Assessment Score';
const RD = '2026-12-01';
const run = (text, opts) => Core.analyze(text, Object.assign({ reportDate: RD }, opts || {}));
const csv = (rows) => [H].concat(rows).join('\n') + '\n';
const byName = (r, n) => r.applications.filter((a) => a.name === n);
const s = (a) => a ? `${a.name || '(no name)'}|${a.statusLabel}|${a.outcome}|days=${a.daysInStatus}|mgr=${a.assignedManager || '-'}|key=${a.key}|review=${JSON.stringify(a.reviewReasons)}` : 'none';

const results = [];
function check(id, area, title, fn) {
  let r;
  try { r = fn(); } catch (e) { r = { status: 'ERROR', actual: e.stack.split('\n').slice(0, 2).join(' ') }; }
  if (r.pass !== undefined && !r.status) r.status = r.pass ? 'PASS' : 'FAIL';
  results.push(Object.assign({ id, area, title }, r));
}

// ------------------------------------------------------------------ dates (decisions 45, 47)
const dateFile = (dates, extra) => csv(dates.map((d, i) => `P${i} Q,p${i}@x.com,Plumber,Mike Torres,Offer Sent,${d},`).concat(extra || []));
const appByDate = (r, raw) => r.applications.find((a) => a.dateRaw === raw || (a.original && a.original.dateRaw === raw));

check('DR-01', 'Dates', 'Month-first majority (5 vs 1): either-way date read month-first with a note; the day-first-only date read as its only date', () => {
  const r = run(dateFile(['11/20/2026', '11/21/2026', '11/22/2026', '11/23/2026', '11/24/2026', '27/11/2026', '05/11/2026']));
  const e = appByDate(r, '05/11/2026'), d = appByDate(r, '27/11/2026');
  return { pass: r.stats.dateConvention === 'mdy-suspect' && Core.isoDate(e.date) === '2026-05-11' && /read month-first/.test(e.notes.join()) && Core.isoDate(d.date) === '2026-11-27',
    expected: 'mdy-suspect; 05/11 → 11 May with note; 27/11 → 27 Nov', actual: `${r.stats.dateConvention}; 05/11 → ${Core.isoDate(e.date)} notes=${JSON.stringify(e.notes)}; 27/11 → ${Core.isoDate(d.date)}` };
});
check('DR-02', 'Dates', 'Day-first majority (4 vs 1): either-way read day-first, the month-first-only date read as its only date', () => {
  const r = run(dateFile(['25/11/2026', '26/11/2026', '27/11/2026', '28/11/2026', '11/23/2026', '05/11/2026']));
  const e = appByDate(r, '05/11/2026'), m = appByDate(r, '11/23/2026');
  return { pass: r.stats.dateConvention === 'dmy-suspect' && Core.isoDate(e.date) === '2026-11-05' && Core.isoDate(m.date) === '2026-11-23',
    expected: 'dmy-suspect; 05/11 → 5 Nov; 11/23 → 23 Nov', actual: `${r.stats.dateConvention}; 05/11 → ${Core.isoDate(e.date)}; 11/23 → ${Core.isoDate(m.date)} warn=${JSON.stringify(e.warnings)}` };
});
check('DR-03', 'Dates', 'Tie 3 vs 3: no majority → either-way dates held; the six one-way dates read', () => {
  const r = run(dateFile(['25/11/2026', '26/11/2026', '27/11/2026', '11/25/2026', '11/26/2026', '11/27/2026', '05/11/2026']));
  const e = appByDate(r, '05/11/2026');
  const oneWay = r.applications.filter((a) => a.dateRaw !== '05/11/2026');
  return { pass: r.stats.dateConvention === 'unsure' && e.outcome === 'review' && e.dateReadings && e.dateReadings.length === 2 && oneWay.every((a) => a.date),
    expected: 'unsure; 05/11 held with 2 readings; others read', actual: `${r.stats.dateConvention}; ${s(e)} readings=${JSON.stringify(e.dateReadings)}; note=${JSON.stringify(r.fileNotes)}` };
});
check('DR-04', 'Dates', 'Only 2 day-first-only dates, no month-first: no majority → either-way held (decision 47 "only 1–2 day-first")', () => {
  const r = run(dateFile(['25/11/2026', '26/11/2026', '05/11/2026', '2026-11-20']));
  const e = appByDate(r, '05/11/2026');
  return { pass: r.stats.dateConvention === 'unsure' && e.outcome === 'review', expected: 'unsure; 05/11 held', actual: `${r.stats.dateConvention}; ${s(e)}` };
});
check('DR-05', 'Dates', '2 day-first vs 1 month-first: still "no majority" (needs 3) → either-way held', () => {
  const r = run(dateFile(['25/11/2026', '26/11/2026', '11/27/2026', '05/11/2026']));
  const e = appByDate(r, '05/11/2026');
  return { pass: r.stats.dateConvention === 'unsure' && e.outcome === 'review', expected: 'unsure; 05/11 held; readings in order [month-first, day-first]',
    actual: `${r.stats.dateConvention}; ${e.outcome}; readings=${JSON.stringify(e.dateReadings)}; note=${JSON.stringify(r.fileNotes)}` };
});
check('DR-06', 'Dates', 'Every slash date on days 1–12 (no date shows the format): each one held (decision 47); count them', () => {
  const r = run(dateFile(['11/02/2026', '11/03/2026', '11/05/2026', '11/09/2026', '11/10/2026', '12/01/2026', '2026-11-20']));
  const held = r.applications.filter((a) => a.outcome === 'review').length;
  return { status: held === 6 ? 'PASS' : 'FAIL', expected: '6 of 7 held (the ISO date is read)', actual: `${held} held; convention=${r.stats.dateConvention}` };
});
check('DR-07', 'Dates', 'Wording: in a file with no clue at all, the candidate\'s reason must not say "this file writes dates both ways"', () => {
  const r = run(dateFile(['11/02/2026', '11/03/2026', '11/05/2026']));
  const reason = r.applications[0].reviewReasons.join(' ');
  return { pass: !/writes dates both ways/.test(reason), expected: 'a reason that matches the file note ("does not show whether…")', actual: `reason="${reason}" | file note="${r.fileNotes.join(' ')}"` };
});
check('DR-08', 'Dates', 'Wording: tie file (3 vs 3) – reason consistent with the file note', () => {
  const r = run(dateFile(['25/11/2026', '26/11/2026', '27/11/2026', '11/25/2026', '11/26/2026', '11/27/2026', '05/11/2026']));
  return { status: 'INFO', actual: `reason="${appByDate(r, '05/11/2026').reviewReasons.join(' ')}" | note="${r.fileNotes.join(' ')}"` };
});
// Dates with a time: each variant, 3 day-first-only dates + one either-way date. Expect dmy and 05/11 → 5 Nov.
const timeVariants = [['space HH:MM', ' 14:00'], ['space HH:MM:SS', ' 14:00:00'], ['12-hour', ' 2:00 PM'], ['T separator', 'T14:00'],
  ['comma then time (quoted)', ', 14:00'], ['two spaces', '  14:00'], ['with offset', ' 14:00 +01:00'], ['dot date', null]];
timeVariants.forEach(([label, suffix], i) => {
  check('DR-09' + String.fromCharCode(97 + i), 'Dates', `Dates with a time, ${label}: counted as day-first evidence and read correctly`, () => {
    const fmt = (d) => suffix === null ? d.replace(/\//g, '.') : (suffix.startsWith(',') ? `"${d}${suffix}"` : d + suffix);
    const r = run(dateFile(['25/11/2026', '26/11/2026', '27/11/2026', '05/11/2026'].map(fmt)));
    const e = r.applications.find((a) => /^"?05/.test(a.dateRaw));
    const all = r.applications.map((a) => `${a.dateRaw}→${a.date ? Core.isoDate(a.date) : a.dateProblem}`).join(', ');
    return { pass: e && e.date && Core.isoDate(e.date) === '2026-11-05' && r.applications.every((a) => a.date),
      expected: 'convention dmy, all four dates read, 05/11 → 5 Nov', actual: `convention=${r.stats.dateConvention}; ${all}` };
  });
});
check('DR-10', 'Dates', 'Either-way date where one reading is after the report date: still held, and the after-report-date reading is offered', () => {
  const r = run(dateFile(['11/02/2026', '2026-11-20', '11/12/2026']));   // report date 1 Dec: 11 Dec is in the future
  const e = appByDate(r, '11/12/2026');
  return { status: 'INFO', actual: `${e.outcome}; readings=${JSON.stringify(e.dateReadings)} (report date ${RD})` };
});
check('DR-11', 'Dates', 'Day = month (05/05/2026) is never held', () => {
  const r = run(dateFile(['05/05/2026', '11/02/2026']));
  return { pass: appByDate(r, '05/05/2026').date !== null, actual: s(appByDate(r, '05/05/2026')) };
});
check('DR-12', 'Dates', 'Two-digit year either-way (05/11/26) treated like 05/11/2026', () => {
  const r = run(dateFile(['25/11/26', '26/11/26', '27/11/26', '05/11/26']));
  const e = appByDate(r, '05/11/26');
  return { pass: e.date && Core.isoDate(e.date) === '2026-11-05', actual: `${r.stats.dateConvention}; ${e.date ? Core.isoDate(e.date) : e.dateProblem}` };
});
check('DR-13', 'Dates', 'Dates on finished (Rejected) rows count as evidence: a file whose only clue is on finished rows', () => {
  const r = run(csv(['A A,a@x.com,Plumber,Mike Torres,Rejected,25/11/2026,', 'B B,b@x.com,Plumber,Mike Torres,Rejected,26/11/2026,', 'C C,c@x.com,Plumber,Mike Torres,Rejected,27/11/2026,', 'D D,d@x.com,Plumber,Mike Torres,Offer Sent,05/11/2026,']));
  return { status: 'INFO', actual: `convention=${r.stats.dateConvention}; D D → ${s(byName(r, 'D D')[0])}` };
});
check('DR-14', 'Dates', 'Sample (11/30/2026 shows month-first) still reads month-first, nothing held for dates', () => {
  const r = run(fs.readFileSync(path.join(ROOT, 'data/sample.csv'), 'utf8'));
  const heldForDate = r.applications.filter((a) => a.dateReadings);
  return { pass: r.stats.dateConvention === 'mdy' && heldForDate.length === 0, actual: `${r.stats.dateConvention}; held for date: ${heldForDate.length}` };
});
check('DR-15', 'Dates', 'R04-style: duplicate rows where one copy writes the date "11/12/2026" and the other "12 Nov 2026" (no slash clue in the file)', () => {
  const r = run(csv(['Hana Lee,hana@x.com,Plumber,Mike Torres,Send Assessment,12 Nov 2026,', 'Hana Lee,hana@x.com,Plumber,Mike Torres,Send Assessment,11/12/2026,']));
  const a = r.applications[0];
  return { status: 'INFO', actual: `${r.applications.length} app; ${s(a)}; conflict=${a.conflict}` };
});

// ------------------------------------------------------------------ step 8 answers and keys (decisions 41–43, 48)
// The page stores answers by application key (overrides, manager picks, row picks). Step 8 typed
// emails/names change that key. Do earlier answers survive?
function keyChange(id, title, rows, firstOpts, typed, test) {
  check(id, 'Step 8 keys', title, () => {
    const text = csv(rows);
    const r0 = run(text);
    const a0 = r0.applications.find((a) => (a.lines || []).includes(2));
    const opts = firstOpts(a0.key);
    const r1 = run(text, opts);
    const r2 = run(text, Object.assign({}, opts, { cellEdits: typed }));
    const pickA = (r) => r.applications.find((a) => (a.lines || []).includes(2)) || r.applications[0]; const a1 = pickA(r1), a2 = pickA(r2);
    const t = test(a1, a2);
    return { pass: t.pass, expected: t.expected, actual: `before typing: ${s(a1)} || after typing: ${s(a2)}` };
  });
}
keyChange('AT-01', 'Step 4 date for a candidate with no email, then the email typed in step 8: the date must stay',
  ['Bea Lake,,Plumber,Dana Wu,Interview Scheduled,,'], (k) => ({ overrides: { [k]: { date: '2026-11-20' } } }), { 2: { email: 'bea@x.com' } },
  (a1, a2) => ({ pass: !!a2.date && a2.outcome !== 'review', expected: 'still dated 20 Nov and judged (stuck)' }));
keyChange('AT-02', 'Step 6 manager for a candidate with no email, then the email typed in step 8: the manager must stay',
  ['Bea Lake,,Electrician,,Interview Scheduled,2026-11-20,'], (k) => ({ assignments: { [k]: 'Mike Torres' } }), { 2: { email: 'bea@x.com' } },
  (a1, a2) => ({ pass: a2.assignedManager === 'Mike Torres', expected: 'still assigned to Mike Torres' }));
keyChange('AT-03', 'Step 5 "Retake needed" for a candidate with no email, then the email typed: the retake must stay',
  ['Bea Lake,,Plumber,Dana Wu,Assessment Completed,2026-11-28,'], (k) => ({ overrides: { [k]: { scoreFlag: 'retake', scoreNote: 'crashed' } } }), { 2: { email: 'bea@x.com' } },
  (a1, a2) => ({ pass: a2.scoreFlag === 'retake', expected: 'retake kept (stuck, "Arrange a retake")' }));
keyChange('AT-04', 'Step 5 score for a nameless candidate, then the name typed in step 8: the score must stay',
  [',nn@x.com,Plumber,Dana Wu,Assessment Completed,2026-11-20,'], (k) => ({ overrides: { [k]: { score: '70' } } }), { 2: { name: 'Nina Shah' } },
  (a1, a2) => ({ pass: a2.scoreRaw === '70', expected: 'score 70 kept' }));
keyChange('AT-05', 'Step 8 date picked for an either-way date on a row with no email, then (second visit) the email typed: the picked date must stay',
  ['Bea Lake,,Plumber,Dana Wu,Offer Sent,05/11/2026,', 'Al Bo,al@x.com,Plumber,Dana Wu,Offer Sent,11/02/2026,'], (k) => ({ overrides: { [k]: { date: '2026-11-05' } } }), { 2: { email: 'bea@x.com' } },
  (a1, a2) => ({ pass: !!a2.date, expected: 'date 5 Nov kept' }));

check('AT-06', 'Step 8 details', 'Two "Bea Lake" rows (no email) given the same email: one candidate, latest row (Offer Sent 26 Nov)', () => {
  const text = csv(['Bea Lake,,Plumber,Dana Wu,Assessment Completed,2026-11-20,82', 'Bea Lake,,Plumber,Dana Wu,Offer Sent,2026-11-26,82']);
  const r = run(text, { cellEdits: { 2: { email: 'bea@x.com' }, 3: { email: 'bea@x.com' } } });
  const b = byName(r, 'Bea Lake');
  return { pass: b.length === 1 && b[0].statusLabel === 'Offer Sent', actual: b.map(s).join(' || ') };
});
check('AT-07', 'Step 8 details', 'Two "Bea Lake" rows given the same email whose statuses go backwards: becomes a "Clashing details" case (step 1), not silently merged', () => {
  const text = csv(['Bea Lake,,Plumber,Dana Wu,Offer Sent,2026-11-20,82', 'Bea Lake,,Plumber,Dana Wu,New candidate,2026-11-26,']);
  const r = run(text, { cellEdits: { 2: { email: 'bea@x.com' }, 3: { email: 'bea@x.com' } } });
  const b = byName(r, 'Bea Lake');
  return { pass: b.length === 1 && b[0].conflict === true && b[0].outcome === 'review', actual: b.map((a) => s(a) + ' conflict=' + a.conflict).join(' || ') };
});
check('AT-08', 'Step 8 details', 'Two "Bea Lake" rows given the same email, different managers: flagged, not merged into one manager silently', () => {
  const text = csv(['Bea Lake,,Plumber,Dana Wu,Interview Requested,2026-11-20,', 'Bea Lake,,Plumber,Mike Torres,Offer Sent,2026-11-26,']);
  const r = run(text, { cellEdits: { 2: { email: 'bea@x.com' }, 3: { email: 'bea@x.com' } } });
  const b = byName(r, 'Bea Lake');
  return { pass: b.length === 1 && b[0].outcome === 'review', actual: b.map(s).join(' || ') };
});
check('AT-09', 'Step 8 details', 'Only ONE of the two Bea Lake rows keeps its typed email (the other cleared): two candidates again, the cleared one back in step 8', () => {
  const text = csv(['Bea Lake,,Plumber,Dana Wu,Assessment Completed,2026-11-20,82', 'Bea Lake,,Plumber,Dana Wu,Offer Sent,2026-11-26,82']);
  const r = run(text, { cellEdits: { 3: { email: 'bea@x.com' } } });
  const b = byName(r, 'Bea Lake');
  return { status: 'INFO', actual: b.map(s).join(' || ') };
});
check('AT-10', 'Step 8 details', '"Keep as is" on a missing email: candidate goes into the email, with a visible note', () => {
  const r = run(csv(['Bea Lake,,Plumber,Dana Wu,Offer Sent,2026-11-20,']), { cellEdits: { 2: { keep: true } } });
  const a = r.applications[0];
  const body = Core.buildEmail(r.managers[0], r.reportDate, {}).body;
  return { pass: a.outcome === 'stuck' && /Bea Lake/.test(body), actual: `${s(a)} warnings=${JSON.stringify(a.warnings)} | email mentions Bea: ${/Bea Lake/.test(body)}` };
});
const scoreCases = [['101', true], ['150', true], ['-5', true], ['100.5', true], ['101%', true], [' 101 ', true], ['100', false], ['0', false], ['85%', false], ['1,000', true]];
check('AT-11', 'Step 8 details', 'Scores outside 0–100 are held (decision 48) in every way they can be written', () => {
  const rows = scoreCases.map(([sc], i) => `S${i} T,s${i}@x.com,Plumber,Mike Torres,Assessment Completed,2026-11-28,"${sc}"`);
  const r = run(csv(rows));
  const bad = scoreCases.map(([sc, shouldHold], i) => { const a = r.applications.find((x) => x.name === `S${i} T`); const held = (a.detailIssues || []).includes('score'); return held === shouldHold ? null : `"${sc}" held=${held}`; }).filter(Boolean);
  return { pass: bad.length === 0, expected: 'held: 101, 150, -5, 100.5, 101%, " 101 ", 1,000; not held: 100, 0, 85%', actual: bad.length ? 'wrong: ' + bad.join(', ') : 'all as expected' };
});
const emailCases = [['bea@x', true], ['not-an-email', true], ['Bea Lake <bea@x.com>', true], ['bea@x.com; b@y.com', true], ['BEA@X.COM', false], ['bea@x.com', false], ['bea.lake@x.co.uk', false], ['mailto:bea@x.com', true]];
check('AT-12', 'Step 8 details', 'Broken email addresses are held; real ones (any case) are not', () => {
  const rows = emailCases.map(([e], i) => `E${i} F,"${e}",Plumber,Mike Torres,Offer Sent,2026-11-20,`);
  const r = run(csv(rows));
  const bad = emailCases.map(([e, shouldHold], i) => { const a = r.applications.find((x) => x.name === `E${i} F`); const held = (a.detailIssues || []).includes('email'); return held === shouldHold ? null : `"${e}" held=${held}`; }).filter(Boolean);
  return { pass: bad.length === 0, actual: bad.length ? 'wrong: ' + bad.join(', ') : 'all as expected' };
});
check('AT-13', 'Step 8 details', 'Placeholder names ("N/A", "-", "TBD", "test") are not "no name": they reach the manager\'s email', () => {
  const r = run(csv(['N/A,a@x.com,Plumber,Mike Torres,Offer Sent,2026-11-20,', '-,b@x.com,Plumber,Mike Torres,Offer Sent,2026-11-20,', 'TBD,c@x.com,Plumber,Mike Torres,Offer Sent,2026-11-20,', 'test,d@x.com,Plumber,Mike Torres,Offer Sent,2026-11-20,']));
  return { status: 'INFO', actual: r.applications.map((a) => `"${a.name}"→${a.outcome}`).join(', ') };
});
check('AT-14', 'Step 8 details', 'Finished candidates with no email or no name are not held (decision 48)', () => {
  const r = run(csv([',a@x.com,Plumber,Mike Torres,Rejected,2026-11-20,', 'B B,,Plumber,Mike Torres,Hired,2026-11-20,']));
  return { pass: r.applications.every((a) => a.outcome === 'closed'), actual: r.applications.map(s).join(' || ') };
});
check('AT-15', 'Step 8 details', 'Typed score 150 in step 8 (core does not trust the page): still held', () => {
  const r = run(csv(['Max Bell,max@x.com,Plumber,Mike Torres,Assessment Completed,2026-11-25,101']), { cellEdits: { 2: { score: '150' } } });
  return { pass: r.applications[0].outcome === 'review', actual: s(r.applications[0]) };
});
check('AT-16', 'Step 8 details', 'Typed email that is not an email (core): still held', () => {
  const r = run(csv(['Cole Lake,not-an-email,Plumber,Mike Torres,New candidate,2026-11-12,']), { cellEdits: { 2: { email: 'still-not' } } });
  return { pass: r.applications[0].outcome === 'review', actual: s(r.applications[0]) };
});
check('AT-17', 'Step 8 unknown status', 'A remembered spelling (alias) is used on the next file, and a status kept as new has its own limit', () => {
  const rules = Core.cloneRules(Core.DEFAULT_RULES);
  rules.aliases = { 'assessment completedd': 'assessment completed' };
  rules.statuses['on hold'] = { label: 'On Hold', rank: null, thresholdDays: 5, custom: true, reason: 'x', action: 'Chase', short: 'Chase' };
  const r = run(csv(['Zoe Hill,z@x.com,Plumber,Mike Torres,Assessment completedd,2026-11-20,80', 'Fay Lim,f@x.com,Plumber,Mike Torres,On Hold,2026-11-20,']), { rules });
  return { pass: byName(r, 'Zoe Hill')[0].statusKey === 'assessment completed' && byName(r, 'Fay Lim')[0].outcome === 'stuck', actual: r.applications.map(s).join(' || ') };
});
check('AT-18', 'Step 8 damaged rows', 'Best guess for "Dana,Wu" split by a comma: manager "Dana, Wu"; saving the guess judges the row', () => {
  const text = csv(['Gus Tan,gus@x.com,Plumber,Dana,Wu,Offer Sent,11/19/2026,']);
  const r0 = run(text); const g = r0.applications[0].rowGuess;
  const r1 = run(text, { rowEdits: { 2: g } });
  return { pass: g && g.manager === 'Dana, Wu' && r1.applications[0].outcome === 'stuck', actual: `guess=${JSON.stringify(g)} → ${s(r1.applications[0])}` };
});
check('AT-19', 'Step 8 damaged rows', 'N6 (missing middle value, 6 of 7 values) is still not detected, so "Edit this row" is never offered', () => {
  const r = run(csv(['Ann Lo,ann@x.com,Plumber,Offer Sent,2026-11-10,70']));
  const a = r.applications[0];
  return { status: a.malformed ? 'PASS' : 'FAIL', expected: 'row flagged as damaged (offered for editing)', actual: s(a) + ' rowGuess=' + JSON.stringify(a.rowGuess) };
});

// ------------------------------------------------------------------ capitals (decision 49)
check('CAP-01', 'Capitals', '"chris morgan" ×3 and "Chris Morgan" ×1: shown as "Chris Morgan", greeted "Hi Chris,"', () => {
  const r = run(csv(['A A,a@x.com,Plumber,chris morgan,Offer Sent,2026-11-10,', 'B B,b@x.com,Plumber,chris morgan,Offer Sent,2026-11-10,', 'C C,c@x.com,Plumber,chris morgan,Offer Sent,2026-11-10,', 'D D,d@x.com,Plumber,Chris Morgan,Offer Sent,2026-11-10,']));
  const m = r.managers[0];
  return { pass: m.name === 'Chris Morgan' && /^Hi Chris,/.test(Core.buildEmail(m, r.reportDate, {}).body), actual: m.name };
});
check('CAP-02', 'Capitals', 'Job "plumber" on one candidate and "Plumber" on others (different candidates): the email shows "Plumber" for all', () => {
  const r = run(csv(['A A,a@x.com,Plumber,Mike Torres,Offer Sent,2026-11-10,', 'B B,b@x.com,Plumber,Mike Torres,Offer Sent,2026-11-10,', 'C C,c@x.com,plumber,Mike Torres,Offer Sent,2026-11-10,']));
  const jobs = r.applications.map((a) => a.job);
  return { pass: jobs.every((j) => j === 'Plumber'), expected: 'Plumber ×3 (decision 49, product owner item 6)', actual: jobs.join(', ') };
});
check('CAP-03', 'Capitals', 'Manager written "DANA WU" and "dana wu" only (no proper spelling in the file)', () => {
  const r = run(csv(['A A,a@x.com,Plumber,DANA WU,Offer Sent,2026-11-10,', 'B B,b@x.com,Plumber,dana wu,Offer Sent,2026-11-10,', 'C C,c@x.com,Plumber,dana wu,Offer Sent,2026-11-10,']));
  return { status: 'INFO', actual: `shown as "${r.managers[0].name}", greeting "${Core.buildEmail(r.managers[0], r.reportDate, {}).body.split('\n')[0]}"` };
});
check('CAP-04', 'Capitals', 'Name particles: "Ana de la Cruz" ×5 vs "Ana De La Cruz" ×1 as manager', () => {
  const rows = []; for (let i = 0; i < 5; i++) rows.push(`P${i} Q,p${i}@x.com,Plumber,Ana de la Cruz,Offer Sent,2026-11-10,`);
  rows.push('Z Z,z@x.com,Plumber,Ana De La Cruz,Offer Sent,2026-11-10,');
  const r = run(csv(rows));
  return { status: 'INFO', actual: `shown as "${r.managers[0].name}"` };
});
check('CAP-05', 'Capitals', 'Candidate name "noah reed" and "Noah Reed" on two rows of the same application → "Noah Reed"', () => {
  const r = run(csv(['noah reed,noah@x.com,Plumber,Mike Torres,New candidate,2026-11-20,', 'Noah Reed,noah@x.com,Plumber,Mike Torres,Interview Requested,2026-11-23,']));
  return { pass: r.applications.length === 1 && r.applications[0].name === 'Noah Reed', actual: r.applications.map(s).join(' || ') };
});
check('CAP-06', 'Capitals', 'Per-manager count shows the same spelling as the email ("Chris Morgan")', () => {
  const r = run(csv(['A A,a@x.com,Plumber,chris morgan,Offer Sent,2026-11-10,', 'B B,b@x.com,Plumber,chris morgan,Offer Sent,2026-11-10,', 'D D,d@x.com,Plumber,Chris Morgan,Offer Sent,2026-11-10,']));
  return { pass: Core.managerBreakdown(r)[0].name === 'Chris Morgan', actual: Core.managerBreakdown(r).map((m) => m.name).join(', ') };
});

// ------------------------------------------------------------------ per-manager count (decisions 44, 46)
function breakdownViolations(r) {
  const v = [];
  if (r.fatal) return v;
  const b = Core.managerBreakdown(r);
  let inFile = 0, stuck = 0, closed = 0;
  b.forEach((m) => {
    inFile += m.inFile; stuck += m.stuck; closed += m.finished;
    const left = m.inFile - m.removed - m.combined - m.movedOut + m.movedIn;
    const right = m.finished + m.review + m.onTrack + m.stuck;
    if (left !== right) v.push(`${m.name || '(none)'}: ${m.inFile}-${m.removed}-${m.combined}-${m.movedOut}+${m.movedIn}=${left} ≠ ${right}`);
    const em = r.managers.find((x) => x.key === m.key);
    if (em) {
      if (em.stuck.length !== m.stuck) v.push(`${m.name}: stuck ${m.stuck} ≠ email list ${em.stuck.length}`);
      if (em.review.length !== m.review) v.push(`${m.name}: review ${m.review} ≠ email "also checking" ${em.review.length}`);
      if (em.onTrack.length !== m.onTrack) v.push(`${m.name}: on track ${m.onTrack} ≠ email ${em.onTrack.length}`);
    } else if (m.key && (m.stuck || m.review || m.onTrack)) v.push(`${m.name}: has open candidates but no email`);
    // The Send screen lists every row of this manager that is NOT in the stuck list, plus rows moved in.
    const notStuck = m.items.filter((it) => it.what !== 'stuck' || it.moved).length;
    const expectNotStuck = m.removed + m.combined + m.movedOut + m.finished + m.review + m.onTrack + m.movedIn - 0;
    if (m.items.length !== m.inFile + m.movedIn) v.push(`${m.name}: ${m.items.length} items listed vs ${m.inFile} in file + ${m.movedIn} moved in`);
    m.items.forEach((it) => { if (!it.row) v.push(`${m.name}: item without row number (line ${it.line})`); });
    void notStuck; void expectNotStuck;
  });
  const none = b.find((m) => m.key === '');
  if (none && (none.stuck + none.review + none.onTrack) !== r.unassigned.length) v.push(`no manager: ${none.stuck + none.review + none.onTrack} ≠ unassigned ${r.unassigned.length}`);
  if (inFile !== r.counts.dataRows) v.push(`sum in file ${inFile} ≠ data rows ${r.counts.dataRows}`);
  if (stuck !== r.counts.stuck) v.push(`sum stuck ${stuck} ≠ ${r.counts.stuck}`);
  if (closed !== r.counts.closed) v.push(`sum finished ${closed} ≠ ${r.counts.closed}`);
  const c = r.counts;
  if (c.dataRows + c.blankRows + c.mergedLines + (c.wrappedLines || 0) !== c.linesAfterHeader) v.push(`line check ${c.dataRows}+${c.blankRows}+${c.mergedLines}+${c.wrappedLines} ≠ ${c.linesAfterHeader}`);
  return v;
}
function allFiles() {
  const out = [];
  const add = (dir, rel, enc) => fs.readdirSync(dir).filter((f) => /\.csv$/.test(f)).forEach((f) => out.push([rel + f, fs.readFileSync(path.join(dir, f), enc || 'utf8')]));
  add(path.join(ROOT, 'tests/fixtures'), 'tests/fixtures/');
  add(path.join(ROOT, 'data'), 'data/');
  add(path.join(ROOT, 'qa/acceptance/fixtures'), 'qa/acceptance/fixtures/');
  add(OUT, 'qa/round4/files/');
  return out;
}

// ------------------------------------------------------------------ my own messy files
const MESSY = {
  // The product owner's file, as CHANGELOG §34 describes it (the real file is not in the folder).
  'owner-like-messy.csv': [H,
    'Bea Lake,,Plumber,Dana Wu,Assessment Completed,11/20/2026,82',
    'Bea Lake,,Plumber,Dana Wu,Offer Sent,11/26/2026,82',
    ',test@x.com,Plumber,Mike Torres,New candidate,11/12/2026,',
    'Cole Lake,not-an-email,Plumber,Mike Torres,New candidate,11/23/2026,70',
    'Max Bell,max@x.com,Plumber,Mike Torres,Assessment Completed,11/25/2026,101',
    'Jules King,jules@x.com,Electrician,chris morgan,New candidate,11/20/2026,',
    'Amara King,amara@x.com,plumber,Chris Morgan,Interview Requested,11/24/2026,',
    'Drew Stone,drew@x.com,Plumber,Dana Wu,Interview Scheduled,27/11/2026,',
    'Liam Moss,liam@x.com,Plumber,Dana Wu,Offer Sent,11/5/2026,',
    'Juno West,juno@x.com,Plumber,Dana Wu,Offer Sent,12/01/2026,',
    'Zoe Hill,zoe@x.com,Customer Service Rep,Mike Torres,Assessment completedd,11/20/2026,',
    'Fay Lim,fay@x.com,Electrician,Mike Torres,On Hold,11/18/2026,',
    'Gus Tan,gus@x.com,Plumber,Dana,Wu,Offer Sent,11/19/2026,',
    '"Row With',
    'Line Break",rowlb@x.com,Plumber,Dana Wu,Interview Requested,11/20/2026,',
    '',
    'Ann Lo,ann@x.com,Plumber,Offer Sent,11/10/2026,70',
    'Dev Shah,dev@x.com,Electrician,Mike Torres,Interview Requested,01/15/2027,',
    'Eli Park,eli@x.com,Plumber,Dana Wu,New candidate,03/02/2024,',
    'Hana Lee,hana@x.com,HVAC,Mike Torres,Send Assessment,11/12/2026,',
    'Hana Lee,hana@x.com,HVAC,Mike Torres,Send Assessment,11/12/2026,',
    'Rosa Lopez,rosa@x.com,Plumber,Mike Torres,Interview Scheduled,11/17/2026,',
    'Rosa Lopez,rosa@x.com,Plumber,Mike Torres,New candidate,11/28/2026,',
    'Ivy North,,Plumber,Dana Wu,Rejected,,',
    'Tom Fry,tom@x.com,Electrician,,Interview Requested,11/18/2026,',
  ].concat(Array.from({ length: 20 }, (_, i) => `M${i} Fill,m${i}@x.com,Plumber,${i % 2 ? 'Dana Wu' : 'Mike Torres'},Interview Requested,11/${13 + (i % 15)}/2026,`)).join('\r\n') + '\r\n',
  // Blank lines at the top and in the middle, a note over three lines, CR-only? no: mixed endings.
  'rows-and-lines.csv': '\r\n\r\n' + [H + ',Notes',
    'A One,a1@x.com,Plumber,Mike Torres,Offer Sent,2026-11-10,,"note line 1\r\nnote line 2\r\nnote line 3"',
    '',
    'B Two,b2@x.com,Plumber,Mike Torres,Offer Sent,2026-11-10,,',
    '"C\r\nThree",c3@x.com,Plumber,Dana Wu,Offer Sent,2026-11-10,,',
    'D Four,d4@x.com,Plumber,Dana Wu,Offer Sent,2026-11-10,,"x"',
    '',
    '',
    'E Five,e5@x.com,Plumber,Dana Wu,Offer Sent,2026-11-10,,'].join('\r\n') + '\r\n',
  'all-days-1-12.csv': csv(['A A,a@x.com,Plumber,Mike Torres,Offer Sent,11/02/2026,', 'B B,b@x.com,Plumber,Mike Torres,Interview Requested,11/09/2026,', 'C C,c@x.com,Plumber,Dana Wu,Offer Sent,12/01/2026,', 'D D,d@x.com,Plumber,Dana Wu,Interview Scheduled,11/05/2026,', 'E E,e@x.com,Plumber,Dana Wu,Offer Sent,2026-11-20,']),
  'cr-only.csv': [H, 'A A,a@x.com,Plumber,Mike Torres,Offer Sent,2026-11-10,', '', 'B B,b@x.com,Plumber,Mike Torres,Offer Sent,2026-11-10,'].join('\r') + '\r',
};
Object.keys(MESSY).forEach((f) => fs.writeFileSync(path.join(OUT, f), MESSY[f]));

check('PM-01', 'Per-manager count', 'Every file: each manager line adds up, matches the email lists, row totals equal data rows, line check holds', () => {
  const bad = []; let n = 0;
  allFiles().forEach(([f, text]) => { n++; const r = run(text); breakdownViolations(r).forEach((v) => bad.push(`${f}: ${v}`)); });
  return { pass: bad.length === 0, expected: '0 violations', actual: `${n} files; ${bad.length ? bad.slice(0, 12).join(' || ') : '0 violations'}` };
});

// Row numbers against an independent CSV reader (Python's csv module, which keeps blank lines as rows like Excel/Sheets do).
check('PM-02', 'Row numbers', 'Spreadsheet row numbers (rec.row) match Python csv record numbers for every file without a stray quote', () => {
  const bad = []; let n = 0; const skipped = [];
  allFiles().forEach(([f, text]) => {
    const r = run(text);
    if (r.fatal) return;
    if (r.counts.mergedLines) { skipped.push(f); return; }
    const recs = [];
    r.applications.forEach((a) => (a.allRecords || []).forEach((x) => recs.push(x)));
    (r.removed || []).forEach((x) => recs.push(x));
    const tmp = path.join(OUT, '_rowcheck.csv'); fs.writeFileSync(tmp, text);
    const py = execFileSync('py', ['-I', path.join(__dirname, 'rows.py'), tmp], { maxBuffer: 1 << 28 }).toString();
    const firstCells = JSON.parse(py);   // index i = spreadsheet row i+1: [first cell, number of cells]
    n++;
    recs.forEach((x) => {
      const pyRow = firstCells[x.row - 1];
      const want = (x.rawName != null ? x.rawName : null);
      if (!pyRow) { bad.push(`${f}: row ${x.row} (line ${x.line}) beyond Python's ${firstCells.length} records`); return; }
      const cells = pyRow[2].map((c) => String(c).replace(/^﻿/, '').trim().replace(/\s+/g, ' '));
      const fc = cells.join(' | ');
      const nm = (x.edited || (x.typed || []).includes('name')) ? null : (x.name || '');
      if (nm !== null && nm !== '' && !cells.some((c) => c === nm.replace(/\s+/g, ' ') || c.split(/[;,]/)[0].trim() === nm)) bad.push(`${f}: tool row ${x.row} "${nm}" but Python row ${x.row} is "${fc.slice(0, 80)}"`);
      void want;
    });
  });
  return { pass: bad.length === 0, expected: 'every row number matches', actual: `${n} files compared (${skipped.length} with stray quotes skipped); ${bad.length ? bad.slice(0, 10).join(' || ') : 'all match'}` };
});
check('PM-03', 'Row numbers', 'rows-and-lines.csv: row numbers as Excel would show them (2 blank lines before the heading, a 3-line note, a 2-line name)', () => {
  const r = run(MESSY['rows-and-lines.csv']);
  const rows = {}; r.applications.forEach((a) => a.allRecords.forEach((x) => { rows[x.name] = `row ${x.row}/line ${x.line}`; }));
  const want = { 'A One': 4, 'B Two': 6, 'C Three': 7, 'D Four': 8, 'E Five': 11 };
  const bad = Object.keys(want).filter((k) => !rows[k] || !rows[k].startsWith('row ' + want[k] + '/'));
  return { pass: bad.length === 0, expected: JSON.stringify(want), actual: JSON.stringify(rows) };
});

// Fuzz: random files and random answers from every step, the count must always add up.
function rnd(seed) { let x = seed >>> 0; return () => { x ^= x << 13; x >>>= 0; x ^= x >> 17; x ^= x << 5; x >>>= 0; return x / 4294967296; }; }
check('PM-04', 'Per-manager count', 'Fuzz: 1,500 random messy files × random answers in steps 1–8 (removes, picks, managers, job rules, dates, scores, retakes, row edits, typed emails/names, keep): count always adds up', () => {
  const R = rnd(4242); const pick = (a) => a[Math.floor(R() * a.length)];
  const people = ['Bea Lake', 'Ann Kim', 'Rosa Lopez', 'Tom Fry', '', 'noah reed', 'Noah Reed', 'Zoe Hill'];
  const emails = (n) => pick(['', n ? n.toLowerCase().replace(/\s/g, '') + '@x.com' : 'x@x.com', 'not-an-email', 'shared@x.com']);
  const jobs = ['Plumber', 'plumber', 'Electrician', '', 'TBD'];
  const mgrs = ['Dana Wu', 'dana wu', 'Mike Torres', '', 'Chris Morgan', 'N/A'];
  const statuses = ['New candidate', 'Interview Requested', 'Interview Scheduled', 'Offer Sent', 'Assessment Completed', 'Send Assessment', 'Rejected', 'Hired', 'On Hold', 'Assessment completedd', ''];
  const dates = ['2026-11-10', '11/20/2026', '25/11/2026', '05/11/2026', '11/05/2026', '', '01/15/2027', '03/02/2024', '12 Nov 2026', 'garbage', '25/11/2026 14:00'];
  let runs = 0; const bad = [];
  for (let k = 0; k < 1500; k++) {
    const lines = [];
    const n = 3 + Math.floor(R() * 25);
    for (let i = 0; i < n; i++) {
      const nm = pick(people);
      let row = [nm, emails(nm), pick(jobs), pick(mgrs), pick(statuses), pick(dates), pick(['', '70', '101', 'abc', '-3'])];
      const t = R();
      if (t < 0.05) row.splice(3, 1, 'Dana', 'Wu');            // unquoted comma
      else if (t < 0.08) row.splice(2, 1);                       // missing value
      else if (t < 0.11) row[0] = `"${nm || 'X'}\nLine"`;       // line break in name
      lines.push(row.join(','));
      if (R() < 0.05) lines.push('');
      if (R() < 0.08) lines.push(lines[lines.length - 1]);       // duplicate
    }
    const text = csv(lines);
    const base = run(text);
    if (base.fatal) continue;
    const opts = { removedLines: {}, rowChoices: {}, assignments: {}, jobDefaults: {}, overrides: {}, rowEdits: {}, cellEdits: {} };
    base.applications.forEach((a) => {
      if (R() < 0.08) opts.removedLines[a.lines[0]] = true;
      if (a.conflict && a.conflictRows && R() < 0.6) opts.rowChoices[a.key] = pick(a.conflictRows).line;
      if (!a.assignedManager && R() < 0.6) opts.assignments[a.key] = pick(['Dana Wu', 'Mike Torres', 'New Person']);
      if (a.dateReadings && R() < 0.6) (opts.overrides[a.key] = opts.overrides[a.key] || {}).date = pick(a.dateReadings);
      if (!a.date && R() < 0.4) (opts.overrides[a.key] = opts.overrides[a.key] || {}).date = '2026-11-15';
      if (!a.statusKey && R() < 0.4) (opts.overrides[a.key] = opts.overrides[a.key] || {}).status = 'Offer Sent';
      if (a.statusKey === 'assessment completed' && !a.scoreRaw && R() < 0.5) Object.assign(opts.overrides[a.key] = opts.overrides[a.key] || {}, R() < 0.5 ? { score: '66' } : { scoreFlag: pick(['retake', 'notfound']) });
      if (/more than a year/.test(a.reviewReasons.join()) && R() < 0.5) (opts.overrides[a.key] = opts.overrides[a.key] || {}).dateOk = true;
      if (a.malformed && a.rowGuess && R() < 0.6) opts.rowEdits[a.line] = Object.assign({}, a.rowGuess, { name: a.rowGuess.name || 'Fixed Name', status: a.rowGuess.status || 'Offer Sent', date: a.rowGuess.date || '2026-11-15' });
      if (a.detailIssues && a.detailIssues.length && R() < 0.7) {
        const ce = R() < 0.3 ? { keep: true } : {};
        if (!ce.keep) a.detailIssues.forEach((d) => { ce[d] = d === 'email' ? (a.name || 'anon').toLowerCase().replace(/\s/g, '') + '@typed.com' : d === 'name' ? 'Typed Name' : '80'; });
        opts.cellEdits[a.line] = ce;
      }
    });
    Object.keys(opts.jobDefaults).length || (R() < 0.3 && (opts.jobDefaults.electrician = 'Mike Torres'));
    const r = run(text, opts);
    runs++;
    const v = breakdownViolations(r);
    if (v.length && bad.length < 5) { bad.push(v.slice(0, 2).join('; ')); fs.writeFileSync(path.join(OUT, `fuzz-fail-${bad.length}.csv`), text); fs.writeFileSync(path.join(OUT, `fuzz-fail-${bad.length}.json`), JSON.stringify(opts, null, 1)); }
  }
  return { pass: bad.length === 0, expected: '0 violations', actual: `${runs} runs; ${bad.length ? bad.join(' || ') : '0 violations'}` };
});

// ------------------------------------------------------------------ review load on the real-shaped files
check('LD-01', 'Load', 'How many candidates each file now holds in "Needs your attention", by reason', () => {
  const out = [];
  ['data/sample.csv', 'data/large-12000.csv', 'tests/fixtures/messy.csv', 'tests/fixtures/attention.csv', 'qa/round4/files/owner-like-messy.csv', 'qa/round4/files/all-days-1-12.csv'].forEach((f) => {
    const t0 = Date.now(); const r = run(fs.readFileSync(path.join(ROOT, f), 'utf8')); const ms = Date.now() - t0;
    const why = {};
    r.review.forEach((a) => { const k = (a.reviewReasons[0] || '?').replace(/".*?"/g, '"…"').replace(/\(lines? [^)]*\)/g, '').replace(/\d+/g, 'N').slice(0, 70); why[k] = (why[k] || 0) + 1; });
    out.push(`${f}: ${r.counts.review} of ${r.counts.applications} held (${ms} ms) ${JSON.stringify(why)}`);
  });
  return { status: 'INFO', actual: out.join('\n            ') };
});

// ------------------------------------------------------------------ print
const counts = {};
results.forEach((r) => { counts[r.status] = (counts[r.status] || 0) + 1; });
results.forEach((r) => {
  console.log(`${r.status.padEnd(5)} ${r.id.padEnd(7)} [${r.area}] ${r.title}`);
  if (r.expected) console.log(`            expected: ${r.expected}`);
  console.log(`            actual:   ${r.actual}`);
});
const h = (f) => crypto.createHash('sha256').update(fs.readFileSync(path.join(ROOT, f))).digest('hex').slice(0, 12);
console.log(`\nTOTAL ${results.length} ${JSON.stringify(counts)}`);
console.log(`Build: core.js ${h('src/core.js')}  app.js ${h('src/app.js')}  run ${new Date().toISOString()}`);
fs.writeFileSync(path.join(__dirname, 'out', 'r4-core-results.json'), JSON.stringify(results, null, 1));
