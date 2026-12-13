// Generates the acceptance fixtures in qa/acceptance/fixtures/. Deterministic.
// Usage (from project root): node qa/acceptance/make-fixtures.js
'use strict';
const fs = require('fs');
const path = require('path');
const dir = path.join(__dirname, 'fixtures');
fs.mkdirSync(dir, { recursive: true });
const H = 'Candidate Name,Email,Job Title,Hiring Manager,Status,Status Date,Assessment Score';
const w = (name, body, enc) => fs.writeFileSync(path.join(dir, name), body, enc);
const csv = rows => [H, ...rows].join('\n') + '\n';
const sample = fs.readFileSync(path.join(__dirname, '..', '..', 'data', 'sample.csv'), 'utf8');

// ---------------- R: robustness requirements from brief.md ----------------
w('R01-missing-manager.csv', csv([
  'Al Ames,al@x.com,Electrician,,Offer Sent,2026-11-10,',          // stuck, no manager
  'Bo Bell,bo@x.com,Electrician,,Offer Sent,2026-11-30,',          // on-track, no manager
  'Cy Cole,cy@x.com,Electrician,   ,Interview Requested,,',        // whitespace manager + no date
]));
w('R02-missing-date.csv', csv([
  'Al Ames,al@x.com,Plumber,Mike Torres,Interview Requested,,',
  'Bo Bell,bo@x.com,Plumber,Mike Torres,Offer Sent,   ,',
  'Cy Cole,cy@x.com,Plumber,Mike Torres,Rejected,,',               // closed: no review needed
]));
w('R03-date-formats.csv', csv([                                    // all = 12 Nov 2026 → 19 days at 1 Dec
  'D1 One,d1@x.com,Plumber,Mike Torres,Offer Sent,2026-11-12,',
  'D2 Two,d2@x.com,Plumber,Mike Torres,Offer Sent,11/12/2026,',
  'D3 Three,d3@x.com,Plumber,Mike Torres,Offer Sent,12 Nov 2026,',
  'D4 Four,d4@x.com,Plumber,Mike Torres,Offer Sent,"Nov 12, 2026",',
  'D5 Five,d5@x.com,Plumber,Mike Torres,Offer Sent,November 12 2026,',
  'D6 Six,d6@x.com,Plumber,Mike Torres,Offer Sent,12-Nov-2026,',
  'D7 Seven,d7@x.com,Plumber,Mike Torres,Offer Sent,2026-11-12T09:30:00Z,',
  'D8 Eight,d8@x.com,Plumber,Mike Torres,Offer Sent,11/12/2026 9:30 AM,',
]));
w('R04-duplicates.csv', csv([
  'Hana Lee,hana@x.com,Plumber,Mike Torres,Send Assessment,12 Nov 2026,',
  'Hana Lee,hana@x.com,Plumber,Mike Torres,Send Assessment,12 Nov 2026,',  // exact
  ' hana  lee ,HANA@X.COM ,plumber,mike torres,send assessment,11/12/2026,', // same after normalising
]));
w('R05-two-jobs.csv', csv([
  'Rosa Lopez,rosa@x.com,Plumber,Mike Torres,Interview Requested,2026-11-20,',
  'Rosa Lopez,rosa@x.com,Office Assistant,Dana Wu,Offer Sent,2026-11-29,',
]));
{ // sample with columns reversed and two extra columns (one unseen, one blank-headed)
  const lines = sample.trim().split(/\r?\n/).map(l => l.split(','));
  const order = [6, 5, 4, 3, 2, 1, 0];
  w('R06-reordered-extra-columns.csv', lines.map((r, i) =>
    [i === 0 ? 'Source' : 'Indeed', ...order.map(j => r[j]), i === 0 ? '' : ''].join(',')).join('\r\n') + '\r\n');
}
w('R07a-empty.csv', '');
w('R07b-header-only.csv', H + '\r\n');
w('R07c-whitespace-only.csv', '  \r\n\r\n\t\r\n');
w('R07d-bom-only.csv', '﻿');
w('R08-missing-required-column.csv', 'Candidate Name,Email,Job Title,Hiring Manager,Status\nAl Ames,al@x.com,Plumber,Mike Torres,Offer Sent\n');
w('R09-missing-status.csv', csv(['Al Ames,al@x.com,Plumber,Mike Torres,,2026-11-10,']));
{ // R10: 12,000-row file with known composition. Oracle-compatible (no quotes, 3 date formats).
  const st = ['New candidate', 'Send Assessment', 'Assessment Completed', 'Interview Requested', 'Interview Scheduled', 'Offer Sent', 'Rejected'];
  const mgr = ['Dana Wu', 'Mike Torres', 'Sam Ortiz', ''];
  const fmts = [d => `2026-11-${String(d).padStart(2, '0')}`, d => `11/${d}/2026`, d => `${d} Nov 2026`];
  const rows = [];
  let n = 0;
  while (rows.length < 11400) {
    const i = n++;
    const d = 1 + (i % 30);
    rows.push(`Cand ${i},c${i}@x.com,Job ${i % 7},${mgr[i % 4]},${st[i % 7]},${i % 50 === 0 ? '' : fmts[i % 3](d)},${i % 3 ? '' : 70}`);
  }
  for (let i = 0; i < 600; i++) rows.push(rows[i * 7]);             // 600 exact duplicates spread through file
  w('R10-large-12000.csv', csv(rows));
}

// ---------------- E: edge cases / defect reproductions ----------------
const tail20 = Array.from({ length: 20 }, (_, i) => `Cand${i} Row,c${i}@x.com,Plumber,Mike Torres,Offer Sent,2026-11-10,`);
w('E01-stray-quote.csv', csv(['Al Ames,al@x.com,Plumber,Mike Torres,Offer Sent,2026-11-10,', 'Pipe 5" Guy,pipe@x.com,Plumber,Mike Torres,Offer Sent,2026-11-10,', ...tail20]));
w('E02-shared-email.csv', csv(['Ana Kim,family@x.com,Plumber,Mike Torres,Offer Sent,2026-11-20,', 'Ben Kim,family@x.com,Plumber,Mike Torres,Offer Sent,2026-11-20,']));
w('E03-placeholder-email.csv', csv(['Ana Kim,n/a,Plumber,Mike Torres,Interview Requested,2026-11-15,', 'Ben Ross,N/A,Plumber,Mike Torres,Offer Sent,2026-11-20,']));
w('E04a-line-key-week1.csv', csv(['Jo King,,Plumber,,Offer Sent,2026-11-10,']));
w('E04b-line-key-week2.csv', csv(['Someone New,,Electrician,,Offer Sent,2026-11-20,']));
w('E05-placeholder-manager.csv', csv(['N/A', 'TBD', '-', 'Unassigned', 'none'].map((m, i) => `P${i} Q,p${i}@x.com,Plumber,${m},Offer Sent,2026-11-10,`)));
w('E06-day-first-file.csv', csv([
  'A One,a@x.com,Plumber,Mike Torres,Offer Sent,25/11/2026,',     // proves day-first
  'B Two,b@x.com,Plumber,Mike Torres,Offer Sent,05/11/2026,',     // 5 Nov (26 days) or 11 May (204 days)?
  'C Three,c@x.com,Plumber,Mike Torres,Offer Sent,05.11.2026,',   // European dot date
]));
w('E07-unquoted-comma.csv', csv(['Smith, Joe,joe@x.com,Plumber,Mike Torres,Offer Sent,2026-11-10,']));
w('E08-epoch-date.csv', csv(['Old Date,old@x.com,Plumber,Mike Torres,Interview Requested,1/1/1970,', 'Zero Date,zero@x.com,Plumber,Mike Torres,Interview Requested,1900-01-01,']));
w('E09-unassigned-on-track.csv', csv(['Bo Bell,bo@x.com,Electrician,,Offer Sent,2026-11-30,']));
w('E10-manager-name-header.csv', 'Candidate Name,Email,Job Title,Hiring Manager Name,Status,Status Date\nAl Ames,al@x.com,Plumber,Mike Torres,Offer Sent,2026-11-10\n');
w('E12-manager-punctuation.csv', csv(['A B,a@x.com,Plumber,Mike Torres,Offer Sent,2026-11-10,', 'C D,c@x.com,Plumber,Mike Torres.,Offer Sent,2026-11-10,', 'E F,e@x.com,Plumber,M. Torres,Offer Sent,2026-11-10,']));
w('E13-blank-manager-duplicate.csv', csv(['X Y,xy@x.com,Plumber,Mike Torres,Offer Sent,2026-11-10,', 'X Y,xy@x.com,Plumber,,Offer Sent,2026-11-10,']));
w('E14-last-first-manager.csv', csv(['A B,a@x.com,Plumber,"Torres, Mike",Offer Sent,2026-11-10,']));
w('E15-year-0026.csv', csv(['A B,a@x.com,Plumber,Mike Torres,Offer Sent,11/12/0026,']));
w('E16-excel-sep-line.csv', 'sep=,\n' + csv(['A B,a@x.com,Plumber,Mike Torres,Offer Sent,2026-11-10,']));
w('E17-footer-total-row.csv', csv(['A B,a@x.com,Plumber,Mike Torres,Offer Sent,2026-11-10,', 'C D,c@x.com,Plumber,Mike Torres,Offer Sent,2026-11-10,']) + 'Total: 2 applicants,,,,,,\n');
w('E19-windows-1252.csv', Buffer.concat([Buffer.from(H + '\r\n', 'latin1'), Buffer.from('Jos\xe9 N\xfa\xf1ez,jose@x.com,Plumber,Mike Torres,Offer Sent,2026-11-10,\r\n', 'latin1')]));
w('E20-two-jobs-two-managers-stuck.csv', csv(['Rosa Lopez,rosa@x.com,Plumber,Mike Torres,Offer Sent,2026-11-10,', 'Rosa Lopez,rosa@x.com,Office Assistant,Dana Wu,Offer Sent,2026-11-10,']));
w('E21-status-variants.csv', csv([
  'A B,a@x.com,Plumber,Mike Torres,  interview   REQUESTED ,2026-11-10,', // should match
  'C D,c@x.com,Plumber,Mike Torres,Interview-Requested,2026-11-10,',      // unknown → review
  'E F,e@x.com,Plumber,Mike Torres,Offer sent.,2026-11-10,',              // unknown → review
]));
w('E22-header-spacing-case.csv', '  candidate NAME ,E-mail,JOB TITLE,hiring_manager,STATUS,Status  Date,Assessment Score\nA B,a@x.com,Plumber,Mike Torres,Offer Sent,2026-11-10,\n');
w('E23-hired-withdrawn.csv', csv(['A B,a@x.com,Plumber,Mike Torres,Hired,2026-11-10,', 'C D,c@x.com,Plumber,Mike Torres,Withdrawn,2026-11-10,', 'E F,e@x.com,Plumber,Mike Torres,On Hold,2026-11-10,']));
w('E24-multiline-extra-column.csv', H + ',Notes\n' + 'A B,a@x.com,Plumber,Mike Torres,Offer Sent,2026-11-10,,"Called twice,\nleft voicemail"\nC D,c@x.com,Plumber,Mike Torres,Offer Sent,2026-11-10,,ok\n');
w('E25-excel-trailing-commas.csv', H + ',,,\n' + 'A B,a@x.com,Plumber,Mike Torres,Offer Sent,2026-11-10,,,,\n');
w('E26-cr-only-line-endings.csv', [H, 'A B,a@x.com,Plumber,Mike Torres,Offer Sent,2026-11-10,', 'C D,c@x.com,Plumber,Mike Torres,Offer Sent,2026-11-10,'].join('\r'));
w('E29-score-not-number.csv', csv(['A B,a@x.com,Plumber,Mike Torres,Assessment Completed,2026-11-10,N/A']));
w('E31-same-day-forward.csv', csv(['A B,a@x.com,Plumber,Mike Torres,Send Assessment,2026-11-10,', 'A B,a@x.com,Plumber,Mike Torres,Assessment Completed,2026-11-10,80']));
w('E32-shared-email-different-names-forward.csv', csv(['Ana Kim,shared@x.com,Plumber,Mike Torres,New candidate,2026-11-10,', 'Ben Ross,shared@x.com,Plumber,Mike Torres,Interview Requested,2026-11-20,']));
w('E33-rejected-then-later-stage.csv', csv(['A B,a@x.com,Plumber,Mike Torres,Offer Sent,2026-11-10,', 'A B,a@x.com,Plumber,Mike Torres,Rejected,2026-11-20,']));
w('E34-mailto-length-40-stuck.csv', csv(Array.from({ length: 40 }, (_, i) => `Candidate Number${i} Longname,cand${i}@example.com,HVAC Technician,Mike Torres,Interview Requested,2026-11-0${1 + (i % 9)},`)));

console.log('Wrote', fs.readdirSync(dir).length, 'files to', dir);
