// Tests for src/export.js: the PDF, the ready-to-send email file, and the picture's content.
// (The picture itself needs a browser canvas; it is checked in Chrome, see CHANGELOG.)
'use strict';
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const Core = require('../src/core.js');
const X = require('../src/export.js');

const read = (p) => fs.readFileSync(path.join(__dirname, '..', p), 'utf8');
const btoa = (bin) => Buffer.from(bin, 'latin1').toString('base64');
const sample = Core.analyze(read('data/sample.csv'), { reportDate: '2026-12-12' });
const dana = Core.emailModel(sample.managers.find((m) => m.name === 'Dana Wu'), sample.reportDate, { to: 'dana@example.com', signature: 'Office' });

test('PDF: valid structure, every candidate listed, header repeated on each page', () => {
  const pdf = X.buildPdf(dana);
  const d = pdf.data;
  assert.ok(d.startsWith('%PDF-1.4'));
  assert.ok(d.trimEnd().endsWith('%%EOF'));
  // Every xref offset points at the start of its object.
  const xrefAt = Number(/startxref\n(\d+)/.exec(d)[1]);
  assert.equal(d.slice(xrefAt, xrefAt + 4), 'xref');
  const offsets = d.slice(xrefAt).split('\n').filter((l) => / 00000 n $/.test(l)).map((l) => Number(l.slice(0, 10)));
  offsets.forEach((off, i) => assert.ok(d.startsWith((i + 1) + ' 0 obj', off), 'object ' + (i + 1) + ' at its offset'));
  assert.equal((d.match(/\/Type \/Page /g) || []).length, pdf.pages);
  assert.ok(pdf.pages >= 2);
  // All 17 names are in it, and the column headings appear once per page.
  dana.stuck.forEach((r) => assert.ok(d.includes('(' + r.name + ')'), r.name));
  assert.equal((d.match(/\(Total wait time\)/g) || []).length, pdf.pages);
  assert.match(d, /\(Page 1 of 2\)/);
});

test('PDF: accents and brackets are written safely', () => {
  const m = Object.assign({}, dana, { managerName: 'José (HR)', stuck: [Object.assign({}, dana.stuck[0], { name: 'Zoë O\'Brien', next: 'Call — today' })] });
  const d = X.buildPdf(m).data;
  assert.ok(d.includes('Jos\\351 \\(HR\\)'), 'é as a WinAnsi code, brackets escaped');
  assert.ok(d.includes('Zo\\353 O\'Brien'));
  assert.ok(d.includes('Call \\227 today'), 'em dash');
});

test('large file: the PDF has every row; the picture shows the 40 most overdue and says so', () => {
  const big = Core.analyze(read('data/large-12000.csv'), { reportDate: '2026-12-12' });
  const m = Core.emailModel(big.managers[0], big.reportDate, {});
  const t0 = Date.now();
  const pdf = X.buildPdf(m);
  assert.ok(Date.now() - t0 < 3000);
  assert.ok(pdf.pages > 100);
  const doc = X.buildDoc(m, { maxRows: X.IMAGE_MAX_ROWS });
  const table = doc.find((it) => it.type === 'table');
  assert.equal(table.rows.length, 40);
  assert.ok(doc.some((it) => it.type === 'para' && it.text === 'Showing the 40 most overdue of ' + m.stuck.length + '. The full list is in the attached PDF.'));
});

test('ready email (.eml): opens as a draft with To, Subject, the picture in the body and the PDF attached', () => {
  const pdf = X.buildPdf(dana);
  const png = '\x89PNG\r\n\x1a\nfake-image-bytes';
  const eml = X.buildEml(dana, png, { width: 1000, height: 800 }, pdf.data, 'Follow-up list - Dana Wu.pdf', btoa);
  assert.match(eml, /^To: dana@example\.com\r\nSubject: Follow-up needed: 17 candidates \(as of 12 Dec 2026\)\r\nX-Unsent: 1\r\n/);
  assert.match(eml, /Content-Type: multipart\/related/);
  assert.match(eml, /Content-ID: <followup-table>/);
  assert.match(eml, /Content-Disposition: attachment; filename="Follow-up list - Dana Wu\.pdf"/);
  // The HTML body refers to the inline picture and says the PDF is attached.
  const parts = eml.split(/\r\n--/);
  const htmlPart = parts.find((p) => /Content-Type: text\/html/.test(p));
  const html = Buffer.from(htmlPart.split('\r\n\r\n')[1].replace(/\r\n/g, ''), 'base64').toString('utf8');
  assert.match(html, /<img src="cid:followup-table"/);
  assert.match(html, /Hi Dana,/);
  assert.match(html, /The same list is attached as a PDF\./);
  // The attached PDF decodes back to exactly the same bytes.
  const pdfPart = parts.find((p) => /Content-Type: application\/pdf/.test(p));
  const back = Buffer.from(pdfPart.split('\r\n\r\n')[1].replace(/\r\n/g, ''), 'base64').toString('latin1');
  assert.equal(back, pdf.data);
  // Non-English subjects are encoded so email apps show them correctly.
  const accented = X.buildEml(Object.assign({}, dana, { subject: 'Seguimiento: José' }), png, { width: 10, height: 10 }, pdf.data, 'a.pdf', btoa);
  assert.match(accented, /Subject: =\?UTF-8\?B\?/);
});
