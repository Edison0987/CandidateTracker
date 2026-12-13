// QA round 3: N11 recheck. Does a "check the date" warning go into the hiring manager's email?
// Usage: node qa/round3/n11-check.js
'use strict';
const path = require('path');
const Core = require(path.join(__dirname, '..', '..', 'src/core.js'));
const csv = ['Candidate Name,Email,Job Title,Hiring Manager,Status,Status Date,Assessment Score',
  'A B,a@x.com,Plumber,Mike Torres,Offer Sent,25/11/2026,', // day-first only
  'C D,c@x.com,Plumber,Mike Torres,Offer Sent,11/05/2026,', // either way
  'E F,e@x.com,Plumber,Mike Torres,Offer Sent,11/20/2026,'].join('\n');
const r = Core.analyze(csv, { reportDate: '2026-12-12' });
const m = r.managers[0];
const body = Core.buildEmail(m, r.reportDate, {}).body;
const line = body.split('\n').filter((l) => /Check the date|day-first/.test(l));
console.log(line.length ? 'N11 STILL PRESENT: the manager\'s email contains:\n  ' + line.join('\n  ') : 'N11 not reproduced');
console.log('convention=' + r.stats.dateConvention);
