// Tests for decision 54 (product owner, 14 Dec): the tool makes some guesses by itself so the fix
// window can be shorter. Rows that clash use the furthest-along status; a status one or two letters
// off a known one is read as that status. Both are marked so the summary can list them with undo.
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const Core = require('../src/core.js');

const ROOT = path.join(__dirname, '..');
const read = (p) => fs.readFileSync(path.join(ROOT, p), 'utf8');
const run = (text, opts) => Core.analyze(text, Object.assign({ reportDate: '2026-12-01', guess: true }, opts || {}));
const find = (r, name, job) => r.applications.find((a) => a.name === name && (!job || a.job === job));
const H = 'Candidate Name,Email,Job Title,Hiring Manager,Status,Status Date,Assessment Score\n';

test('clashing rows: the furthest step is used, and the email asks the manager to check', () => {
  const r = run(read('data/sample.csv'));
  const tara = find(r, 'Tara Reyes');
  assert.equal(tara.conflict, false);
  assert.equal(tara.statusLabel, 'Offer Sent');
  assert.notEqual(tara.outcome, 'review');
  assert.equal(tara.autoConflict.statusRaw, 'Offer Sent');
  assert.equal(tara.autoConflict.rowCount, 2);
  // Tara is on track: the note is shown there too (text, table, and the picture/PDF model).
  const mgr = r.managers.find((m) => m.stuck.concat(m.onTrack || []).includes(tara));
  assert.ok(mgr.onTrack.includes(tara));
  const note = /2 records found that disagree; using the furthest step, Offer Sent \(24 Nov 2026\)\. Please check/;
  const email = Core.buildEmail(mgr, r.reportDate);
  assert.match(email.body, note);
  assert.match(email.html, note);
  assert.match(Core.emailModel(mgr, r.reportDate).onTrack.find((x) => x.name === 'Tara Reyes').notes.join(), note);
  const rosa = find(r, 'Rosa Lopez', 'Plumber');
  assert.equal(rosa.statusLabel, 'Interview Scheduled');
});

test('clashing rows: without the option, or with "hold", they still wait for the office', () => {
  const text = read('data/sample.csv');
  const off = Core.analyze(text, { reportDate: '2026-12-01' });
  assert.equal(find(off, 'Tara Reyes').conflict, true);
  const key = find(off, 'Tara Reyes').key;
  const held = run(text, { rowChoices: { [key]: 'hold' } });
  assert.equal(find(held, 'Tara Reyes').conflict, true);
  assert.equal(find(held, 'Tara Reyes').outcome, 'review');
  // A row the office picked still wins over the guess.
  const picked = run(text, { rowChoices: { [key]: 24 } });   // line 24: New candidate on 30 Nov
  assert.equal(find(picked, 'Tara Reyes').statusLabel, 'New candidate');
  assert.equal(find(picked, 'Tara Reyes').autoConflict, undefined);
});

test('clashing rows on the same date: furthest step, even a finished one', () => {
  const r = run(H + 'Iris Tan,iris@x.com,HVAC,Mike Torres,Interview Requested,2026-11-28,\n' +
    'Iris Tan,iris@x.com,HVAC,Mike Torres,Rejected,2026-11-28,\n');
  const iris = find(r, 'Iris Tan');
  assert.equal(iris.statusLabel, 'Rejected');
  assert.equal(iris.outcome, 'closed');
  assert.ok(iris.autoConflict);
});

test('status typos: close ones are read as the known status, with a note', () => {
  const r = run(H + 'Zoe Hill,zoe@x.com,Plumber,Mike Torres,Assessment completedd,2026-11-20,80\n' +
    'Al Fu,al@x.com,Plumber,Mike Torres,Interveiw Scheduled,2026-11-20,\n' +
    'Bo Ng,bo@x.com,Plumber,Mike Torres,Rejectd,2026-11-20,\n');
  const zoe = find(r, 'Zoe Hill');
  assert.equal(zoe.statusLabel, 'Assessment Completed');
  assert.equal(zoe.statusGuessFrom, 'assessment completedd');
  assert.equal(zoe.outcome, 'stuck');
  assert.match(zoe.notes.join(' '), /read as Assessment Completed: it looks like a typo/);
  assert.equal(find(r, 'Al Fu').statusLabel, 'Interview Scheduled');
  assert.equal(find(r, 'Bo Ng').outcome, 'closed');
});

test('status typos: different words are not guessed, and "Undo" turns a guess off', () => {
  const text = H + 'A One,a@x.com,Plumber,Mike Torres,On Hold,2026-11-20,\n' +
    'B Two,b@x.com,Plumber,Mike Torres,Fired,2026-11-20,\n' +
    'C Three,c@x.com,Plumber,Mike Torres,Selected,2026-11-20,\n' +
    'D Four,d@x.com,Plumber,Mike Torres,Assessment completedd,2026-11-20,\n';
  const r = run(text);
  ['A One', 'B Two', 'C Three'].forEach((n) => {
    assert.equal(find(r, n).outcome, 'review', n + ' is asked about');
    assert.match(find(r, n).reviewReasons.join(), /Unknown status/);
  });
  const off = run(text, { noStatusGuess: { 'assessment completedd': true } });
  assert.equal(find(off, 'D Four').outcome, 'review');
  assert.equal(find(off, 'D Four').statusGuessFrom, null);
});
