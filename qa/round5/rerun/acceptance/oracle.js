// Independent oracle for data/sample.csv. Written from rules.md + decisions.md only.
// It does NOT import or copy anything from src/. Purpose: an expected-results table
// to compare the tool against during acceptance testing.
//
// Usage (from project root): node qa/acceptance/oracle.js data/sample.csv 2026-12-01 [--rules-md-literal]
//   --rules-md-literal  apply rules.md §3 literally ("latest dated record wins") instead of
//                       decisions.md #2/#3 (backwards / same-date conflicts go to manual review).
'use strict';
const fs = require('fs');
const [file, reportIso, flag] = process.argv.slice(2);
const literal = flag === '--rules-md-literal';
const text = fs.readFileSync(file, 'utf8').replace(/^﻿/, '');
if (text.includes('"')) throw new Error('Oracle uses a simple splitter; this file contains quotes.');

// ---- rules.md §1 ----
const RULES = {
  'new candidate': { t: 7, rank: 0, why: 'New application, no next step yet', act: 'Review the application and determine the next step.' },
  'send assessment': { t: 7, rank: 1, why: 'Assessment stage not moving', act: 'Verify that the assessment invitation was sent and follow up if necessary.' },
  'assessment completed': { t: 2, rank: 2, why: 'Finished the assessment, no contact recorded', act: 'Review assessment results, verify whether contact has occurred, and follow up if necessary.' },
  'interview requested': { t: 3, rank: 3, why: 'Invited to interview, not booked', act: 'Verify whether an interview has been booked and send a reminder if necessary.' },
  'interview scheduled': { t: 7, rank: 4, why: 'Interview scheduled, no outcome recorded', act: 'Verify the scheduled interview date or outcome.' },
  'offer sent': { t: 7, rank: 5, why: 'Offer out, no decision recorded', act: "Follow up on the candidate's decision." },
};
const CLOSED = { rejected: 100 };

// ---- rules.md §5: explicit formats only, slash = month-first ----
const MON = { jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6, jul: 7, aug: 8, sep: 9, oct: 10, nov: 11, dec: 12 };
function ymd(y, m, d) { const t = Date.UTC(y, m - 1, d); const x = new Date(t); return x.getUTCMonth() === m - 1 && x.getUTCDate() === d ? t : null; }
function parseDate(s) {
  s = s.trim(); let m;
  if (!s) return { t: null, why: 'missing' };
  if ((m = s.match(/^(\d{4})-(\d{2})-(\d{2})$/))) return { t: ymd(+m[1], +m[2], +m[3]), fmt: 'ISO' };
  if ((m = s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/))) return { t: ymd(+m[3], +m[1], +m[2]), fmt: 'M/D/Y' };
  if ((m = s.match(/^(\d{1,2}) ([A-Za-z]{3}) (\d{4})$/))) return { t: ymd(+m[3], MON[m[2].toLowerCase()], +m[1]), fmt: 'D Mon Y' };
  return { t: null, why: 'unrecognised' };
}
const RD = Date.parse(reportIso + 'T00:00:00Z');
const fmt = t => new Date(t).toISOString().slice(0, 10);

// ---- rules.md §6: columns by header name ----
const lines = text.split(/\r?\n/).filter((l, i, a) => !(i === a.length - 1 && l === ''));
const head = lines[0].split(',').map(h => h.trim().toLowerCase());
const col = n => { const i = head.indexOf(n); if (i < 0) throw new Error('missing column ' + n); return i; };
const C = { name: col('candidate name'), email: col('email'), job: col('job title'), mgr: col('hiring manager'), status: col('status'), date: col('status date'), score: col('assessment score') };
const rows = lines.slice(1).map((l, i) => {
  const c = l.split(',');
  const r = { line: i + 2, name: c[C.name].trim(), email: c[C.email].trim().toLowerCase(), job: c[C.job].trim(), mgr: c[C.mgr].trim(),
    status: c[C.status].trim(), sk: c[C.status].trim().toLowerCase(), dateRaw: c[C.date].trim(), score: c[C.score].trim() };
  Object.assign(r, parseDate(r.dateRaw));
  return r;
});

// ---- rules.md §3: key = email + job; identical duplicates consolidated ----
const groups = new Map();
for (const r of rows) { const k = r.email + '|' + r.job.toLowerCase(); if (!groups.has(k)) groups.set(k, []); groups.get(k).push(r); }
const apps = [];
for (const [k, g] of groups) {
  const sig = r => [r.name, r.email, r.job, r.mgr, r.sk, r.t ?? r.dateRaw, r.score].join('|');
  const distinct = []; const dupes = [];
  for (const r of g) { const d = distinct.find(x => sig(x) === sig(r)); if (d) dupes.push([d.line, r.line]); else distinct.push(r); }
  const a = { key: k, lines: g.map(r => r.line), notes: [], review: [] };
  dupes.forEach(([x, y]) => a.notes.push(`exact duplicate merged (lines ${x}, ${y})`));
  let cur = distinct[0];
  if (distinct.length > 1) {
    const byDate = distinct.slice().sort((x, y) => (x.t ?? -1) - (y.t ?? -1));
    cur = byDate[byDate.length - 1];
    const sameDate = new Set(distinct.map(r => r.t)).size < distinct.length;
    const backwards = byDate.slice(0, -1).some(r => (RULES[r.sk]?.rank ?? CLOSED[r.sk]) > (RULES[cur.sk]?.rank ?? CLOSED[cur.sk]));
    const desc = byDate.map(r => `${r.status} ${r.t ? fmt(r.t) : 'no date'} (line ${r.line})`).join(' → ');
    if (literal) a.notes.push(`CONFLICT reported, latest used: ${desc}`);
    else if (sameDate || distinct.some(r => !r.t)) a.review.push(`conflicting rows, dates can't decide: ${desc}`);
    else if (backwards) a.review.push(`status went backwards: ${desc}`);
    else a.notes.push(`later step used: ${desc}`);
  }
  Object.assign(a, { name: cur.name, job: cur.job, mgr: cur.mgr, status: cur.status, sk: cur.sk, t: cur.t, dateRaw: cur.dateRaw, why0: cur.why, score: cur.score, line: cur.line });
  apps.push(a);
}

// ---- judge ----
for (const a of apps) {
  // decisions.md #4: score/status mismatch is a note only
  if (a.score && (a.sk === 'new candidate' || a.sk === 'send assessment')) a.notes.push(`score ${a.score} but status ${a.status}`);
  if (!a.score && a.sk === 'assessment completed') a.notes.push('Assessment Completed but no score');
  if (a.sk in CLOSED && !a.review.length) { a.outcome = 'closed'; continue; }
  if (!RULES[a.sk]) a.review.push(`unknown status "${a.status}"`);
  if (a.t == null) a.review.push(`status date ${a.why0}`);
  else if (a.t > RD) a.review.push('status date after report date');
  else a.days = Math.round((RD - a.t) / 864e5);
  if (a.review.length) { a.outcome = 'review'; continue; }
  const r = RULES[a.sk];
  a.limit = r.t;
  if (a.days > r.t) { a.outcome = 'stuck'; a.over = a.days - r.t; a.act = r.act; a.reason = r.why; }
  else { a.outcome = 'on-track'; a.left = r.t - a.days; }
}
// multi-job (rules §3)
const byEmail = {};
apps.forEach(a => (byEmail[a.key.split('|')[0]] ||= []).push(a));
Object.values(byEmail).filter(v => v.length > 1).forEach(v => v.forEach(a => a.notes.push('also applied for ' + v.filter(o => o !== a).map(o => o.job).join(', '))));

// ---- output ----
const count = o => apps.filter(a => a.outcome === o).length;
const unassigned = apps.filter(a => !a.mgr && (a.outcome === 'stuck' || a.outcome === 'review'));
const unassignedAll = apps.filter(a => !a.mgr && a.outcome !== 'closed');
const out = [];
out.push(`Report date ${reportIso}; mode: ${literal ? 'rules.md literal (latest wins)' : 'rules.md + decisions.md'}`);
out.push(`rows=${rows.length} applications=${apps.length} exactDuplicatesMerged=${apps.reduce((s, a) => s + a.notes.filter(n => n.startsWith('exact')).length, 0)}`);
out.push(`stuck=${count('stuck')} onTrack=${count('on-track')} closed=${count('closed')} review=${count('review')} | unassigned(stuck+review)=${unassigned.length} unassigned(all open)=${unassignedAll.length}`);
out.push('');
out.push('| Manager | Candidate | Job | Status | Status date (raw) | Days | Limit | Outcome | Overdue / left | Review reason / notes | Lines |');
out.push('|---|---|---|---|---|---|---|---|---|---|---|');
const order = { stuck: 0, review: 1, 'on-track': 2, closed: 3 };
apps.slice().sort((x, y) => (x.mgr || '~').localeCompare(y.mgr || '~') || order[x.outcome] - order[y.outcome] || (y.over ?? -1) - (x.over ?? -1) || (x.left ?? 99) - (y.left ?? 99) || x.name.localeCompare(y.name))
  .forEach(a => out.push(`| ${a.mgr || '**(none)**'} | ${a.name} | ${a.job} | ${a.status} | ${a.dateRaw || '—'} | ${a.days ?? '—'} | ${a.limit ?? '—'} | **${a.outcome}** | ${a.over != null ? a.over + ' overdue' : a.left != null ? a.left + ' left' : '—'} | ${[...a.review, ...a.notes].join('; ') || ''} | ${a.lines.join(', ')} |`));
console.log(out.join('\n'));
if (process.argv.includes('--json')) fs.writeFileSync('oracle.json', JSON.stringify(apps, null, 1));
