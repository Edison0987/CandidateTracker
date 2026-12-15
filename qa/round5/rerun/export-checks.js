// QA round 3: independent checks of the email output (src/export.js + Core.emailModel).
// Usage: node qa/round3/export-checks.js
// Read-only: loads src/ and data/ but never writes there. Output goes to stdout.
'use strict';
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const ROOT = 'C:/Users/My PC/CandidateTracker';
const Core = require(path.join(ROOT, 'src/core.js'));
const X = require(path.join(ROOT, 'src/export.js'));

const REPORT = '2026-12-12';
const H = 'Candidate Name,Email,Job Title,Hiring Manager,Status,Status Date,Assessment Score';
const btoa = (bin) => Buffer.from(bin, 'latin1').toString('base64');
const read = (p) => fs.readFileSync(path.join(ROOT, p), 'utf8');
const run = (text, opts) => Core.analyze(text, Object.assign({ reportDate: REPORT }, opts || {}));
const model = (r, name, opts) => Core.emailModel(r.managers.find((m) => m.name === name), r.reportDate, opts || {});

const results = [];
function t(id, area, desc, fn) {
  let res;
  try { res = fn(); } catch (e) { res = { pass: false, expected: '(no exception)', actual: 'EXCEPTION ' + e.stack.split('\n').slice(0, 3).join(' | ') }; }
  results.push(Object.assign({ id, area, desc }, res));
}

// ------------------------------------------------------------------ PDF helpers (independent of export.js)
const WIN_BACK = { 128: '€', 130: '‚', 131: 'ƒ', 132: '„', 133: '…', 134: '†', 135: '‡', 136: 'ˆ', 137: '‰', 138: 'Š', 139: '‹', 140: 'Œ', 142: 'Ž', 145: '‘', 146: '’', 147: '“', 148: '”', 149: '•', 150: '–', 151: '—', 152: '˜', 153: '™', 154: 'š', 155: '›', 156: 'œ', 158: 'ž', 159: 'Ÿ' };   // full Windows-1252 128-159 (extended after the R3-2 fix)
function pdfValidate(d) {
  const errs = [];
  if (!d.startsWith('%PDF-1.')) errs.push('no %PDF header');
  if (!/%%EOF\n?$/.test(d)) errs.push('no %%EOF');
  const sx = /startxref\n(\d+)\n%%EOF/.exec(d);
  if (!sx) { errs.push('no startxref'); return errs; }
  const xrefAt = +sx[1];
  if (d.slice(xrefAt, xrefAt + 4) !== 'xref') errs.push('startxref does not point at xref');
  const m = /xref\n0 (\d+)\n/.exec(d.slice(xrefAt));
  const n = +m[1];
  const entries = d.slice(xrefAt).split('\n').slice(2, 2 + n);
  entries.slice(1).forEach((l, i) => {
    const off = +l.slice(0, 10);
    if (!d.startsWith((i + 1) + ' 0 obj', off)) errs.push('object ' + (i + 1) + ' not at its xref offset');
  });
  // Every stream's /Length equals its real byte length.
  const re = /<< \/Length (\d+) >>\nstream\n/g; let mm;
  while ((mm = re.exec(d))) {
    const start = mm.index + mm[0].length;
    const end = d.indexOf('\nendstream', start);
    if (end - start !== +mm[1]) errs.push('stream length ' + mm[1] + ' != actual ' + (end - start));
  }
  const count = +(/\/Type \/Pages \/Kids \[[^\]]*\] \/Count (\d+)/.exec(d) || [])[1];
  const pageObjs = (d.match(/\/Type \/Page /g) || []).length;
  if (count !== pageObjs) errs.push('/Count ' + count + ' != page objects ' + pageObjs);
  if (/[^\x00-\xff]/.test(d)) errs.push('characters above 0xFF in the binary string (would corrupt bytes)');
  return errs;
}
function unpdf(s) {
  let out = '';
  for (let i = 0; i < s.length; i++) {
    if (s[i] === '\\') {
      const o = /^[0-7]{3}/.exec(s.slice(i + 1));
      if (o) { const c = parseInt(o[0], 8); out += WIN_BACK[c] || String.fromCharCode(c); i += 3; }
      else { out += s[i + 1]; i++; }
    } else out += s[i];
  }
  return out;
}
/** Text operations per page: [{ x, y, size, text }], in drawing order. */
function pdfPages(d) {
  const pages = [];
  const re = /stream\n([\s\S]*?)\nendstream/g; let m;
  while ((m = re.exec(d))) {
    const ops = [];
    const tre = /BT \/F(\d) ([\d.]+) Tf [\d. ]+ rg ([\d.-]+) ([\d.-]+) Td \(((?:\\.|[^\\)])*)\) Tj ET/g; let k;
    while ((k = tre.exec(m[1]))) ops.push({ bold: k[1] === '2', size: +k[2], x: +k[3], y: +k[4], text: unpdf(k[5]) });
    pages.push(ops);
  }
  return pages;
}
const pageText = (ops) => ops.map((o) => o.text).join(' ');

// ------------------------------------------------------------------ MIME helpers (independent of export.js)
function parseMime(raw) {
  const i = raw.indexOf('\r\n\r\n');
  const headText = raw.slice(0, i), body = raw.slice(i + 4);
  const headers = {};
  headText.split('\r\n').forEach((l) => { const c = l.indexOf(':'); headers[l.slice(0, c).toLowerCase()] = l.slice(c + 1).trim(); });
  const ct = headers['content-type'] || 'text/plain';
  const part = { headers, type: ct.split(';')[0].trim().toLowerCase(), parts: [], body };
  const b = /boundary="([^"]+)"/.exec(ct);
  if (b) {
    const segs = body.split('--' + b[1]);
    part.closed = /^--/.test(segs[segs.length - 1]);
    segs.slice(1, -1).forEach((sg) => part.parts.push(parseMime(sg.replace(/^\r\n/, '').replace(/\r\n$/, ''))));
  } else if (/base64/i.test(headers['content-transfer-encoding'] || '')) {
    part.bytes = Buffer.from(body.replace(/\s+/g, ''), 'base64');
  }
  return part;
}
function shape(p) { return p.parts.length ? p.type + '[' + p.parts.map(shape).join(', ') + ']' : p.type; }

// ------------------------------------------------------------------ fixtures
const sample = run(read('data/sample.csv'));
const big = run(read('data/large-12000.csv'));

function rowsCsv(rows) { return [H].concat(rows).join('\n') + '\n'; }
// n stuck candidates for one manager, each overdue by a different amount.
function stuckFile(n, onTrack) {
  const rows = [];
  for (let i = 0; i < n; i++) {
    const d = new Date(Date.UTC(2026, 11, 12) - (9 + i) * 864e5).toISOString().slice(0, 10);
    rows.push(`Cand ${String(i + 1).padStart(3, '0')},c${i}@x.com,Plumber,Mike Torres,Offer Sent,${d},`);
  }
  for (let i = 0; i < (onTrack || 0); i++) rows.push(`Ontrack ${String(i + 1).padStart(3, '0')},o${i}@x.com,Plumber,Mike Torres,Offer Sent,2026-12-10,`);
  return rowsCsv(rows);
}

// ================================================================== PDF
t('X-01', 'PDF', 'Sample, both managers: valid structure (xref offsets, stream lengths, page count)', () => {
  const out = sample.managers.map((m) => { const p = X.buildPdf(Core.emailModel(m, sample.reportDate, {})); return m.name + ': pages=' + p.pages + ' errs=' + JSON.stringify(pdfValidate(p.data)); });
  return { pass: out.every((s) => /errs=\[\]/.test(s)), expected: 'no structural errors', actual: out.join('; ') };
});

t('X-02', 'PDF', 'Sample: every stuck and on-track candidate of the manager is in their PDF, header and "Page N of M" on every page', () => {
  const bad = [];
  sample.managers.forEach((m) => {
    const em = Core.emailModel(m, sample.reportDate, {});
    const p = X.buildPdf(em); const pages = pdfPages(p.data);
    const all = pages.map(pageText).join(' \n ');
    em.stuck.concat(em.onTrack).forEach((r) => { if (all.indexOf(r.name) === -1) bad.push(m.name + ': missing ' + r.name); });
    pages.forEach((ops, i) => {
      if (!ops.some((o) => o.text === 'Page ' + (i + 1) + ' of ' + pages.length)) bad.push(m.name + ': no page number on page ' + (i + 1));
      if (!ops.some((o) => o.text === 'Candidate')) bad.push(m.name + ': no column header on page ' + (i + 1));
    });
  });
  return { pass: !bad.length, expected: 'all present', actual: bad.length ? bad.join('; ') : 'all present (' + sample.managers.map((m) => m.name).join(', ') + ')' };
});

t('X-03', 'PDF', 'Sample: PDF numbers match the page (status date, total wait, overdue) for every stuck candidate', () => {
  const bad = [];
  sample.managers.forEach((m) => {
    const all = pdfPages(X.buildPdf(Core.emailModel(m, sample.reportDate, {})).data).map(pageText).join(' ');
    m.stuck.forEach((a) => {
      const want = [Core.formatDate(a.date), a.daysInStatus + ' day' + (a.daysInStatus === 1 ? '' : 's'), a.overdueDays + ' day' + (a.overdueDays === 1 ? '' : 's')];
      want.forEach((w) => { if (all.indexOf(w) === -1) bad.push(a.name + ' lacks ' + w); });
    });
  });
  return { pass: !bad.length, expected: 'every value present', actual: bad.join('; ') || 'every value present' };
});

t('X-04', 'PDF', 'Privacy: a manager\'s PDF names none of the other managers\' candidates (except the same person\'s other-job note)', () => {
  const leaks = [];
  sample.managers.forEach((m) => {
    const em = Core.emailModel(m, sample.reportDate, {});
    const txt = pdfPages(X.buildPdf(em).data).map(pageText).join(' ');
    const own = new Set(m.stuck.concat(m.review, m.onTrack).map((a) => a.name));
    sample.applications.filter((a) => a.name && !own.has(a.name)).forEach((a) => { if (txt.indexOf(a.name) !== -1) leaks.push(m.name + ' PDF contains ' + a.name); });
    // "Also applied for" notes: only job, manager, status, days.
    (txt.match(/Also applied for [^)]*\)/g) || []).forEach((n) => {
      if (!/^Also applied for .+ \(.+ · (record being checked|[A-Za-z ]+)(, \d+ days?)?\)$/.test(n)) leaks.push('unexpected note: ' + n);
    });
  });
  return { pass: !leaks.length, expected: 'no other manager\'s candidates', actual: leaks.join('; ') || 'none found' };
});

t('X-05', 'PDF', 'Names with accents in WinAnsi (é, ë, ñ, Ö) print correctly', () => {
  const r = run(rowsCsv(['José Peña,jp@x.com,Plumber,Mike Torres,Offer Sent,2026-11-10,', 'Zoë Östberg,zo@x.com,Plumber,Mike Torres,Offer Sent,2026-11-11,']));
  const txt = pdfPages(X.buildPdf(model(r, 'Mike Torres')).data).map(pageText).join(' ');
  return { pass: txt.includes('José Peña') && txt.includes('Zoë Östberg'), expected: 'José Peña, Zoë Östberg', actual: txt.slice(0, 300) };
});

t('X-06', 'PDF', 'Central-European names that WinAnsi CAN encode (Š, Ž, Œ: codes 138, 142, 140) print correctly', () => {
  const r = run(rowsCsv(['Šárka Žák,s@x.com,Plumber,Mike Torres,Offer Sent,2026-11-10,', 'Œlle Test,o@x.com,Plumber,Mike Torres,Offer Sent,2026-11-11,']));
  const p = X.buildPdf(model(r, 'Mike Torres'));
  const txt = pdfPages(p.data).map(pageText).join(' ');
  return { pass: txt.includes('Šárka Žák') && txt.includes('Œlle Test'), expected: '"Šárka Žák" and "Œlle Test" (both in WinAnsiEncoding)', actual: 'PDF text: ' + JSON.stringify(txt.match(/.árka ..k|.lle Test/g)) };
});

t('X-07', 'PDF', 'Names outside WinAnsi (Polish Ł, Chinese, emoji): what the PDF prints, and whether the picture/page says so', () => {
  const r = run(rowsCsv(['Łukasz Wójcik,l@x.com,Plumber,Mike Torres,Offer Sent,2026-11-10,', '王伟,w@x.com,Plumber,Mike Torres,Offer Sent,2026-11-11,', 'Ana 😀 Kim,a@x.com,Plumber,Mike Torres,Offer Sent,2026-11-12,']));
  const txt = pdfPages(X.buildPdf(model(r, 'Mike Torres')).data).map(pageText).join(' ');
  const warns = /\?ukasz/.test(txt) && /\?\? /.test(txt);
  return { pass: false, info: true, expected: 'Known limit (CHANGELOG §21): "?" in the PDF. Expected the user to be told when a PDF loses characters.', actual: 'PDF prints: ' + JSON.stringify(txt.match(/\S*ukasz W.jcik|\?\?|Ana \S+ Kim/g)) + (warns ? '; no warning text in export.js or app.js (see grep in report)' : '') };
});

t('X-08', 'PDF', 'Brackets, backslash, ampersand, angle brackets and quotes in names and jobs survive', () => {
  const r = run(rowsCsv(['"Pat (Patty) O\'Neil \\\\ <b>&co",p@x.com,"R&D <Lab> ""Lead""",Mike Torres,Offer Sent,2026-11-10,']));
  const p = X.buildPdf(model(r, 'Mike Torres'));
  const txt = pdfPages(p.data).map(pageText).join(' ');
  return { pass: !pdfValidate(p.data).length && txt.includes("Pat (Patty) O'Neil") && txt.includes('<b>&co') && txt.includes('R&D <Lab> "Lead"'), expected: 'all literal', actual: txt.slice(0, 260) + ' errs=' + JSON.stringify(pdfValidate(p.data)) };
});

t('X-09', 'PDF', 'A very long unbroken name / job wraps inside its column (no text past the column edge)', () => {
  const long = 'Bartholomew-Maximilian-Fitzgerald-Worthington-Smythe-the-Third';
  const r = run(rowsCsv([`${long},b@x.com,Senior-Heating-Ventilation-and-Air-Conditioning-Technician-Apprentice,Mike Torres,Offer Sent,2026-11-10,`]));
  const ops = pdfPages(X.buildPdf(model(r, 'Mike Torres')).data)[0];
  // Candidate column runs from x=36+0.035*720 to 36+0.28*720 (= 61.2 .. 237.6).
  const cand = ops.filter((o) => o.x > 61 && o.x < 70 && o.text.startsWith('B') || /^[a-z-]+$/.test(o.text) && o.x > 61 && o.x < 70);
  const joined = ops.filter((o) => o.x > 61 && o.x < 70).map((o) => o.text).join('');
  return { pass: joined.indexOf(long) !== -1 && ops.every((o) => o.x < 792), expected: 'name split over lines inside the column', actual: 'candidate-column text: ' + JSON.stringify(joined.slice(0, 120)) + ' lines=' + cand.length };
});

t('X-10', 'PDF', 'A row taller than a page (person with many other applications) is not cut off at the page bottom', () => {
  // One candidate applying for 30 jobs, all under Mike Torres, all stuck: each row carries 29 "Also applied for" notes.
  const rows = [];
  for (let j = 0; j < 30; j++) rows.push(`Pat Many,pat@x.com,Job number ${j + 1},Mike Torres,Offer Sent,2026-11-${String(10 + (j % 15)).padStart(2, '0')},`);
  const r = run(rowsCsv(rows));
  const p = X.buildPdf(model(r, 'Mike Torres'));
  const pages = pdfPages(p.data);
  const below = [];
  pages.forEach((ops, i) => ops.forEach((o) => { if (o.y < 30 && !/^Page \d+ of/.test(o.text)) below.push('p' + (i + 1) + ' y=' + o.y + ' "' + o.text.slice(0, 30) + '"'); }));
  return { pass: !below.length, expected: 'all text above the bottom margin (y >= 36)', actual: below.length ? below.length + ' text lines below the margin / off the page, e.g. ' + below.slice(0, 3).join('; ') + ' (pages=' + p.pages + ')' : 'none (pages=' + p.pages + ')' };
});

t('X-10b', 'PDF', 'Smallest number of other-job notes that pushes one row off the page', () => {
  let found = null;
  for (let n = 2; n <= 40 && !found; n++) {
    const rows = [];
    for (let j = 0; j < n; j++) rows.push(`Pat Many,pat@x.com,Job number ${j + 1},Mike Torres,Offer Sent,2026-11-10,`);
    const pages = pdfPages(X.buildPdf(model(run(rowsCsv(rows)), 'Mike Torres')).data);
    if (pages.some((ops) => ops.some((o) => o.y < 30 && !/^Page/.test(o.text)))) found = n;
  }
  return { pass: found === null, info: true, expected: 'never', actual: found ? 'from ' + found + ' applications by the same person under one manager' : 'not reached up to 40' };
});

t('X-11', 'PDF', 'Manager with no candidates left (only finished ones): PDF says so, valid', () => {
  const r = run(rowsCsv(['A B,a@x.com,Plumber,Mike Torres,Rejected,2026-11-10,', 'C D,c@x.com,Office Assistant,Dana Wu,Offer Sent,2026-11-10,']));
  const mt = r.managers.find((m) => m.name === 'Mike Torres');
  if (!mt) return { pass: true, expected: '-', actual: 'Mike Torres not in managers list (no email)' };
  const em = Core.emailModel(mt, r.reportDate, {});
  const p = X.buildPdf(em);
  return { pass: !pdfValidate(p.data).length, info: true, expected: 'valid PDF', actual: 'Mike Torres IS in result.managers with 0 stuck/0 on track/0 review; subject "' + em.subject + '"; PDF text: ' + JSON.stringify(pdfPages(p.data).map(pageText).join(' ').slice(0, 160)) };
});

// ================================================================== picture content (buildDoc with the 40-row cap)
function capCase(nStuck, nOn) {
  const r = run(stuckFile(nStuck, nOn));
  const em = model(r, 'Mike Torres');
  const doc = X.buildDoc(em, { maxRows: X.IMAGE_MAX_ROWS });
  const tables = doc.filter((i) => i.type === 'table');
  const paras = doc.filter((i) => i.type === 'para').map((i) => i.text);
  return { em, tables, paras };
}
t('X-12', 'Picture', 'Exactly 40 stuck: 40 rows, no "Showing…" line', () => {
  const c = capCase(40, 0);
  return { pass: c.tables[0].rows.length === 40 && !c.paras.some((p) => /^Showing/.test(p)), expected: '40 rows, no "Showing" line', actual: c.tables[0].rows.length + ' rows; paras=' + JSON.stringify(c.paras) };
});
t('X-13', 'Picture', '41 stuck: 40 rows, the 40 MOST overdue, plus "Showing the 40 most overdue of 41"', () => {
  const c = capCase(41, 0);
  const shown = c.tables[0].rows.map((row) => row[1][0].text);
  const leastOverdue = c.em.stuck[40].name;
  return { pass: c.tables[0].rows.length === 40 && shown.indexOf(leastOverdue) === -1 && c.paras.some((p) => p === 'Showing the 40 most overdue of 41. The full list is in the attached PDF.'),
    expected: '40 rows, least overdue (' + leastOverdue + ') left out, "Showing" line', actual: c.tables[0].rows.length + ' rows; first=' + shown[0] + '; paras=' + JSON.stringify(c.paras) };
});
t('X-14', 'Picture', '0 stuck, 3 on track: on-track table only, no empty stuck table', () => {
  const c = capCase(0, 3);
  return { pass: c.tables.length === 1 && c.tables[0].cols[0].label === 'Candidate' && c.tables[0].rows.length === 3, expected: '1 table (on track, 3 rows)', actual: c.tables.length + ' tables; subject=' + c.em.subject };
});
t('X-15', 'Picture', '45 on track: capped at 40 with "Showing 40 of 45 on track"', () => {
  const c = capCase(0, 45);
  return { pass: c.tables[0].rows.length === 40 && c.paras.some((p) => /^Showing 40 of 45 on track/.test(p)), expected: '40 rows + line', actual: c.tables[0].rows.length + ' rows; ' + JSON.stringify(c.paras) };
});
t('X-16', 'Picture', 'The PDF (no cap) holds all 41 when the picture shows 40', () => {
  const r = run(stuckFile(41, 0));
  const txt = pdfPages(X.buildPdf(model(r, 'Mike Torres')).data).map(pageText).join(' ');
  const missing = []; for (let i = 1; i <= 41; i++) if (txt.indexOf('Cand ' + String(i).padStart(3, '0')) === -1) missing.push(i);
  return { pass: !missing.length, expected: 'all 41', actual: missing.length ? 'missing ' + missing.join(',') : 'all 41' };
});

// ================================================================== .eml
function emlFor(em, pdfName) {
  const pdf = X.buildPdf(em);
  const png = '\x89PNG\r\n\x1a\n' + crypto.randomBytes(300).toString('latin1');
  const eml = X.buildEml(em, png, { width: 1000, height: 600 }, pdf.data, pdfName || 'Follow-up list - ' + em.managerName + ' - 2026-12-12.pdf', btoa);
  return { eml, pdf, png };
}
t('X-20', 'EML', 'Structure: mixed[alternative[text/plain, related[text/html, image/png]], application/pdf]; all boundaries closed', () => {
  const em = Core.emailModel(sample.managers.find((m) => m.name === 'Dana Wu'), sample.reportDate, { to: 'dana@example.com', signature: 'Office' });
  const { eml } = emlFor(em);
  const m = parseMime(eml);
  const closed = m.closed && m.parts[0].closed && m.parts[0].parts[1].closed;
  return { pass: shape(m) === 'multipart/mixed[multipart/alternative[text/plain, multipart/related[text/html, image/png]], application/pdf]' && closed, expected: 'that shape', actual: shape(m) + ' closed=' + closed };
});
t('X-21', 'EML', 'Parts decode: PDF and PNG byte-identical, HTML refers to the picture by its Content-ID, text part is UTF-8 with every stuck name', () => {
  const em = Core.emailModel(sample.managers.find((m) => m.name === 'Dana Wu'), sample.reportDate, { to: 'dana@example.com' });
  const { eml, pdf, png } = emlFor(em);
  const m = parseMime(eml);
  const plain = m.parts[0].parts[0].bytes.toString('utf8');
  const html = m.parts[0].parts[1].parts[0].bytes.toString('utf8');
  const img = m.parts[0].parts[1].parts[1];
  const cid = (img.headers['content-id'] || '').replace(/[<>]/g, '');
  const ok = Buffer.from(pdf.data, 'latin1').equals(m.parts[1].bytes) && Buffer.from(png, 'latin1').equals(img.bytes) &&
    html.includes('src="cid:' + cid + '"') && em.stuck.every((r) => plain.includes(r.name));
  return { pass: ok, expected: 'all true', actual: 'pdfSame=' + Buffer.from(pdf.data, 'latin1').equals(m.parts[1].bytes) + ' pngSame=' + Buffer.from(png, 'latin1').equals(img.bytes) + ' cid=' + cid + ' htmlRefersCid=' + html.includes('cid:' + cid) + ' plainHasNames=' + em.stuck.every((r) => plain.includes(r.name)) };
});
t('X-22', 'EML', 'Line endings and lengths: CRLF only, no line over 998 characters (RFC 5322)', () => {
  const em = Core.emailModel(big.managers[0], big.reportDate, { to: 'x@y.com' });
  const { eml } = emlFor(em);
  const bareLf = (eml.match(/[^\r]\n/g) || []).length;
  const longest = Math.max.apply(null, eml.split('\r\n').map((l) => l.length));
  return { pass: !bareLf && longest <= 998, expected: '0 bare LF, longest <= 998', actual: 'bare LF=' + bareLf + ' longest=' + longest + ' size=' + (eml.length / 1048576).toFixed(1) + ' MB' };
});
t('X-23', 'EML', 'Top-level headers present: To, Subject, X-Unsent, MIME-Version (and noting Date/From)', () => {
  const em = Core.emailModel(sample.managers[0], sample.reportDate, { to: 'dana@example.com' });
  const m = parseMime(emlFor(em).eml);
  const h = m.headers;
  return { pass: h.to === 'dana@example.com' && /^Follow-up needed/.test(h.subject) && h['x-unsent'] === '1' && h['mime-version'] === '1.0',
    expected: 'To/Subject/X-Unsent/MIME-Version', actual: JSON.stringify({ to: h.to, subject: h.subject, xUnsent: h['x-unsent'], date: h.date || '(none)', from: h.from || '(none)' }) };
});
t('X-24', 'EML', 'Manager name containing a double quote (nickname, e.g. Michael "Mike" Torres) keeps the PDF attachment header valid', () => {
  const r = run(rowsCsv(['A B,a@x.com,Plumber,"Michael ""Mike"" Torres",Offer Sent,2026-11-10,']));
  const name = r.managers[0].name;
  const em = model(r, name, { to: 'mike@x.com' });
  // The app builds the file name exactly like this (app.js emailAssets).
  const pdfName = 'Follow-up list - ' + name + ' - 2026-12-12.pdf';
  const m = parseMime(emlFor(em, pdfName).eml);
  const disp = m.parts[1].headers['content-disposition'];
  const fn = (/filename="([^"]*)"/.exec(disp) || [])[1];
  return { pass: fn === pdfName, expected: 'filename parameter = ' + pdfName, actual: 'Content-Disposition: ' + disp + ' → a mail reader takes filename=' + JSON.stringify(fn) };
});
t('X-25', 'EML', 'Non-ASCII manager name: attachment file name is encoded for mail headers (RFC 2231/2047), not raw 8-bit', () => {
  const r = run(rowsCsv(['A B,a@x.com,Plumber,José Peña,Offer Sent,2026-11-10,']));
  const name = r.managers[0].name;
  const em = model(r, name, { to: 'jose@x.com' });
  const eml = emlFor(em, 'Follow-up list - ' + name + ' - 2026-12-12.pdf').eml;
  const bytes = Buffer.from(eml, 'utf8');   // the browser saves the string as UTF-8
  const headerLines = eml.split('\r\n').filter((l) => /^(Content-|To:|Subject:)/.test(l) && /[^\x00-\x7f]/.test(l));
  return { pass: !headerLines.length, expected: 'no raw non-ASCII in headers', actual: headerLines.length ? 'raw UTF-8 in: ' + headerLines.join(' | ') + ' (' + bytes.length + ' bytes)' : 'none' };
});
t('X-26', 'EML', 'Addresses with "+" and an apostrophe go into To unchanged', () => {
  const em = Core.emailModel(sample.managers[0], sample.reportDate, { to: "o'neil+hr@example.com" });
  const m = parseMime(emlFor(em).eml);
  return { pass: m.headers.to === "o'neil+hr@example.com", expected: "o'neil+hr@example.com", actual: m.headers.to };
});
t('X-27', 'EML', 'No address saved: the file still opens as a draft with an empty To', () => {
  const em = Core.emailModel(sample.managers[0], sample.reportDate, {});
  const raw = emlFor(em).eml;
  return { pass: /^To: \r\n/.test(raw), info: true, expected: '"To: " empty', actual: JSON.stringify(raw.slice(0, 30)) };
});

// ================================================================== email words (§17, §19)
t('X-30', 'Email', '§17 plain-text line format "Interview Requested since 11 Nov 2026, 31d, 28d overdue" on the sample', () => {
  const body = Core.buildEmail(sample.managers.find((m) => m.name === 'Dana Wu'), sample.reportDate, {}).body + Core.buildEmail(sample.managers.find((m) => m.name === 'Mike Torres'), sample.reportDate, {}).body;
  const lines = body.split('\n').filter((l) => /^\d+\. /.test(l));
  const bad = lines.filter((l) => !/ \| [A-Za-z ]+ since \d{1,2} [A-Z][a-z]{2} \d{4}\*?, \d+d(, \d+d overdue)? \| /.test(l));
  return { pass: lines.length > 0 && !bad.length, expected: 'every numbered line in that format', actual: lines.length + ' lines; bad=' + JSON.stringify(bad.slice(0, 2)) + '; e.g. ' + lines[0] };
});
t('X-31', 'Email', '§17 typed-in date gets "*" and the footnote in text, model, picture doc and PDF', () => {
  const r0 = run(read('data/sample.csv'));
  const lena = r0.applications.find((a) => a.name === 'Lena Lee' && !a.date);
  const r = run(read('data/sample.csv'), { overrides: { [lena.key]: { date: '2026-11-20' } } });
  const m = r.managers.find((x) => x.name === lena.assignedManager || x.name === 'Mike Torres');
  const em = Core.emailModel(m, r.reportDate, {});
  const txt = pdfPages(X.buildPdf(em).data).map(pageText).join(' ');
  const body = Core.buildEmail(m, r.reportDate, {}).body;
  const ok = /20 Nov 2026\*/.test(body) && /\* Status date added by the office/.test(body) && /20 Nov 2026\*/.test(txt) && /\* Status date added by the office/.test(txt);
  return { pass: ok, expected: 'star + footnote everywhere', actual: 'body star=' + /20 Nov 2026\*/.test(body) + ' pdf star=' + /20 Nov 2026\*/.test(txt) + ' pdf footnote=' + /\* Status date added/.test(txt) + ' (Lena outcome ' + r.applications.find((a) => a.key === lena.key).outcome + ')' };
});

// ================================================================== 12,000 rows
t('X-40', 'Large', '12,000-row file: PDF for every manager: time, pages, structure, every stuck row (by unique email) and every on-track row present', () => {
  const out = []; let allOk = true;
  big.managers.forEach((m) => {
    const em = Core.emailModel(m, big.reportDate, {});
    const t0 = process.hrtime.bigint();
    const p = X.buildPdf(em);
    const ms = Number(process.hrtime.bigint() - t0) / 1e6;
    const errs = pdfValidate(p.data);
    const pages = pdfPages(p.data);
    const all = pages.map(pageText).join(' ');
    const missingStuck = em.stuck.filter((r) => all.indexOf(r.email) === -1).length;
    const onTrackRows = pages.reduce((n, ops) => n + ops.filter((o) => / left$|^last day$/.test(o.text)).length, 0);
    const ok = !errs.length && !missingStuck && onTrackRows === em.onTrack.length;
    if (!ok) allOk = false;
    out.push(`${m.name}: stuck=${em.stuck.length} onTrack=${em.onTrack.length} pages=${p.pages} ${ms.toFixed(0)}ms size=${(p.data.length / 1048576).toFixed(1)}MB errs=${errs.length} missingStuck=${missingStuck} onTrackRows=${onTrackRows}`);
  });
  return { pass: allOk, expected: 'valid, complete', actual: out.join(' || ') };
});

// ------------------------------------------------------------------ report
const pad = (s, n) => (s + ' '.repeat(n)).slice(0, n);
results.forEach((r) => {
  const tag = r.info ? 'INFO' : r.pass ? 'PASS' : 'FAIL';
  console.log(`${pad(tag, 5)} ${pad(r.id, 6)} [${r.area}] ${r.desc}`);
  console.log(`        expected: ${r.expected}`);
  console.log(`        actual:   ${r.actual}`);
});
const tally = {}; results.forEach((r) => { const k = r.info ? 'INFO' : r.pass ? 'PASS' : 'FAIL'; tally[k] = (tally[k] || 0) + 1; });
const h = (f) => crypto.createHash('sha256').update(fs.readFileSync(path.join(ROOT, f))).digest('hex').slice(0, 12);
console.log('\nBuild: core.js ' + h('src/core.js') + ' export.js ' + h('src/export.js') + '  run ' + new Date().toISOString());
console.log('TOTAL ' + results.length + ' ' + JSON.stringify(tally));
