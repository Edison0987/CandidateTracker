// Round 2: adversarial tests against the fixed core.js. Expected results come from the
// requirements and the product owner's decisions (decisions.md 15-21), not from the code.
// Usage (project root): node qa/round2/attack.js "<absolute path>/src/core.js"
'use strict';
const fs = require('fs');
const path = require('path');
const Core = require(path.resolve(process.argv[2]));
const ROOT = 'C:/Users/My PC/CandidateTracker';
const H = 'Candidate Name,Email,Job Title,Hiring Manager,Status,Status Date,Assessment Score';
const RD = '2026-12-01';
const run = (csv, o = {}) => Core.analyze(csv, Object.assign({ reportDate: RD }, o));
const csv = (rows, eol = '\n', header = H) => [header, ...rows].join(eol) + eol;
const out = [];
function t(id, area, title, fn) {
  let r;
  try { r = fn(); } catch (e) { r = { pass: false, actual: 'THREW ' + e.stack.split('\n').slice(0, 2).join(' ') }; }
  out.push({ id, area, title, status: r.pass ? 'PASS' : 'FAIL', expected: r.expected || '', actual: r.actual });
}
const s = a => a ? `${a.name}|${a.outcome}|days=${a.daysInStatus}|mgr=${a.assignedManager || '-'}|review=${JSON.stringify(a.reviewReasons)}|warn=${JSON.stringify(a.warnings)}` : 'MISSING';
const byName = (r, n) => r.applications.find(a => a.name === n);
const lineOk = c => c.dataRows + c.blankRows + c.mergedLines === c.linesAfterHeader;

// Invariants that must hold for ANY input that is not fatal.
function invariants(r) {
  const errs = [];
  if (r.fatal) return errs;
  const c = r.counts;
  if (c.stuck + c.onTrack + c.closed + c.review !== c.applications) errs.push('outcomes do not sum to applications');
  if (c.applications !== r.applications.length) errs.push('applications count mismatch');
  if (!lineOk(c)) errs.push(`line check: ${c.dataRows}+${c.blankRows}+${c.mergedLines} != ${c.linesAfterHeader}`);
  const rowsInApps = r.applications.reduce((n, a) => n + a.lines.length, 0);
  if (rowsInApps !== c.dataRows) errs.push(`rows in applications ${rowsInApps} != dataRows ${c.dataRows}`);
  const seen = new Map();
  r.managers.forEach(m => ['stuck', 'review', 'onTrack'].forEach(b => m[b].forEach(a => seen.set(a, (seen.get(a) || 0) + 1))));
  r.unassigned.forEach(a => seen.set(a, (seen.get(a) || 0) + 1));
  r.applications.forEach(a => {
    const n = seen.get(a) || 0;
    if (a.outcome === 'closed' && n !== 0) errs.push(`closed app listed: ${a.name}`);
    if (a.outcome !== 'closed' && n !== 1) errs.push(`open app listed ${n} times: ${a.name} (${a.outcome})`);
  });
  r.managers.forEach(m => {
    for (let i = 1; i < m.stuck.length; i++) if (m.stuck[i - 1].overdueDays < m.stuck[i].overdueDays) errs.push(`stuck order ${m.name}`);
    for (let i = 1; i < m.onTrack.length; i++) if (m.onTrack[i - 1].daysLeft > m.onTrack[i].daysLeft) errs.push(`on-track order ${m.name}`);
  });
  return errs;
}

// =========================== QUOTING ===========================
t('Q-01', 'Quoting', '"" escapes inside a quoted value', () => {
  const r = run(csv(['"O""Brien, Pat",pat@x.com,Plumber,Mike Torres,Offer Sent,2026-11-10,']));
  const a = r.applications[0];
  return { pass: a.name === 'O"Brien, Pat' && a.outcome === 'stuck' && r.counts.mergedLines === 0, expected: 'name O"Brien, Pat; stuck; no merged lines', actual: s(a) };
});
t('Q-02', 'Quoting', 'Legitimate quoted comma in a name', () => {
  const r = run(csv(['"Smith, Joe",joe@x.com,Plumber,Mike Torres,Offer Sent,2026-11-10,']));
  return { pass: byName(r, 'Smith, Joe')?.outcome === 'stuck', expected: 'Smith, Joe stuck under Mike Torres', actual: s(r.applications[0]) };
});
t('Q-03', 'Quoting', 'A quoted value with a real line break (e.g. a Notes column, Excel Alt+Enter) is a normal row, not "swallowed lines"', () => {
  const r = run(csv(['A B,a@x.com,Plumber,Mike Torres,Offer Sent,2026-11-10,,"Called twice,\nleft voicemail"', 'C D,c@x.com,Plumber,Mike Torres,Offer Sent,2026-11-10,,ok'], '\n', H + ',Notes'));
  const a = byName(r, 'A B');
  return { pass: a && a.outcome === 'stuck' && r.counts.mergedLines === 0, expected: 'A B stuck (19 days... 21 days), no swallowed-lines warning', actual: `${s(a)} mergedLines=${r.counts.mergedLines} notes=${JSON.stringify(r.fileNotes)}` };
});
t('Q-03b', 'Quoting', 'Same, with CRLF line endings and the line break inside the quoted value', () => {
  const r = run(csv(['A B,a@x.com,Plumber,Mike Torres,Offer Sent,2026-11-10,,"line one\r\nline two"'], '\r\n', H + ',Notes'));
  return { pass: r.applications[0].outcome === 'stuck', expected: 'stuck', actual: s(r.applications[0]) };
});
t('Q-04', 'Quoting', 'Quote right after a delimiter in the middle of a row, never closed: detected, lines accounted for', () => {
  const r = run(csv(['A B,"a@x.com,Plumber,Mike Torres,Offer Sent,2026-11-10,', 'C D,c@x.com,Plumber,Mike Torres,Offer Sent,2026-11-10,', 'E F,e@x.com,Plumber,Mike Torres,Offer Sent,2026-11-10,']));
  return { pass: lineOk(r.counts) && r.counts.mergedLines === 2 && r.applications.some(a => a.malformed && a.outcome === 'review'), expected: 'mergedLines=2, row in review, line check adds up', actual: `counts=${JSON.stringify(r.counts)}` };
});
t('Q-05', 'Quoting', 'File ends without a newline inside an open quote', () => {
  const text = H + '\nA B,a@x.com,Plumber,Mike Torres,Offer Sent,2026-11-10,\n"Zed Last,z@x.com,Plumber,Mike Torres,Offer Sent,2026-11-10,';
  const r = run(text); const z = r.applications.find(a => /Zed/.test(a.name));
  return { pass: lineOk(r.counts) && z && z.outcome === 'review', expected: 'Zed row present and in review; line check adds up', actual: `${s(z)} counts=${JSON.stringify(r.counts)} notes=${JSON.stringify(r.fileNotes)}` };
});
t('Q-06', 'Quoting', 'CRLF, LF and CR-only give identical results and line counts', () => {
  const rows = ['A B,a@x.com,Plumber,Mike Torres,Offer Sent,2026-11-10,', '', 'C D,c@x.com,Plumber,,Interview Requested,2026-11-20,'];
  const sig = r => JSON.stringify([r.counts, r.applications.map(a => a.outcome + a.daysInStatus)]);
  const a = run(csv(rows, '\r\n')), b = run(csv(rows, '\n')), c = run(csv(rows, '\r'));
  return { pass: sig(a) === sig(b) && sig(b) === sig(c), expected: 'identical', actual: [a, b, c].map(x => JSON.stringify(x.counts)).join(' | ') };
});
t('Q-07', 'Quoting', 'Quoted value followed by a space before the comma ("Smith, Joe" ,…) is not silent', () => {
  const r = run(csv(['"Smith, Joe" ,joe@x.com,Plumber,Mike Torres,Offer Sent,2026-11-10,', 'C D,c@x.com,Plumber,Mike Torres,Offer Sent,2026-11-10,', 'E F,e@x.com,Plumber,Mike Torres,Offer Sent,2026-11-10,']));
  const ok = r.applications.length === 3 || (r.counts.mergedLines > 0 && lineOk(r.counts));
  return { pass: ok, expected: '3 candidates, or swallowed lines reported', actual: `apps=${r.applications.length} counts=${JSON.stringify(r.counts)} names=${r.applications.map(a => a.name)}` };
});
t('Q-08', 'Quoting', 'Unquoted value that starts with a quote ("Bud" Smith) is not silent', () => {
  const r = run(csv(['"Bud" Smith,bud@x.com,Plumber,Mike Torres,Offer Sent,2026-11-10,', 'C D,c@x.com,Plumber,Mike Torres,Offer Sent,2026-11-10,']));
  const ok = r.applications.length === 2 || (r.counts.mergedLines > 0 && lineOk(r.counts));
  return { pass: ok, expected: '2 candidates, or swallowed lines reported', actual: `apps=${r.applications.length} counts=${JSON.stringify(r.counts)} names=${JSON.stringify(r.applications.map(a => a.name))}` };
});

// =========================== LINE ACCOUNTING ===========================
t('L-01', 'Lines', 'BOM + blank lines before header + blank lines between rows + trailing blank lines + comma-only line', () => {
  const text = '﻿\n\n' + H + '\n\nA B,a@x.com,Plumber,Mike Torres,Offer Sent,2026-11-10,\n   \n,,,,,,\nC D,c@x.com,Plumber,Mike Torres,Offer Sent,2026-11-10,\n\n\n';
  const r = run(text);
  return { pass: lineOk(r.counts) && r.counts.dataRows === 2 && r.counts.blankRows === 5, expected: 'dataRows=2, blankRows=5 (lines 4,6,7,9,10), line check adds up', actual: JSON.stringify(r.counts) };
});
t('L-02', 'Lines', 'Line accounting on every repo fixture and every QA fixture', () => {
  const dirs = [path.join(ROOT, 'tests', 'fixtures'), path.join(ROOT, 'qa', 'acceptance', 'fixtures')];
  const bad = [];
  let n = 0;
  dirs.forEach(d => fs.readdirSync(d).filter(f => f.endsWith('.csv')).forEach(f => {
    const r = run(fs.readFileSync(path.join(d, f), 'utf8')); n++;
    const e = invariants(r); if (e.length) bad.push(`${f}: ${e.join('; ')}`);
  }));
  const r = run(fs.readFileSync(path.join(ROOT, 'data', 'sample.csv'), 'utf8')); n++;
  invariants(r).forEach(e => bad.push('sample: ' + e));
  return { pass: bad.length === 0, expected: 'all invariants hold', actual: `${n} files; ${bad.length ? bad.join(' || ') : 'all invariants hold'}` };
});

// =========================== IDENTITY ===========================
t('I-01', 'Identity', 'Same person, name typo between two rows (Ana Kim New candidate 10 Nov → Anna Kim Interview Requested 20 Nov)', () => {
  const r = run(csv(['Ana Kim,ana@x.com,Plumber,Mike Torres,New candidate,2026-11-10,', 'Anna Kim,ana@x.com,Plumber,Mike Torres,Interview Requested,2026-11-20,']));
  const old = byName(r, 'Ana Kim');
  return { pass: old.outcome !== 'stuck', expected: 'the superseded New candidate row is NOT reported as stuck (merged with a warning, or sent to review)', actual: r.applications.map(s).join(' || ') };
});
t('I-02', 'Identity', 'Names differing only by case/spaces are merged', () => {
  const r = run(csv(['Ana Kim,ana@x.com,Plumber,Mike Torres,Offer Sent,2026-11-10,', '  ana   KIM ,ana@x.com,Plumber,Mike Torres,Offer Sent,2026-11-10,']));
  return { pass: r.applications.length === 1, expected: '1 application', actual: `apps=${r.applications.length}` };
});
t('I-03', 'Identity', 'Names differing only by accents (José Peña / Jose Pena), otherwise identical', () => {
  const r = run(csv(['José Peña,jose@x.com,Plumber,Mike Torres,Offer Sent,2026-11-10,', 'Jose Pena,jose@x.com,Plumber,Mike Torres,Offer Sent,2026-11-10,']));
  const m = r.managers[0];
  return { pass: r.applications.length === 1 || m.stuck.length === 1, expected: 'one entry in Mike Torres\'s stuck list (merged, or the second flagged instead of listed twice)', actual: `apps=${r.applications.length} MikeStuck=${m.stuck.map(a => a.name)}` };
});
t('I-04', 'Identity', 'Old-format saved pick (email|job, no name) is ignored safely (candidate shown as unassigned, not crash)', () => {
  const r = run(csv(['Jo King,jo@x.com,Plumber,,Offer Sent,2026-11-10,']), { assignments: { 'jo@x.com|plumber': 'Mike Torres' } });
  return { pass: r.unassigned.length === 1, expected: 'candidate unassigned (pick no longer applies)', actual: s(r.applications[0]) };
});
t('I-05', 'Identity', 'Row choice still works for a conflict group (key includes name)', () => {
  const r0 = run(fs.readFileSync(path.join(ROOT, 'data', 'sample.csv'), 'utf8'));
  const tara = r0.applications.find(a => a.name === 'Tara Reyes');
  const line = tara.conflictRows.find(c => /Offer/.test(c.statusRaw)).line;
  const r = run(fs.readFileSync(path.join(ROOT, 'data', 'sample.csv'), 'utf8'), { rowChoices: { [tara.key]: line } });
  const a = r.applications.find(x => x.name === 'Tara Reyes');
  return { pass: a.statusKey === 'offer sent' && a.reviewReasons.length === 0, expected: 'Offer Sent used, review cleared', actual: s(a) };
});

// =========================== PLACEHOLDERS ===========================
t('P-01', 'Placeholders', 'Email "none@x.com" and manager "Nan Tbd" are real values, kept', () => {
  const r = run(csv(['A B,none@x.com,Plumber,Nan Tbd,Offer Sent,2026-11-10,']));
  const a = r.applications[0];
  return { pass: a.email === 'none@x.com' && a.assignedManager === 'Nan Tbd', expected: 'kept', actual: `email=${a.email} mgr=${a.assignedManager}` };
});
t('P-02', 'Placeholders', 'Job "TBD" for two rows of the same person: still recognised as a duplicate or flagged', () => {
  const r = run(csv(['A B,a@x.com,TBD,Mike Torres,Offer Sent,2026-11-10,', 'A B,a@x.com,TBD,Mike Torres,Offer Sent,2026-11-10,']));
  const m = r.managers[0];
  return { pass: m.stuck.length === 1 || r.applications.every(a => a.warnings.some(w => /same person/i.test(w))), expected: 'one listing, or "possibly the same person" warning', actual: `MikeStuck=${m.stuck.length} warn=${JSON.stringify(r.applications.map(a => a.warnings))} notes=${JSON.stringify(r.applications.map(a => a.notes))}` };
});
t('P-03', 'Placeholders', 'Status literally "Unknown" → review with a reason the office manager can act on', () => {
  const r = run(csv(['A B,a@x.com,Plumber,Mike Torres,Unknown,2026-11-10,']));
  return { pass: r.applications[0].outcome === 'review', expected: 'review', actual: s(r.applications[0]) };
});
t('P-04', 'Placeholders', 'Score "-" on Assessment Completed → treated as no score (warning only)', () => {
  const r = run(csv(['A B,a@x.com,Plumber,Mike Torres,Assessment Completed,2026-11-10,-']));
  const a = r.applications[0];
  return { pass: a.outcome === 'stuck' && a.warnings.some(w => /no assessment score/.test(w)), expected: 'stuck + "no score" warning', actual: s(a) };
});

// =========================== DATES ===========================
const dRows = (dates, extra = '') => dates.map((d, i) => `P${i} Q${extra},p${i}@x.com,Plumber,Mike Torres,Offer Sent,${d},`);
t('D-01', 'Dates', 'UK file with 10 day-first dates and ONE month-first typo: still read day-first', () => {
  const uk = ['13/11/2026', '14/11/2026', '15/11/2026', '16/11/2026', '17/11/2026', '18/11/2026', '19/11/2026', '20/11/2026', '21/11/2026', '22/11/2026', '05/11/2026', '11/23/2026'];
  const r = run(csv(dRows(uk)));
  const dayFirstInReview = r.applications.filter(a => /^(1[3-9]|2[0-2])\/11/.test(a.dateRaw) && a.outcome === 'review').length;
  const five = r.applications.find(a => a.dateRaw === '05/11/2026');
  return { pass: r.stats.dateConvention === 'dmy' || dayFirstInReview === 0, expected: 'file read day-first; only the typo flagged', actual: `convention=${r.stats.dateConvention}; ${dayFirstInReview}/10 genuine UK dates sent to review; 05/11/2026 read as ${Core.isoDate(five.date)} (${five.outcome}, ${five.daysInStatus} days)` };
});
t('D-02', 'Dates', 'UK file whose dates carry a time ("25/11/2026 14:00"): same convention as without times', () => {
  const uk = ['13/11/2026 09:00', '20/11/2026 10:30', '25/11/2026 14:00', '05/11/2026 08:15'];
  const r = run(csv(dRows(uk)));
  const five = r.applications.find(a => /^05\/11/.test(a.dateRaw));
  const r2 = run(csv(dRows(uk.map(d => d.split(' ')[0]))));
  return { pass: r.stats.dateConvention === r2.stats.dateConvention, expected: `convention ${r2.stats.dateConvention} (as without times); 05/11 read as 5 Nov`, actual: `convention=${r.stats.dateConvention}; 05/11/2026 08:15 → ${Core.isoDate(five.date)} ${five.outcome} ${five.daysInStatus} days, warnings=${JSON.stringify(five.warnings)}` };
});
t('D-03', 'Dates', 'UK file with only 1 day-first date: either-way dates are warned (decision 18) — how misleading is it?', () => {
  const r = run(csv(dRows(['25/11/2026', '03/11/2026', '01/12/2026'])));
  const a = r.applications.find(x => x.dateRaw === '03/11/2026'), b = r.applications.find(x => x.dateRaw === '01/12/2026');
  return { pass: [a, b].every(x => x.outcome !== 'stuck' || x.warnings.some(w => /Check the date/.test(w))), expected: 'per decision 18: warned "check the date"', actual: `03/11 → ${s(a)} || 01/12 → ${s(b)}` };
});
t('D-04', 'Dates', 'US file in the first week of a month (all dates ambiguous) + 3 day-first typos: file flips to day-first', () => {
  const us = ['12/01/2026', '12/02/2026', '12/03/2026', '12/04/2026', '12/05/2026', '25/11/2026', '26/11/2026', '27/11/2026'];
  const r = run(csv(dRows(us)), { reportDate: '2026-12-08' });
  const d3 = r.applications.find(a => a.dateRaw === '12/03/2026');
  return { pass: !(d3.outcome === 'stuck' && d3.daysInStatus > 200), expected: '12/03/2026 not reported ~270 days overdue', actual: `convention=${r.stats.dateConvention}; 12/03/2026 → ${s(d3)}` };
});
t('D-05', 'Dates', 'Day = month (05/05/2026) is not ambiguous', () => {
  const r = run(csv(dRows(['13/11/2026', '14/11/2026', '15/11/2026', '05/05/2026'])));
  const a = r.applications.find(x => x.dateRaw === '05/05/2026');
  return { pass: Core.isoDate(a.date) === '2026-05-05' && !a.warnings.some(w => /day-first|Check the date/.test(w)), expected: '5 May, no ambiguity warning', actual: s(a) };
});
t('D-06', 'Dates', '365-day boundary: exactly 365 days → judged; 366 → review', () => {
  const a = run(csv(dRows(['2025-12-01']))).applications[0], b = run(csv(dRows(['2025-11-30']))).applications[0];
  return { pass: a.daysInStatus === 365 && a.outcome === 'stuck' && b.outcome === 'review', expected: '365 stuck, 366 review', actual: `${s(a)} || ${s(b)}` };
});
t('D-07', 'Dates', 'Time suffixes on every format parse', () => {
  const v = ['11/12/2026 14:05', '2026-11-12 2:05 PM', '12 Nov 2026 14:05', 'Nov 12 2026 9:00 am', '2026-11-12T14:05:00+01:00'].map(x => Core.isoDate(Core.parseDate(x).date));
  return { pass: v.every(x => x === '2026-11-12'), expected: 'all 2026-11-12', actual: v.join(', ') };
});
t('D-08', 'Dates', 'Year 0026 invalid; 26 → 2026; 99 → 2099 (future → review)', () => {
  const a = Core.parseDate('11/12/0026').date, b = Core.isoDate(Core.parseDate('11/12/26').date);
  const c = run(csv(dRows(['11/12/99']))).applications[0];
  return { pass: a === null && b === '2026-11-12' && c.outcome === 'review', expected: 'null, 2026-11-12, review', actual: `${a}, ${b}, ${c.outcome}` };
});

// =========================== DAMAGED ROWS ===========================
t('R-01', 'Damaged rows', 'Every data row ends with a trailing comma, header does not (common export quirk)', () => {
  const r = run(csv(['A B,a@x.com,Plumber,Mike Torres,Offer Sent,2026-11-10,70,', 'C D,c@x.com,Plumber,Mike Torres,Interview Requested,2026-11-20,,']));
  return { pass: r.counts.stuck === 2, expected: 'both stuck as normal (extra value is blank)', actual: r.applications.map(s).join(' || ') };
});
t('R-02', 'Damaged rows', 'Trailing comma on header AND rows', () => {
  const r = run(csv(['A B,a@x.com,Plumber,Mike Torres,Offer Sent,2026-11-10,,'], '\n', H + ','));
  return { pass: r.counts.stuck === 1, expected: 'stuck', actual: s(r.applications[0]) };
});
t('R-03', 'Damaged rows', 'Header has a blank last heading, rows do not', () => {
  const r = run(csv(['A B,a@x.com,Plumber,Mike Torres,Offer Sent,2026-11-10,'], '\n', H + ','));
  return { pass: r.counts.stuck === 1, expected: 'stuck (perhaps with a note)', actual: s(r.applications[0]) };
});
t('R-04', 'Damaged rows', 'A row missing the (optional) manager value in the MIDDLE, score present at the end: shift detected, no bogus manager', () => {
  const r = run(csv(['A B,a@x.com,Plumber,Offer Sent,2026-11-10,70']));
  const a = r.applications[0];
  return { pass: !r.managers.some(m => /offer sent/i.test(m.name)) && a.reviewReasons.some(x => /fewer values|shift/i.test(x)), expected: 'flagged as shifted; no manager called "Offer Sent"', actual: `managers=[${r.managers.map(m => m.name)}] ${s(a)}` };
});
t('R-05', 'Damaged rows', 'Short row missing only the optional trailing score: accepted with a note', () => {
  const r = run(csv(['A B,a@x.com,Plumber,Mike Torres,Offer Sent,2026-11-10']));
  return { pass: r.applications[0].outcome === 'stuck', expected: 'stuck', actual: s(r.applications[0]) };
});
t('R-06', 'Damaged rows', 'Optional column in the middle of the header (Score before Status Date); row missing its final value', () => {
  const hdr = 'Candidate Name,Email,Job Title,Hiring Manager,Status,Assessment Score,Status Date';
  const r = run(csv(['A B,a@x.com,Plumber,Mike Torres,Offer Sent,2026-11-10'], '\n', hdr));
  const a = r.applications[0];
  return { pass: a.outcome === 'review' && !r.managers.some(m => m.stuck.length), expected: 'review (status date missing / shifted), not stuck', actual: s(a) };
});

// =========================== FINISHED STATUSES ===========================
function rulesWith(finished) {
  const rules = Core.cloneRules(); rules.closedStatuses = {};
  finished.forEach(l => { const k = Core.keyOf(l); if (k && !rules.statuses[k]) rules.closedStatuses[k] = { label: l, rank: 100 }; });
  return rules; // mirrors app.js currentRules()
}
t('F-01', 'Finished', 'Removing Rejected: Rejected rows become visible in review, not stuck, not lost', () => {
  const r = run(csv(['A B,a@x.com,Plumber,Mike Torres,Rejected,2026-11-10,']), { rules: rulesWith(['Hired', 'Withdrawn']) });
  return { pass: r.applications[0].outcome === 'review', expected: 'review', actual: s(r.applications[0]) };
});
t('F-02', 'Finished', 'Adding a finished status that matches an active one ("offer sent") has no effect (app.js also refuses it)', () => {
  const r = run(csv(['A B,a@x.com,Plumber,Mike Torres,Offer Sent,2026-11-10,']), { rules: rulesWith(['Rejected', 'offer sent']) });
  return { pass: r.applications[0].outcome === 'stuck', expected: 'still stuck', actual: s(r.applications[0]) };
});
t('F-03', 'Finished', 'Added status with odd casing/spacing (" on   HOLD ") matches "On Hold" in the file', () => {
  const r = run(csv(['A B,a@x.com,Plumber,Mike Torres,On Hold,2026-11-10,']), { rules: rulesWith(['Rejected', ' on   HOLD '.replace(/\s+/g, ' ').trim()]) });
  return { pass: r.applications[0].outcome === 'closed', expected: 'closed', actual: s(r.applications[0]) };
});
t('F-04', 'Finished', 'Backwards check with a custom finished status: "On Hold" (finished) then "Interview Requested" later → review', () => {
  const r = run(csv(['A B,a@x.com,Plumber,Mike Torres,On Hold,2026-11-10,', 'A B,a@x.com,Plumber,Mike Torres,Interview Requested,2026-11-20,']), { rules: rulesWith(['Rejected', 'On Hold']) });
  return { pass: r.applications[0].outcome === 'review', expected: 'review (went backwards from a finished status)', actual: s(r.applications[0]) };
});

// =========================== EMAIL ===========================
t('E-01', 'Email', 'Manager "Mike Torres, Jr." is greeted by first name', () => {
  const r = run(csv(['A B,a@x.com,Plumber,"Mike Torres, Jr.",Offer Sent,2026-11-10,']));
  const first = Core.buildEmail(r.managers[0], r.reportDate).body.split('\n')[0];
  return { pass: first === 'Hi Mike,', expected: 'Hi Mike,', actual: first };
});
t('E-02', 'Email', 'Sample: every stuck line\'s next step matches its status rule; on-track sorted by days left', () => {
  const r = run(fs.readFileSync(path.join(ROOT, 'data', 'sample.csv'), 'utf8'));
  const bad = [];
  r.managers.forEach(m => m.stuck.forEach(a => { if (a.shortAction !== Core.DEFAULT_RULES.statuses[a.statusKey].short) bad.push(a.name); }));
  return { pass: bad.length === 0 && invariants(r).length === 0, expected: 'all match; ordering invariants hold', actual: bad.length ? bad.join(',') : 'ok' };
});
t('E-03', 'Email', '"Open in email app" link length for 40 stuck candidates (QA D18, not in the fix list)', () => {
  const r = run(csv(Array.from({ length: 40 }, (_, i) => `Candidate Number${i} Longname,cand${i}@example.com,HVAC Technician,Mike Torres,Interview Requested,2026-11-0${1 + (i % 9)},`)));
  const e = Core.buildEmail(r.managers[0], r.reportDate);
  const len = ('mailto:?subject=' + encodeURIComponent(e.subject) + '&body=' + encodeURIComponent(e.body)).length;
  return { pass: len < 2000, expected: '< ~2,000 characters or a warning in the UI', actual: `${len} characters` };
});

// =========================== RANDOM FUZZ: invariants ===========================
t('Z-01', 'Fuzz', '1,000 random messy files: invariants always hold, never throws', () => {
  let seed = 12345; const rnd = () => (seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648;
  const pick = a => a[Math.floor(rnd() * a.length)];
  const names = ['Ana Kim', 'ana kim', 'Ben Ross', 'José Peña', 'Smith, Joe', 'Pipe 5" Guy', '"Cara', 'N/A', ''];
  const emails = ['a@x.com', 'b@x.com', 'family@x.com', 'n/a', '', 'NONE'];
  const jobs = ['Plumber', 'Electrician', 'TBD', ''];
  const mgrs = ['Mike Torres', 'mike torres.', 'M. Torres', 'Dana Wu', '', '-', 'TBD'];
  const sts = ['New candidate', 'Send Assessment', 'Assessment Completed', 'Interview Requested', 'Interview Scheduled', 'Offer Sent', 'Rejected', 'Hired', 'On Hold', '', 'offer sent'];
  const dates = ['2026-11-10', '11/25/2026', '25/11/2026', '05/11/2026', '12 Nov 2026', '1/1/1970', '2026-12-25', '', 'garbage', '11/12/2026 14:00'];
  const fails = [];
  for (let f = 0; f < 1000; f++) {
    const n = 1 + Math.floor(rnd() * 25); const eol = pick(['\n', '\r\n', '\r']);
    const rows = [];
    for (let i = 0; i < n; i++) {
      if (rnd() < 0.08) { rows.push(''); continue; }
      let cells = [pick(names), pick(emails), pick(jobs), pick(mgrs), pick(sts), pick(dates), pick(['', '70', '-', 'abc'])];
      if (rnd() < 0.05) cells.push('extra');
      if (rnd() < 0.05) cells = cells.slice(0, 5);
      if (rnd() < 0.05) cells[0] = '"' + cells[0].replace(/"/g, '""') + '"';
      rows.push(cells.join(','));
    }
    const text = (rnd() < 0.2 ? '﻿' : '') + [H, ...rows].join(eol) + (rnd() < 0.7 ? eol : '');
    try {
      const r = run(text); const e = invariants(r);
      if (e.length) fails.push(`file ${f}: ${e[0]}`);
    } catch (e) { fails.push(`file ${f}: THREW ${e.message}`); }
    if (fails.length === 1 && !fails.saved) { fails.saved = true; fs.writeFileSync(path.join(__dirname, 'fuzz-first-failure.csv'), text); }
  }
  return { pass: fails.length === 0, expected: '0 failures', actual: fails.length ? `${fails.length} failures, e.g. ${fails.slice(0, 3).join(' | ')} (first saved to qa/round2/fuzz-first-failure.csv)` : '0 failures' };
});

// =========================== output ===========================
for (const r of out) console.log(`${r.status.padEnd(4)} ${r.id.padEnd(6)} [${r.area}] ${r.title}\n            expected: ${r.expected}\n            actual:   ${r.actual}`);
const tally = out.reduce((a, r) => (a[r.status] = (a[r.status] || 0) + 1, a), {});
console.log(`\ncore.js sha256=${require('crypto').createHash('sha256').update(fs.readFileSync(path.resolve(process.argv[2]))).digest('hex').slice(0, 12)}  ${new Date().toISOString()}`);
console.log('TOTAL', out.length, JSON.stringify(tally));
