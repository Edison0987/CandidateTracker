// Compares the tool (as the page calls it) with reference.js, candidate by candidate.
'use strict';
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..', '..');
const Core = require(path.join(ROOT, 'src/core.js')), ref = require('./reference');
const MAP = { stuck: 'stuck', 'on-track': 'ontrack', closed: 'finished', review: 'office' };
const files = ['data/sample.csv', 'tests/fixtures/messy.csv', 'data/owner-tests/messy-100-records.csv', 'data/owner-tests/messy-100-records-redownload.csv', 'data/owner-tests/30-records-no-hiring-managers.csv', 'tests/fixtures/qa-mix.csv', 'tests/fixtures/attention.csv', 'data/large-12000.csv'];
let bad = 0;
for (const f of files) for (const rd of ['2026-12-01', '2026-12-15', '2026-11-20']) {
  const text = fs.readFileSync(path.join(ROOT, f), 'utf8');
  const r = Core.analyze(text, { reportDate: rd, guess: true, askManager: true }), w = ref(text, rd);
  const diffs = [];
  w.people.forEach((p) => {
    const a = r.applications.find((x) => x.lines.includes(p.lines[0]));
    const got = a && [MAP[a.outcome], a.lines.slice().sort((x, y) => x - y).join(), a.outcome === 'review' ? '' : (a.assignedManager || '').toLowerCase(), a.undated || a.daysInStatus == null ? 'null' : a.daysInStatus].join('|');
    const want = [p.outcome, p.lines.join(), p.outcome === 'office' ? '' : p.manager.toLowerCase(), p.outcome === 'finished' || p.outcome === 'office' ? (a && (a.daysInStatus == null ? 'null' : a.daysInStatus)) : p.days == null ? 'null' : p.days].join('|');
    if (got !== want) diffs.push(`line ${p.lines} ${p.name}: tool ${got} / reference ${want}`);
  });
  const n = (o) => w.people.filter((p) => p.outcome === o).length;
  const c = r.counts, line = `${f} @${rd}: reference ${n('stuck')} stuck, ${n('office')} to check, ${n('ontrack')} on track, ${n('finished')} finished | tool ${c.stuck}, ${c.review}, ${c.onTrack}, ${c.closed} | people ${w.people.length}/${c.applications} rows ${w.rows}/${c.dataRows}`;
  console.log((diffs.length || w.people.length !== c.applications ? 'DIFF ' : 'SAME ') + line); diffs.slice(0, 8).forEach((d) => console.log('     ' + d)); bad += diffs.length;
}
console.log('TOTAL differences ' + bad);
