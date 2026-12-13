// Shared helpers for QA round 3: an independent PDF reader and MIME (.eml) parser.
'use strict';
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


module.exports = { pdfValidate, pdfPages, pageText, parseMime, shape, unpdf };
