/*
 * Makes a large fake export for load testing.
 *   node tests/make-large-file.js            -> data/large-12000.csv
 *   node tests/make-large-file.js 50000      -> data/large-50000.csv
 * All names are made up. Includes the same kinds of mess as real exports.
 */
'use strict';
const fs = require('fs');
const path = require('path');

function makeLargeCsv(rows, seed) {
  let s = seed || 42;
  const rnd = () => { s = (s * 1103515245 + 12345) & 0x7fffffff; return s / 0x7fffffff; };
  const pick = (arr) => arr[Math.floor(rnd() * arr.length)];
  const first = ['Ana', 'Ben', 'Carla', 'Dev', 'Eli', 'Fay', 'Gus', 'Hana', 'Ivan', 'Jade', 'Kai', 'Lena', 'Marco', 'Nia', 'Omar', 'Pia', 'Quinn', 'Rosa', 'Sam', 'Tara'];
  const last = ['Brown', 'Garcia', 'Kim', 'Lee', 'Lopez', 'Nguyen', 'Patel', 'Reyes', 'Santos', 'Smith'];
  const jobs = [['Office Assistant', 'Dana Wu'], ['Customer Service Rep', 'Dana Wu'], ['HVAC Technician', 'Mike Torres'], ['Plumber', 'Mike Torres'], ['Electrician', '']];
  const statuses = ['New candidate', 'Send Assessment', 'Assessment Completed', 'Interview Requested', 'Interview Scheduled', 'Offer Sent', 'Rejected'];
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const fmtDate = (d) => {
    const y = d.getUTCFullYear(), m = d.getUTCMonth() + 1, day = d.getUTCDate();
    const r = rnd();
    if (r < 0.04) return '';
    if (r < 0.4) return `${y}-${String(m).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
    if (r < 0.7) return `${m}/${day}/${y}`;
    return `${day} ${months[m - 1]} ${y}`;
  };
  const out = ['Candidate Name,Email,Job Title,Hiring Manager,Status,Status Date,Assessment Score'];
  const base = Date.UTC(2026, 10, 30);
  let prev = null;
  for (let i = 0; i < rows; i++) {
    if (prev && rnd() < 0.02) { out.push(prev); continue; } // exact duplicate
    const fn = pick(first), ln = pick(last);
    const [job, mgr] = pick(jobs);
    const status = pick(statuses);
    const date = new Date(base - Math.floor(rnd() * 40) * 86400000);
    const score = rnd() < 0.5 ? String(50 + Math.floor(rnd() * 50)) : '';
    const name = rnd() < 0.01 ? `"${ln}, ${fn}"` : `${fn} ${ln}`;
    const line = [name, `${fn}.${ln}.${i}@example.com`.toLowerCase(), job, mgr, status, fmtDate(date), score].join(',');
    out.push(line);
    prev = line;
  }
  return out.join('\r\n') + '\r\n';
}

module.exports = { makeLargeCsv };

if (require.main === module) {
  const n = parseInt(process.argv[2], 10) || 12000;
  const file = path.join(__dirname, '..', 'data', `large-${n}.csv`);
  fs.writeFileSync(file, makeLargeCsv(n));
  console.log(`Wrote ${n} rows to ${file}`);
}
