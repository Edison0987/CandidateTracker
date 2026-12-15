// QA round 5: an independent reference for "which list does each candidate belong on?".
// Written from rules.md and decisions 14-69. Shares no code with src/. Own CSV reader, own dates, own typo rule.
'use strict';
const DAY = 86400000;
const LIMIT = { 'new candidate': 7, 'send assessment': 7, 'assessment completed': 2, 'interview requested': 3, 'interview scheduled': 7, 'offer sent': 7 };
const RANK = { 'new candidate': 0, 'send assessment': 1, 'assessment completed': 2, 'interview requested': 3, 'interview scheduled': 4, 'offer sent': 5, rejected: 100, hired: 100, withdrawn: 100 };
const FINISHED = ['rejected', 'hired', 'withdrawn'];
const MON = { jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6, jul: 7, aug: 8, sep: 9, oct: 10, nov: 11, dec: 12 };
const norm = (s) => String(s == null ? '' : s).replace(/[\s ]+/g, ' ').trim();
const key = (s) => norm(s).toLowerCase();

function readCsv(text) {
  text = text.replace(/^﻿/, '');
  const rows = []; let row = [], v = '', q = false, line = 1, start = 1;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (q) { if (c === '"' && text[i + 1] === '"') { v += '"'; i++; } else if (c === '"') q = false; else { if (c === '\n') line++; v += c; } continue; }
    if (c === '"' && v === '') { q = true; continue; }
    if (c === ',') { row.push(v); v = ''; continue; }
    if (c === '\r') continue;
    if (c === '\n') { row.push(v); rows.push({ cells: row, line: start }); row = []; v = ''; line++; start = line; continue; }
    v += c;
  }
  if (v !== '' || row.length) { row.push(v); rows.push({ cells: row, line: start }); }
  return rows;
}
const real = (y, m, d) => { const t = Date.UTC(y, m - 1, d), x = new Date(t); return x.getUTCFullYear() === y && x.getUTCMonth() === m - 1 && x.getUTCDate() === d ? t : null; };
const yr = (s) => s.length === 2 ? 2000 + +s : +s;
const SL = /^(\d{1,2})[\/.-](\d{1,2})[\/.-](\d{4}|\d{2})$/;
const strip = (s) => norm(s).replace(/,/g, ' ').replace(/\s+/g, ' ').replace(/[T ]\d{1,2}:\d{2}(:\d{2})?\s*(z|am|pm)?$/i, '').trim();
function dateStyle(raws) {
  let d = 0, m = 0;
  raws.map(strip).forEach((s) => { const x = SL.exec(s); if (!x) return; const a = +x[1], b = +x[2], y = yr(x[3]); const M = real(y, a, b), D = real(y, b, a); if (M !== null && D === null) m++; if (D !== null && M === null) d++; });
  return d >= 3 && d > m ? 'dmy' : m > d ? 'mdy' : 'none';
}
function readDate(raw, style) {          // -> number | 'blank' | 'bad' | 'either'
  const s = strip(raw); if (!s) return 'blank';
  let x;
  if ((x = /^(\d{4})[-\/](\d{1,2})[-\/](\d{1,2})$/.exec(s))) return real(+x[1], +x[2], +x[3]) ?? 'bad';
  if ((x = SL.exec(s))) {
    const a = +x[1], b = +x[2], y = yr(x[3]), M = real(y, a, b), D = real(y, b, a);
    if (M !== null && D !== null && a !== b) return style === 'mdy' ? M : style === 'dmy' ? D : 'either';
    return M ?? D ?? 'bad';
  }
  if ((x = /^(\d{1,2})[ -]([a-z]+)[ -](\d{4})$/i.exec(s))) return MON[key(x[2]).slice(0, 3)] ? real(+x[3], MON[key(x[2]).slice(0, 3)], +x[1]) ?? 'bad' : 'bad';
  if ((x = /^([a-z]+) (\d{1,2}) (\d{4})$/i.exec(s))) return MON[key(x[1]).slice(0, 3)] ? real(+x[3], MON[key(x[1]).slice(0, 3)], +x[2]) ?? 'bad' : 'bad';
  return 'bad';
}
function lev(a, b) { const t = Array.from({ length: a.length + 1 }, (_, i) => [i]); for (let j = 1; j <= b.length; j++) t[0][j] = j; for (let i = 1; i <= a.length; i++) for (let j = 1; j <= b.length; j++) t[i][j] = Math.min(t[i - 1][j] + 1, t[i][j - 1] + 1, t[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)); return t[a.length][b.length]; }
function status(raw) {
  const k = key(raw); if (!k || k in RANK) return k;
  const c = Object.keys(RANK).map((s) => [lev(k, s), s]).sort((a, b) => a[0] - b[0]);
  return c[0][0] <= 2 && c[0][0] < c[1][0] && c[0][0] <= 0.15 * Math.max(k.length, c[0][1].length) ? c[0][1] : k;
}
const BLANK = /^(n\/?a|tbd|tba|tbc|none|null|nil|unknown|unassigned|not assigned|-+)$/i;

/** -> [{ name, job, lines, manager, outcome: stuck|ontrack|finished|office, ask:[...], days }] */
module.exports = function reference(text, reportDate) {
  const rd = Date.parse(reportDate + 'T00:00:00Z');
  const rows = readCsv(text).filter((r) => r.cells.some((c) => norm(c)));
  const head = rows.shift().cells.map(key), at = (n) => head.indexOf(n);
  const ix = { name: at('candidate name'), email: at('email'), job: at('job title'), mgr: at('hiring manager'), st: at('status'), dt: at('status date'), sc: at('assessment score') };
  const val = (r, f) => { const v = norm(r.cells[ix[f]]); return f !== 'name' && BLANK.test(v) ? '' : v; };
  const style = dateStyle(rows.map((r) => r.cells[ix.dt] || ''));
  const recs = rows.map((r) => {
    const damaged = r.cells.length !== head.length;
    return { line: r.line, damaged, name: val(r, 'name'), email: val(r, 'email').toLowerCase(), job: val(r, 'job'), mgr: damaged ? '' : val(r, 'mgr'), st: status(val(r, 'st')), rawSt: val(r, 'st'), date: readDate(val(r, 'dt'), style), score: val(r, 'sc') };
  });
  const groups = new Map();
  recs.forEach((r) => { const k = r.damaged || !r.email || !r.job ? 'L' + r.line : [r.email, key(r.job), key(r.name)].join('|'); (groups.get(k) || groups.set(k, []).get(k)).push(r); });
  return { rows: recs.length, people: [...groups.values()].map((g) => {
    const t = (r) => typeof r.date === 'number' ? r.date : -Infinity, rk = (r) => r.st in RANK ? RANK[r.st] : -1;
    const distinct = new Set(g.map((r) => [r.st, r.date, key(r.mgr)].join())).size;
    let cur = g[0], clash = false;
    if (distinct > 1) {
      const by = g.slice().sort((a, b) => t(a) - t(b)), last = by[by.length - 1];
      const dates = g.map((r) => [r.st, r.date, key(r.mgr)].join()).filter((x, i, a) => a.indexOf(x) === i).map((x) => x.split(',')[1]);
      const sure = g.every((r) => typeof r.date === 'number') && new Set(dates).size === dates.length;
      const back = rk(last) >= 0 && by.some((r) => rk(r) > rk(last)), mgrs = new Set(g.map((r) => key(r.mgr)).filter(Boolean)).size > 1;
      clash = !sure || back || mgrs;
      cur = clash ? g.slice().sort((a, b) => rk(b) - rk(a) || t(b) - t(a) || b.line - a.line)[0] : last;
    }
    const mgr = cur.mgr || (g.find((r) => r.mgr) || {}).mgr || '';
    const o = { name: cur.name, job: cur.job, lines: g.map((r) => r.line), manager: mgr, clash, status: cur.st, ask: [] };
    if (cur.damaged) return Object.assign(o, { outcome: 'office' });
    if (FINISHED.includes(cur.st)) return Object.assign(o, { outcome: 'finished' });
    if (cur.st && !(cur.st in RANK)) return Object.assign(o, { outcome: 'office' });
    const days = typeof cur.date === 'number' ? Math.round((rd - cur.date) / DAY) : null;
    if (!cur.st) o.ask.push('status'); if (!cur.name) o.ask.push('name');
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cur.email)) o.ask.push('email');
    const sc = parseFloat((cur.score || (g.find((r) => r.score) || {}).score || '').replace(/[,%]/g, '')); if (sc < 0 || sc > 100) o.ask.push('score');
    if (days === null || days < 0) o.ask.push('date'); else if (days > 365) o.ask.push('old');
    o.days = days !== null && days >= 0 && days <= 365 ? days : null;
    o.outcome = o.ask.length || days > LIMIT[cur.st] ? 'stuck' : 'ontrack';
    return o;
  }) };
};
module.exports.readCsv = readCsv;
