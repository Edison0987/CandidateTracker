// QA round 3: structure checks of the files the real page downloaded in Chrome (run after browser/run-ui-r3.js).
// Usage: node qa/round3/check-downloads.js
// Reads qa/round3/tmp/browser-*.eml / *.pdf; writes the picture found inside each .eml next to it (for a person to look at).
'use strict';
const fs = require('fs');
const path = require('path');
const L = require('./lib');
const TMP = path.join(__dirname, 'tmp');
const out = [];
function rec(id, desc, pass, expected, actual) { out.push({ id, pass }); console.log(`${pass === null ? 'INFO' : pass ? 'PASS' : 'FAIL'} ${id} ${desc}\n      expected: ${expected}\n      actual:   ${actual}`); }

['browser-dana.eml', 'browser-large-dana.eml'].forEach((f) => {
  const p = path.join(TMP, f);
  if (!fs.existsSync(p)) { rec(f, 'downloaded .eml present', false, 'file', 'missing (run the browser script first)'); return; }
  const raw = fs.readFileSync(p, 'latin1');
  const m = L.parseMime(raw);
  const s = L.shape(m);
  const html = m.parts[0].parts[1].parts[0].bytes.toString('utf8');
  const img = m.parts[0].parts[1].parts[1];
  const pdf = m.parts[1].bytes.toString('latin1');
  const pngOk = img.bytes.slice(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]));
  const w = img.bytes.readUInt32BE(16), h = img.bytes.readUInt32BE(20);
  fs.writeFileSync(path.join(TMP, f.replace('.eml', '-picture.png')), img.bytes);
  fs.writeFileSync(path.join(TMP, f.replace('.eml', '-attached.pdf')), m.parts[1].bytes);
  const errs = L.pdfValidate(pdf);
  const pages = L.pdfPages(pdf);
  const bareLf = (raw.match(/[^\r]\n/g) || []).length;
  rec(f, 'real download: MIME shape, To/Subject/X-Unsent, PNG valid, PDF valid, CRLF only',
    s === 'multipart/mixed[multipart/alternative[text/plain, multipart/related[text/html, image/png]], application/pdf]' && pngOk && !errs.length && !bareLf && /cid:followup-table/.test(html) && m.headers['x-unsent'] === '1',
    'all true', `shape=${s}; headers=${JSON.stringify({ to: m.headers.to, subject: m.headers.subject, xUnsent: m.headers['x-unsent'] })}; PNG ${pngOk} ${w}x${h}px ${(img.bytes.length / 1024).toFixed(0)} KB; PDF ${pages.length} pages ${(m.parts[1].bytes.length / 1048576).toFixed(2)} MB errs=${JSON.stringify(errs)}; bare LF=${bareLf}; file ${(raw.length / 1048576).toFixed(1)} MB`);
});
['browser-mike.pdf', 'browser-large-dana.pdf'].forEach((f) => {
  const p = path.join(TMP, f);
  if (!fs.existsSync(p)) { rec(f, 'downloaded PDF present', false, 'file', 'missing'); return; }
  const d = fs.readFileSync(p, 'latin1');
  const errs = L.pdfValidate(d);
  const pages = L.pdfPages(d);
  const first = L.pageText(pages[0]).slice(0, 140);
  rec(f, 'real download: PDF structure valid; page numbers', !errs.length && pages.every((ops, i) => ops.some((o) => o.text === `Page ${i + 1} of ${pages.length}`)),
    'valid, "Page N of M" on each page', `${pages.length} pages, ${(d.length / 1048576).toFixed(2)} MB, errs=${JSON.stringify(errs)}; page 1 starts "${first}"`);
});
console.log('\nTOTAL ' + out.length + ' ' + JSON.stringify(out.reduce((t, r) => { const k = r.pass === null ? 'INFO' : r.pass ? 'PASS' : 'FAIL'; t[k] = (t[k] || 0) + 1; return t; }, {})));
