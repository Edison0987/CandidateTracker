// Independent QA probes against src/core.js (read-only).
// Round 2 copy. Run from the project root: node qa/round2/qa-probes-r2.js ./src/core.js ./data/sample.csv
const fs = require('fs');
const Core = require(process.argv[2]);
const sample = fs.readFileSync(process.argv[3], 'utf8');
const H = 'Candidate Name,Email,Job Title,Hiring Manager,Status,Status Date,Assessment Score\n';
const RD = '2026-12-01';
const results = [];
function probe(id, title, fn) {
  try {
    const { pass, actual } = fn();
    results.push({ id, title, status: pass ? 'PASS' : 'FAIL', actual });
  } catch (e) {
    results.push({ id, title, status: 'ERROR', actual: e.stack.split('\n')[0] });
  }
}
const run = (csv, opts = {}) => Core.analyze(csv, Object.assign({ reportDate: RD }, opts));
const byName = (r, n) => r.applications.filter(a => a.name === n);
const summary = a => a && `${a.name}|${a.job}|${a.statusLabel}|${a.outcome}|days=${a.daysInStatus}|mgr=${a.assignedManager}|review=${JSON.stringify(a.reviewReasons)}|notes=${JSON.stringify(a.notes)}|warn=${JSON.stringify(a.warnings)}`;

// ---------- Sample baseline ----------
probe('DI-01', 'Sample: every data row is accounted for (rows = applications + merged duplicates)', () => {
  const r = run(sample);
  const c = r.counts;
  const ok = c.dataRows === 46 && c.applications + c.duplicateRowsMerged === 46 - 0 + (c.applications + c.duplicateRowsMerged - 46);
  const rowsInApps = r.applications.reduce((s, a) => s + a.lines.length, 0);
  return { pass: c.dataRows === 47 && rowsInApps === 47, actual: `dataRows=${c.dataRows} apps=${c.applications} merged=${c.duplicateRowsMerged} rowsInApps=${rowsInApps} counts=${JSON.stringify(c)}` };
});
probe('DI-02', 'Sample: every application has exactly one outcome and counts sum', () => {
  const r = run(sample); const c = r.counts;
  return { pass: c.stuck + c.onTrack + c.closed + c.review === c.applications, actual: JSON.stringify(c) };
});
probe('FN-01', 'Sample: Hana Lee exact duplicate merged into one application, reported', () => {
  const a = byName(run(sample), 'Hana Lee');
  return { pass: a.length === 1 && a[0].notes.some(n => /duplicate/i.test(n)), actual: a.map(summary).join(' || ') };
});
probe('FN-02', 'Sample: Rosa Lopez Plumber (Interview Scheduled 17 Nov -> New candidate 28 Nov) is review, not reset to New', () => {
  const a = run(sample).applications.find(x => x.name === 'Rosa Lopez' && x.job === 'Plumber');
  return { pass: a.outcome === 'review', actual: summary(a) };
});
probe('FN-03', 'Sample: Rosa Lopez HVAC is judged separately from Plumber', () => {
  const a = byName(run(sample), 'Rosa Lopez');
  return { pass: a.length === 2, actual: a.map(summary).join(' || ') };
});
probe('FN-04', 'Sample: Lena Lee (3 jobs) produces 3 applications, Interview Requested with no date is review', () => {
  const a = byName(run(sample), 'Lena Lee');
  const hvac = a.find(x => x.job === 'HVAC Technician');
  return { pass: a.length === 3 && hvac.outcome === 'review' && hvac.daysInStatus === null, actual: a.map(summary).join(' || ') };
});
probe('FN-05', 'Sample: Electrician candidates (no manager) all unassigned when stuck/review', () => {
  const r = run(sample);
  const elec = r.applications.filter(a => a.job === 'Electrician' && (a.outcome === 'stuck' || a.outcome === 'review'));
  return { pass: elec.every(a => !a.assignedManager && r.unassigned.includes(a)), actual: `${elec.length} electrician stuck/review, unassigned list=${r.unassigned.length}` };
});
probe('FN-06', 'Sample: Kai Lopez Interview Scheduled 2026-11-10 → 21 days, stuck, 14 overdue', () => {
  const a = byName(run(sample), 'Kai Lopez')[0];
  return { pass: a.outcome === 'stuck' && a.daysInStatus === 21 && a.overdueDays === 14, actual: summary(a) };
});
probe('FN-07', 'Sample: Nia Brown 11/12/2026 parsed month-first (12 Nov) → 19 days', () => {
  const a = byName(run(sample), 'Nia Brown')[0];
  return { pass: a.daysInStatus === 19, actual: summary(a) };
});
probe('FN-08', 'Sample: Rejected candidates never appear in a manager list', () => {
  const r = run(sample);
  const inLists = r.managers.flatMap(m => m.stuck.concat(m.review, m.onTrack)).filter(a => a.statusKey === 'rejected');
  return { pass: inLists.length === 0, actual: `rejected in lists: ${inLists.length}` };
});

// ---------- Thresholds ----------
function oneRow(status, date, extra = {}) {
  return H + `${extra.name || 'Test Person'},${extra.email ?? 't@example.com'},${extra.job ?? 'Plumber'},${extra.mgr ?? 'Mike Torres'},${status},${date},${extra.score ?? ''}\n`;
}
[['New candidate', 7], ['Send Assessment', 7], ['Assessment Completed', 2], ['Interview Requested', 3], ['Interview Scheduled', 7], ['Offer Sent', 7]].forEach(([st, t], i) => {
  probe('TH-0' + (i + 1), `${st}: exactly ${t} days on-track, ${t + 1} days stuck`, () => {
    const d = n => Core.isoDate(new Date(Date.UTC(2026, 11, 1) - n * 864e5));
    const a = run(oneRow(st, d(t))).applications[0];
    const b = run(oneRow(st, d(t + 1))).applications[0];
    return { pass: a.outcome === 'on-track' && b.outcome === 'stuck', actual: `${t}d→${a.outcome}, ${t + 1}d→${b.outcome}` };
  });
});
probe('TH-07', 'Day 0 (status date = report date) is on-track, days=0', () => {
  const a = run(oneRow('Assessment Completed', RD)).applications[0];
  return { pass: a.outcome === 'on-track' && a.daysInStatus === 0, actual: summary(a) };
});
probe('TH-08', 'Custom threshold (Offer Sent = 3) changes verdict', () => {
  const rules = Core.cloneRules(); rules.statuses['offer sent'].thresholdDays = 3;
  const a = run(oneRow('Offer Sent', '2026-11-27'), { rules }).applications[0];
  return { pass: a.outcome === 'stuck', actual: summary(a) };
});
probe('TH-09', 'Rejected with a missing date is closed (no false review item)', () => {
  const a = run(oneRow('Rejected', '')).applications[0];
  return { pass: a.outcome === 'closed', actual: summary(a) };
});

// ---------- Dates ----------
const dateCases = [
  ['2026-11-12', '2026-11-12'], ['11/12/2026', '2026-11-12'], ['1/5/2026', '2026-01-05'], ['12 Nov 2026', '2026-11-12'],
  ['Nov 12, 2026', '2026-11-12'], ['November 12 2026', '2026-11-12'], ['12-Nov-2026', '2026-11-12'], ['2026-11-12T14:05:00Z', '2026-11-12'],
  ['11/12/2026 2:05 PM', '2026-11-12'], ['Thursday, November 12, 2026', '2026-11-12'], ['11/12/26', '2026-11-12'], ['2026/11/12', '2026-11-12'],
];
dateCases.forEach(([raw, exp], i) => probe('DT-' + String(i + 1).padStart(2, '0'), `Date "${raw}" → ${exp}`, () => {
  const p = Core.parseDate(raw); return { pass: Core.isoDate(p.date) === exp, actual: JSON.stringify({ iso: Core.isoDate(p.date), ...p, date: undefined }) };
}));
[['25/11/2026', 'day-first'], ['02/30/2026', 'invalid'], ['13/13/2026', 'invalid'], ['next tuesday', 'unrecognised'], ['46336', 'unrecognised'], ['', 'missing'], ['2026-02-29', 'invalid']].forEach(([raw, prob], i) =>
  probe('DT-R' + (i + 1), `Date "${raw}" rejected (${prob}), never guessed`, () => {
    const p = Core.parseDate(raw); return { pass: !p.date && p.problem === prob, actual: JSON.stringify(p) };
  }));
probe('DT-20', 'Future status date → review, no day count', () => {
  const a = run(oneRow('Offer Sent', '2026-12-05')).applications[0];
  return { pass: a.outcome === 'review' && a.daysInStatus === null, actual: summary(a) };
});
probe('DT-21', 'Implausibly old date (1/1/1970, a typical system default) is flagged, not reported as ~20,000 days stuck', () => {
  const a = run(oneRow('Interview Requested', '1/1/1970')).applications[0];
  return { pass: a.outcome === 'review', actual: summary(a) };
});
probe('DT-22', 'File with an unambiguous day-first date (25/11/2026): other ambiguous slash dates in the same file (05/11/2026) are flagged, not silently read month-first', () => {
  const csv = H + 'A One,a@x.com,Plumber,Mike Torres,Offer Sent,25/11/2026,\nB Two,b@x.com,Plumber,Mike Torres,Offer Sent,05/11/2026,\n';
  const b = run(csv).applications.find(a => a.name === 'B Two');
  return { pass: b.outcome === 'review' || b.warnings.some(w => /day-first|ambiguous/i.test(w)), actual: summary(b) };
});
probe('DT-23', 'Two-digit-year oddity: "11/12/0026" is not silently read as 2026', () => {
  const p = Core.parseDate('11/12/0026'); return { pass: !p.date, actual: JSON.stringify({ iso: Core.isoDate(p.date), problem: p.problem }) };
});
probe('DT-24', 'Report date parses and day counting is timezone-independent (UTC math)', () => {
  const a = run(oneRow('Offer Sent', '2026-03-01'), { reportDate: '2026-04-01' }).applications[0]; // spans US DST change
  return { pass: a.daysInStatus === 31, actual: summary(a) };
});

// ---------- Duplicates / identity ----------
probe('DU-01', 'Duplicates differing only by case/whitespace in email & name are merged and reported', () => {
  const csv = H + 'Lu Moe,lu.moe@x.com,Plumber,Mike Torres,Offer Sent,2026-11-20,\n  lu  moe ,LU.MOE@x.com ,plumber,mike torres,offer sent,11/20/2026,\n';
  const r = run(csv);
  return { pass: r.applications.length === 1 && r.counts.duplicateRowsMerged === 1, actual: `apps=${r.applications.length} merged=${r.counts.duplicateRowsMerged}` };
});
probe('DU-02', 'Two DIFFERENT people sharing one email (e.g. family address) + same job are NOT silently merged', () => {
  const csv = H + 'Ana Kim,family@x.com,Plumber,Mike Torres,Offer Sent,2026-11-20,\nBen Kim,family@x.com,Plumber,Mike Torres,Offer Sent,2026-11-20,\n';
  const r = run(csv);
  return { pass: r.applications.length === 2 || r.applications.some(a => a.outcome === 'review'), actual: `apps=${r.applications.length}; ` + r.applications.map(summary).join(' || ') };
});
probe('DU-03', 'Placeholder email "n/a" on two different candidates for same job: both remain visible (not merged)', () => {
  const csv = H + 'Ana Kim,n/a,Plumber,Mike Torres,Interview Requested,2026-11-15,\nBen Ross,N/A,Plumber,Mike Torres,Offer Sent,2026-11-20,\n';
  const r = run(csv);
  const visible = r.applications.map(a => a.name);
  return { pass: visible.includes('Ana Kim') && visible.includes('Ben Ross'), actual: `apps=${r.applications.length} names=${visible} ; ` + r.applications.map(summary).join(' || ') };
});
probe('DU-04', 'Different names, same email+job, forward progression: second person not swallowed', () => {
  const csv = H + 'Ana Kim,shared@x.com,Plumber,Mike Torres,New candidate,2026-11-10,\nBen Ross,shared@x.com,Plumber,Mike Torres,Interview Requested,2026-11-20,\n';
  const r = run(csv);
  return { pass: r.applications.length === 2 || r.applications.some(a => a.outcome === 'review'), actual: r.applications.map(summary).join(' || ') };
});
probe('DU-05', 'Forward progression (Send Assessment 10 Nov → Assessment Completed 18 Nov): latest used, days from latest, noted', () => {
  const csv = H + 'Ola Pak,ola@x.com,Plumber,Mike Torres,Send Assessment,2026-11-10,\nOla Pak,ola@x.com,Plumber,Mike Torres,Assessment Completed,2026-11-18,77\n';
  const a = run(csv).applications[0];
  return { pass: a.statusKey === 'assessment completed' && a.daysInStatus === 13 && a.notes.length > 0, actual: summary(a) };
});
probe('DU-06', 'Rejected then New candidate later → review (backwards)', () => {
  const csv = H + 'X Y,xy@x.com,Plumber,Mike Torres,Rejected,2026-11-10,\nX Y,xy@x.com,Plumber,Mike Torres,New candidate,2026-11-18,\n';
  const a = run(csv).applications[0];
  return { pass: a.outcome === 'review', actual: summary(a) };
});
probe('DU-07', 'Same status/date, one row has manager and one blank → merged (blank filled), not sent to review', () => {
  const csv = H + 'X Y,xy@x.com,Plumber,Mike Torres,Offer Sent,2026-11-10,\nX Y,xy@x.com,Plumber,,Offer Sent,2026-11-10,\n';
  const a = run(csv).applications;
  return { pass: a.length === 1 && a[0].outcome === 'stuck' && a[0].assignedManager === 'Mike Torres', actual: a.map(summary).join(' || ') };
});
probe('DU-08', 'Rows without email are never merged; same name+job → "possibly the same person" warning on both', () => {
  const csv = H + 'Jo King,,Plumber,Mike Torres,New candidate,2026-11-10,\nJo King,,Plumber,Mike Torres,New candidate,2026-11-10,\n';
  const r = run(csv);
  return { pass: r.applications.length === 2 && r.applications.every(a => a.warnings.some(w => /same person/i.test(w))), actual: r.applications.map(summary).join(' || ') };
});
probe('DU-09', 'Row choice picks the selected conflicting row (Tara Reyes → Offer Sent 24 Nov = 7 days, on-track) and clears review', () => {
  const r0 = run(sample); const a0 = r0.applications.find(x => x.name === 'Tara Reyes');
  const offerLine = a0.conflictRows.find(c => /Offer/.test(c.statusRaw)).line;
  const a = run(sample, { rowChoices: { [a0.key]: offerLine } }).applications.find(x => x.name === 'Tara Reyes');
  return { pass: a.statusKey === 'offer sent' && a.reviewReasons.length === 0 && a.outcome === 'on-track' && a.daysInStatus === 7, actual: summary(a) };
});

// ---------- Hiring managers ----------
probe('HM-01', 'Placeholder manager values ("N/A", "TBD", "-", "Unassigned") treated as unassigned, not as a person', () => {
  const csv = H + ['N/A', 'TBD', '-', 'Unassigned', 'none'].map((m, i) => `P${i} Q,p${i}@x.com,Plumber,${m},Offer Sent,2026-11-10,`).join('\n') + '\n';
  const r = run(csv);
  return { pass: r.unassigned.length === 5 && r.managers.length === 0, actual: `unassigned=${r.unassigned.length} managers=[${r.managers.map(m => m.name).join(', ')}]` };
});
probe('HM-02', 'Manager case variants (mike torres / Mike Torres) merged into one list and noted', () => {
  const csv = H + 'A B,a@x.com,Plumber,Mike Torres,Offer Sent,2026-11-10,\nC D,c@x.com,Plumber,mike torres,Offer Sent,2026-11-10,\nE F,e@x.com,Plumber,Mike Torres,Offer Sent,2026-11-10,\n';
  const r = run(csv);
  return { pass: r.managers.length === 1 && r.managers[0].name === 'Mike Torres' && r.fileNotes.some(n => /different ways/.test(n)), actual: `managers=${r.managers.map(m => m.name + ':' + m.stuck.length)}` };
});
probe('HM-03', 'Near-variant manager spelling ("Mike Torres." / "M. Torres") at least warned about', () => {
  const csv = H + 'A B,a@x.com,Plumber,Mike Torres,Offer Sent,2026-11-10,\nC D,c@x.com,Plumber,Mike Torres.,Offer Sent,2026-11-10,\n';
  const r = run(csv);
  return { pass: r.managers.length === 1 || r.fileNotes.some(n => /manager/i.test(n)), actual: `managers=[${r.managers.map(m => m.name).join(' | ')}] notes=${JSON.stringify(r.fileNotes)}` };
});
probe('HM-04', 'Manual assignment never overrides a manager in the file', () => {
  // ROUND 2 UPDATE: the application key now includes the name, so the hard-coded old key made this
  // probe pass without testing anything. Use the key the tool itself reports.
  const key = byName(run(sample), 'Kai Lopez')[0].key;
  const r = run(sample, { assignments: { [key]: 'Someone Else' } });
  const a = byName(r, 'Kai Lopez')[0];
  return { pass: a.assignedManager === 'Dana Wu' && a.managerSource === 'file', actual: summary(a) };
});
probe('HM-05', 'Job default fills blanks only', () => {
  const r = run(sample, { jobDefaults: { 'electrician': 'Sam Lee', 'plumber': 'Wrong Person' } });
  const elec = r.applications.filter(a => a.job === 'Electrician'); const plum = r.applications.filter(a => a.job === 'Plumber');
  return { pass: elec.every(a => a.assignedManager === 'Sam Lee') && plum.every(a => a.assignedManager === 'Mike Torres'), actual: `elec=${[...new Set(elec.map(a => a.assignedManager))]} plumber=${[...new Set(plum.map(a => a.assignedManager))]}` };
});
probe('HM-06', 'A saved per-candidate assignment for a row WITHOUT email (key "line:N") does not leak onto a different person at the same line in next week\'s file', () => {
  const week1 = H + 'Jo King,,Plumber,,Offer Sent,2026-11-10,\n';
  const k = run(week1).applications[0].key; // app.js stores settings.assignments[k] in localStorage
  const week2 = H + 'Someone New,,Electrician,,Offer Sent,2026-11-20,\n';
  const a = run(week2, { assignments: { [k]: 'Mike Torres' } }).applications[0];
  return { pass: a.assignedManager !== 'Mike Torres', actual: `week1 key=${k}; week2 → ${summary(a)}` };
});
probe('HM-07', 'Unassigned candidates who are on-track are still listed somewhere visible (not only counted)', () => {
  const r = run(oneRow('Offer Sent', '2026-11-30', { mgr: '' }));
  const a = r.applications[0];
  return { pass: r.unassigned.includes(a), actual: `outcome=${a.outcome} inUnassignedList=${r.unassigned.includes(a)} counts.unassigned=${r.counts.unassigned}` };
});

// ---------- CSV structure ----------
probe('CS-01', 'Reordered columns + extra column → same verdicts as sample', () => {
  const lines = sample.trim().split(/\r?\n/).map(l => Core.parseCsv(l).rows[0]);
  const order = [6, 5, 4, 3, 2, 1, 0];
  const csv = lines.map((r, i) => order.map(j => r[j]).concat(i === 0 ? 'Source' : 'Indeed').map(v => /[,"]/.test(v) ? `"${v}"` : v).join(',')).join('\n');
  const a = run(sample), b = run(csv);
  const sig = r => r.applications.map(x => x.key + x.outcome + x.daysInStatus).sort().join();
  return { pass: sig(a) === sig(b) && b.fileNotes.some(n => /ignored/.test(n)), actual: `same=${sig(a) === sig(b)} notes=${JSON.stringify(b.fileNotes)}` };
});
probe('CS-02', 'Missing required column → fatal message naming it', () => {
  const r = run('Candidate Name,Email,Job Title,Hiring Manager,Status\nA,a@x.com,P,M,New candidate\n');
  return { pass: /Status Date/.test(r.fatal || ''), actual: r.fatal };
});
probe('CS-03', 'Empty / whitespace / header-only → clear fatal, no throw', () => {
  const m = ['', '   \r\n\r\n', H].map(t => run(t).fatal);
  return { pass: m.every(Boolean), actual: m.join(' | ') };
});
probe('CS-04', 'A stray unbalanced quote in row 2 must not silently swallow the remaining rows', () => {
  const csv = H + 'A B,a@x.com,Plumber,Mike Torres,Offer Sent,2026-11-10,\nPipe 5" Guy,p@x.com,Plumber,Mike Torres,Offer Sent,2026-11-10,\n' +
    Array.from({ length: 20 }, (_, i) => `C${i} D,c${i}@x.com,Plumber,Mike Torres,Offer Sent,2026-11-10,`).join('\n') + '\n';
  const r = run(csv);
  return { pass: r.counts.dataRows >= 22 || /row/.test(r.fatal || ''), actual: `physical lines in file=23 (incl header); dataRows read=${r.counts.dataRows} apps=${r.applications.length} fileNotes=${JSON.stringify(r.fileNotes)}` };
});
probe('CS-05', 'Unquoted comma in a name shifts columns: row is kept and flagged (not silently mis-assigned)', () => {
  const r = run(H + 'Smith, Joe,joe@x.com,Plumber,Mike Torres,Offer Sent,2026-11-10,\n');
  const a = r.applications[0];
  return { pass: a.outcome === 'review' && a.notes.some(n => /more values/.test(n)), actual: summary(a) };
});
probe('CS-06', 'Header row preceded by a title line ("Applicants export") → clear message, not crash', () => {
  const r = run('Applicants export 2026-12-01\n' + H + 'A,a@x.com,P,M,New candidate,2026-11-10,\n');
  return { pass: !!r.fatal, actual: r.fatal };
});
probe('CS-07', 'Semicolon and tab delimiters read', () => {
  const a = run(H.replace(/,/g, ';') + 'A B;a@x.com;Plumber;M;Offer Sent;2026-11-10;\n');
  const b = run(H.replace(/,/g, '\t') + 'A B\ta@x.com\tPlumber\tM\tOffer Sent\t2026-11-10\t\n');
  return { pass: a.applications.length === 1 && b.applications.length === 1, actual: `semi=${a.applications.length} tab=${b.applications.length}` };
});
probe('CS-08', 'XLSX bytes rejected with a helpful message', () => {
  const r = run('PK\u0003\u0004binary...');
  return { pass: /Excel/.test(r.fatal || ''), actual: r.fatal };
});
// ROUND 2 UPDATE (product owner decision 1, 12 Dec): Hired and Withdrawn are finished by default.
probe('CS-09', 'Hired / Withdrawn → closed (finished by default); a truly unknown status (On Hold) → review with reason', () => {
  const h = run(oneRow('Hired', '2026-11-10')).applications[0];
  const w = run(oneRow('Withdrawn', '2026-11-10')).applications[0];
  const o = run(oneRow('On Hold', '2026-11-10')).applications[0];
  return { pass: h.outcome === 'closed' && w.outcome === 'closed' && o.outcome === 'review' && o.reviewReasons.some(x => /Unknown status/.test(x)), actual: [h, w, o].map(summary).join(' || ') };
});
probe('CS-10', 'Missing optional Email column: tool continues and says so', () => {
  const r = run('Candidate Name,Job Title,Hiring Manager,Status,Status Date\nA B,Plumber,M,Offer Sent,2026-11-10\n');
  return { pass: !r.fatal && r.fileNotes.some(n => /Email/.test(n)), actual: JSON.stringify(r.fileNotes) };
});
probe('CS-11', 'Header named "Hiring Manager Name" is recognised as the manager column (otherwise every candidate silently becomes unassigned)', () => {
  const r = run('Candidate Name,Email,Job Title,Hiring Manager Name,Status,Status Date\nA B,a@x.com,Plumber,Mike Torres,Offer Sent,2026-11-10\n');
  return { pass: r.applications[0].assignedManager === 'Mike Torres', actual: `mgr="${r.applications[0].assignedManager}" notes=${JSON.stringify(r.fileNotes)}` };
});

probe('CS-05b', 'Column-shifted row does not create a bogus hiring manager (e.g. "Plumber") with its own email draft', () => {
  const r = run(H + 'Smith, Joe,joe@x.com,Plumber,Mike Torres,Offer Sent,2026-11-10,\n');
  return { pass: !r.managers.some(m => m.name === 'Plumber'), actual: `managers=[${r.managers.map(m => m.name + ' (review:' + m.review.length + ')').join(', ')}]` };
});

// ---------- Email output ----------
probe('EM-01', 'Email lists stuck candidates most overdue first with days and next step', () => {
  const r = run(sample); const m = r.managers.find(x => x.name === 'Dana Wu');
  const em = Core.buildEmail(m, r.reportDate);
  const od = m.stuck.map(a => a.overdueDays);
  return { pass: od.every((v, i) => i === 0 || od[i - 1] >= v) && /overdue/.test(em.body), actual: `overdue order=${od} subject="${em.subject}"` };
});
probe('EM-02', 'HTML email escapes candidate names (no injection)', () => {
  const r = run(oneRow('Offer Sent', '2026-11-10', { name: '<img src=x onerror=alert(1)>' }));
  const em = Core.buildEmail(r.managers[0], r.reportDate);
  return { pass: !/<img/.test(em.html), actual: em.html.includes('&lt;img') ? 'escaped' : 'NOT escaped' };
});
probe('EM-03', 'Review line in email describes the real reason (e.g. conflicting records), not always "missing details"', () => {
  const r = run(sample); const m = r.managers.find(x => x.name === 'Mike Torres');
  const em = Core.buildEmail(m, r.reportDate);
  const line = em.body.split('\n').find(l => /Also checking/.test(l)) || '';
  const hasConflict = m.review.some(a => a.reviewReasons.some(x => /backwards|Conflicting/.test(x)));
  return { pass: !(hasConflict && /missing details/.test(line) && !/conflict|disagree/i.test(line)), actual: line };
});
probe('EM-04', '"Send Assessment" reason does not assert the assessment WAS sent (rules.md: verify that it was sent)', () => {
  const reason = Core.DEFAULT_RULES.statuses['send assessment'].reason;
  return { pass: !/^Assessment sent/i.test(reason), actual: reason };
});
probe('EM-05', 'Email for a manager with nothing stuck has a sensible subject', () => {
  const r = run(oneRow('Offer Sent', '2026-11-30'));
  const em = Core.buildEmail(r.managers[0], r.reportDate);
  return { pass: !/: 0 candidates/.test(em.subject), actual: em.subject };
});
probe('EM-06', 'Greeting for a manager written "Last, First" is not "Hi Torres,"', () => {
  const r = run(oneRow('Offer Sent', '2026-11-10', { mgr: '"Torres, Mike"' }));
  const em = Core.buildEmail(r.managers[0], r.reportDate);
  return { pass: !/^Hi Torres,/.test(em.body), actual: em.body.split('\n')[0] };
});

// ---------- Overrides ----------
probe('OV-01', 'Typed-in date fills a missing date and changes the verdict; original kept', () => {
  const r0 = run(sample); const a0 = r0.applications.find(x => x.name === 'Pia Lee' && x.job === 'Customer Service Rep');
  const a = run(sample, { overrides: { [a0.key]: { date: '2026-11-20' } } }).applications.find(x => x.key === a0.key);
  return { pass: a.outcome === 'stuck' && a.original.dateRaw === '' && a.corrected.includes('status date'), actual: summary(a) };
});
probe('OV-02', 'Typed-in future date (via core API) is still flagged, not counted', () => {
  const r0 = run(sample); const a0 = r0.applications.find(x => x.name === 'Pia Lee' && x.job === 'Customer Service Rep');
  const a = run(sample, { overrides: { [a0.key]: { date: '2026-12-25' } } }).applications.find(x => x.key === a0.key);
  return { pass: a.outcome === 'review', actual: summary(a) };
});

// ---------- Performance ----------
function bigFile(n) {
  const st = ['New candidate', 'Send Assessment', 'Assessment Completed', 'Interview Requested', 'Interview Scheduled', 'Offer Sent', 'Rejected'];
  let s = H;
  for (let i = 0; i < n; i++) s += `Cand ${i},c${i}@x.com,Job ${i % 12},Mgr ${i % 9},${st[i % 7]},2026-11-${String(1 + (i % 28)).padStart(2, '0')},${i % 100}\n`;
  return s;
}
[12000, 100000].forEach((n, i) => probe('PF-0' + (i + 1), `${n} rows analysed in < ${n <= 12000 ? 2 : 10}s with no row lost`, () => {
  const csv = bigFile(n); const t = Date.now(); const r = run(csv); const ms = Date.now() - t;
  return { pass: r.counts.dataRows === n && r.applications.length === n && ms < (n <= 12000 ? 2000 : 10000), actual: `${ms} ms, dataRows=${r.counts.dataRows}, apps=${r.applications.length}, size=${(csv.length / 1e6).toFixed(1)}MB` };
}));
probe('PF-03', '12,000 rows where every row is a duplicate pair (heavy grouping) stays fast', () => {
  const one = bigFile(6000); const csv = one + one.split('\n').slice(1).join('\n');
  const t = Date.now(); const r = run(csv); const ms = Date.now() - t;
  return { pass: r.counts.duplicateRowsMerged === 6000 && ms < 2000, actual: `${ms} ms merged=${r.counts.duplicateRowsMerged}` };
});

// ---------- output ----------
const w = Math.max(...results.map(r => r.id.length));
for (const r of results) console.log(`${r.status.padEnd(5)} ${r.id.padEnd(w)}  ${r.title}\n        actual: ${r.actual}`);
const tally = results.reduce((t, r) => (t[r.status] = (t[r.status] || 0) + 1, t), {});
console.log('\nTOTAL', results.length, JSON.stringify(tally));

