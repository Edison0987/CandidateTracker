// Regression tests for the QA round 3 fixes: N1 (quoted line breaks), N2 (trailing delimiter),
// R3-1 (managers with only finished candidates) and R3-2 (letters the PDF fonts can't show).
// N3 (the upload log's last line) is in app.js and is checked in the browser (qa/round3/browser/run-ui-r3.js, A-N3).
'use strict';
const test = require('node:test');
const assert = require('node:assert');
const Core = require('../src/core.js');
const X = require('../src/export.js');

const H = 'Candidate Name,Email,Job Title,Hiring Manager,Status,Status Date,Assessment Score';
const run = (text) => Core.analyze(text, { reportDate: '2026-12-12' });
const byName = (r, n) => r.applications.find((a) => a.name === n);
const linesOk = (c) => c.dataRows + c.blankRows + c.mergedLines + c.wrappedLines === c.linesAfterHeader;

test('N1: a quoted value with a line break (a Notes column) is a normal row', () => {
  for (const eol of ['\n', '\r\n']) {
    const csv = [H + ',Notes', 'A B,a@x.com,Plumber,Mike Torres,Offer Sent,2026-11-10,,"Called twice,' + eol + 'left voicemail"',
      'C D,c@x.com,Plumber,Mike Torres,Offer Sent,2026-11-10,,ok'].join(eol) + eol;
    const r = run(csv);
    assert.equal(byName(r, 'A B').outcome, 'stuck');
    assert.equal(byName(r, 'A B').assignedManager, 'Mike Torres');
    assert.equal(r.counts.mergedLines, 0);
    assert.equal(r.counts.wrappedLines, 1);
    assert.ok(linesOk(r.counts), 'every line accounted for');
    assert.ok(!r.fileNotes.some((n) => /swallowed/.test(n)));
  }
});

test('N1 guard: a quote that swallows whole rows is still caught, closed or not', () => {
  // Closed at the end of a later row: the value holds a complete row of its own.
  const closed = [H, '"Cara Diaz,cara@x.com,Plumber,Mike Torres,Send Assessment,2026-11-15,', 'Dan Wells,dan@x.com,Plumber,Mike Torres,Interview Scheduled,2026-11-18,"',
    'Eve Park,eve@x.com,Plumber,Mike Torres,Offer Sent,2026-11-19,'].join('\n') + '\n';
  const r = run(closed);
  assert.equal(r.counts.mergedLines, 1);
  assert.ok(r.review.some((a) => a.name === 'Cara Diaz'));
  assert.ok(linesOk(r.counts));
  // A line break inside a required value (the name) is fine when the row is otherwise sound
  // (changed by the product owner, 13 Dec, decision 41; before, this was always a stray quote).
  const inName = [H, '"Ann', 'One",ann@x.com,Plumber,Mike Torres,Offer Sent,2026-11-10,'].join('\n') + '\n';
  const rn = run(inName);
  assert.equal(rn.counts.mergedLines, 0);
  assert.equal(rn.counts.wrappedLines, 1);
  assert.equal(rn.applications[0].name, 'Ann One');
  assert.equal(rn.applications[0].outcome, 'stuck');
  assert.ok(rn.applications[0].notes.some((n) => /line break/.test(n)));
  // ...but not when the row is short of values, as a stray quote leaves it.
  const shortRow = [H, '"Ann', 'One",ann@x.com,Plumber,Offer Sent,2026-11-10,'].join('\n') + '\n';
  assert.equal(run(shortRow).counts.mergedLines, 1);
});

test('N2: an extra empty value at the end of every row (heading row without it) is ignored', () => {
  const csv = [H, 'A B,a@x.com,Plumber,Mike Torres,Offer Sent,2026-11-10,70,', 'C D,c@x.com,Plumber,Mike Torres,Interview Requested,2026-11-20,,'].join('\n') + '\n';
  const r = run(csv);
  assert.equal(r.counts.stuck, 2);
  assert.equal(r.counts.review, 0);
  assert.ok(r.fileNotes.some((n) => /extra empty value/.test(n)));
});

test('N2 guard: an unquoted comma in a name is still caught, with or without the trailing quirk', () => {
  const quirk = [H, 'A B,a@x.com,Plumber,Mike Torres,Offer Sent,2026-11-10,70,', 'Smith, Joe,joe@x.com,Plumber,Mike Torres,Offer Sent,2026-11-10,,',
    'C D,c@x.com,Plumber,Mike Torres,Interview Requested,2026-11-20,,'].join('\n') + '\n';
  const r = run(quirk);
  assert.equal(r.review.length, 1);
  assert.equal(r.applications.find((a) => a.malformed).assignedManager, '');
  // No quirk: one row with an extra (empty) value is not "every row".
  const one = [H, 'A B,a@x.com,Plumber,Mike Torres,Offer Sent,2026-11-10,70', 'Smith, Joe,joe@x.com,Plumber,Mike Torres,Offer Sent,2026-11-10,',
    'C D,c@x.com,Plumber,Mike Torres,Interview Requested,2026-11-20,'].join('\n') + '\n';
  assert.equal(run(one).review.length, 1);
});

test('R3-1: a manager whose candidates are all finished gets no email; one with only on-track candidates still does', () => {
  const csv = [H, 'Ann One,ann@x.com,Office Assistant,Dana Wu,Offer Sent,2026-12-10,', 'Ben Two,ben@x.com,Plumber,Mike Torres,Rejected,2026-11-20,',
    'Cat Three,cat@x.com,Plumber,Mike Torres,Hired,2026-11-25,'].join('\n') + '\n';
  const r = run(csv);
  assert.deepEqual(r.managers.map((m) => m.name), ['Dana Wu']);
  assert.equal(r.managers[0].stuck.length, 0);
  assert.equal(r.managers[0].onTrack.length, 1);
});

test('R3-2: the PDF prints Š, Ž, Œ exactly, writes Ł without its accent, and says when it changed letters', () => {
  const csv = [H, 'Šárka Žák,s@x.com,Plumber,Mike Torres,Offer Sent,2026-11-10,', 'Œlle Test,o@x.com,Plumber,Mike Torres,Offer Sent,2026-11-11,'].join('\n') + '\n';
  const r = run(csv);
  const m = Core.emailModel(r.managers[0], r.reportDate, {});
  const pdf = X.buildPdf(m);
  assert.ok(pdf.data.includes('(\\212\\341rka \\216\\341k)'), 'Š and Ž as WinAnsi codes 138 and 142');
  assert.ok(pdf.data.includes('(\\214lle Test)'), 'Œ as code 140');
  assert.deepEqual(pdf.replaced, []);
  assert.ok(!/cannot show/.test(pdf.data));

  const r2 = run([H, 'Łukasz Wójcik,l@x.com,Plumber,Mike Torres,Offer Sent,2026-11-10,', '王伟,w@x.com,Plumber,Mike Torres,Offer Sent,2026-11-11,'].join('\n') + '\n');
  const m2 = Core.emailModel(r2.managers[0], r2.reportDate, {});
  const pdf2 = X.buildPdf(m2);
  assert.ok(pdf2.data.includes('(Lukasz W\\363jcik)'), 'Ł written as L, ó kept');
  assert.ok(pdf2.data.includes('(??)'), 'Chinese name as ?');
  assert.deepEqual(pdf2.replaced.map((x) => x.text).sort(), ['Łukasz Wójcik', '王伟'].sort());
  assert.ok(/letters this PDF cannot show/.test(pdf2.data), 'the PDF itself says so');
});
