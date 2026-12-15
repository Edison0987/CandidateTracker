/*
 * Email attachments built in the browser, with no libraries and no server:
 *   - a picture (PNG) of a manager's follow-up table, for the body of the email;
 *   - a PDF of the same list (every candidate, paginated), to attach;
 *   - a ready-to-send email file (.eml) holding both. Opened in a desktop email app
 *     (Outlook, Thunderbird, Apple Mail) it shows as a new message: To, Subject,
 *     greeting, the picture and the PDF already attached.
 *
 * Input is Core.emailModel(...). The layout, the PDF and the .eml are plain JavaScript
 * (tested in Node); only the picture needs a browser canvas.
 */
(function (root, factory) {
  var api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.StuckExport = api;
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  var COLORS = { ink: '#1d2430', muted: '#5b6577', red: '#a4262c', amber: '#9a5b00', green: '#1d7a46',
    link: '#2457c5', head: '#f1f3f6', line: '#e6e9ee', strong: '#d5dae2' };
  var IMAGE_MAX_ROWS = 40;   // the picture shows the most overdue; the PDF has everyone

  // ---------------------------------------------------------------- content
  /** The page content as blocks: title, paragraphs and tables (cells = lists of text runs). */
  function buildDoc(model, opts) {
    opts = opts || {};
    var maxRows = opts.maxRows || Infinity;
    var items = [];
    items.push({ type: 'title', text: 'Follow-up list: ' + model.managerName });
    items.push({ type: 'para', text: 'As of ' + model.asOf + ' · ' + model.stuck.length + ' need a next step' +
      (model.onTrack.length ? ' · ' + model.onTrack.length + ' on track' : ''), color: 'muted', size: 'small' });
    if (model.stuck.length) {
      var shown = model.stuck.slice(0, maxRows);
      items.push({ type: 'heading', text: 'Need a next step (most overdue first)' });
      items.push({ type: 'table',
        cols: [{ label: '#', w: 0.035 }, { label: 'Candidate', w: 0.245 }, { label: 'Job', w: 0.13 }, { label: 'Status', w: 0.13 },
          { label: 'Status date', w: 0.1 }, { label: 'Total wait time', w: 0.09 }, { label: 'Overdue by', w: 0.085 }, { label: 'Next step', w: 0.185 }],
        rows: shown.map(function (r) {
          var cand = [{ text: r.name, bold: true }];
          if (r.email) cand.push({ text: r.email, size: 'small', color: 'link' });
          if (r.notes && r.notes.length) cand.push({ text: r.notes.join('; '), size: 'small', color: 'amber' });
          return [[{ text: String(r.n), color: 'muted' }], cand, [{ text: r.job }], [{ text: r.status }], [{ text: r.statusDate }],
            [{ text: r.wait }], [r.undated ? { text: r.overdue } : { text: r.overdue, bold: true, color: 'red' }], [{ text: r.next }]];
        }) });
      if (model.stuck.length > shown.length) {
        items.push({ type: 'para', text: 'Showing the ' + shown.length + ' most overdue of ' + model.stuck.length + '. The full list is in the attached PDF.', color: 'muted', size: 'small' });
      }
    }
    if (model.onTrack.length) {
      var ot = model.onTrack.slice(0, maxRows);
      items.push({ type: 'heading', text: 'On track (no action needed yet; least time left first)' });
      items.push({ type: 'table',
        cols: [{ label: 'Candidate', w: 0.27 }, { label: 'Job', w: 0.2 }, { label: 'Status', w: 0.18 }, { label: 'Status date', w: 0.12 },
          { label: 'Total wait time', w: 0.11 }, { label: 'Time left', w: 0.12 }],
        rows: ot.map(function (r) {
          var cand = [{ text: r.name }];
          if (r.notes && r.notes.length) cand.push({ text: r.notes.join('; '), size: 'small', color: 'amber' });
          return [cand, [{ text: r.job }], [{ text: r.status }], [{ text: r.statusDate }], [{ text: r.wait }], [{ text: r.left, color: 'green' }]];
        }) });
      if (model.onTrack.length > ot.length) items.push({ type: 'para', text: 'Showing ' + ot.length + ' of ' + model.onTrack.length + ' on track. The full list is in the attached PDF.', color: 'muted', size: 'small' });
    }
    if (!model.stuck.length && !model.onTrack.length) items.push({ type: 'para', text: 'No candidates need a next step.' });
    if (model.typedNote) items.push({ type: 'para', text: model.typedNote, color: 'muted', size: 'small' });
    if (opts.withReview && model.reviewLine) items.push({ type: 'para', text: model.reviewLine, color: 'muted', size: 'small' });
    return items;
  }

  // ---------------------------------------------------------------- layout
  function wrap(text, maxW, measure, size, bold) {
    var words = String(text).split(/\s+/).filter(Boolean);
    var lines = [], cur = '';
    words.forEach(function (w) {
      var tryLine = cur ? cur + ' ' + w : w;
      if (measure(tryLine, size, bold) <= maxW || !cur) {
        // A single word wider than the column is broken by characters.
        if (!cur && measure(w, size, bold) > maxW) {
          var part = '';
          for (var i = 0; i < w.length; i++) {
            if (measure(part + w[i], size, bold) > maxW && part) { lines.push(part); part = ''; }
            part += w[i];
          }
          cur = part;
        } else cur = tryLine;
      } else { lines.push(cur); cur = w; }
    });
    if (cur) lines.push(cur);
    return lines.length ? lines : [''];
  }

  /**
   * Lays the blocks out into pages of drawing operations.
   * o: { width, pageHeight (Infinity = one long page), margin, pad, sizes: {normal, small, title, heading}, measure(text, size, bold) }
   * Returns [{ ops: [...], height }]; ops are { op: 'text', x, y (baseline), text, size, bold, color } | { op: 'rect', ... } | { op: 'line', ... }.
   */
  function layout(items, o) {
    var pages = [];
    var page, y;
    var bottom = o.pageHeight - o.margin;
    function newPage() { page = { ops: [], height: 0 }; pages.push(page); y = o.margin; }
    function lh(size) { return Math.round(size * 1.35 * 100) / 100; }
    newPage();
    function textLines(text, x, maxW, size, bold, color) {
      wrap(text, maxW, o.measure, size, bold).forEach(function (line) {
        if (y + lh(size) > bottom) newPage();
        page.ops.push({ op: 'text', x: x, y: y + size, text: line, size: size, bold: bold, color: COLORS[color || 'ink'] });
        y += lh(size);
      });
    }
    var innerW = o.width - 2 * o.margin;
    items.forEach(function (it) {
      if (it.type === 'title') { textLines(it.text, o.margin, innerW, o.sizes.title, true); y += 2; }
      else if (it.type === 'heading') { y += o.sizes.normal * 0.8; textLines(it.text, o.margin, innerW, o.sizes.heading, true); y += 4; }
      else if (it.type === 'para') { y += 4; textLines(it.text, o.margin, innerW, o.sizes[it.size || 'normal'], false, it.color); }
      else if (it.type === 'table') {
        var xs = [], x = o.margin;
        it.cols.forEach(function (c) { xs.push(x); x += c.w * innerW; });
        var widths = it.cols.map(function (c) { return c.w * innerW; });
        function cellLines(cell, ci) {
          var out = [];
          cell.forEach(function (run) {
            var size = o.sizes[run.size || 'normal'];
            wrap(run.text, widths[ci] - 2 * o.pad, o.measure, size, !!run.bold).forEach(function (l) {
              out.push({ text: l, size: size, bold: !!run.bold, color: COLORS[run.color || 'ink'] });
            });
          });
          return out;
        }
        function heightOf(cells) {
          return Math.max.apply(null, cells.map(function (ls) { return ls.reduce(function (h, l) { return h + lh(l.size); }, 0); })) + 2 * o.pad;
        }
        var head = it.cols.map(function (c, ci) { return cellLines([{ text: c.label, size: 'small', bold: true, color: 'muted' }], ci); });
        var headH = heightOf(head);
        function drawRow(cells, h, isHead) {
          if (isHead) page.ops.push({ op: 'rect', x: o.margin, y: y, w: innerW, h: h, fill: COLORS.head });
          cells.forEach(function (ls, ci) {
            var ty = y + o.pad;
            ls.forEach(function (l) {
              page.ops.push({ op: 'text', x: xs[ci] + o.pad, y: ty + l.size, text: l.text, size: l.size, bold: l.bold, color: l.color });
              ty += lh(l.size);
            });
          });
          y += h;
          page.ops.push({ op: 'line', x1: o.margin, y1: y, x2: o.margin + innerW, y2: y, color: isHead ? COLORS.strong : COLORS.line });
        }
        if (y + headH * 2 > bottom) newPage();
        drawRow(head, headH, true);
        it.rows.forEach(function (row) {
          var cells = row.map(cellLines);
          var h = heightOf(cells);
          if (y + h > bottom) { newPage(); drawRow(head, headH, true); }   // header repeats on each page
          drawRow(cells, h, false);
        });
      }
    });
    pages.forEach(function (p) { p.height = p === page ? y + o.margin : o.pageHeight; });
    return pages;
  }

  // ---------------------------------------------------------------- PDF
  // Widths (per 1000) of the PDF standard fonts Helvetica / Helvetica-Bold, characters 32-126.
  var HELV = [278, 278, 355, 556, 556, 889, 667, 191, 333, 333, 389, 584, 278, 333, 278, 278, 556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 278, 278, 584, 584, 584, 556,
    1015, 667, 667, 722, 722, 667, 611, 778, 722, 278, 500, 667, 556, 833, 722, 778, 667, 778, 722, 667, 611, 722, 667, 944, 667, 667, 611, 278, 278, 278, 469, 556,
    333, 556, 556, 500, 556, 556, 278, 556, 556, 222, 222, 500, 222, 833, 556, 556, 556, 556, 333, 500, 278, 556, 500, 722, 500, 500, 500, 334, 260, 334, 584];
  var HELVB = [278, 333, 474, 556, 556, 889, 722, 238, 333, 333, 389, 584, 278, 333, 278, 278, 556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 333, 333, 584, 584, 584, 611,
    975, 722, 722, 722, 722, 667, 611, 778, 722, 278, 556, 722, 611, 833, 722, 778, 667, 778, 722, 667, 611, 722, 667, 944, 667, 667, 611, 333, 278, 333, 584, 556,
    333, 556, 611, 556, 611, 556, 333, 611, 611, 278, 278, 556, 278, 889, 611, 611, 611, 611, 389, 556, 333, 611, 556, 778, 556, 556, 500, 389, 280, 389, 584];
  // Characters outside ASCII and Latin-1 that the PDF's WinAnsi encoding has (code in the font):
  // the whole 128-159 range of Windows-1252, so Š, Ž, Œ, Ÿ (Czech, Slovak, French names) print as themselves.
  var WINANSI = { '€': 128, '‚': 130, 'ƒ': 131, '„': 132, '…': 133, '†': 134, '‡': 135, 'ˆ': 136, '‰': 137, 'Š': 138, '‹': 139, 'Œ': 140,
    'Ž': 142, '‘': 145, '’': 146, '“': 147, '”': 148, '•': 149, '–': 150, '—': 151, '˜': 152, '™': 153, 'š': 154, '›': 155, 'œ': 156,
    'ž': 158, 'Ÿ': 159 };
  // Letters the standard fonts can't show, written without their accent instead of "?" (Łukasz -> Lukasz).
  var PLAIN = { 'Ł': 'L', 'ł': 'l', 'Đ': 'D', 'đ': 'd', 'Ħ': 'H', 'ħ': 'h', 'ı': 'i', 'Ŀ': 'L', 'ŀ': 'l', 'Ŧ': 'T', 'ŧ': 't', 'Ŋ': 'N', 'ŋ': 'n', 'ĸ': 'k' };
  function pdfCode(ch) {
    var c = ch.charCodeAt(0);
    if (c >= 32 && c <= 126) return c;
    if (WINANSI[ch]) return WINANSI[ch];
    if (c >= 160 && c <= 255) return c;
    return null;
  }
  /** The text as the PDF fonts can show it: exact where possible, else without accents, else "?". */
  function pdfSafe(s) {
    var out = '';
    for (var i = 0; i < s.length; i++) {
      var ch = s[i];
      if (pdfCode(ch) !== null) { out += ch; continue; }
      if (PLAIN[ch]) { out += PLAIN[ch]; continue; }
      var base = typeof ch.normalize === 'function' ? ch.normalize('NFD').replace(/[\u0300-\u036f]/g, '') : '';
      if (base && base !== ch && Array.prototype.every.call(base, function (b) { return pdfCode(b) !== null; })) { out += base; continue; }
      var cp = s.codePointAt(i);
      if (cp > 0xffff) i++;   // one "?" for an emoji, not two
      out += '?';
    }
    return out;
  }
  function charWidth(ch, bold) {
    var c = ch.charCodeAt(0);
    if (c >= 32 && c <= 126) return (bold ? HELVB : HELV)[c - 32];
    if (ch === '—') return 1000;
    if (ch === '·' || ch === '–') return ch === '·' ? 278 : 556;
    return 556;
  }
  function pdfMeasure(text, size, bold) {
    var w = 0;
    for (var i = 0; i < text.length; i++) w += charWidth(text[i], bold);
    return w * size / 1000;
  }
  function pdfText(s) {
    var out = '';
    for (var i = 0; i < s.length; i++) {
      var ch = s[i], c = s.charCodeAt(i);
      if (ch === '\\' || ch === '(' || ch === ')') out += '\\' + ch;
      else if (c >= 32 && c <= 126) out += ch;
      else {
        var code = pdfCode(ch) || 63;   // 63 = "?" (pdfSafe has already replaced what it could)
        out += '\\' + ('00' + code.toString(8)).slice(-3);
      }
    }
    return out;
  }
  function rgb(hex) {
    var n = parseInt(hex.slice(1), 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255].map(function (v) { return (v / 255).toFixed(3); }).join(' ');
  }
  function num(v) { return (Math.round(v * 100) / 100).toString(); }

  /** The whole list as a PDF (landscape Letter, every candidate). Returns a binary string (one char per byte). */
  /** Names (and other text) in the model that the PDF fonts can't show exactly: [{ text, shown }]. */
  function pdfReplacements(model) {
    var seen = {}, out = [];
    function check(t) { t = String(t || ''); if (!seen[t] && pdfSafe(t) !== t) { seen[t] = true; out.push({ text: t, shown: pdfSafe(t) }); } }
    check(model.managerName);
    model.stuck.forEach(function (r) { check(r.name); check(r.job); (r.notes || []).forEach(check); });
    model.onTrack.forEach(function (r) { check(r.name); check(r.job); (r.notes || []).forEach(check); });
    check(model.reviewLine);
    return out;
  }

  function buildPdf(model) {
    var W = 792, H = 612;
    var items = buildDoc(model, { withReview: true });
    var replaced = pdfReplacements(model);
    if (replaced.length) {
      // Say so in the PDF itself, so a manager reading only the attachment knows.
      items.splice(2, 0, { type: 'para', color: 'amber', size: 'small',
        text: 'Some names contain letters this PDF cannot show, so they are written without accents or as "?" here. ' +
          'The picture in the email shows them exactly.' });
    }
    items = items.map(function (it) {
      if (it.text !== undefined) return Object.assign({}, it, { text: pdfSafe(it.text) });
      if (it.type === 'table') return Object.assign({}, it, { rows: it.rows.map(function (row) { return row.map(function (cell) { return cell.map(function (run) { return Object.assign({}, run, { text: pdfSafe(run.text) }); }); }); }) });
      return it;
    });
    var pages = layout(items, {
      width: W, pageHeight: H, margin: 36, pad: 4, measure: pdfMeasure,
      sizes: { normal: 8.5, small: 7.5, title: 14, heading: 10 }
    });
    var objs = [];   // index + 1 = object number
    function add(s) { objs.push(s); return objs.length; }
    var catalog = add(null), pagesObj = add(null);
    var f1 = add('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>');
    var f2 = add('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>');
    var kids = [];
    pages.forEach(function (p, pi) {
      var c = [];
      p.ops.forEach(function (op) {
        if (op.op === 'rect') c.push(rgb(op.fill) + ' rg ' + num(op.x) + ' ' + num(H - op.y - op.h) + ' ' + num(op.w) + ' ' + num(op.h) + ' re f');
        else if (op.op === 'line') c.push(rgb(op.color) + ' RG 0.6 w ' + num(op.x1) + ' ' + num(H - op.y1) + ' m ' + num(op.x2) + ' ' + num(H - op.y2) + ' l S');
        else c.push('BT /' + (op.bold ? 'F2' : 'F1') + ' ' + num(op.size) + ' Tf ' + rgb(op.color) + ' rg ' + num(op.x) + ' ' + num(H - op.y) + ' Td (' + pdfText(op.text) + ') Tj ET');
      });
      var footer = 'Page ' + (pi + 1) + ' of ' + pages.length;
      c.push('BT /F1 7 Tf ' + rgb(COLORS.muted) + ' rg ' + num(W - 36 - pdfMeasure(footer, 7, false)) + ' 20 Td (' + footer + ') Tj ET');
      var stream = c.join('\n');
      var content = add('<< /Length ' + stream.length + ' >>\nstream\n' + stream + '\nendstream');
      kids.push(add('<< /Type /Page /Parent ' + pagesObj + ' 0 R /MediaBox [0 0 ' + W + ' ' + H + '] /Resources << /Font << /F1 ' + f1 + ' 0 R /F2 ' + f2 + ' 0 R >> >> /Contents ' + content + ' 0 R >>'));
    });
    objs[catalog - 1] = '<< /Type /Catalog /Pages ' + pagesObj + ' 0 R >>';
    objs[pagesObj - 1] = '<< /Type /Pages /Kids [' + kids.map(function (k) { return k + ' 0 R'; }).join(' ') + '] /Count ' + kids.length + ' >>';
    var info = add('<< /Title (' + pdfText(pdfSafe('Follow-up list: ' + model.managerName + ' (' + model.asOf + ')')) + ') /Producer (Pulse) >>');
    var out = '%PDF-1.4\n%\xE2\xE3\xCF\xD3\n';
    var offsets = [];
    objs.forEach(function (o, i) { offsets.push(out.length); out += (i + 1) + ' 0 obj\n' + o + '\nendobj\n'; });
    var xref = out.length;
    out += 'xref\n0 ' + (objs.length + 1) + '\n0000000000 65535 f \n' +
      offsets.map(function (n) { return ('0000000000' + n).slice(-10) + ' 00000 n \n'; }).join('') +
      'trailer\n<< /Size ' + (objs.length + 1) + ' /Root ' + catalog + ' 0 R /Info ' + info + ' 0 R >>\nstartxref\n' + xref + '\n%%EOF\n';
    return { data: out, pages: pages.length, replaced: replaced };
  }

  // ---------------------------------------------------------------- picture (browser only)
  /** Draws the table on a canvas. Returns the canvas (2x pixels for sharp text) and its display width. */
  function drawTableImage(model, doc, scale) {
    var CSS_W = 1000, SCALE = scale || 2;
    var canvas = doc.createElement('canvas');
    var ctx = canvas.getContext('2d');
    function font(size, bold) { return (bold ? 'bold ' : '') + size + 'px Arial, Helvetica, sans-serif'; }
    function measure(text, size, bold) { ctx.font = font(size, bold); return ctx.measureText(text).width; }
    var pages = layout(buildDoc(model, { maxRows: IMAGE_MAX_ROWS }), {
      width: CSS_W, pageHeight: Infinity, margin: 16, pad: 7, measure: measure,
      sizes: { normal: 14, small: 12, title: 18, heading: 14 }
    });
    var p = pages[0];
    canvas.width = CSS_W * SCALE; canvas.height = Math.ceil(p.height) * SCALE;
    ctx.scale(SCALE, SCALE);
    ctx.fillStyle = '#ffffff'; ctx.fillRect(0, 0, CSS_W, p.height);
    p.ops.forEach(function (op) {
      if (op.op === 'rect') { ctx.fillStyle = op.fill; ctx.fillRect(op.x, op.y, op.w, op.h); }
      else if (op.op === 'line') { ctx.strokeStyle = op.color; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(op.x1, op.y1 + 0.5); ctx.lineTo(op.x2, op.y2 + 0.5); ctx.stroke(); }
      else { ctx.font = font(op.size, op.bold); ctx.fillStyle = op.color; ctx.fillText(op.text, op.x, op.y); }
    });
    return { canvas: canvas, width: CSS_W, height: Math.ceil(p.height) };
  }

  // ---------------------------------------------------------------- email body (picture version)
  function esc(s) { return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
  /** Greeting, intro, the picture, the "also checking" line and the sign-off. imgSrc: data: URL or cid:. */
  function imageEmailHtml(model, imgSrc, size, withPdfLine) {
    var font = 'font-family:Arial,Helvetica,sans-serif;font-size:14px;color:#1d2430;';
    var alt = 'Follow-up list for ' + model.managerName + ': ' + model.stuck.length + ' need a next step' +
      (model.stuck.length && !model.stuck[0].undated ? ', most overdue ' + model.stuck[0].name + ' (' + model.stuck[0].overdue + ')' : '');
    return '<div style="' + font + '">' +
      '<p style="margin:0 0 10px;">' + esc(model.hi) + '</p>' +
      '<p style="margin:0 0 12px;">' + esc(model.intro) + '</p>' +
      '<img src="' + imgSrc + '" alt="' + esc(alt) + '" width="' + size.width + '" style="display:block;width:100%;max-width:' + size.width + 'px;height:auto;border:1px solid #e6e9ee;">' +
      (model.reviewLine ? '<p style="margin:12px 0 0;color:#5b6577;font-size:13px;">' + esc(model.reviewLine) + '</p>' : '') +
      (withPdfLine ? '<p style="margin:12px 0 0;color:#5b6577;font-size:13px;">The same list is attached as a PDF.</p>' : '') +
      '<p style="margin:14px 0 0;">Thanks,' + (model.signature ? '<br>' + esc(model.signature) : '') + '</p></div>';
  }

  // ---------------------------------------------------------------- .eml (ready-to-send draft)
  function b64(bin, btoaFn) {
    var s = btoaFn(bin);
    return s.replace(/.{1,76}/g, function (l) { return l + '\r\n'; });
  }
  function utf8Bin(str) { return unescape(encodeURIComponent(str)); }
  function headerWord(str, btoaFn) {
    return /^[\x20-\x7e]*$/.test(str) ? str : '=?UTF-8?B?' + btoaFn(utf8Bin(str)) + '?=';
  }
  /**
   * A draft email with the picture inside the body and the PDF attached.
   * X-Unsent: 1 makes Outlook open it as a new message ready to send.
   * pngBin / pdfBin: binary strings. btoaFn: base64 of a binary string (window.btoa in the browser).
   */
  function buildEml(model, pngBin, size, pdfBin, pdfName, btoaFn) {
    var B1 = '----=_mixed_' + Date.now().toString(36), B2 = '----=_alt_' + Date.now().toString(36), B3 = '----=_rel_' + Date.now().toString(36);
    var html = '<!DOCTYPE html><html><head><meta charset="utf-8"></head><body>' + imageEmailHtml(model, 'cid:followup-table', size, true) + '</body></html>';
    var plain = model.body + '\nThe list is in the attached PDF.\n';
    var L = [];
    L.push('To: ' + (model.to || ''));
    L.push('Subject: ' + headerWord(model.subject, btoaFn));
    L.push('X-Unsent: 1');
    L.push('MIME-Version: 1.0');
    L.push('Content-Type: multipart/mixed; boundary="' + B1 + '"');
    L.push('');
    L.push('--' + B1);
    L.push('Content-Type: multipart/alternative; boundary="' + B2 + '"');
    L.push('');
    L.push('--' + B2);
    L.push('Content-Type: text/plain; charset=utf-8');
    L.push('Content-Transfer-Encoding: base64');
    L.push('');
    L.push(b64(utf8Bin(plain), btoaFn));
    L.push('--' + B2);
    L.push('Content-Type: multipart/related; boundary="' + B3 + '"');
    L.push('');
    L.push('--' + B3);
    L.push('Content-Type: text/html; charset=utf-8');
    L.push('Content-Transfer-Encoding: base64');
    L.push('');
    L.push(b64(utf8Bin(html), btoaFn));
    L.push('--' + B3);
    L.push('Content-Type: image/png; name="followup-table.png"');
    L.push('Content-Transfer-Encoding: base64');
    L.push('Content-ID: <followup-table>');
    L.push('Content-Disposition: inline; filename="followup-table.png"');
    L.push('');
    L.push(b64(pngBin, btoaFn));
    L.push('--' + B3 + '--');
    L.push('');
    L.push('--' + B2 + '--');
    L.push('');
    L.push('--' + B1);
    L.push('Content-Type: application/pdf; name="' + pdfName + '"');
    L.push('Content-Transfer-Encoding: base64');
    L.push('Content-Disposition: attachment; filename="' + pdfName + '"');
    L.push('');
    L.push(b64(pdfBin, btoaFn));
    L.push('--' + B1 + '--');
    L.push('');
    return L.join('\r\n');
  }

  return {
    IMAGE_MAX_ROWS: IMAGE_MAX_ROWS,
    buildDoc: buildDoc,
    layout: layout,
    wrap: wrap,
    pdfMeasure: pdfMeasure,
    buildPdf: buildPdf,
    pdfReplacements: pdfReplacements,
    drawTableImage: drawTableImage,
    imageEmailHtml: imageEmailHtml,
    buildEml: buildEml
  };
});
