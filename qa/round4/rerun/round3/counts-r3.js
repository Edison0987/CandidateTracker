// QA round 3: count rules after deletes, row picks, retakes and other typed-in values.
// Usage: node qa/round3/counts-r3.js
// Invariants checked on every result:
//   I1 stuck + review + onTrack + closed = applications (= applications.length)
//   I2 linesAfterHeader = dataRows + blankRows + mergedLines + wrappedLines   (every line of the file accounted for)
//   I3 rows inside applications + removedRows = dataRows           (deleted rows still counted, never lost)
//   I4 every open application is listed exactly once (a manager's stuck/review/onTrack, or "No hiring manager")
//   I5 removed rows appear in result.removed and in no application
'use strict';
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const ROOT = 'C:/Users/My PC/CandidateTracker';
const Core = require(path.join(ROOT, 'src/core.js'));
const REPORT = '2026-12-12';
const H = 'Candidate Name,Email,Job Title,Hiring Manager,Status,Status Date,Assessment Score';
const read = (p) => fs.readFileSync(path.join(ROOT, p), 'utf8');
const run = (text, opts) => Core.analyze(text, Object.assign({ reportDate: REPORT }, opts || {}));
const rowsCsv = (rows) => [H].concat(rows).join('\n') + '\n';

function invariants(r) {
  const e = [];
  if (r.fatal) return e;
  const c = r.counts;
  if (c.stuck + c.onTrack + c.closed + c.review !== c.applications || c.applications !== r.applications.length) e.push(`I1 ${c.stuck}+${c.onTrack}+${c.closed}+${c.review} vs ${c.applications}/${r.applications.length}`);
  const wrapped = c.wrappedLines || 0;   // lines inside quoted values (counter added with the N1 fix)
  if (c.dataRows + c.blankRows + c.mergedLines + wrapped !== c.linesAfterHeader) e.push(`I2 ${c.dataRows}+${c.blankRows}+${c.mergedLines}+${wrapped} != ${c.linesAfterHeader}`);
  const inApps = r.applications.reduce((n, a) => n + a.lines.length, 0);
  if (inApps + c.removedRows !== c.dataRows) e.push(`I3 ${inApps}+${c.removedRows} != ${c.dataRows}`);
  const seen = new Map();
  r.managers.forEach((m) => ['stuck', 'review', 'onTrack'].forEach((b) => m[b].forEach((a) => seen.set(a, (seen.get(a) || 0) + 1))));
  r.unassigned.forEach((a) => seen.set(a, (seen.get(a) || 0) + 1));
  r.applications.forEach((a) => {
    const n = seen.get(a) || 0;
    if (a.outcome === 'closed' ? n !== 0 : n !== 1) e.push(`I4 ${a.name} (${a.outcome}) listed ${n}x`);
  });
  const removedLines = new Set(r.removed.map((x) => x.line));
  if (removedLines.size !== c.removedRows) e.push(`I5 removed list ${removedLines.size} != removedRows ${c.removedRows}`);
  r.applications.forEach((a) => a.lines.forEach((l) => { if (removedLines.has(l)) e.push(`I5 removed line ${l} still in ${a.name}`); }));
  return e;
}

const results = [];
function t(id, area, desc, fn) {
  let res;
  try { res = fn(); } catch (err) { res = { pass: false, expected: '(no exception)', actual: 'EXCEPTION ' + err.stack.split('\n').slice(0, 3).join(' | ') }; }
  results.push(Object.assign({ id, area, desc }, res));
}
const s = (a) => a ? `${a.name}: ${a.outcome} days=${a.daysInStatus} overdue=${a.overdueDays} action=${a.shortAction || ''} warnings=${JSON.stringify(a.warnings)}` : '(not found)';

// ------------------------------------------------------------------ retake / score not found (§19)
const AC = (name, date, extra) => `${name},${name.toLowerCase().replace(/ /g, '.')}@x.com,Plumber,Mike Torres,Assessment Completed,${date},${extra || ''}`;
function keyFor(r, name) { return r.applications.find((a) => a.name === name).key; }

t('C-01', 'Retake', 'Retake on a candidate NOT overdue (Assessment Completed 1 day ago): listed as stuck once, counts add up, overdue "—", next step "Arrange a retake"', () => {
  const csv = rowsCsv([AC('Rae Take', '2026-12-11'), AC('Other One', '2026-12-11')]);
  const k = keyFor(run(csv), 'Rae Take');
  const r = run(csv, { overrides: { [k]: { scoreFlag: 'retake', scoreNote: 'test crashed' } } });
  const a = r.applications.find((x) => x.name === 'Rae Take');
  const em = Core.emailModel(r.managers[0], r.reportDate, {});
  const row = em.stuck.find((x) => x.name === 'Rae Take');
  const inv = invariants(r);
  return { pass: a.outcome === 'stuck' && !inv.length && r.counts.stuck === 1 && r.counts.onTrack === 1 && row && row.overdue === '—' && row.next === 'Arrange a retake' && row.notes.some((n) => /Retake suggested by the office: test crashed/.test(n)),
    expected: 'stuck 1, onTrack 1, overdue —, "Arrange a retake", note with reason', actual: s(a) + ' | counts ' + JSON.stringify({ stuck: r.counts.stuck, onTrack: r.counts.onTrack, apps: r.counts.applications }) + ' | email row ' + JSON.stringify(row) + ' | inv ' + JSON.stringify(inv) };
});
t('C-02', 'Retake', 'A typed score wins over Retake (both given)', () => {
  const csv = rowsCsv([AC('Rae Take', '2026-12-11')]);
  const k = keyFor(run(csv), 'Rae Take');
  const r = run(csv, { overrides: { [k]: { score: '75', scoreFlag: 'retake' } } });
  const a = r.applications[0];
  return { pass: a.outcome === 'on-track' && a.scoreRaw === '75' && !a.scoreFlag, expected: 'on-track, score 75, no retake', actual: s(a) + ' scoreRaw=' + a.scoreRaw + ' scoreFlag=' + a.scoreFlag };
});
t('C-03', 'Retake', 'Score not found: judged normally (overdue → stuck with normal action; not overdue → on track), note in email', () => {
  const csv = rowsCsv([AC('Old One', '2026-12-01'), AC('New One', '2026-12-11')]);
  const r0 = run(csv);
  const r = run(csv, { overrides: { [keyFor(r0, 'Old One')]: { scoreFlag: 'notfound' }, [keyFor(r0, 'New One')]: { scoreFlag: 'notfound', scoreNote: 'not in system' } } });
  const o = r.applications.find((x) => x.name === 'Old One'), n = r.applications.find((x) => x.name === 'New One');
  return { pass: o.outcome === 'stuck' && o.shortAction !== 'Arrange a retake' && n.outcome === 'on-track' && o.warnings.some((w) => /Score not found in Discovered/.test(w)) && n.warnings.some((w) => /not in system/.test(w)) && !invariants(r).length,
    expected: 'Old stuck (normal action), New on track, both noted', actual: s(o) + ' || ' + s(n) };
});
t('C-04', 'Retake', 'Retake on a candidate whose record is in review (no date): stays in review, counted once', () => {
  const csv = rowsCsv([AC('No Date', '')]);
  const r = run(csv, { overrides: { [keyFor(run(csv), 'No Date')]: { scoreFlag: 'retake' } } });
  return { pass: r.applications[0].outcome === 'review' && !invariants(r).length, expected: 'review', actual: s(r.applications[0]) + ' inv=' + JSON.stringify(invariants(r)) };
});
t('C-05', 'Retake', 'Retake with no manager: in "No hiring manager", listed once', () => {
  const csv = rowsCsv(['Nm Gr,nm@x.com,Plumber,,Assessment Completed,2026-12-11,']);
  const r = run(csv, { overrides: { [keyFor(run(csv), 'Nm Gr')]: { scoreFlag: 'retake' } } });
  return { pass: r.applications[0].outcome === 'stuck' && r.unassigned.length === 1 && !invariants(r).length, expected: 'stuck, unassigned, once', actual: s(r.applications[0]) + ' unassigned=' + r.unassigned.length };
});
t('C-06', 'Retake', 'Retake on a page card: "Overdue by" column for a not-overdue retake', () => {
  // app.js renderEmails prints plural(a.overdueDays, "day") on the card; the email prints "—".
  const csv = rowsCsv([AC('Rae Take', '2026-12-11')]);
  const r = run(csv, { overrides: { [keyFor(run(csv), 'Rae Take')]: { scoreFlag: 'retake' } } });
  const a = r.applications[0];
  return { pass: false, info: true, expected: 'page and email agree', actual: 'core overdueDays=' + a.overdueDays + ' → card shows "' + a.overdueDays + ' days" (app.js renderEmails), email shows "—"; reason column "' + a.reason + '"' };
});

// ------------------------------------------------------------------ deletes (§11, §12)
const sample = read('data/sample.csv');
const s0 = run(sample);
t('C-10', 'Delete', 'Sample, no deletes: invariants hold', () => ({ pass: !invariants(s0).length, expected: 'none', actual: JSON.stringify(invariants(s0)) + ' counts=' + JSON.stringify(s0.counts) }));
t('C-11', 'Delete', 'Sample: owner sequence (pick line 6 for Rosa, delete lines 47 and 48): Rosa judged on line 6, 2 rows removed, invariants hold', () => {
  const rosa = s0.applications.find((a) => a.name === 'Rosa Lopez' && a.conflict);
  const r = run(sample, { rowChoices: { [rosa.key]: 6 }, removedLines: { 47: true, 48: true } });
  const a = r.applications.find((x) => x.key === rosa.key);
  return { pass: a && a.line === 6 && r.counts.removedRows === 2 && !invariants(r).length, expected: 'line 6 used, removedRows 2', actual: s(a) + ' line=' + (a && a.line) + ' removedRows=' + r.counts.removedRows + ' inv=' + JSON.stringify(invariants(r)) };
});
t('C-12', 'Delete', 'Delete every row of one application (both of Rosa\'s Plumber rows): application gone, rows still counted', () => {
  const rosa = s0.applications.find((a) => a.name === 'Rosa Lopez' && a.conflict);
  const rm = {}; rosa.lines.forEach((l) => { rm[l] = true; });
  const r = run(sample, { removedLines: rm });
  return { pass: !r.applications.some((x) => x.key === rosa.key) && r.counts.removedRows === rosa.lines.length && !invariants(r).length, expected: 'gone, counted', actual: 'apps ' + s0.counts.applications + '→' + r.counts.applications + ' removedRows=' + r.counts.removedRows + ' inv=' + JSON.stringify(invariants(r)) };
});
t('C-13', 'Delete', 'Pick a row in step 1, then delete THAT row in step 2: what is the candidate judged on, and is it flagged?', () => {
  const rosa = s0.applications.find((a) => a.name === 'Rosa Lopez' && a.conflict);
  const r = run(sample, { rowChoices: { [rosa.key]: 6 }, removedLines: { 6: true } });
  const a = r.applications.find((x) => x.key === rosa.key);
  return { pass: false, info: true, expected: 'the remaining row is used silently or the user is told their pick is gone', actual: 'Rosa now uses line ' + a.line + ' (' + a.statusRaw + ') outcome=' + a.outcome + ' resolvedConflict=' + JSON.stringify(a.resolvedConflict || null) + '; notes=' + JSON.stringify(a.notes) };
});
t('C-14', 'Delete', 'Delete every data row of a file: a clear fatal message (and nothing counted as lost)', () => {
  const csv = rowsCsv(['A B,a@x.com,Plumber,Mike Torres,Offer Sent,2026-11-10,', 'A B,a@x.com,Plumber,Mike Torres,Offer Sent,2026-11-10,']);
  const r = run(csv, { removedLines: { 2: true, 3: true } });
  return { pass: !!r.fatal, info: true, expected: 'fatal message; UI must still offer undo (checked in browser)', actual: 'fatal=' + JSON.stringify(r.fatal) };
});

// ------------------------------------------------------------------ fuzz: random deletes / picks / retakes / typed values on real fixtures
function fixtures() {
  const out = [['data/sample.csv', sample]];
  fs.readdirSync(path.join(ROOT, 'tests/fixtures')).forEach((f) => out.push(['tests/fixtures/' + f, read('tests/fixtures/' + f)]));
  const acc = path.join(ROOT, 'qa/acceptance/fixtures');
  if (fs.existsSync(acc)) fs.readdirSync(acc).filter((f) => /\.csv$/.test(f)).forEach((f) => out.push(['qa/acceptance/fixtures/' + f, fs.readFileSync(path.join(acc, f), 'latin1')]));
  return out;
}
t('C-20', 'Fuzz', '2,000 random combinations of deletes, row picks, retake/not-found, typed status/date/score over every fixture: invariants always hold', () => {
  let seed = 7; const rnd = () => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed / 0x7fffffff; };
  const files = fixtures();
  const fails = []; let runs = 0, fatal = 0, retakes = 0, deletes = 0;
  for (let i = 0; i < 2000; i++) {
    const [name, text] = files[i % files.length];
    const base = run(text);
    if (base.fatal) continue;
    const removedLines = {}, rowChoices = {}, overrides = {};
    base.applications.forEach((a) => {
      a.lines.forEach((l) => { if (rnd() < 0.15) { removedLines[l] = true; deletes++; } });
      if (a.conflict && a.conflictRows && rnd() < 0.6) rowChoices[a.key] = a.conflictRows[Math.floor(rnd() * a.conflictRows.length)].line;
      const o = {};
      if (a.statusKey === 'assessment completed' && !a.scoreRaw && rnd() < 0.7) { o.scoreFlag = rnd() < 0.5 ? 'retake' : 'notfound'; retakes++; if (rnd() < 0.3) o.score = String(Math.floor(rnd() * 100)); }
      if (!a.statusKey && rnd() < 0.5) o.status = ['New candidate', 'Assessment Completed', 'Offer Sent', 'Rejected'][Math.floor(rnd() * 4)];
      if (!a.date && rnd() < 0.5) o.date = '2026-12-0' + (1 + Math.floor(rnd() * 9));
      if (Object.keys(o).length) overrides[a.key] = o;
    });
    const r = run(text, { removedLines, rowChoices, overrides });
    runs++;
    if (r.fatal) { fatal++; continue; }
    const e = invariants(r);
    if (e.length) fails.push(name + ': ' + e.slice(0, 2).join('; '));
  }
  return { pass: !fails.length, expected: '0 violations', actual: `${runs} runs, ${deletes} rows deleted, ${retakes} score choices, ${fatal} fatal (all rows deleted); violations=${fails.length} ${fails.slice(0, 4).join(' || ')}` };
});

// ------------------------------------------------------------------ report
const pad = (x, n) => (x + ' '.repeat(n)).slice(0, n);
results.forEach((r) => {
  const tag = r.info ? 'INFO' : r.pass ? 'PASS' : 'FAIL';
  console.log(`${pad(tag, 5)} ${pad(r.id, 6)} [${r.area}] ${r.desc}`);
  console.log(`        expected: ${r.expected}`);
  console.log(`        actual:   ${r.actual}`);
});
const tally = {}; results.forEach((r) => { const k = r.info ? 'INFO' : r.pass ? 'PASS' : 'FAIL'; tally[k] = (tally[k] || 0) + 1; });
console.log('\nBuild: core.js ' + crypto.createHash('sha256').update(fs.readFileSync(path.join(ROOT, 'src/core.js'))).digest('hex').slice(0, 12) + '  run ' + new Date().toISOString());
console.log('TOTAL ' + results.length + ' ' + JSON.stringify(tally));
