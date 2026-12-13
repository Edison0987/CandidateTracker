// Acceptance runner: checks a build of core.js against the fixtures and the independent oracle.
// Usage (from project root, AFTER the development agent has finished):
//   node qa/acceptance/run-acceptance.js ./src/core.js
// Expected results come from the requirements (brief.md, rules.md, decisions.md), never from the code.
'use strict';
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');
const corePath = path.resolve(process.argv[2] || './src/core.js');
const Core = require(corePath);
const FX = path.join(__dirname, 'fixtures');
const RD = '2026-12-01';
const read = f => fs.readFileSync(path.join(FX, f), 'utf8');
const run = (f, o = {}) => Core.analyze(typeof f === 'string' && f.endsWith('.csv') ? read(f) : f, Object.assign({ reportDate: RD }, o));
const results = [];
function check(id, prio, title, fn) {
  let r;
  try { r = fn(); } catch (e) { r = { pass: false, actual: 'THREW: ' + e.message }; }
  results.push({ id, prio, title, status: r.pass ? 'PASS' : 'FAIL', actual: r.actual });
}
const app = (r, name) => r.applications.find(a => a.name === name);
const s = a => a ? `${a.outcome}/days=${a.daysInStatus}/mgr=${a.assignedManager || '-'}` : 'MISSING';

// ---------------- A. Sample vs independent oracle ----------------
const oracleOut = execFileSync(process.execPath, [path.join(__dirname, 'oracle.js'), 'data/sample.csv', RD], { cwd: 'C:/Users/My PC/CandidateTracker' }).toString();
const oracleRows = oracleOut.split('\n').filter(l => /^\| (\*\*\(none\)\*\*|[A-Z])/.test(l) && !l.startsWith('| Manager')).map(l => {
  const c = l.split('|').map(x => x.trim());
  return { mgr: c[1].replace(/\*/g, '').replace('(none)', ''), name: c[2], job: c[3], days: c[6] === '—' ? null : +c[6], outcome: c[8].replace(/\*/g, '') };
});
const sampleRes = Core.analyze(fs.readFileSync('data/sample.csv', 'utf8'), { reportDate: RD });
check('A-01', 'Critical', 'Sample: totals match oracle (23 stuck / 10 on-track / 4 closed / 7 review / 44 applications)', () => {
  const c = sampleRes.counts;
  return { pass: c.stuck === 23 && c.onTrack === 10 && c.closed === 4 && c.review === 7 && c.applications === 44 && c.dataRows === 47, actual: JSON.stringify(c) };
});
check('A-02', 'Critical', 'Sample: every application matches oracle outcome, days and manager', () => {
  const diffs = [];
  for (const o of oracleRows) {
    const a = sampleRes.applications.find(x => x.name === o.name && x.job === o.job);
    if (!a) { diffs.push(`${o.name}/${o.job}: missing`); continue; }
    const days = a.outcome === 'closed' ? null : a.daysInStatus;
    const oDays = o.outcome === 'closed' ? null : o.days;
    if (a.outcome !== o.outcome || (o.outcome !== 'review' && days !== oDays) || (a.manager || '') !== o.mgr)
      diffs.push(`${o.name}/${o.job}: expected ${o.outcome}/${oDays}/${o.mgr || '-'} got ${a.outcome}/${days}/${a.manager || '-'}`);
  }
  return { pass: diffs.length === 0 && oracleRows.length === 44, actual: diffs.length ? diffs.join('; ') : `${oracleRows.length} applications identical` };
});
check('A-03', 'High', 'Sample: per-manager stuck lists = oracle (Dana 13, Mike 5, unassigned stuck 5)', () => {
  const m = n => (sampleRes.managers.find(x => x.name === n) || { stuck: [] }).stuck.length;
  const u = sampleRes.unassigned.filter(a => a.outcome === 'stuck').length;
  return { pass: m('Dana Wu') === 13 && m('Mike Torres') === 5 && u === 5, actual: `Dana=${m('Dana Wu')} Mike=${m('Mike Torres')} unassignedStuck=${u}` };
});

// ---------------- R. Robustness requirements (brief.md) ----------------
check('R-01', 'High', 'Missing manager → unassigned section (incl. whitespace-only manager); on-track one still visible', () => {
  const r = run('R01-missing-manager.csv');
  return { pass: ['Al Ames', 'Cy Cole', 'Bo Bell'].every(n => r.unassigned.includes(app(r, n))), actual: `unassigned=[${r.unassigned.map(a => a.name)}]` };
});
check('R-02', 'Critical', 'Missing/blank date → review with no day count; Rejected with no date → closed', () => {
  const r = run('R02-missing-date.csv');
  const ok = ['Al Ames', 'Bo Bell'].every(n => app(r, n).outcome === 'review' && app(r, n).daysInStatus === null) && app(r, 'Cy Cole').outcome === 'closed';
  return { pass: ok, actual: r.applications.map(a => a.name + ':' + s(a)).join(', ') };
});
check('R-03', 'Critical', 'Every supported date format → 19 days', () => {
  const r = run('R03-date-formats.csv');
  return { pass: r.applications.length === 8 && r.applications.every(a => a.daysInStatus === 19), actual: r.applications.map(a => a.daysInStatus).join(',') };
});
check('R-04', 'High', 'Exact and normalised duplicates → 1 application, 2 merged, reported', () => {
  const r = run('R04-duplicates.csv');
  return { pass: r.applications.length === 1 && r.counts.duplicateRowsMerged === 2 && r.applications[0].notes.some(n => /duplicate/i.test(n)), actual: `apps=${r.applications.length} merged=${r.counts.duplicateRowsMerged}` };
});
check('R-05', 'High', 'Same person, two jobs → judged separately, each in own manager list, cross-referenced', () => {
  const r = run('R05-two-jobs.csv');
  const p = r.applications.find(a => a.job === 'Plumber'), o = r.applications.find(a => a.job === 'Office Assistant');
  return { pass: r.applications.length === 2 && p.outcome === 'stuck' && o.outcome === 'on-track' && p.otherJobs && p.otherJobs.length === 1, actual: `${s(p)} | ${s(o)}` };
});
check('R-06', 'High', 'Reordered + unseen + blank-headed columns → identical verdicts to the sample', () => {
  const a = sampleRes, b = run('R06-reordered-extra-columns.csv');
  const sig = r => r.applications.map(x => `${x.key}:${x.outcome}:${x.daysInStatus}`).sort().join();
  return { pass: !b.fatal && sig(a) === sig(b), actual: b.fatal || `identical=${sig(a) === sig(b)} notes=${JSON.stringify(b.fileNotes)}` };
});
check('R-07', 'High', 'Empty / header-only / whitespace / BOM-only → clear message, no crash', () => {
  const m = ['R07a-empty.csv', 'R07b-header-only.csv', 'R07c-whitespace-only.csv', 'R07d-bom-only.csv'].map(f => run(f).fatal);
  return { pass: m.every(x => typeof x === 'string' && x.length > 10), actual: m.join(' | ') };
});
check('R-08', 'High', 'Missing required column → names "Status Date"', () => {
  const r = run('R08-missing-required-column.csv'); return { pass: /Status Date/.test(r.fatal || ''), actual: r.fatal };
});
check('R-09', 'High', 'Missing status → review', () => {
  const r = run('R09-missing-status.csv'); return { pass: r.applications[0].outcome === 'review', actual: s(r.applications[0]) };
});
check('R-10', 'Critical', '12,000 rows: totals match oracle exactly, < 3 s', () => {
  const t = Date.now(); const r = run('R10-large-12000.csv'); const ms = Date.now() - t; const c = r.counts;
  const ok = c.dataRows === 12000 && c.applications === 11400 && c.duplicateRowsMerged === 600 && c.stuck === 7784 && c.onTrack === 1792 && c.closed === 1628 && c.review === 196 && ms < 3000;
  return { pass: ok, actual: `${ms} ms ${JSON.stringify(c)}` };
});

// ---------------- E. Edge cases / defects ----------------
check('E-01', 'Critical', 'D1 Stray quote: 22 rows read, or error naming the row (never "all accounted for" with rows missing)', () => {
  const r = run('E01-stray-quote.csv'); return { pass: r.counts.dataRows === 22 || /line|row \d/i.test(r.fatal || ''), actual: `dataRows=${r.counts.dataRows} notes=${JSON.stringify(r.fileNotes)}` };
});
check('E-02', 'Critical', 'D2 Shared email, different names → not merged (2 apps or review)', () => {
  const r = run('E02-shared-email.csv'); return { pass: r.applications.length === 2 || r.applications.some(a => a.outcome === 'review'), actual: r.applications.map(a => a.name + ':' + s(a)).join(', ') };
});
check('E-03', 'Critical', 'D2 Placeholder email "n/a" → both candidates visible', () => {
  const r = run('E03-placeholder-email.csv'); const n = r.applications.map(a => a.name);
  return { pass: n.includes('Ana Kim') && n.includes('Ben Ross'), actual: n.join(', ') };
});
check('E-32', 'Critical', 'D2 Shared email, different names, forward statuses → first person not swallowed', () => {
  const r = run('E32-shared-email-different-names-forward.csv'); const n = r.applications.map(a => a.name);
  return { pass: (n.includes('Ana Kim') && n.includes('Ben Ross')) || r.applications.some(a => a.outcome === 'review'), actual: r.applications.map(a => a.name + ':' + s(a)).join(', ') };
});
check('E-04', 'High', 'D3 Saved pick for a no-email row (week 1) does not land on a different person (week 2)', () => {
  const k = run('E04a-line-key-week1.csv').applications[0].key;
  const a = run('E04b-line-key-week2.csv', { assignments: { [k]: 'Mike Torres' } }).applications[0];
  return { pass: a.assignedManager !== 'Mike Torres', actual: `week1 key=${k}; week2 ${a.name} → ${a.assignedManager || '-'}` };
});
check('E-05', 'High', 'D4 Placeholder managers (N/A, TBD, -, Unassigned, none) → unassigned', () => {
  const r = run('E05-placeholder-manager.csv'); return { pass: r.unassigned.length === 5 && r.managers.length === 0, actual: `managers=[${r.managers.map(m => m.name)}]` };
});
check('E-06', 'High', 'D5 Day-first file: 05/11/2026 and 05.11.2026 not silently read as 11 May', () => {
  const r = run('E06-day-first-file.csv'); const b = app(r, 'B Two'), c = app(r, 'C Three');
  const bad = a => a.outcome === 'stuck' && a.daysInStatus > 200;
  return { pass: !bad(b) && !bad(c), actual: `B Two ${s(b)} | C Three ${s(c)}` };
});
check('E-07', 'High', 'D6 Unquoted comma → row flagged as shifted, no manager named "Plumber"', () => {
  const r = run('E07-unquoted-comma.csv'); const a = r.applications[0];
  return { pass: !r.managers.some(m => m.name === 'Plumber') && a.notes.some(n => /more values|shift|comma/i.test(n)), actual: `managers=[${r.managers.map(m => m.name)}] notes=${JSON.stringify(a.notes)}` };
});
check('E-08', 'Medium', 'D7 1970 / 1900 dates → flagged, not 20,000+ days stuck', () => {
  const r = run('E08-epoch-date.csv'); return { pass: r.applications.every(a => a.outcome === 'review'), actual: r.applications.map(a => a.name + ':' + s(a)).join(', ') };
});
check('E-09', 'Medium', 'D8 Unassigned on-track candidate is listed in the unassigned section', () => {
  const r = run('E09-unassigned-on-track.csv'); return { pass: r.unassigned.length === 1, actual: `unassigned=${r.unassigned.length} outcome=${r.applications[0].outcome}` };
});
check('E-10', 'Medium', 'D9 "Hiring Manager Name" header recognised', () => {
  const r = run('E10-manager-name-header.csv'); return { pass: r.applications[0].assignedManager === 'Mike Torres', actual: `mgr=${r.applications[0].assignedManager || '-'}` };
});
check('E-11', 'Medium', 'D10 Email review line names the real reason for conflicting records (sample, Mike Torres)', () => {
  const m = sampleRes.managers.find(x => x.name === 'Mike Torres');
  const line = Core.buildEmail(m, sampleRes.reportDate).body.split('\n').find(l => /checking/i.test(l)) || '';
  return { pass: !/missing details/.test(line) || /conflict|disagree|two records/i.test(line), actual: line };
});
check('E-11b', 'Medium', 'D11 Send Assessment reason does not assert the assessment was sent', () => {
  const r = run(['Candidate Name,Email,Job Title,Hiring Manager,Status,Status Date', 'A B,a@x.com,Plumber,Mike Torres,Send Assessment,2026-11-10'].join('\n'));
  return { pass: !/^Assessment sent/i.test(r.applications[0].reason || ''), actual: r.applications[0].reason };
});
check('E-12', 'Low', 'D12 "Mike Torres." / "M. Torres" merged or warned', () => {
  const r = run('E12-manager-punctuation.csv'); return { pass: r.managers.length === 1 || r.fileNotes.some(n => /manager/i.test(n)), actual: `managers=[${r.managers.map(m => m.name).join(' | ')}]` };
});
check('E-13', 'Low', 'D13 Identical rows except blank manager → merged, not review', () => {
  const r = run('E13-blank-manager-duplicate.csv'); return { pass: r.applications.length === 1 && r.applications[0].outcome === 'stuck', actual: r.applications.map(s).join(', ') };
});
check('E-14', 'Low', 'D14/D15 Email subject & greeting sensible ("Torres, Mike"; 0 stuck)', () => {
  const r = run('E14-last-first-manager.csv'); const e = Core.buildEmail(r.managers[0], r.reportDate);
  const r2 = run('E09-unassigned-on-track.csv', { assignments: { [run('E09-unassigned-on-track.csv').applications[0].key]: 'Dana Wu' } });
  const e2 = Core.buildEmail(r2.managers[0], r2.reportDate);
  return { pass: !/^Hi Torres,/.test(e.body) && !/: 0 candidates/.test(e2.subject), actual: `"${e.body.split('\n')[0]}" / "${e2.subject}"` };
});
check('E-15', 'Low', 'D16 Year 0026 rejected', () => {
  const r = run('E15-year-0026.csv'); return { pass: r.applications[0].outcome === 'review', actual: s(r.applications[0]) };
});
check('E-16', 'Medium', 'Excel "sep=," first line → file still read (or specific message)', () => {
  // A specific message must explain the sep= line; the generic "Columns found: sep=." does not count.
  const r = run('E16-excel-sep-line.csv'); return { pass: r.applications.length === 1 || /sep=.*(line|remove|delete)/i.test((r.fatal || '').replace(/Columns found:.*$/, '')), actual: r.fatal || `apps=${r.applications.length}` };
});
check('E-17', 'Low', 'Footer "Total" row is not judged as a candidate silently (kept visible / flagged)', () => {
  const r = run('E17-footer-total-row.csv'); const f = r.applications.find(a => /Total/.test(a.name));
  return { pass: !f || f.outcome === 'review', actual: f ? s(f) + ' ' + JSON.stringify(f.reviewReasons) : 'not an application' };
});
check('E-19', 'Medium', 'Windows-1252 file: name readable or encoding warning', () => {
  const txt = new TextDecoder('utf-8').decode(fs.readFileSync(path.join(FX, 'E19-windows-1252.csv'))); // what FileReader.readAsText produces
  const r = run(txt); const a = r.applications[0];
  return { pass: (a && a.name === 'José Núñez') || r.fileNotes.some(n => /encod|character/i.test(n)) || !!r.fatal, actual: `name="${a && a.name}" notes=${JSON.stringify(r.fileNotes)} fatal=${r.fatal}` };
});
check('E-20', 'Low', 'Two jobs, two managers, both stuck → each manager told about the other application', () => {
  const r = run('E20-two-jobs-two-managers-stuck.csv');
  return { pass: r.managers.length === 2 && r.applications.every(a => a.otherJobs && a.otherJobs.length === 1), actual: r.managers.map(m => m.name + ':' + m.stuck.length).join(', ') };
});
check('E-21', 'Medium', 'Status variants: spacing/case matched; hyphen/punctuation → review (visible)', () => {
  const r = run('E21-status-variants.csv');
  return { pass: app(r, 'A B').outcome === 'stuck' && app(r, 'C D').outcome === 'review' && app(r, 'E F').outcome === 'review', actual: r.applications.map(a => a.name + ':' + s(a)).join(', ') };
});
check('E-22', 'Medium', 'Header spacing/case/underscore/hyphen variants recognised', () => {
  const r = run('E22-header-spacing-case.csv'); const a = r.applications[0];
  return { pass: !r.fatal && a.email === 'a@x.com' && a.assignedManager === 'Mike Torres', actual: r.fatal || `email=${a.email} mgr=${a.assignedManager}` };
});
check('E-23', 'Medium', 'Hired / Withdrawn / On Hold → visible (review), never in a stuck list', () => {
  const r = run('E23-hired-withdrawn.csv'); return { pass: r.applications.every(a => a.outcome === 'review'), actual: r.applications.map(a => a.statusRaw + ':' + a.outcome).join(', ') };
});
check('E-24', 'High', 'Multi-line quoted value in an extra column → still 2 rows', () => {
  const r = run('E24-multiline-extra-column.csv'); return { pass: r.counts.dataRows === 2, actual: `dataRows=${r.counts.dataRows}` };
});
check('E-25', 'Low', 'Excel trailing commas → no row warnings, blank headings ignored', () => {
  const r = run('E25-excel-trailing-commas.csv'); return { pass: r.applications.length === 1 && r.applications[0].outcome === 'stuck', actual: s(r.applications[0]) + ' notes=' + JSON.stringify(r.applications[0].notes) };
});
check('E-26', 'High', 'CR-only line endings → 2 rows', () => {
  const r = run('E26-cr-only-line-endings.csv'); return { pass: r.counts.dataRows === 2, actual: `dataRows=${r.counts.dataRows}` };
});
check('E-27', 'Medium', 'Report date before every status date → all review, none stuck', () => {
  const r = Core.analyze(fs.readFileSync('data/sample.csv', 'utf8'), { reportDate: '2026-11-01' });
  return { pass: r.counts.stuck === 0 && r.counts.onTrack === 0, actual: JSON.stringify(r.counts) };
});
check('E-29', 'Low', 'Non-numeric score → warning, verdict unchanged', () => {
  const r = run('E29-score-not-number.csv'); const a = r.applications[0];
  return { pass: a.outcome === 'stuck' && a.warnings.some(w => /not a number/.test(w)), actual: s(a) + ' ' + JSON.stringify(a.warnings) };
});
check('E-31', 'Medium', 'Two statuses on the same day → review (decisions.md #3)', () => {
  const r = run('E31-same-day-forward.csv'); return { pass: r.applications[0].outcome === 'review', actual: s(r.applications[0]) };
});
check('E-33', 'High', 'Offer Sent then Rejected later → closed, not stuck', () => {
  const r = run('E33-rejected-then-later-stage.csv'); return { pass: r.applications[0].outcome === 'closed', actual: s(r.applications[0]) };
});
check('E-34', 'Medium', '40 stuck candidates: mailto body length (Outlook/Windows limit ~2,000 chars)', () => {
  const r = run('E34-mailto-length-40-stuck.csv'); const e = Core.buildEmail(r.managers[0], r.reportDate);
  const len = ('mailto:?subject=' + encodeURIComponent(e.subject) + '&body=' + encodeURIComponent(e.body)).length;
  return { pass: len < 2000, actual: `mailto URL length=${len}` };
});

// ---------------- output ----------------
for (const r of results) console.log(`${r.status.padEnd(4)} ${r.id.padEnd(6)} [${r.prio}] ${r.title}\n           actual: ${r.actual}`);
const t = results.reduce((a, r) => (a[r.status] = (a[r.status] || 0) + 1, a), {});
console.log(`\nBuild: ${corePath}  sha256=${require('crypto').createHash('sha256').update(fs.readFileSync(corePath)).digest('hex').slice(0, 12)}  ${new Date().toISOString()}`);
console.log('TOTAL', results.length, JSON.stringify(t));
