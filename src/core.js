/*
 * Pulse — core logic.
 *
 * Pure functions only: no DOM, no network, no storage. The browser page
 * (index.html + src/app.js) and the automated tests (tests/*.test.js) both use
 * this file, so what is tested is exactly what runs.
 *
 * Loaded as a classic <script> (not an ES module) so index.html works when
 * opened straight from disk with a double-click.
 */
(function (root, factory) {
  var api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.StuckCore = api;
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  var DAY_MS = 24 * 60 * 60 * 1000;

  // ---------------------------------------------------------------------------
  // Rules (defaults; the page lets the office manager change thresholds)
  // ---------------------------------------------------------------------------

  // rank = position in the hiring pipeline, used to spot records that move
  // backwards in time (e.g. "Offer Sent" on 24 Nov, then "New candidate" on 30 Nov).
  var DEFAULT_RULES = {
    statuses: {
      'new candidate': {
        label: 'New candidate', rank: 0, thresholdDays: 7,
        reason: 'New application not yet reviewed',
        action: 'Review the application and decide the next step.',
        short: 'Review the application'
      },
      'send assessment': {
        label: 'Send Assessment', rank: 1, thresholdDays: 7,
        reason: 'Assessment not completed yet',
        action: 'Check the assessment invitation was sent and follow up with the candidate.',
        short: 'Check it was sent; chase it'
      },
      'assessment completed': {
        label: 'Assessment Completed', rank: 2, thresholdDays: 2,
        reason: 'Finished the assessment, no next step recorded',
        action: 'Review the assessment results and call the candidate.',
        short: 'Review results and call'
      },
      'interview requested': {
        label: 'Interview Requested', rank: 3, thresholdDays: 3,
        reason: 'Invited to interview but not booked',
        action: 'Check whether an interview was booked; if not, send a reminder.',
        short: 'Get the interview booked'
      },
      'interview scheduled': {
        label: 'Interview Scheduled', rank: 4, thresholdDays: 7,
        reason: 'Interview scheduled, no outcome recorded',
        // The export has no interview date, so the interview may still be ahead.
        action: 'Check the interview date; if it has passed, record the outcome.',
        short: 'Check date; record outcome'
      },
      'offer sent': {
        label: 'Offer Sent', rank: 5, thresholdDays: 7,
        reason: 'Offer sent, no decision recorded',
        action: "Follow up on the candidate's decision.",
        short: 'Chase the offer decision'
      }
    },
    // Statuses that end the process: never "stuck", never in a manager's list.
    // The office manager can add more in Settings.
    closedStatuses: {
      'rejected': { label: 'Rejected', rank: 100 },
      'hired': { label: 'Hired', rank: 100 },
      'withdrawn': { label: 'Withdrawn', rank: 100 }
    }
  };

  function cloneRules(rules) {
    return JSON.parse(JSON.stringify(rules || DEFAULT_RULES));
  }

  // ---------------------------------------------------------------------------
  // Text helpers
  // ---------------------------------------------------------------------------

  function clean(value) {
    if (value === undefined || value === null) return '';
    return String(value).replace(/[ \s]+/g, ' ').trim();
  }

  function keyOf(value) {
    return clean(value).toLowerCase();
  }

  // ---------------------------------------------------------------------------
  // CSV parsing (RFC 4180: quoted fields, "" escapes, CRLF/LF/CR line endings)
  // ---------------------------------------------------------------------------

  function detectDelimiter(text) {
    var firstLine = text.split(/\r\n|\n|\r/, 1)[0] || '';
    var counts = { ',': 0, ';': 0, '\t': 0 };
    var inQuotes = false;
    for (var i = 0; i < firstLine.length; i++) {
      var ch = firstLine[i];
      if (ch === '"') inQuotes = !inQuotes;
      else if (!inQuotes && counts.hasOwnProperty(ch)) counts[ch]++;
    }
    var best = ',';
    if (counts[';'] > counts[best]) best = ';';
    if (counts['\t'] > counts[best]) best = '\t';
    return best;
  }

  /**
   * Returns { rows: string[][], lines, endLines, physicalLines, delimiter, unterminatedQuote }.
   * Each row is an array of raw cell strings. lines[i] / endLines[i] are the first
   * and last physical line (1-based) of row i, so a row that swallowed several
   * lines (a stray quote mark) can be detected and reported.
   *
   * Quoting is RFC 4180, made forgiving for hand-typed data:
   *   - a quote only opens a quoted value at the very start of a value; a quote in
   *     the middle (Pipe 5" Guy) is ordinary text;
   *   - inside a quoted value, a quote that is not followed by a delimiter or the
   *     end of the line is kept as text instead of ending the value.
   */
  function parseCsv(text) {
    if (text.charCodeAt(0) === 0xfeff) text = text.slice(1); // strip BOM
    var delimiter = detectDelimiter(text);
    var rows = [];
    var lines = [];
    var endLines = [];
    var row = [];
    var field = '';
    var fieldStarted = false;   // any character (even a space) read for this value yet?
    var inQuotes = false;
    var line = 1;
    var rowStartLine = 1;
    var i = 0;
    var n = text.length;
    // Physical lines with content (a final line break doesn't start a new line).
    var physicalLines = n ? text.split(/\r\n|\n|\r/).length - (/(\r\n|\n|\r)$/.test(text) ? 1 : 0) : 0;

    function endRow() {
      row.push(field); field = ''; fieldStarted = false;
      // A quoted value left open at the end of the file can't run past its last line.
      rows.push(row); lines.push(rowStartLine); endLines.push(Math.min(line, Math.max(physicalLines, rowStartLine)));
      row = [];
    }

    while (i < n) {
      var ch = text[i];
      if (inQuotes) {
        if (ch === '"') {
          var next = text[i + 1];
          if (next === '"') { field += '"'; i += 2; continue; }
          if (next === undefined || next === delimiter || next === '\r' || next === '\n') { inQuotes = false; i++; continue; }
          field += '"'; i++; continue;   // stray quote inside a quoted value: keep as text
        }
        if (ch === '\n' || (ch === '\r' && text[i + 1] !== '\n')) line++;
        field += ch; i++; continue;
      }
      if (ch === '"' && !fieldStarted) { inQuotes = true; fieldStarted = true; i++; continue; }
      if (ch === delimiter) { row.push(field); field = ''; fieldStarted = false; i++; continue; }
      if (ch === '\r' || ch === '\n') {
        endRow();
        if (ch === '\r' && text[i + 1] === '\n') i++;
        i++; line++; rowStartLine = line;
        continue;
      }
      field += ch; fieldStarted = true; i++;
    }
    if (field !== '' || row.length > 0 || fieldStarted) endRow();
    return { rows: rows, lines: lines, endLines: endLines, physicalLines: physicalLines, delimiter: delimiter, unterminatedQuote: inQuotes };
  }

  // ---------------------------------------------------------------------------
  // Column mapping (by header name, never by position)
  // ---------------------------------------------------------------------------

  var COLUMNS = {
    name: { label: 'Candidate Name', required: true,
      aliases: ['candidatename', 'name', 'candidate', 'applicantname', 'applicant', 'fullname', 'candidatefullname', 'applicantfullname'],
      contains: ['candidatename', 'applicantname'] },
    email: { label: 'Email', required: false,
      aliases: ['email', 'emailaddress', 'candidateemail', 'applicantemail', 'mail'] },
    job: { label: 'Job Title', required: false,
      aliases: ['jobtitle', 'job', 'position', 'role', 'jobname', 'positiontitle'] },
    manager: { label: 'Hiring Manager', required: false,
      aliases: ['hiringmanager', 'manager', 'recruiter', 'owner', 'hiringmanagername', 'managername', 'recruitername', 'hiringlead', 'assignedto', 'assignee'],
      // e.g. "Hiring Manager (Name)", "Assigned Hiring Manager"; never a manager *email* column.
      contains: ['manager'], notContains: ['email', 'mail'] },
    status: { label: 'Status', required: true,
      aliases: ['status', 'currentstatus', 'stage', 'applicationstatus'] },
    statusDate: { label: 'Status Date', required: true,
      aliases: ['statusdate', 'statusupdated', 'statuschangedate', 'laststatuschange', 'dateofstatus', 'statuschanged'],
      contains: ['statusdate', 'statuschange'] },
    score: { label: 'Assessment Score', required: false,
      aliases: ['assessmentscore', 'score', 'assessmentresult'] }
  };

  function headerKey(h) {
    return clean(h).toLowerCase().replace(/[^a-z0-9]/g, '');
  }

  function mapColumns(headerRow) {
    var map = {};
    var used = {};
    var duplicates = [];
    var field;
    var normalized = headerRow.map(headerKey);

    for (field in COLUMNS) {
      var aliases = COLUMNS[field].aliases;
      for (var a = 0; a < aliases.length && map[field] === undefined; a++) {
        for (var c = 0; c < normalized.length; c++) {
          if (normalized[c] === aliases[a] && !used[c]) {
            map[field] = c; used[c] = true;
            break;
          }
        }
      }
      // No exact match: accept a heading that contains a telling word ("Hiring Manager Name").
      if (map[field] === undefined && COLUMNS[field].contains) {
        for (var f = 0; f < normalized.length && map[field] === undefined; f++) {
          if (used[f]) continue;
          var hk = normalized[f];
          var hit = COLUMNS[field].contains.some(function (w) { return hk.indexOf(w) !== -1; });
          var blocked = (COLUMNS[field].notContains || []).some(function (w) { return hk.indexOf(w) !== -1; });
          if (hit && !blocked) { map[field] = f; used[f] = true; }
        }
      }
      // Same heading twice (e.g. two "Email" columns): use the first, report it.
      if (map[field] !== undefined) {
        for (var d = 0; d < normalized.length; d++) {
          if (d !== map[field] && !used[d] && normalized[d] === normalized[map[field]]) {
            duplicates.push(clean(headerRow[d]));
            used[d] = true;
          }
        }
      }
    }

    var missingRequired = [];
    var missingOptional = [];
    for (field in COLUMNS) {
      if (map[field] === undefined) {
        (COLUMNS[field].required ? missingRequired : missingOptional).push(COLUMNS[field].label);
      }
    }
    var ignored = [];
    headerRow.forEach(function (h, idx) {
      if (!used[idx]) ignored.push(clean(h) || '(blank heading in column ' + (idx + 1) + ')');
    });

    // found: which heading in the file was used for each field, in the tool's column order.
    var found = [];
    for (field in COLUMNS) {
      if (map[field] !== undefined) found.push({ field: field, label: COLUMNS[field].label, heading: clean(headerRow[map[field]]), position: map[field] + 1 });
    }

    return { map: map, found: found, missingRequired: missingRequired, missingOptional: missingOptional,
      ignored: ignored, duplicateHeadings: duplicates };
  }

  // ---------------------------------------------------------------------------
  // Dates
  // ---------------------------------------------------------------------------

  var MONTHS = {
    jan: 1, january: 1, feb: 2, february: 2, mar: 3, march: 3, apr: 4, april: 4,
    may: 5, jun: 6, june: 6, jul: 7, july: 7, aug: 8, august: 8,
    sep: 9, sept: 9, september: 9, oct: 10, october: 10, nov: 11, november: 11,
    dec: 12, december: 12
  };

  /** A year as written: two digits mean 20xx ("26" -> 2026); "0026" stays 26 and is rejected. */
  function yearOf(text) {
    var y = +text;
    return text.length === 2 ? 2000 + y : y;
  }

  function makeDate(y, m, d) {
    if (y < 1900 || y > 2200 || m < 1 || m > 12 || d < 1 || d > 31) return null;
    var dt = new Date(Date.UTC(y, m - 1, d));
    // Rejects impossible dates such as 31 Feb.
    if (dt.getUTCFullYear() !== y || dt.getUTCMonth() !== m - 1 || dt.getUTCDate() !== d) return null;
    return dt;
  }

  /**
   * Works out how a whole file writes slash dates, from the dates that can only
   * be read one way: 25/11/2026 is day-first, 11/25/2026 is month-first.
   *   'mdy'   month-first (default; the sample has 11/30/2026)
   *   'dmy'   only day-first evidence in the file
   *   'mixed' both kinds appear: dates that could be either are not guessed
   */
  // How many valid dates that can only be day-first are needed before a whole
  // file is read day-first. A real DD/MM export has plenty (any day above 12);
  // one or two are more likely typos in a month-first file.
  var DMY_MIN_EVIDENCE = 3;

  function slashConvention(cells) {
    var dmy = 0, mdy = 0, either = 0;
    cells.forEach(function (raw) {
      // Dates with a time ("25/11/2026 14:00") count too (QA N4).
      var m = /^\s*(\d{1,2})[/\-.](\d{1,2})[/\-.](\d{2}|\d{4})(?:(?:T|,?\s+)\d{1,2}:\d{2}(?::\d{2}(?:\.\d+)?)?\s*(?:am|pm|z|[+-]\d{2}:?\d{2})?)?\s*$/i.exec(raw || '');
      if (!m) return;
      var a = +m[1], b = +m[2], y = yearOf(m[3]);
      // Only real dates count as evidence (31/02/2026 is invalid either way).
      if (a > 12 && b <= 12 && makeDate(y, b, a)) dmy++;
      else if (b > 12 && a <= 12 && makeDate(y, a, b)) mdy++;
      else if (a <= 12 && b <= 12 && a !== b && makeDate(y, a, b)) either++;
    });
    // The majority decides (QA N4/N5). Day-first needs at least DMY_MIN_EVIDENCE dates
    // that only work day-first (1 or 2 are typos in a month-first file, decision 18);
    // a tie, or no clue at all, stays month-first, the export's normal format.
    // "-suspect": the file also has dates written the other way, so dates that could be
    // read either way are not guessed: the office picks (QA N11).
    // Product owner, 13 Dec (decision 47): dates that could be read either way follow the
    // majority; only with no majority ("unsure": a tie, no clue, or just 1-2 day-first dates)
    // are they held for the office to pick.
    var convention;
    if (dmy >= DMY_MIN_EVIDENCE && dmy > mdy) convention = mdy ? 'dmy-suspect' : 'dmy';
    else if (mdy > dmy) convention = dmy ? 'mdy-suspect' : 'mdy';
    else convention = 'unsure';
    return { convention: convention, dmyEvidence: dmy, mdyEvidence: mdy, eitherWay: either };
  }

  /**
   * Best guess at a row with the wrong number of values. Too many: join neighbouring values
   * (an unquoted comma, e.g. "Smith, Joe") where that gives a real email, a known status and a
   * readable date in the right columns. Too few: the values as read. Returns field -> text.
   */
  function guessRow(row, expected, map, rules) {
    var cells = row.map(clean);
    var padded = cells.concat(new Array(Math.max(0, expected - cells.length)).fill(''));
    function score(c) {
      var n = 0;
      function at(f) { return map[f] === undefined ? '' : (c[map[f]] || ''); }
      if (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(at('email'))) n += 2;
      var k = keyOf(at('status'));
      if (k && (rules.statuses[k] || rules.closedStatuses[k] || (rules.aliases && rules.aliases[k]))) n += 2;
      if (parseDate(at('statusDate')).date) n += 2;
      var sc = at('score');
      if (!sc || /^-?\d+(\.\d+)?%?$/.test(sc)) n += 1;
      return n;
    }
    // When several choices fit equally well, the comma is most likely in a person's name
    // ("Torres, Mike"), then the job; a missing value is most likely an optional one.
    var prefer = ['manager', 'name', 'job', 'score'].map(function (f) { return map[f]; });
    function rank(i) { var p = prefer.indexOf(i); return p === -1 ? prefer.length : p; }
    function pick(cands) {
      var best = null;
      cands.forEach(function (c) {
        var sc2 = score(c.cells);
        if (!best || sc2 > best.score || (sc2 === best.score && rank(c.at) < rank(best.at))) best = { cells: c.cells, score: sc2, at: c.at };
      });
      return best.cells;
    }
    while (cells.length > expected) {
      var joins = [];
      for (var i = 0; i < cells.length - 1; i++) joins.push({ at: i, cells: cells.slice(0, i).concat([cells[i] + ', ' + cells[i + 1]]).concat(cells.slice(i + 2)) });
      cells = pick(joins);
    }
    while (cells.length < expected) {
      var gaps = [];
      for (var g = 0; g <= cells.length; g++) gaps.push({ at: g, cells: cells.slice(0, g).concat(['']).concat(cells.slice(g)) });
      cells = pick(gaps);
    }
    var out = {};
    ['name', 'email', 'job', 'manager', 'status', 'statusDate', 'score'].forEach(function (f) {
      out[f === 'statusDate' ? 'date' : f] = map[f] === undefined ? '' : (cells[map[f]] || '');
    });
    // How much better the guess fits than reading the values as they are (blanks at the end).
    Object.defineProperty(out, 'fitGain', { value: score(cells) - score(padded), enumerable: false });
    return out;
  }

  /**
   * Parses one date cell. Returns { date: Date|null, format, problem, ambiguous }.
   * Dates are UTC midnight so day arithmetic never shifts with time zones.
   * convention says how this file writes slash dates (see slashConvention);
   * default 'mdy' (MM/DD/YYYY).
   */
  function parseDate(raw, convention) {
    convention = convention || 'mdy';
    var s = clean(raw).replace(/,/g, ' ').replace(/\s+/g, ' ').trim();
    if (!s) return { date: null, format: null, problem: 'missing' };
    var m;
    var dt;

    // Drop a trailing time, e.g. "2026-11-10 14:05" or "2026-11-10T14:05:00Z".
    s = s.replace(/[T ]\d{1,2}:\d{2}(:\d{2}(\.\d+)?)?\s*(am|pm|z|[+-]\d{2}:?\d{2})?$/i, '');

    if ((m = /^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})$/.exec(s))) {
      dt = makeDate(+m[1], +m[2], +m[3]);
      return dt ? { date: dt, format: 'YYYY-MM-DD' } : { date: null, format: null, problem: 'invalid' };
    }
    if ((m = /^(\d{1,2})[/\-.](\d{1,2})[/\-.](\d{2}|\d{4})$/.exec(s))) {
      var a = +m[1], b = +m[2], y = yearOf(m[3]);
      var asMdy = makeDate(y, a, b);
      var asDmy = makeDate(y, b, a);
      var eitherWay = asMdy && asDmy && a !== b;   // e.g. 05/11/2026
      var suspect = convention === 'mdy-suspect' || convention === 'dmy-suspect';
      var dayFirstFile = convention === 'dmy' || convention === 'dmy-suspect';
      // readings: the possible dates, for the office to pick from, when the file gives no majority.
      if (eitherWay && convention === 'unsure') {
        return { date: null, format: null, problem: 'ambiguous', readings: [isoDate(asMdy), isoDate(asDmy)] };
      }
      if (convention === 'unsure') {
        // Only one reading works (e.g. 27/11/2026): that is the date.
        if (asMdy) return { date: asMdy, format: 'MM/DD/YYYY', otherWay: asDmy ? null : 'month-first', noMajority: true };
        return asDmy ? { date: asDmy, format: 'DD/MM/YYYY', otherWay: 'day-first', noMajority: true } : { date: null, format: null, problem: 'invalid' };
      }
      if (dayFirstFile) {
        if (asDmy) return { date: asDmy, format: 'DD/MM/YYYY', ambiguous: eitherWay ? 'dmy' : null };
        // e.g. 11/23/2026 in a day-first file that also has month-first dates: there is no
        // month 23, so it can only be 23 Nov (product owner, 13 Dec). Read it, with a note.
        if (asMdy && suspect) return { date: asMdy, format: 'MM/DD/YYYY', otherWay: 'month-first' };
        return asMdy ? { date: null, format: null, problem: 'month-first', readings: [isoDate(asMdy)] } : { date: null, format: null, problem: 'invalid' };
      }
      // Either way round in a file that also has day-first dates: read month-first like most of it, with a note.
      if (asMdy) return { date: asMdy, format: 'MM/DD/YYYY', ambiguous: eitherWay && suspect ? 'mdy' : null };
      // e.g. 27/11/2026 in a month-first file that also has day-first dates: only 27 Nov works.
      if (asDmy && suspect) return { date: asDmy, format: 'DD/MM/YYYY', otherWay: 'day-first' };
      // Without a file around it (no clue either way), don't guess.
      return asDmy ? { date: null, format: null, problem: 'day-first', readings: [isoDate(asDmy)] } : { date: null, format: null, problem: 'invalid' };
    }
    // Optional leading weekday: "Thu 12 Nov 2026", "Thursday, November 12, 2026".
    s = s.replace(/^(mon|tue|tues|wed|thu|thur|thurs|fri|sat|sun)[a-z]*\.?\s+/i, '');
    // 12 Nov 2026 / 12-Nov-2026 / 12 November 26
    if ((m = /^(\d{1,2})(?:st|nd|rd|th)?[\s\-.]([a-z]+)\.?[\s\-.](\d{2}|\d{4})$/i.exec(s))) {
      var mon = MONTHS[m[2].toLowerCase()];
      dt = mon && makeDate(yearOf(m[3]), mon, +m[1]);
      return dt ? { date: dt, format: 'D Mon YYYY' } : { date: null, format: null, problem: 'invalid' };
    }
    // Nov 12 2026 / November 12th 2026
    if ((m = /^([a-z]+)\.?[\s\-.](\d{1,2})(?:st|nd|rd|th)?[\s\-.](\d{2}|\d{4})$/i.exec(s))) {
      var mon2 = MONTHS[m[1].toLowerCase()];
      dt = mon2 && makeDate(yearOf(m[3]), mon2, +m[2]);
      return dt ? { date: dt, format: 'Mon D YYYY' } : { date: null, format: null, problem: 'invalid' };
    }
    return { date: null, format: null, problem: 'unrecognised' };
  }

  function formatDate(dt) {
    if (!dt) return '';
    var months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    return dt.getUTCDate() + ' ' + months[dt.getUTCMonth()] + ' ' + dt.getUTCFullYear();
  }

  function isoDate(dt) {
    return dt ? dt.toISOString().slice(0, 10) : '';
  }

  /** Accepts a Date, "YYYY-MM-DD", or nothing (= today in local time). */
  function toReportDate(value) {
    if (value instanceof Date) {
      return new Date(Date.UTC(value.getFullYear(), value.getMonth(), value.getDate()));
    }
    if (typeof value === 'string' && value) {
      var p = parseDate(value);
      if (p.date) return p.date;
      throw new Error('Report date "' + value + '" is not a valid date.');
    }
    var now = new Date();
    return new Date(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()));
  }

  function daysBetween(from, to) {
    return Math.round((to.getTime() - from.getTime()) / DAY_MS);
  }

  // ---------------------------------------------------------------------------
  // Main analysis
  // ---------------------------------------------------------------------------

  var DATE_PROBLEM_TEXT = {
    'missing': 'No status date, so days in status cannot be worked out',
    'invalid': 'Status date is not a real date',
    'unrecognised': 'Status date is in a format the tool does not recognise',
    'day-first': 'Status date only works day-first (DD/MM/YYYY), but this file writes dates month-first',
    'month-first': 'Status date only works month-first (MM/DD/YYYY), but this file writes dates day-first',
    'ambiguous': 'Status date could be read either way round, and this file does not show which way it writes dates'
  };

  // Values that mean "nothing here" in any column except the name.
  var PLACEHOLDER_RE = /^(n\/?a|n\.a\.?|none|null|nil|tbd|tba|tbc|unknown|unassigned|not assigned|no manager|-+|—|–|\?+|\.)$/i;

  // A status date this long before the report date is almost certainly wrong
  // (a system default like 1/1/1970, or a typo in the year).
  var OLD_DATE_DAYS = 365;

  /** Key for comparing manager names: case, spaces and punctuation don't matter. */
  function managerKey(name) {
    return keyOf(name).replace(/[.,;:'"()]/g, ' ').replace(/\s+/g, ' ').trim();
  }

  /** "Torres, Mike" ~ "Mike Torres" (same words), "M. Torres" ~ "Mike Torres" (initial + surname). */
  function similarNames(a, b) {
    var ta = a.split(' ').filter(Boolean), tb = b.split(' ').filter(Boolean);
    if (ta.slice().sort().join(' ') === tb.slice().sort().join(' ')) return true;
    if (ta.length < 2 || tb.length < 2) return false;
    var lastA = ta[ta.length - 1], lastB = tb[tb.length - 1];
    if (lastA !== lastB) return false;
    return ta[0][0] === tb[0][0] && (ta[0].length === 1 || tb[0].length === 1);
  }

  function looksBinary(text) {
    if (text.slice(0, 2) === 'PK') return 'This looks like an Excel (.xlsx) file. In Excel, use File > Save As > CSV, then upload the CSV.';
    var sample = text.slice(0, 2000);
    var bad = 0;
    for (var i = 0; i < sample.length; i++) {
      var c = sample.charCodeAt(i);
      if (c === 0 || c === 0xfffd) bad++;
    }
    if (sample.length && bad / sample.length > 0.05) return 'This file does not look like a CSV text file. Please upload the CSV export from Discovered.';
    return null;
  }

  /**
   * analyze(csvText, options) -> result object (see README "How it works").
   *
   * options:
   *   reportDate   Date | 'YYYY-MM-DD' | undefined (today)
   *   rules        thresholds/statuses (defaults to DEFAULT_RULES)
   *   assignments  { [applicationKey]: managerName }  manual picks for one application
   *   jobDefaults  { [jobTitleLowercase]: managerName } "Electrician -> Sam" style defaults
   *   skips        { [applicationKey]: true } candidates left on "skip": no manager, even if the job
   *                has a default. A manager in the file still counts.
   *   unconfirmedLines { [lineNumber]: true } rows of a candidate whose picked row was removed: held
   *                (in nobody's email) until the office confirms what is left.
   *   removedLines { [lineNumber]: true } rows the office manager deleted for this
   *                report (the file is not changed). They are left out of every
   *                list but still counted and shown as "removed by you".
   *   rowChoices   { [applicationKey]: lineNumber | 'hold' } which of several disagreeing rows
   *                for the same application to use (picked by the office manager); 'hold'
   *                keeps that candidate out of the lists until a row is picked.
   *   askManager   true: candidates who only miss details (status, name, email, an odd score, a very old
   *                date) are stuck, and their manager's email asks for them (decision 68).
   *   guess        true: the tool makes the guesses of decision 54 by itself (the app passes
   *                true; the default false keeps the earlier behaviour for direct callers):
   *                rows that clash use the furthest-along status, and a status one or two
   *                letters off a known one is read as that status. Both are marked on the
   *                candidate (app.autoConflict, app.statusGuess) so they can be listed and undone.
   *   noStatusGuess { [statusKey]: true } spellings the office said not to correct.
   *   overrides    { [applicationKey]: { status?, date?, score? } } values the office
   *                manager typed in for missing fields. Used instead of the file's
   *                value; the file itself is never changed.
   *
   * Never throws for bad input files: problems come back in result.fatal / result.issues.
   */
  function analyze(csvText, options) {
    options = options || {};
    var rules = options.rules || DEFAULT_RULES;
    var assignments = options.assignments || {};
    var rowChoices = options.rowChoices || {};
    var guess = !!options.guess;
    // askManager: a candidate whose only problems are missing or odd details (no status, name or
    // email, an odd score, a very old date) is stuck, and the manager's email asks for them (decision 68).
    var askManager = !!options.askManager;
    var noStatusGuess = options.noStatusGuess || {};
    var removedLines = options.removedLines || {};
    var jobDefaults = options.jobDefaults || {};
    var skips = options.skips || {};
    var unconfirmedLines = options.unconfirmedLines || {};
    var overrides = options.overrides || {};
    var rowEdits = options.rowEdits || {};
    var cellEdits = options.cellEdits || {};   // { line: { email, name, score, keep } } typed in step 8 for a sound row, this report only    // { line: { name, email, job, manager, status, date, score } } damaged rows corrected by the office
    var reportDate = toReportDate(options.reportDate);

    var result = {
      reportDate: reportDate,
      fatal: null,
      fileNotes: [],        // about the file as a whole
      columns: null,
      counts: {
        dataRows: 0, blankRows: 0, duplicateRowsMerged: 0, removedRows: 0, applications: 0,
        stuck: 0, onTrack: 0, closed: 0, review: 0, unassigned: 0
      },
      applications: [],     // every application, whatever its outcome
      managers: [],         // [{ name, key, stuck: [app], review: [app] }]
      held: [],             // rows naming different managers, not picked yet: in nobody's email (decision 71)
      unassigned: [],       // apps (stuck or review) with no manager from any source
      review: [],           // apps needing a human decision before they can be judged
      multiJobCandidates: [],
      multiRow: [],         // people with more than one row: [{ name, email, rowCount, apps: [app], rows: [row], removed: [rec] }]
      removed: [],          // rows deleted by the office manager for this report
      latestStatusDate: null,
      // Facts about how the file was read, for the upload log.
      stats: { delimiter: null, physicalRows: 0, dateFormats: {}, dateProblems: {} }
    };

    if (typeof csvText !== 'string') csvText = csvText == null ? '' : String(csvText);

    if (!csvText.replace(/^﻿/, '').trim()) {
      result.fatal = 'The file is empty. Export last week\'s applicants from Discovered again and upload that file.';
      return result;
    }
    var binary = looksBinary(csvText);
    if (binary) { result.fatal = binary; return result; }

    var parsed = parseCsv(csvText);
    result.stats.delimiter = parsed.delimiter;
    result.stats.physicalRows = parsed.rows.length;
    if (parsed.unterminatedQuote) {
      result.fileNotes.push('The file ends inside a quoted value, so the last row may be cut short. Check the export finished downloading.');
    }
    if (parsed.delimiter !== ',') {
      result.fileNotes.push('Columns are separated by ' + (parsed.delimiter === ';' ? 'semicolons' : 'tabs') + ' instead of commas; read accordingly.');
    }

    // First non-blank row is the header.
    var rows = parsed.rows;
    var h = 0;
    while (h < rows.length && rows[h].every(function (c) { return !clean(c); })) h++;
    if (h >= rows.length) {
      result.fatal = 'The file has no content. Export the applicants again and upload that file.';
      return result;
    }
    var header = rows[h];
    var cols = mapColumns(header);
    result.columns = cols;

    if (cols.missingRequired.length) {
      result.fatal = 'The file is missing these columns: ' + cols.missingRequired.join(', ') +
        '. The tool needs them to work out who is stuck. Columns found: ' +
        header.map(clean).filter(Boolean).join(', ') + '.';
      return result;
    }
    if (cols.missingOptional.length) {
      result.fileNotes.push('Columns not found (the tool carries on without them): ' + cols.missingOptional.join(', ') + '.');
    }
    if (cols.ignored.length) {
      result.fileNotes.push('Columns ignored because the tool does not use them: ' + cols.ignored.join(', ') + '.');
    }
    if (cols.duplicateHeadings.length) {
      result.fileNotes.push('These column headings appear more than once; the first one was used: ' + cols.duplicateHeadings.join(', ') + '.');
    }

    // ---- 1. Turn each data row into a record --------------------------------
    var records = [];
    var map = cols.map;
    var placeholderCounts = {};
    function cell(row, field) {
      var v = map[field] === undefined ? '' : clean(row[map[field]]);
      // "N/A", "TBD", "-" ... mean "nothing here". The name is left alone: a real
      // name is never worth risking, and a nameless row is flagged anyway.
      if (v && field !== 'name' && PLACEHOLDER_RE.test(v)) {
        placeholderCounts[COLUMNS[field].label] = (placeholderCounts[COLUMNS[field].label] || 0) + 1;
        return '';
      }
      return v;
    }

    // How this file writes slash dates, decided once for the whole file.
    var dateCells = rows.slice(h + 1).map(function (row) { return map.statusDate === undefined ? '' : clean(row[map.statusDate]); });
    var conv = slashConvention(dateCells);
    result.stats.dateConvention = conv.convention;
    if (conv.convention === 'dmy') {
      result.fileNotes.push('Dates in this file are written day-first (for example 25/11/2026), so dates such as 05/11/2026 are read as 5 Nov 2026. Candidates whose date could be read either way are marked.');
    } else if (conv.convention === 'dmy-suspect') {
      result.fileNotes.push('Dates are read day-first (DD/MM/YYYY), as most of this file writes them, but ' + plural(conv.mdyEvidence, 'date only makes', 'dates only make') +
        ' sense month-first (such as 11/23/2026); those are read that way, as it is the only date they can be. Dates that could be read either way (such as 05/11/2026) are read day-first, like most of the file, and marked.');
    } else if (conv.convention === 'mdy-suspect') {
      result.fileNotes.push('Dates are read month-first (MM/DD/YYYY), but ' + plural(conv.dmyEvidence, 'date only makes', 'dates only make') +
        ' sense day-first (such as 27/11/2026); those are read that way, as it is the only date they can be. Dates that could be read either way (such as 05/11/2026) are read month-first, like most of the file, with a note on the candidate.');
    } else if (conv.convention === 'unsure' && conv.eitherWay) {
      result.fileNotes.push('This file does not show whether its dates are written month-first (11/25/2026) or day-first (25/11/2026)' +
        (conv.mdyEvidence || conv.dmyEvidence ? ': ' + plural(conv.mdyEvidence, 'date only works', 'dates only work') + ' month-first and ' + conv.dmyEvidence + ' only day-first' : '') +
        '. Dates that could be read either way (such as 05/11/2026) are not guessed: they are listed under "Needs your attention" for you to pick the right date.');
    }

    var expected = header.length;
    var requiredIdx = ['name', 'status', 'statusDate'].map(function (f) { return map[f]; });
    var counts = result.counts;
    counts.mergedLines = 0;    // lines swallowed into another row by a stray quote mark (a problem)
    counts.wrappedLines = 0;   // extra lines inside a properly quoted value, e.g. a note typed over two lines (normal)

    // A row spanning several lines is a normal quoted value with line breaks in it
    // (a Notes column, Excel Alt+Enter) when: its quote was closed, it has no more
    // values than there are columns, no required value (name, status, date) holds a
    // line break, and no line inside the value looks like a row of its own.
    var lastRowIdx = rows.length - 1;
    function wrappedNormally(row, r) {
      if (parsed.unterminatedQuote && r === lastRowIdx) return false;
      if (row.length > expected) return false;
      var looksLikeRow = Math.max(2, expected - 2);   // a swallowed row has about one delimiter per column
      return row.every(function (c, ci) {
        if (!/[\r\n]/.test(c)) return true;
        // A name, status or date with a line break (typed with Alt+Enter) is fine only when the
        // row has exactly one value per column; a stray quote usually leaves too few.
        if (requiredIdx.indexOf(ci) !== -1 && row.length !== expected) return false;
        return c.split(/\r\n|\n|\r/).every(function (seg) { return seg.split(parsed.delimiter).length - 1 < looksLikeRow; });
      });
    }

    // Some exports end every data row with an extra delimiter that the heading row
    // doesn't have. When nearly every row has the same number of extra values and
    // they are all empty, they are dropped. A row with even more values (an unquoted
    // comma in a name) is still caught below.
    var trailingExtra = 0;
    (function () {
      var lens = {}, nonBlank = 0;
      for (var q = h + 1; q < rows.length; q++) {
        if (rows[q].every(function (c) { return !clean(c); })) continue;
        nonBlank++;
        lens[rows[q].length] = (lens[rows[q].length] || 0) + 1;
      }
      var common = Object.keys(lens).sort(function (a, b) { return lens[b] - lens[a]; })[0];
      var extra = common ? +common - expected : 0;
      if (extra <= 0 || nonBlank < 2) return;
      var emptyTail = 0;
      for (var q2 = h + 1; q2 < rows.length; q2++) {
        var rw = rows[q2];
        // Rows with even more values (an unquoted comma) still end with the empty extra value.
        if (rw.length >= +common && rw.slice(rw.length - extra).every(function (c) { return !clean(c); })) emptyTail++;
      }
      if (emptyTail >= 0.8 * nonBlank) trailingExtra = extra;
    })();
    if (trailingExtra) {
      result.fileNotes.push('Every row ends with ' + (trailingExtra === 1 ? 'an extra empty value' : trailingExtra + ' extra empty values') +
        ' that the column headings don\'t have (a common export quirk); ignored.');
    }

    for (var r = h + 1; r < rows.length; r++) {
      var row = rows[r];
      if (row.every(function (c) { return !clean(c); })) { counts.blankRows++; continue; }
      if (trailingExtra && row.length > expected && row.slice(row.length - trailingExtra).every(function (c) { return !clean(c); })) {
        row = row.slice(0, row.length - trailingExtra);
      }
      counts.dataRows++;
      var rec = {
        line: parsed.lines[r],
        name: cell(row, 'name'),
        email: cell(row, 'email').toLowerCase(),
        job: cell(row, 'job'),
        manager: cell(row, 'manager'),
        statusRaw: cell(row, 'status'),
        dateRaw: cell(row, 'statusDate'),
        scoreRaw: cell(row, 'score'),
        notes: [],
        problems: []      // reasons this row cannot be trusted as read
      };
      rec.fileManager = rec.manager;   // as written in the file, before any correction
      rec.row = r + 1;   // row number as Excel / Google Sheets show it (heading = row 1); differs from line after a value with a line break
      // A row that spans several lines swallowed the lines after it (stray quote mark).
      var endLine = parsed.endLines[r];
      if (endLine > rec.line && wrappedNormally(row, r)) {
        counts.wrappedLines += endLine - rec.line;
        endLine = rec.line;   // a normal row: judged like any other
        [['name', 'Name'], ['status', 'Status'], ['statusDate', 'Status date']].forEach(function (f) {
          var idx = map[f[0]];
          if (idx !== undefined && /[\r\n]/.test(row[idx] || '')) rec.notes.push(f[1] + ' had a line break inside it; read as "' + clean(row[idx]) + '"');
        });
      }
      if (endLine > rec.line) {
        counts.mergedLines += endLine - rec.line;
        rec.problems.push('Lines ' + rec.line + ' to ' + endLine + ' of the file were read as one row because of a quote mark ("), so candidates on those lines may be hidden inside it. Check these lines in the file');
        // Show only the first value as the name; the rest is other rows run together.
        rec.rawName = rec.name;
        rec.name = clean(rec.name.split(/[\r\n]/)[0].split(parsed.delimiter)[0]);
      }
      if (endLine > rec.line) {
        // Already explained above; its value count is meaningless.
      } else if (row.length > expected) {
        rec.problems.push('Row has ' + row.length + ' values but the file has ' + expected + ' columns (more values than columns), so its columns may be shifted. This is usually an unquoted comma, e.g. in a name');
      } else if (row.length < expected) {
        var missingRequired = requiredIdx.some(function (idx) { return idx !== undefined && idx >= row.length; });
        if (missingRequired) {
          rec.problems.push('Row has ' + plural(row.length, 'value') + ' but the file has ' + expected + ' columns (fewer values than columns), so required values are missing or shifted');
        } else if (guessRow(row, expected, map, rules).fitGain > 0) {
          // e.g. the manager left out in the middle: the status lands in the manager column (QA N6).
          rec.problems.push('Row has ' + plural(row.length, 'value') + ' but the file has ' + expected + ' columns (fewer values than columns), and its values look shifted (for example a date in the status column), so it cannot be read reliably');
        } else {
          rec.notes.push('Row has fewer values than there are columns; missing values treated as blank');
        }
      }
      // A best guess at the right values, offered to the office to check (too many or too few values).
      if (endLine === rec.line && rec.problems.length && row.length !== expected) rec.rowGuess = guessRow(row, expected, map, rules);
      rec.valueCount = row.length;
      var edit = endLine === rec.line && rec.problems.length ? rowEdits[rec.line] : null;
      if (edit) {
        rec.name = clean(edit.name); rec.email = clean(edit.email).toLowerCase(); rec.job = clean(edit.job);
        rec.manager = clean(edit.manager); rec.statusRaw = clean(edit.status); rec.dateRaw = clean(edit.date); rec.scoreRaw = clean(edit.score);
        if (PLACEHOLDER_RE.test(rec.manager)) rec.manager = '';
        rec.problems = [];
        rec.edited = true;
        rec.notes.push('Row values corrected by you for this report (the file has ' + plural(row.length, 'value') + ' on this row for ' + expected + ' columns)');
      }
      rec.malformed = rec.problems.length > 0;
      var d = parseDate(rec.dateRaw, conv.convention);
      rec.date = d.date;
      rec.dateProblem = d.problem || null;
      rec.dateFormat = d.format;
      rec.dateAmbiguous = d.ambiguous || null;   // 'dmy' | null: an either-way date read day-first in a day-first file
      rec.dateReadings = d.readings || null;      // possible dates (ISO) when the date was not guessed
      rec.dateOtherWay = d.otherWay || null;
      rec.dateNoMajority = !!d.noMajority;      // 'day-first' | 'month-first': written against the file's usual way, but only one reading works
      if (d.format) result.stats.dateFormats[d.format] = (result.stats.dateFormats[d.format] || 0) + 1;
      else result.stats.dateProblems[d.problem] = (result.stats.dateProblems[d.problem] || 0) + 1;
      var ce = cellEdits[rec.line];
      rec.typed = [];
      if (ce && !rec.malformed) {
        // The candidate keeps the identity the file gave it, so answers saved for it in other
        // steps (date, score, retake, manager) still apply after an email or name is typed (QA).
        rec.keyEmail = rec.email; rec.keyName = rec.name;
        if (ce.keep) rec.keepAsIs = true;          // every check below
        if (ce.keepId) rec.keepId = true;           // email and name only (step 1)
        if (ce.keepScore) rec.keepScore = true;     // the score only ("Needs your attention")
        [['name', 'name', 'Name'], ['email', 'email', 'Email'], ['score', 'scoreRaw', 'Score']].forEach(function (f) {
          var v = clean(ce[f[0]] == null ? '' : String(ce[f[0]]));
          if (!v) return;
          var was = rec[f[1]];
          rec[f[1]] = f[0] === 'email' ? v.toLowerCase() : v;
          rec.typed.push(f[0] === 'score' ? 'assessment score' : f[0]);
          rec.notes.push(f[2] + ' typed by you for this report (the file has ' + (was ? '"' + was + '"' : 'none') + ')');
        });
      }
      rec.statusKey = keyOf(rec.statusRaw);
      // A spelling the office said means a known status (e.g. "Assessment completedd").
      if (rules.aliases && rules.aliases[rec.statusKey]) rec.statusKey = rules.aliases[rec.statusKey];
      // A typo of a known status ("Assessment completedd") is read as that status (decision 54).
      else if (guess && rec.statusKey && !statusInfo(rec.statusKey, rules) && !noStatusGuess[rec.statusKey]) {
        var near = typoOf(rec.statusKey, rules);
        if (near) { rec.statusGuessFrom = rec.statusKey; rec.statusKey = near; }
      }
      rec.origKey = appKey(rec, rec.line);   // the candidate this row was, before typed values joined it to others
      if (removedLines[rec.line]) { rec.removed = true; counts.removedRows++; result.removed.push(rec); continue; }
      records.push(rec);
      if (!rec.malformed && rec.date && (!result.latestStatusDate || rec.date > result.latestStatusDate) && rec.date <= reportDate) {
        result.latestStatusDate = rec.date;
      }
    }
    counts.linesAfterHeader = Math.max(0, parsed.physicalLines - parsed.endLines[h]);
    result.stats.placeholders = placeholderCounts;
    var placeholderTotal = Object.keys(placeholderCounts).reduce(function (n, k) { return n + placeholderCounts[k]; }, 0);
    if (placeholderTotal) {
      result.fileNotes.push(plural(placeholderTotal, 'value') + ' such as "N/A", "TBD" or "-" were treated as blank (' +
        Object.keys(placeholderCounts).map(function (k) { return placeholderCounts[k] + ' in ' + k; }).join(', ') + ').');
    }
    if (counts.mergedLines) {
      result.fileNotes.push('Warning: ' + plural(counts.mergedLines, 'line') + ' of the file were swallowed into other rows by a stray quote mark ("). Those rows are listed under "Needs your attention"; fix the quote in the export and upload it again.');
    }
    var malformedCount = records.filter(function (x) { return x.malformed; }).length;
    if (malformedCount) {
      result.fileNotes.push(plural(malformedCount, 'row') + ' could not be read reliably (wrong number of values, or lines run together). Their hiring manager is not trusted and they are listed under "Needs your attention".');
    }

    if (records.length === 0 && result.removed.length) {
      result.fatal = 'Every candidate row has been removed. Undo some of the removed rows to see the lists.';
      return result;
    }
    if (records.length === 0) {
      result.fatal = 'The file has column headings but no candidate rows. Check that the export covered the right dates.';
      return result;
    }

    // ---- 2. Group rows that are the same application ----------------------
    // Same email + job + name. Different names sharing an email and job (a family
    // address, a placeholder) are different people: kept apart and flagged.
    // Rows that could not be read reliably are never merged with anything.
    var groups = {};
    var groupOrder = [];
    var singles = [];
    var namesByEmailJob = {};
    records.forEach(function (rec) {
      if (rec.malformed) { singles.push([rec]); return; }
      if (!idEmail(rec.email) || !rec.job) {
        rec.notes.push(rec.email && !idEmail(rec.email) ? 'The email is not a real address, so it could not be checked for duplicates'
          : !rec.email && !rec.job ? 'No email or job title, so it could not be checked for duplicates'
          : !rec.email ? 'No email, so it could not be checked for duplicates'
            : 'No job title, so it could not be checked for duplicates');
        singles.push([rec]);
        return;
      }
      var ej = rec.email + '|' + keyOf(rec.job);
      var k = ej + '|' + keyOf(rec.name);
      if (!groups[k]) { groups[k] = []; groupOrder.push(k); }
      groups[k].push(rec);
      (namesByEmailJob[ej] = namesByEmailJob[ej] || {})[keyOf(rec.name)] = rec.name;
    });
    records.forEach(function (rec) {
      if (rec.malformed || !idEmail(rec.email) || !rec.job) return;
      var names = namesByEmailJob[rec.email + '|' + keyOf(rec.job)];
      var others = Object.keys(names).filter(function (n) { return n !== keyOf(rec.name); }).map(function (n) { return names[n] || '(no name)'; });
      // For the office's own screens. What a manager's email says is worked out below, once it is known who is held.
      if (others.length) rec.sharedWith = 'Shares the email ' + rec.email + ' and job with ' + others.join(', ') + '; kept as separate people. Check they really are different candidates';
    });

    var applicationGroups = groupOrder.map(function (k) { return groups[k]; }).concat(singles);

    // ---- 3. Resolve each group to one application --------------------------
    applicationGroups.forEach(function (group) {
      var app = resolveGroup(group, rules, result, rowChoices, overrides, guess);
      result.applications.push(app);
    });
    result.counts.applications = result.applications.length;
    // The same job written "plumber" and "Plumber" on different candidates: the properly
    // capitalised spelling everywhere (decision 49), then the most common.
    var jobSpell = {};
    result.applications.forEach(function (a) {
      if (!a.job) return;
      var jk = keyOf(a.job);
      (jobSpell[jk] = jobSpell[jk] || {})[a.job] = (jobSpell[jk][a.job] || 0) + 1;
    });
    result.applications.forEach(function (a) {
      if (!a.job) return;
      var v = jobSpell[keyOf(a.job)];
      a.job = Object.keys(v).sort(function (x, y) { return niceness(y) - niceness(x) || v[y] - v[x]; })[0];
    });

    // ---- 4. Judge each application -----------------------------------------
    // Spelling variants of one manager ("mike torres" / "Mike Torres") are one
    // person; show the most common spelling.
    var spellings = {};
    result.applications.forEach(function (app) {
      // A row whose columns may be shifted can't be trusted to name a manager.
      if (app.malformed) { app.rawManager = app.manager; app.manager = ''; }
      if (!app.manager) return;
      var mk = managerKey(app.manager);
      spellings[mk] = spellings[mk] || {};
      spellings[mk][app.manager] = (spellings[mk][app.manager] || 0) + 1;
    });
    var canonical = {};
    Object.keys(spellings).forEach(function (mk) {
      // The properly capitalised spelling first ("Chris Morgan", not "chris morgan"), then the most common.
      var variants = Object.keys(spellings[mk]).sort(function (a, b) { return niceness(b) - niceness(a) || spellings[mk][b] - spellings[mk][a]; });
      canonical[mk] = variants[0];
      if (variants.length > 1) {
        result.fileNotes.push('Hiring manager written in different ways, treated as one person: ' + variants.join(' / ') + '.');
      }
    });
    // Names that look like the same person but aren't identical ("M. Torres" /
    // "Mike Torres", "Torres, Mike" / "Mike Torres"): warn, don't merge.
    var mkeys = Object.keys(canonical);
    for (var x = 0; x < mkeys.length; x++) {
      for (var y2 = x + 1; y2 < mkeys.length; y2++) {
        if (similarNames(mkeys[x], mkeys[y2])) {
          result.fileNotes.push('These hiring managers might be the same person: ' + canonical[mkeys[x]] + ' / ' + canonical[mkeys[y2]] +
            '. They are treated as different people; if they are the same, fix the name in Discovered.');
        }
      }
    }
    // Decision 73: rows with the same name and job and no usable email in the file may be one person.
    // Only the office can tell, so all of them wait for the office until every one is settled: a real
    // email typed (the same one joins them, different ones keep them apart) or "Keep as is" ticked.
    var sameNoEmail = {};
    result.applications.forEach(function (app) {
      if (!app.name || !app.job || app.malformed) return;
      var fileHadEmail = app.allRecords.every(function (r) { return idEmail(r.keyEmail != null ? r.keyEmail : r.email); });
      if (fileHadEmail) return;
      var nk = keyOf(app.name) + '|' + keyOf(app.job);
      (sameNoEmail[nk] = sameNoEmail[nk] || []).push(app);
    });
    Object.keys(sameNoEmail).forEach(function (nk) {
      var apps = sameNoEmail[nk];
      var open = apps.filter(function (a) { return !idEmail(a.email) && !a.keepAsIs && !a.keepId; });
      var allFinished = apps.every(function (a) { var s = statusInfo(a.statusKey, rules); return s && s.kind === 'closed'; });
      if (apps.length < 2 || !open.length || allFinished) return;
      apps.forEach(function (a) {
        a.pairHold = true;
        a.pairOpen = open.indexOf(a) !== -1;   // this row itself still needs an answer
        a.pairWith = [].concat.apply([], apps.filter(function (o) { return o !== a; }).map(function (o) { return o.lines; })).sort(function (x, y) { return x - y; });
        a.pairLines = [].concat.apply([], open.filter(function (o) { return o !== a; }).map(function (o) { return o.lines; })).sort(function (x, y) { return x - y; });
      });
    });

    // A row the office picked was then removed: what is left is held until the office confirms it (decision 76).
    result.applications.forEach(function (app) {
      if (app.conflict || app.resolvedConflict || !app.lines.some(function (l) { return unconfirmedLines[l]; })) return;
      app.unconfirmed = true;
      app.heldForPick = true;
      app.reviewReasons.push('You removed the row you had picked for this candidate. Not in any email until you confirm the row that is left');
    });

    // Different names on one real email and job: each is told about the others, except those who are held
    // (decisions 71 and 73), who are named in nobody else's email.
    var byAddress = {};
    result.applications.forEach(function (app) {
      if (app.malformed || !idEmail(app.email) || !app.job) return;
      var ak = app.email + '|' + keyOf(app.job);
      (byAddress[ak] = byAddress[ak] || []).push(app);
    });
    Object.keys(byAddress).forEach(function (ak) {
      byAddress[ak].forEach(function (app) {
        var others = [];
        byAddress[ak].forEach(function (o) {
          var n = o.name || '(no name)';
          if (keyOf(o.name) !== keyOf(app.name) && !o.heldForPick && !o.pairHold && others.indexOf(n) === -1) others.push(n);
        });
        if (others.length) app.sharedWith = 'Shares the email ' + app.email + ' and job with ' + others.join(', ') + '; kept as separate people. Check they really are different candidates';
      });
    });

    result.applications.forEach(function (app) {
      if (app.manager) app.manager = canonical[managerKey(app.manager)];
      applyOverride(app, answersFor(app, overrides), rules);
      judge(app, rules, reportDate, askManager);
      assignManager(app, assignments, jobDefaults, skips);
    });

    // Rows with no email can't be safely merged, but a second row with the same
    // name and job is very likely the same person: warn instead of merging.
    var noEmail = {};
    result.applications.forEach(function (app) {
      if (idEmail(app.email) || !app.name) return;
      var k = keyOf(app.name) + '|' + keyOf(app.job);
      (noEmail[k] = noEmail[k] || []).push(app);
    });
    Object.keys(noEmail).forEach(function (k) {
      var apps = noEmail[k];
      if (apps.length < 2) return;
      apps.forEach(function (app) {
        var others = apps.filter(function (o) { return o !== app; }).map(function (o) { return o.lines.join(', '); });
        app.warnings.push('Possibly the same person as line ' + others.join(', ') + ' (same name and job, no email to confirm)');
      });
    });

    // ---- 5. Same person, several jobs ---------------------------------------
    // Same person = same email AND same name (a shared email isn't one person).
    var byPerson = {};
    result.applications.forEach(function (app) {
      if (!idEmail(app.email) || !app.job || app.malformed) return;
      var pk = app.email + '|' + keyOf(app.name);
      (byPerson[pk] = byPerson[pk] || []).push(app);
    });
    Object.keys(byPerson).forEach(function (pk) {
      var apps = byPerson[pk];
      if (apps.length < 2) return;
      result.multiJobCandidates.push({ email: apps[0].email, name: apps[0].name, jobs: apps.map(function (a) { return a.job; }) });
      apps.forEach(function (app) {
        app.otherJobs = apps.filter(function (o) { return o !== app; }).map(function (o) { return o.job; });
        app.otherApps = apps.filter(function (o) { return o !== app; });
      });
    });

    // People with more than one row in the file, whatever the reason (several jobs,
    // identical rows merged, an older row replaced, rows that disagree), so the
    // office manager can see everything about one person in one place.
    var people = {};
    var peopleOrder = [];
    result.applications.forEach(function (app) {
      var pk = idEmail(app.email) && !app.malformed ? app.email + '|' + keyOf(app.name) : 'noemail|' + keyOf(app.name) + '|' + app.key;
      if (!people[pk]) { people[pk] = { name: app.name, email: app.email, apps: [], rowCount: 0 }; peopleOrder.push(pk); }
      people[pk].apps.push(app);
      people[pk].rowCount += app.lines.length;
    });
    result.removed.forEach(function (rec) {
      var pk = idEmail(rec.email) && !rec.malformed ? rec.email + '|' + keyOf(rec.name) : 'removed|' + rec.line;
      if (!people[pk]) { people[pk] = { name: rec.name, email: rec.email, apps: [], rowCount: 0 }; peopleOrder.push(pk); }
      (people[pk].removed = people[pk].removed || []).push(rec);
      people[pk].rowCount++;
    });
    peopleOrder.forEach(function (k) { people[k].key = k; people[k].removed = people[k].removed || []; });
    result.multiRow = peopleOrder.map(function (k) { return people[k]; })
      .filter(function (p) { return p.rowCount > 1; })
      .sort(function (a, b) { return (a.name || '').localeCompare(b.name || ''); });
    result.multiRow.forEach(function (p) {
      p.apps.sort(function (a, b) { return a.lines[0] - b.lines[0]; });
      p.apps.forEach(function (app) { app.rowHandling = rowHandling(app); });
      p.rows = personRows(p);
    });

    // ---- 6. Build per-manager lists ----------------------------------------
    var managers = {};
    var managerOrder = [];
    var finishedBy = {};
    result.applications.forEach(function (app) {
      var c = result.counts;
      if (app.outcome === 'stuck') c.stuck++;
      else if (app.outcome === 'on-track') c.onTrack++;
      else if (app.outcome === 'closed') c.closed++;
      else if (app.outcome === 'review') { c.review++; result.review.push(app); }

      if (app.outcome === 'closed') {
        if (app.assignedManager) {
          var fk = managerKey(app.assignedManager);
          (finishedBy[fk] = finishedBy[fk] || { name: app.assignedManager, key: fk, finished: [] }).finished.push(app);
        }
        return;
      }
      // No manager from any source: listed in "No managers assigned" (stuck, to check
      // or on track), so nobody is only counted and never shown.
      if (!app.assignedManager) {
        c.unassigned++;
        result.unassigned.push(app);
        return;
      }
      // Rows that name different managers and are not picked yet: in nobody's email (decision 71).
      if (app.heldForPick) { result.held.push(app); return; }
      // On track: listed in the manager's email for information.
      var bucket = app.outcome === 'stuck' ? 'stuck' : app.outcome === 'review' ? 'review' : 'onTrack';
      managerFor(app.assignedManager)[bucket].push(app);
    });
    function managerFor(name) {
      var mk = managerKey(name);
      if (!managers[mk]) {
        managers[mk] = { name: name, key: mk, stuck: [], review: [], onTrack: [] };
        managerOrder.push(mk);
      }
      return managers[mk];
    }
    // Every manager with an open candidate (stuck, to check or on track) gets an email,
    // even with nobody stuck. A manager whose candidates are all finished gets none:
    // there is nothing to tell them this week (the "No manager email" step says so too).
    result.managers = managerOrder.sort().map(function (k) {
      var m = managers[k];
      // Most overdue first (days past the status's limit), then longest waiting, then name.
      // Those with no usable status date come last: nobody knows how late they are.
      m.stuck.sort(function (a, b) {
        var ua = a.overdueDays === null ? 1 : 0, ub = b.overdueDays === null ? 1 : 0;
        if (ua || ub) return ua - ub || (a.name || '').localeCompare(b.name || '');
        return b.overdueDays - a.overdueDays || b.daysInStatus - a.daysInStatus || (a.name || '').localeCompare(b.name || '');
      });
      // On track: least time left before they would count as overdue first.
      m.onTrack.sort(function (a, b) {
        return a.daysLeft - b.daysLeft || b.daysInStatus - a.daysInStatus || (a.name || '').localeCompare(b.name || '');
      });
      return m;
    });
    // ...but they are still shown to the office manager: "no email needed this week".
    result.finishedManagers = Object.keys(finishedBy).filter(function (k) { return !managers[k]; }).sort().map(function (k) {
      finishedBy[k].finished.sort(sortForDisplay);
      return finishedBy[k];
    });
    result.unassigned.sort(sortForDisplay);
    result.review.sort(sortForDisplay);

    return result;
  }

  /**
   * Per hiring manager, where the rows the file lists under them ended up, so the
   * office can see why "42 rows for Dana Wu in the file" became "35 in the email".
   * For each manager:  inFile - removed - combined - movedOut + movedIn
   *                    = finished + review + onTrack + stuck
   * movedOut/movedIn: the candidate ended up under a different manager (one added by
   * you or from Settings, another row of the same candidate, or none for a damaged row).
   * Rows with no manager in the file are counted under key '' ("no manager in the file").
   */
  function managerBreakdown(result) {
    var rows = {};
    var order = [];
    var spell = {};
    function get(name) {
      var k = managerKey(name || '');
      if (!rows[k]) {
        rows[k] = { key: k, name: '', inFile: 0, removed: 0, combined: 0, movedOut: 0, movedIn: 0,
          finished: 0, review: 0, onTrack: 0, stuck: 0, damaged: 0, items: [] };
        order.push(k);
      }
      if (name) (spell[k] = spell[k] || {})[name] = ((spell[k] || {})[name] || 0) + 1;
      return rows[k];
    }
    (result.removed || []).forEach(function (rec) {
      var m = get(rec.fileManager != null ? rec.fileManager : rec.manager);
      m.inFile++; m.removed++;
      if (rec.malformed) m.damaged++;
      m.items.push(item(rec, 'removed'));
    });
    (result.applications || []).forEach(function (app) {
      var final = app.assignedManager || '';
      (app.allRecords || []).forEach(function (rec) {
        var m = get(rec.fileManager != null ? rec.fileManager : rec.manager);
        m.inFile++;
        if (rec.malformed) m.damaged++;   // its columns may be shifted: the "manager" may be another value
        if (rec.line !== app.line) {
          m.combined++;
          var used = app.allRecords.filter(function (x) { return x.line === app.line; })[0];
          var c = item(rec, 'combined');
          c.intoLine = app.line; c.intoRow = used ? used.row : null; c.intoStatus = app.statusRaw;
          m.items.push(c);
          return;
        }
        if (app.heldForPick) final = '';
        var to = get(final);
        var outcome = app.outcome === 'closed' ? 'finished' : app.outcome === 'stuck' ? 'stuck' : app.outcome === 'on-track' ? 'onTrack' : 'review';
        to[outcome]++;
        var it = item(rec, outcome, app);
        if (to !== m) {
          m.movedOut++; to.movedIn++;
          var how = app.heldForPick ? 'held' : app.malformed && !final ? 'damaged' : app.managerSource || 'none';
          var out = item(rec, 'movedOut', app); out.to = final; out.how = how; out.outcome = outcome;
          m.items.push(out);
          it.moved = true; it.from = rec.fileManager || ''; it.how = how;
        }
        to.items.push(it);
      });
    });
    function item(rec, what, app) {
      return { what: what, line: rec.line, row: rec.row, name: rec.name || (app && app.name) || '', job: rec.job || (app && app.job) || '',
        status: (app ? app.statusLabel || app.statusRaw : rec.statusRaw) || '', reason: app && app.reviewReasons ? app.reviewReasons[0] || '' : '',
        app: app || null };
    }
    // Show each manager as the emails do (the most common spelling).
    var shown = {};
    (result.managers || []).concat(result.finishedManagers || []).forEach(function (m) { shown[m.key] = m.name; });
    order.forEach(function (k) {
      var names = spell[k] ? Object.keys(spell[k]).sort(function (a, b) { return spell[k][b] - spell[k][a]; }) : [];
      rows[k].name = shown[k] || names[0] || '';
      rows[k].items.sort(function (a, b) { return (a.row || a.line) - (b.row || b.line); });
    });
    return order.map(function (k) { return rows[k]; }).sort(function (a, b) {
      if (!a.key !== !b.key) return a.key ? -1 : 1;   // "no manager" last
      return a.name.localeCompare(b.name);
    });
  }

  function sortForDisplay(a, b) {
    return (a.job || '').localeCompare(b.job || '') || (a.name || '').localeCompare(b.name || '');
  }

  function statusInfo(statusKey, rules) {
    if (rules.statuses[statusKey]) return { kind: 'active', rule: rules.statuses[statusKey] };
    if (rules.closedStatuses[statusKey]) return { kind: 'closed', rule: rules.closedStatuses[statusKey] };
    return null;
  }

  function rankOf(statusKey, rules) {
    var s = statusInfo(statusKey, rules);
    return s ? s.rule.rank : null;
  }

  /** Letters to add, remove or change to turn a into b. */
  function editDistance(a, b) {
    var prev = [], cur, i, j;
    for (j = 0; j <= b.length; j++) prev[j] = j;
    for (i = 1; i <= a.length; i++) {
      cur = [i];
      for (j = 1; j <= b.length; j++) cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      prev = cur;
    }
    return prev[b.length];
  }

  /**
   * The known status an unknown one is a typo of, or ''. Strict on purpose: at most 2 letters
   * off and at most 15% of the word ("Assessment completedd", "Interveiw Scheduled"), and only
   * when one known status is clearly closest. So "Fired" is not read as Hired, nor "Selected"
   * as Rejected: those are still asked about.
   */
  function typoOf(statusKey, rules) {
    var best = '', bestD = Infinity, tie = false;
    Object.keys(rules.statuses).concat(Object.keys(rules.closedStatuses)).forEach(function (k) {
      var d = editDistance(statusKey, k);
      if (d < bestD) { bestD = d; best = k; tie = false; } else if (d === bestD) tie = true;
    });
    if (!best || tie || bestD > 2) return '';
    return bestD <= Math.max(statusKey.length, best.length) * 0.15 ? best : '';
  }

  /** The row furthest along the hiring steps (then the latest date, then the later line). */
  function furthestRow(rows, rules) {
    // Decision 70 (QA R5 question 1): someone finished (rejected, hired, withdrawn) who then applied again
    // is active again: a dated active row newer than every dated finished row is used instead of the old finish.
    var closedAt = -Infinity, hasClosed = false;
    rows.forEach(function (r) {
      var s = statusInfo(r.statusKey, rules);
      if (s && s.kind === 'closed') { hasClosed = true; if (r.date) closedAt = Math.max(closedAt, r.date.getTime()); }
    });
    if (hasClosed && closedAt > -Infinity) {
      var newer = rows.filter(function (r) {
        var s = statusInfo(r.statusKey, rules);
        return s && s.kind !== 'closed' && r.date && r.date.getTime() > closedAt;
      });
      if (newer.length) rows = newer;
    }
    return rows.slice().sort(function (a, b) {
      var ra = rankOf(a.statusKey, rules), rb = rankOf(b.statusKey, rules);
      ra = ra === null ? -1 : ra; rb = rb === null ? -1 : rb;
      return rb - ra || (b.date ? b.date.getTime() : -Infinity) - (a.date ? a.date.getTime() : -Infinity) || b.line - a.line;
    })[0];
  }

  /** Collapses one group of rows (same email + job) into one application. */
  /**
   * Identifies an application across runs: email + job + name. Rows with no usable email
   * or no job are identified by their line AND name, so a saved choice can never land
   * on a different person who happens to be on that line next week.
   */
  function appKey(rec, line) {
    if (rec.keyEmail != null) rec = { email: rec.keyEmail, name: rec.keyName, job: rec.job, malformed: rec.malformed };
    if (idEmail(rec.email) && rec.job && !rec.malformed) return rec.email + '|' + keyOf(rec.job) + '|' + keyOf(rec.name);
    return 'line:' + line + '|' + keyOf(rec.name);
  }

  /** Decision 71: rows that name different hiring managers are never guessed: the office picks (QA R5 question 2). */
  function managersDiffer(rows) {
    var seen = {}, n = 0;
    rows.forEach(function (r) { var k = r.manager ? managerKey(r.manager) : ''; if (k && !seen[k]) { seen[k] = true; n++; } });
    return n > 1;
  }

  function resolveGroup(group, rules, result, rowChoices, overrides, guess) {
    // Rows joined into one candidate by a typed email (decision 51): a status or date the office
    // gave one of them belongs to that row, so it is put on that row before deciding which row
    // is current. (Typed for the row with the gap only: a row's own values are never replaced.)
    var memberKeys = [];
    group.forEach(function (r) { if (r.origKey && memberKeys.indexOf(r.origKey) === -1) memberKeys.push(r.origKey); });
    if (memberKeys.length > 1 && overrides) {
      group.forEach(function (rec) {
        var o = overrides[rec.origKey];
        if (!o) return;
        rec.typedFields = rec.typedFields || [];
        if (o.status && !rec.statusKey) {
          var sk = keyOf(o.status), known = rules.statuses[sk] || rules.closedStatuses[sk];
          rec.statusRaw = known ? known.label : clean(o.status);
          rec.statusKey = sk;
          rec.typedFields.push('status');
        }
        if (o.date && !rec.date) {
          var pd = parseDate(o.date);
          if (pd.date) {
            rec.date = pd.date; rec.dateRaw = isoDate(pd.date); rec.dateProblem = null;
            rec.dateAmbiguous = null; rec.dateReadings = null; rec.dateOtherWay = null;
            rec.typedFields.push('status date');
          }
        }
      });
    }
    // Exact duplicates (same values once spaces/case are ignored) collapse silently
    // except for a note.
    var distinct = [];
    var sigs = {};
    group.forEach(function (rec) {
      var sig = [keyOf(rec.name), rec.email, keyOf(rec.job), keyOf(rec.manager), rec.statusKey,
        rec.date ? isoDate(rec.date) : 'raw:' + keyOf(rec.dateRaw), keyOf(rec.scoreRaw)].join('\u0001');
      if (sigs[sig]) {
        sigs[sig].duplicateLines.push(rec.line);
        result.counts.duplicateRowsMerged++;
      } else {
        rec.duplicateLines = [];
        sigs[sig] = rec;
        distinct.push(rec);
      }
    });

    var allLines = group.map(function (r) { return r.line; }).sort(function (a, b) { return a - b; });
    var app = {
      key: null,
      lines: allLines,
      records: distinct,
      allRecords: group.slice().sort(function (a, b) { return a.line - b.line; }),
      notes: [],
      reviewReasons: []
    };

    distinct.forEach(function (rec) {
      if (rec.duplicateLines.length) {
        app.notes.push('Exact duplicate rows merged (lines ' + [rec.line].concat(rec.duplicateLines).join(', ') + ')');
      }
    });

    var current = distinct[0];
    if (distinct.length > 1) {
      var sameStatusDateManager = distinct.every(function (r) {
        // A blank manager on one row is a gap, not a disagreement.
        var sameManager = !r.manager || !current.manager || managerKey(r.manager) === managerKey(current.manager);
        return r.statusKey === current.statusKey && sameManager &&
          (r.date && current.date ? r.date.getTime() === current.date.getTime() : keyOf(r.dateRaw) === keyOf(current.dateRaw));
      });
      var allDated = distinct.every(function (r) { return r.date; });
      var dates = distinct.map(function (r) { return r.date ? r.date.getTime() : null; });
      var uniqueDates = dates.filter(function (t, i) { return dates.indexOf(t) === i; });

      if (sameStatusDateManager) {
        // Differ only in name spelling or score: one application, note it.
        app.notes.push('Rows for the same application differ only in name or score (lines ' + allLines.join(', ') + '); first row used');
      } else if (!allDated || uniqueDates.length !== distinct.length) {
        current = distinct.slice().sort(function (a, b) { return (b.date || 0) - (a.date || 0); })[0];
        app.reviewReasons.push('Conflicting rows for the same application (lines ' + allLines.join(', ') +
          ': ' + describeRows(distinct) + ') and the dates do not show which is current');
      } else {
        var byDate = distinct.slice().sort(function (a, b) { return a.date - b.date; });
        current = byDate[byDate.length - 1];
        var latestRank = rankOf(current.statusKey, rules);
        var wentBackwards = byDate.slice(0, -1).some(function (r) {
          var rk = rankOf(r.statusKey, rules);
          return rk !== null && latestRank !== null && rk > latestRank;
        });
        var managerChanged = byDate.some(function (r) { return r.manager && current.manager && managerKey(r.manager) !== managerKey(current.manager); });
        if (wentBackwards) {
          app.reviewReasons.push('Status went backwards (' + describeRows(byDate) +
            '). Could be a re-application or a data-entry mistake; check which is right (lines ' + allLines.join(', ') + ')');
        } else if (managerChanged) {
          app.reviewReasons.push('Rows for the same application name different hiring managers (' + describeRows(byDate) + ', lines ' + allLines.join(', ') + ')');
        } else {
          app.notes.push('Earlier status rows for this application were replaced by the latest one (' + describeRows(byDate) + ')');
        }
      }
    }

    // Rows that disagree: offer them as choices, and use the one the office
    // manager picked (rowChoices: { applicationKey: line number }), if any.
    app.conflict = false;
    if (app.reviewReasons.length && distinct.length > 1) {
      app.conflictRows = distinct.slice()
        .sort(function (a, b) { return (a.date ? a.date.getTime() : Infinity) - (b.date ? b.date.getTime() : Infinity) || a.line - b.line; })
        .map(function (r) {
          return { line: r.line, lines: [r.line].concat(r.duplicateLines), statusRaw: r.statusRaw, dateRaw: r.dateRaw,
            dateText: r.date ? formatDate(r.date) : (r.dateRaw || 'no date'), manager: r.manager, scoreRaw: r.scoreRaw };
        });
      var groupKey = appKey(distinct[0], allLines[0]);
      var chosenLine = groupKey && rowChoices ? rowChoices[groupKey] : null;
      var chosen = chosenLine && chosenLine !== 'hold' ? distinct.filter(function (r) { return r.line === Number(chosenLine); })[0] : null;
      if (chosen) {
        current = chosen;
        app.reviewReasons = [];
        app.resolvedConflict = { line: chosen.line, statusRaw: chosen.statusRaw,
          dateText: chosen.date ? formatDate(chosen.date) : (chosen.dateRaw || 'no date'), rowCount: distinct.length };
      } else if (guess && chosenLine !== 'hold' && !managersDiffer(distinct)) {
        // Decision 54: the furthest-along row is used, and the email asks the manager to check.
        var far = furthestRow(distinct, rules);
        current = far;
        app.clashText = app.reviewReasons[0];
        app.reviewReasons = [];
        var farInfo = statusInfo(far.statusKey, rules);
        var againAfterFinish = !!(farInfo && farInfo.kind !== 'closed' && distinct.some(function (r) { var s = statusInfo(r.statusKey, rules); return s && s.kind === 'closed'; }));
        app.autoConflict = { again: againAfterFinish, line: far.line, statusRaw: far.statusRaw,
          dateText: far.date ? formatDate(far.date) : (far.dateRaw || 'no date'), rowCount: distinct.length };
      } else {
        app.conflict = true;
        app.heldForPick = managersDiffer(distinct);   // decision 71: named in nobody's email until the office picks
      }
    }

    app.name = current.name || firstNonBlank(distinct, 'name');
    app.email = current.email;
    app.job = current.job || firstNonBlank(distinct, 'job');
    app.manager = current.manager || firstNonBlank(distinct, 'manager');
    app.statusRaw = current.statusRaw;
    app.statusKey = current.statusKey;
    app.statusGuessFrom = current.statusGuessFrom || null;
    app.date = current.date;
    app.dateRaw = current.dateRaw;
    app.dateProblem = current.dateProblem;
    app.scoreRaw = current.scoreRaw || firstNonBlank(distinct, 'scoreRaw');
    app.line = current.line;
    app.key = appKey(current, allLines[0]);
    app.name = bestSpelling(group, 'name', app.name);
    app.job = bestSpelling(group, 'job', app.job);
    app.keepAsIs = !!current.keepAsIs;
    app.keepId = !!current.keepId;
    app.keepScore = !!current.keepScore;
    app.typed = (current.typed || []).concat(current.typedFields || []);
    app.memberKeys = memberKeys;          // every row's own identity, for the answers given for it
    app.answerKey = current.origKey || app.key;   // the identity of the row that is used
    // Carry row-level flags to the application.
    app.malformed = distinct.some(function (r) { return r.malformed; });
    app.problems = [];
    distinct.forEach(function (r) { (r.problems || []).forEach(function (p) { if (app.problems.indexOf(p) === -1) app.problems.push(p); }); });
    app.problems.forEach(function (p) { if (app.notes.indexOf(p) === -1) app.notes.push(p); });
    app.dateAmbiguous = current.dateAmbiguous || null;
    app.dateOtherWay = current.dateOtherWay || null;
    app.dateNoMajority = !!current.dateNoMajority;
    app.dateReadings = current.dateReadings || null;
    app.rowGuess = current.rowGuess || null;
    app.valueCount = current.valueCount;
    app.edited = !!current.edited;
    app.sharedWith = null;   // set in analyze, once it is known who is held
    distinct.forEach(function (rec) {
      rec.notes.forEach(function (n) { if (app.notes.indexOf(n) === -1) app.notes.push(n); });
    });
    return app;
  }

  /** 2: "Each Word Capitalised"; 1: mixed; 0: all lower or all upper case (or no letters). */
  function niceness(s) {
    s = String(s || '');
    if (!/[a-z]/i.test(s) || s === s.toLowerCase() || s === s.toUpperCase()) return 0;
    return s.split(/\s+/).filter(function (w) { return /^[a-z]/i.test(w); }).every(function (w) { return w[0] === w[0].toUpperCase(); }) ? 2 : 1;
  }
  /** The best-written of the same value across a group's rows ("Plumber" over "plumber"). */
  function bestSpelling(records, field, value) {
    var best = value;
    records.forEach(function (r) {
      if (r[field] && keyOf(r[field]) === keyOf(value) && niceness(r[field]) > niceness(best)) best = r[field];
    });
    return best;
  }

  function firstNonBlank(records, field) {
    for (var i = 0; i < records.length; i++) if (records[i][field]) return records[i][field];
    return '';
  }

  function describeRows(records) {
    return records.map(function (r) {
      return (r.statusRaw || '(no status)') + ' on ' + (r.date ? formatDate(r.date) : (r.dateRaw || 'no date'));
    }).join(', then ');
  }

  // One address, nothing else: no "mailto:", no spaces, brackets, commas or semicolons.
  var EMAIL_OK = /^(?!mailto:)[^\s@:;,<>()[\]"]+@[^\s@:;,<>()[\]"]+\.[^\s@:;,<>()[\]"]+$/i;
  /**
   * The email as an identity: '' unless it is a real address. A broken one ("not-an-email") is kept and
   * shown so it can be corrected, but it never says that two rows are one person (decision 76).
   */
  function idEmail(email) { return email && EMAIL_OK.test(email) ? email : ''; }

  /** Decides outcome: 'stuck' | 'on-track' | 'closed' | 'review'. */
  function judge(app, rules, reportDate, askManager) {
    var info = statusInfo(app.statusKey, rules);
    app.statusLabel = info ? info.rule.label : app.statusRaw;
    app.daysInStatus = null;
    app.undated = false;      // stuck because there is no usable status date (no day count)
    app.dateIssue = null;     // { kind: 'missing' | 'unreadable' | 'pick' | 'future' | 'old', text }
    app.passedOn = false;     // stuck because details are missing and the hiring manager is asked for them
    app.asks = [];            // what the email asks the manager for (askManager only)
    var askable = {};         // the reasons a hiring manager can clear up: { reason: what to ask for }
    function ask(reason, what) { askable[reason] = what; app.reviewReasons.push(reason); }
    app.warnings = [];

    if (!app.name && (app.keepAsIs || app.keepId)) app.warnings.push('No candidate name');
    if (app.sharedWith) app.warnings.push(app.sharedWith);

    // A row that couldn't be read reliably is never judged on what it seems to say.
    (app.problems || []).forEach(function (p) {
      if (app.reviewReasons.indexOf(p) === -1) app.reviewReasons.push(p);
    });

    // Assessment score vs status sanity checks (flag, don't change the verdict).
    var score = app.scoreRaw;
    if (score && !/^-?\d+(\.\d+)?%?$/.test(score)) {
      app.warnings.push('Assessment score "' + score + '" is not a number');
    } else if (score && (app.statusKey === 'new candidate' || app.statusKey === 'send assessment')) {
      app.warnings.push('Has an assessment score (' + score + ') but status is "' + app.statusLabel +
        '"; the status may be out of date (assessment may already be done)');
    } else if (!score && app.statusKey === 'assessment completed') {
      var why = app.scoreNote ? ': ' + app.scoreNote : '';
      if (app.scoreFlag === 'retake') app.warnings.push('Retake suggested by the office' + why);
      else if (app.scoreFlag === 'notfound') app.warnings.push('Score not found in Discovered' + why);
      else app.warnings.push('Status is "Assessment Completed" but there is no assessment score');
    }

    if (app.statusGuessFrom && info) {
      app.notes.push('Status "' + app.statusRaw + '" read as ' + info.rule.label + ': it looks like a typo (the tool\'s guess)');
    } else if (app.statusKey && keyOf(app.statusRaw) !== app.statusKey && info) {
      app.notes.push('Status "' + app.statusRaw + '" read as ' + info.rule.label + ' (a spelling you saved in Settings)');
    }
    if (!app.statusKey) ask('No status', 'their current status');
    else if (!info) app.reviewReasons.push('Unknown status "' + app.statusRaw + '": the tool has no rule for it (a typo, or a status it doesn\'t know yet)');

    if (app.pairHold) {
      app.reviewReasons.push(app.pairOpen
        ? (app.email ? 'Email address "' + app.email + '" does not look like an email address' : 'No email address') + ', and another row has the same name and job: it may be the same person'
        : 'Another row with the same name and job (line ' + app.pairLines.join(', ') + ') still has no usable email address: it may be the same person, so both wait');
    }

    if (info && info.kind === 'closed' && !app.reviewReasons.length) {
      app.outcome = 'closed';
      return;
    }

    // Details a manager needs, checked unless the office ticked "Keep as is" (product owner, 13 Dec).
    app.detailIssues = [];
    var checkId = !app.malformed && !app.keepAsIs && !app.keepId;
    var checkScore = !app.malformed && !app.keepAsIs && !app.keepScore;
    if (checkId || checkScore) {
      if (checkId && !app.name) { app.detailIssues.push('name'); ask('No candidate name', 'their name'); }
      if (!checkId) { /* email and name kept as they are */ } else if (!app.email) {
        app.detailIssues.push('email');
        if (!app.pairHold) ask('No email address, so the tool cannot tell whether other rows are the same person', 'their email address');
      } else if (!EMAIL_OK.test(app.email)) {
        app.detailIssues.push('email');
        if (!app.pairHold) ask('Email address "' + app.email + '" does not look like an email address', 'the correct email address');
      }
      var sc = clean(app.scoreRaw || '');
      var scn = sc.replace(/%$/, '').replace(/,(?=\d{3}\b)/g, '').trim();   // "101%", "1,000"
      if (checkScore && /^-?\d+(\.\d+)?$/.test(scn) && (+scn < 0 || +scn > 100)) {
        app.detailIssues.push('score');
        ask('Score ' + sc + ' is not between 0 and 100', 'the correct score (the file says ' + sc + ')');
      }
    }

    if (app.date) {
      var days = daysBetween(app.date, reportDate);
      if (days < 0) {
        app.dateIssue = { kind: 'future', text: 'Status date ' + formatDate(app.date) + ' is after the report date' };
      } else if (days > OLD_DATE_DAYS && !app.dateConfirmed) {
        // e.g. 1/1/1970 (a system default) would otherwise read as 20,000+ days overdue.
        var old = 'Status date ' + formatDate(app.date) + ' is more than a year before the report date, so it is probably wrong. Check it in Discovered';
        if (askManager) app.dateIssue = { kind: 'old', text: old }; else app.reviewReasons.push(old);
      } else {
        app.daysInStatus = days;
        if (app.dateOtherWay && (app.corrected || []).indexOf('status date') === -1) {
          app.notes.push('Status date "' + app.dateRaw + '" read as ' + formatDate(app.date) + ': it is written ' + app.dateOtherWay +
            (app.dateNoMajority ? ', the only date it can be' : ', unlike most of this file, but that is the only date it can be'));
        }
        if (app.dateAmbiguous === 'mdy' && (app.corrected || []).indexOf('status date') === -1) {
          app.notes.push('Status date "' + app.dateRaw + '" read month-first as ' + formatDate(app.date) + ', like most of this file (it could also be read day-first)');
        }
        if (app.dateAmbiguous === 'dmy') {
          app.warnings.push('Date read day-first (' + formatDate(app.date) + ') because this file writes dates day-first');
        }
      }
    } else {
      var txt = DATE_PROBLEM_TEXT[app.dateProblem] || DATE_PROBLEM_TEXT.missing;
      if (app.dateReadings && app.dateReadings.length) {
        txt += ': "' + app.dateRaw + '" ' + (app.dateReadings.length > 1 ? 'could be ' + app.dateReadings.map(function (x) { return formatDate(parseDate(x).date); }).join(' or ')
          : 'would be ' + formatDate(parseDate(app.dateReadings[0]).date));
        app.dateIssue = { kind: 'pick', text: txt };
      } else {
        app.dateIssue = { kind: app.dateRaw ? 'unreadable' : 'missing', text: app.dateRaw ? txt + ' ("' + app.dateRaw + '")' : txt };
      }
    }

    var passOn = askManager && app.reviewReasons.every(function (r) { return askable.hasOwnProperty(r); });
    if (passOn) {
      app.asks = app.reviewReasons.map(function (r) { return askable[r]; });
      if (app.dateIssue) app.asks.push(app.dateIssue.kind === 'missing' ? 'the date they reached this status' : 'the correct status date');
    }
    if (app.reviewReasons.length) {
      if (app.dateIssue) app.reviewReasons.push(app.dateIssue.text);
      if (!passOn) { app.outcome = 'review'; return; }
      // Decision 72 (QA R5 question 4): within the time limit, a missing email, name or score is not
      // a reason to chase anyone yet. They stay On track, and the email still asks for the detail.
      if (info && info.kind === 'active' && !app.dateIssue && app.daysInStatus !== null && app.daysInStatus <= info.rule.thresholdDays && app.statusKey) {
        app.outcome = 'on-track';
        app.passedOn = true;
        app.thresholdDays = info.rule.thresholdDays;
        app.daysLeft = info.rule.thresholdDays - app.daysInStatus;
        return;
      }
      // Only details are missing: in the manager's list, with what is asked for.
      app.outcome = 'stuck';
      app.passedOn = true;
      app.undated = !!app.dateIssue;
      app.reason = 'Details are missing: left to the hiring manager';
      app.action = info ? info.rule.action : 'Find out where this candidate stands and update the status.';
      app.shortAction = info ? info.rule.short || info.rule.action : 'Confirm the status';
      app.thresholdDays = info ? info.rule.thresholdDays : null;
      // Days past the limit: not known without a status or a usable date; 0 = still within it.
      app.overdueDays = !info || app.undated ? null : Math.max(0, app.daysInStatus - info.rule.thresholdDays);
      return;
    }

    // No usable status date (blank, unreadable, unclear or after the report date) and nothing
    // else to check: stuck, with no day count, because none may be invented (decision 64).
    if (app.dateIssue) {
      var retake = app.scoreFlag === 'retake' && app.statusKey === 'assessment completed' && !app.scoreRaw;
      app.outcome = 'stuck';
      app.undated = true;
      app.reason = app.dateIssue.text + '. Counted as stuck until the date is known';
      app.action = retake ? 'Arrange for the candidate to retake the assessment.' : info.rule.action;
      app.shortAction = retake ? 'Arrange a retake' : info.rule.short || info.rule.action;
      app.thresholdDays = info.rule.thresholdDays;
      app.overdueDays = null;
      return;
    }

    // A retake is a next step now, whatever the number of days.
    if (app.scoreFlag === 'retake' && app.statusKey === 'assessment completed' && !app.scoreRaw) {
      app.outcome = 'stuck';
      app.reason = 'Assessment needs to be retaken';
      app.action = 'Arrange for the candidate to retake the assessment.';
      app.shortAction = 'Arrange a retake';
      app.thresholdDays = info.rule.thresholdDays;
      app.overdueDays = Math.max(0, app.daysInStatus - info.rule.thresholdDays);
    } else if (app.daysInStatus > info.rule.thresholdDays) {
      app.outcome = 'stuck';
      app.reason = info.rule.reason;
      app.action = info.rule.action;
      app.thresholdDays = info.rule.thresholdDays;
      app.overdueDays = app.daysInStatus - info.rule.thresholdDays;
      app.shortAction = info.rule.short || info.rule.action;
    } else {
      app.outcome = 'on-track';
      app.thresholdDays = info.rule.thresholdDays;
      // Days until they would count as overdue (0 = last day before it).
      app.daysLeft = info.rule.thresholdDays - app.daysInStatus;
    }
  }

  /**
   * Uses values typed in by the office manager in place of missing ones.
   * app.original keeps what the file said; app.corrected lists what changed.
   */
  function applyOverride(app, o, rules) {
    app.original = { statusRaw: app.statusRaw, dateRaw: app.dateRaw, scoreRaw: app.scoreRaw };
    app.corrected = (app.typed || []).slice();   // typed in step 8 for this row (email, name, score)
    if (!o) return;
    if (o.status) {
      var k = keyOf(o.status);
      var known = rules.statuses[k] || rules.closedStatuses[k];
      app.statusRaw = known ? known.label : clean(o.status);
      app.statusKey = k;
      app.corrected.push('status');
    }
    if (o.date) {
      var p = parseDate(o.date);
      if (p.date) {
        app.date = p.date;
        app.dateRaw = isoDate(p.date);
        app.dateProblem = null;
        app.dateAmbiguous = null;
        app.dateOtherWay = null;
        app.dateReadings = null;
        app.corrected.push('status date');
      }
    } else if (o.dateOk) {
      // A date more than a year old that the office checked in Discovered and says is right.
      app.dateConfirmed = true;
      app.corrected.push('old date confirmed');
    }
    if (o.score !== undefined && o.score !== null && clean(o.score) !== '') {
      app.scoreRaw = clean(o.score);
      app.corrected.push('assessment score');
    } else if ((o.scoreFlag === 'retake' || o.scoreFlag === 'notfound') && !app.scoreRaw) {
      // The office looked for the score: none in Discovered, or the assessment should be retaken.
      app.scoreFlag = o.scoreFlag;
      app.scoreNote = clean(o.scoreNote || '');
      app.corrected.push(o.scoreFlag === 'retake' ? 'retake needed' : 'score not found');
    }
  }

  /**
   * The office's answers (overrides) for one candidate. When typed emails joined several
   * rows (decision 51), each answer stays with the row it was given for: a status or date was
   * already put on its row (resolveGroup); a score, retake or "date is correct" applies only
   * if its row is the one used, and an answer for a row that is not used is noted, not lost silently.
   */
  function answersFor(app, overrides) {
    if (!app.memberKeys || app.memberKeys.length < 2) return overrides[app.key];
    var out = null;
    app.memberKeys.forEach(function (k) {
      var o = overrides[k];
      if (!o) return;
      var rest = {};
      Object.keys(o).forEach(function (f) { if (f !== 'status' && f !== 'date') rest[f] = o[f]; });
      if (!Object.keys(rest).length) return;
      if (k === app.answerKey) { out = rest; return; }
      var lines = (app.allRecords || []).filter(function (r) { return r.origKey === k; }).map(function (r) { return r.line; });
      var what = rest.score ? 'score ' + rest.score : rest.scoreFlag === 'retake' ? '"Retake needed"' : rest.scoreFlag ? '"Score not found"' : rest.dateOk ? '"Date is correct"' : 'an answer';
      app.notes.push('Your ' + what + ' for line ' + lines.join(', ') + ' is not used: line ' + app.line + ' is the current row for this candidate');
    });
    return out || undefined;
  }

  function assignManager(app, assignments, jobDefaults, skips) {
    // A manager picked for any of the rows joined into this candidate (decision 51); the row in use first.
    var keys = app.memberKeys && app.memberKeys.length > 1
      ? [app.answerKey].concat(app.memberKeys.filter(function (k) { return k !== app.answerKey; })) : [app.key];
    var picks = [];
    keys.forEach(function (k) {
      var m = assignments[k];
      if (m && !picks.some(function (x) { return managerKey(x) === managerKey(m); })) picks.push(m);
    });
    if (!app.manager && picks.length > 1) {
      // Rows of one candidate were given different managers: show the clash, don't pick one.
      app.reviewReasons.push('Rows for this candidate (lines ' + app.lines.join(', ') + ') were given different hiring managers: ' + picks.join(' and '));
      app.outcome = 'review';
    }
    if (app.manager) {
      app.assignedManager = app.manager;
      app.managerSource = 'file';
    } else if (skips[app.key] || skips[app.answerKey]) {
      // Left on "skip" by the office: nobody, whatever the saved rule for the job says (decision 76).
      app.assignedManager = '';
      app.managerSource = 'skipped';
    } else if (picks.length) {
      app.assignedManager = picks[0];
      app.managerSource = 'assigned';
    } else if (app.job && jobDefaults[keyOf(app.job)]) {
      app.assignedManager = jobDefaults[keyOf(app.job)];
      app.managerSource = 'job-default';
    } else {
      app.assignedManager = '';
      app.managerSource = null;
    }
  }

  // ---------------------------------------------------------------------------
  // Email drafts
  // ---------------------------------------------------------------------------

  function plural(n, one, many) { return n + ' ' + (n === 1 ? one : (many || one + 's')); }

  /** "Mike Torres" -> "Mike"; "Torres, Mike" -> "Mike". */
  function firstName(full) {
    var s = clean(full);
    if (s.indexOf(',') !== -1) s = clean(s.split(',').slice(1).join(' '));
    return s.split(' ')[0] || 'there';
  }

  /** Short, plain reason a record is being checked, for the email. */
  function checkReason(app) {
    var reasons = app.reviewReasons || [];
    var r = reasons.join(' ');
    if (app.conflict || /backwards|Conflicting rows|different hiring managers/.test(r)) return 'conflicting records';
    if (app.malformed) return 'row could not be read';
    if (app.pairHold) return 'email missing or wrong';
    if (reasons.some(function (x) { return x === 'No status' || /^Unknown status/.test(x); })) return 'status missing or unknown';
    if (/after the report date|more than a year/.test(r)) return 'date looks wrong';
    if (app.dateReadings && app.dateReadings.length) return 'date being confirmed';
    if (app.detailIssues && app.detailIssues.length) {
      return app.detailIssues.map(function (d) { return { name: 'name missing', email: 'email missing or wrong', score: 'score to check' }[d]; }).join(', ');
    }
    if (/date/i.test(r)) return 'date missing or unreadable';
    return 'needs a check';
  }

  function escHtml(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  /** Short notes for the email (the page shows the full wording). */
  function emailNotes(app) {
    var notes = (app.warnings || []).map(function (w) {
      var m = /assessment score \(([^)]+)\)/.exec(w);
      if (m) return 'Score ' + m[1] + ' on file: status may be out of date';
      if (/no assessment score/.test(w)) return 'No score on file';
      if (/Possibly the same person/.test(w)) return 'Possible duplicate entry';
      return w;
    });
    if (app.resolvedConflict) notes.unshift(plural(app.resolvedConflict.rowCount, 'record') + ' found; using ' + app.resolvedConflict.statusRaw + ' (' + app.resolvedConflict.dateText + ')');
    if (app.autoConflict) notes.unshift(plural(app.autoConflict.rowCount, 'record') + ' found that disagree; using ' + (app.autoConflict.again ? 'the newest row (applied again after being finished), ' : 'the furthest step, ') + app.autoConflict.statusRaw + ' (' + app.autoConflict.dateText + '). Please check');
    otherJobNotes(app).forEach(function (n) { notes.push(n); });
    if (app.asks && app.asks.length) {
      // An odd score is asked about, so it is not also used as a hint about the status.
      if (/the correct score/.test(app.asks.join())) notes = notes.filter(function (n) { return !/^Score .* on file: status may be out of date$/.test(n); });
      notes.unshift(askText(app));
    }
    return notes;
  }
  /** "Please reply with their current status and the date they reached it". */
  /** An on-track candidate with no name is shown with the email in the file, so the manager knows who is meant. */
  function onTrackName(app) { return app.name || (app.email ? '(no name, ' + app.email + ')' : '(no name)'); }
  function askText(app) {
    var a = app.asks.slice();
    if (a[0] === 'their current status' && a.indexOf('the date they reached this status') !== -1) a[a.indexOf('the date they reached this status')] = 'the date they reached it';
    return 'Please reply with ' + (a.length > 1 ? a.slice(0, -1).join(', ') + ' and ' : '') + a[a.length - 1];
  }

  /** On-track candidates carry one note only: rows that disagree, where the tool used the furthest step (decision 54). */
  function onTrackNotes(app) {
    var out = app.autoConflict ? [plural(app.autoConflict.rowCount, 'record') + ' found that disagree; using ' + (app.autoConflict.again ? 'the newest row (applied again after being finished), ' : 'the furthest step, ') +
      app.autoConflict.statusRaw + ' (' + app.autoConflict.dateText + '). Please check'] : [];
    if (app.asks && app.asks.length) out.unshift(askText(app));
    return out;
  }

  /**
   * "Also applied for Office Assistant (Dana Wu · Assessment Completed, 5 days)": the
   * other jobs, with who manages them and where they stand, so managers can coordinate.
   */
  function otherJobNotes(app) {
    // Not those still waiting for the office: rows with two managers, a removed pick, or rows that may be one person.
    return (app.otherApps || []).filter(function (o) { return !o.heldForPick && !o.pairHold; }).map(function (o) {
      // A record still being checked (rows disagree, no date...) has no reliable status to quote.
      var status = o.outcome === 'review' ? 'record being checked' : (o.statusLabel || o.statusRaw || 'no status');
      var days = o.undated ? ', no clear status date' : o.outcome !== 'review' && o.daysInStatus !== null && o.daysInStatus !== undefined ? ', ' + plural(o.daysInStatus, 'day') : '';
      return 'Also applied for ' + (o.job || 'another job') + ' (' + (o.assignedManager || 'no hiring manager yet') + ' · ' + status + days + ')';
    });
  }

  /** What the tool did with the rows of one application (for the multiple-rows section). */
  /**
   * Every file line for one person, in file order, with a plain note on what it is
   * and whether it looks like a mistake (possible: true), for the review screen.
   * row: { line, job, statusRaw, dateText, manager, scoreRaw, appKey, removed, possible, note,
   *        suggestDelete (an exact copy, or a row not picked under "Rows that disagree"),
   *        chosen (the row the office manager picked under "Rows that disagree") }
   */
  function personRows(person) {
    var rows = [];
    var jobs = {};
    person.apps.forEach(function (app) { jobs[keyOf(app.job)] = true; });
    var manyJobs = Object.keys(jobs).length > 1;
    function base(rec) {
      return { line: rec.line, job: rec.job, statusRaw: rec.statusRaw,
        dateText: rec.date ? formatDate(rec.date) : (rec.dateRaw || 'no date'),
        manager: rec.manager, scoreRaw: rec.scoreRaw, kind: '', removed: false, possible: false, suggestDelete: false, chosen: false, note: '' };
    }
    person.apps.forEach(function (app) {
      var recs = app.allRecords || app.records;
      recs.forEach(function (rec) {
        var row = base(rec);
        row.appKey = app.key;
        var copyOf = null;
        (app.records || []).forEach(function (d) { if ((d.duplicateLines || []).indexOf(rec.line) !== -1) copyOf = d.line; });
        var others = recs.filter(function (o) { return o.line !== rec.line; }).map(function (o) { return o.line; });
        // kind: what the row is; note: one short sentence, blank when there is nothing to say.
        if (copyOf !== null) {
          row.kind = 'copy'; row.possible = true; row.suggestDelete = true;
          row.note = 'Exact copy of line ' + copyOf;
        } else if (app.conflict) {
          row.kind = 'conflict'; row.possible = true;
          row.note = 'Clashes with line ' + others.join(', ') + '. Delete the wrong one, or pick the correct one under "Clashing details"';
        } else if (app.resolvedConflict && rec.line === app.resolvedConflict.line) {
          row.kind = 'chosen'; row.chosen = true;
          row.note = 'You picked this one under "Clashing details"';
        } else if (app.autoConflict && rec.line === app.autoConflict.line) {
          row.kind = 'auto'; row.possible = true;
          row.note = 'Used: the furthest step of the rows that clash (the tool\'s guess). Pick another under "Clashing details" if it is wrong';
        } else if (app.autoConflict) {
          row.kind = 'not-used'; row.possible = true;
          row.note = 'Clashes with line ' + app.autoConflict.line + ' (' + (app.autoConflict.statusRaw || 'no status') + '), which the tool used as the furthest step';
        } else if (app.resolvedConflict) {
          row.kind = 'not-chosen'; row.possible = true; row.suggestDelete = true;
          row.note = 'Not picked under "Clashing details" (you picked line ' + app.resolvedConflict.line + ', ' + (app.resolvedConflict.statusRaw || 'no status') + ')';
        } else if (others.length && rec.line === app.line) {
          var copies = (app.records || []).filter(function (d) { return d.line === rec.line; }).map(function (d) { return d.duplicateLines; })[0] || [];
          row.kind = 'used';
          row.note = copies.length === others.length
            ? 'Used (line ' + copies.join(', ') + (copies.length === 1 ? ' is a copy' : ' are copies') + ')'
            : 'Latest row for this job, so it is used';
        } else if (others.length) {
          row.kind = 'older'; row.possible = true;
          row.note = 'Older than line ' + app.line + ', which is used';
        } else {
          row.kind = manyJobs ? 'separate' : 'only';
          row.note = '';
        }
        if (rec.sharedWith) { row.possible = true; row.note = (row.note ? row.note + '. ' : '') + rec.sharedWith; }
        rows.push(row);
      });
    });
    (person.removed || []).forEach(function (rec) {
      var row = base(rec);
      row.removed = true;
      row.kind = 'removed';
      row.note = 'Removed by you for this report';
      rows.push(row);
    });
    return rows.sort(function (a, b) { return a.line - b.line; });
  }

  function rowHandling(app) {
    var n = app.lines.length;
    if (app.conflict) return { kind: 'conflict', text: n + ' rows for this job have clashing details; not judged until you pick the correct one' };
    if (app.autoConflict) return { kind: 'auto', text: n + ' rows had clashing details; the tool used line ' + app.autoConflict.line + ' (' + app.autoConflict.statusRaw + ', ' + app.autoConflict.dateText + '), the furthest step' };
    if (app.resolvedConflict) return { kind: 'resolved', text: n + ' rows had clashing details; you picked line ' + app.resolvedConflict.line + ' (' + app.resolvedConflict.statusRaw + ', ' + app.resolvedConflict.dateText + ')' };
    var dup = app.notes.filter(function (x) { return /Exact duplicate rows merged/.test(x); })[0];
    var replaced = app.notes.filter(function (x) { return /replaced by the latest/.test(x); })[0];
    var sameish = app.notes.filter(function (x) { return /differ only in name or score/.test(x); })[0];
    if (replaced) return { kind: 'replaced', text: n + ' rows; the latest one is used (' + replaced.replace(/^.*?\(/, '').replace(/\)$/, '') + ')' };
    if (dup) return { kind: 'merged', text: n + ' identical rows merged into 1 (lines ' + app.lines.join(', ') + ')' };
    if (sameish) return { kind: 'merged', text: n + ' near-identical rows merged into 1 (lines ' + app.lines.join(', ') + ')' };
    if (n > 1) return { kind: 'merged', text: n + ' rows merged into 1 (lines ' + app.lines.join(', ') + ')' };
    return { kind: 'separate', text: 'Separate application (line ' + app.lines[0] + ')' };
  }

  function shortAction(app) { return app.shortAction || app.action; }

  function statusText(app) { return app.statusLabel || app.statusRaw || (app.passedOn ? 'No status on file' : '—'); }

  /** What the "Status date" column says for a stuck candidate with no usable date. */
  function undatedText(app) {
    if (app.dateIssue.kind === 'missing') return 'No date on file';
    return 'Check date: ' + (app.dateIssue.kind === 'future' || app.dateIssue.kind === 'old' ? formatDate(app.date) : app.dateRaw);
  }

  /**
   * Email for one manager, most overdue candidate first.
   * Returns { to, subject, body, html }:
   *   html  a compact table, for pasting into Gmail/Outlook (keeps its layout);
   *   body  the same content as short plain-text lines, for mailto: links and .txt files.
   */
  /**
   * The content of one manager's email as plain data, for the picture of the table,
   * the PDF and the ready-to-send email file (src/export.js). Same words as buildEmail.
   */
  function emailModel(manager, reportDate, opts) {
    var em = buildEmail(manager, reportDate, opts);
    var typed = false;
    function statusDate(app) {
      if (app.undated) return undatedText(app);
      if (!app.date) return '—';
      var t = (app.corrected || []).indexOf('status date') !== -1;
      if (t) typed = true;
      return formatDate(app.date) + (t ? '*' : '');
    }
    var stuck = manager.stuck.map(function (app, i) {
      return { n: i + 1, name: app.name || '(no name)', email: app.email || '', job: app.job || '—', status: statusText(app),
        statusDate: statusDate(app), wait: app.undated ? 'unknown' : plural(app.daysInStatus, 'day'),
        overdue: app.overdueDays === null ? 'unknown' : app.overdueDays ? plural(app.overdueDays, 'day') : '—', undated: app.overdueDays === null,
        next: shortAction(app), notes: emailNotes(app) };
    });
    var onTrack = (manager.onTrack || []).map(function (app) {
      return { name: onTrackName(app), email: app.email || '', job: app.job || '—', status: app.statusLabel || app.statusRaw || '—', statusDate: statusDate(app),
        wait: plural(app.daysInStatus, 'day'), left: app.daysLeft === 0 ? 'last day' : plural(app.daysLeft, 'day') + ' left', notes: onTrackNotes(app) };
    });
    var lines = em.body.split('\n');
    return {
      to: em.to, subject: em.subject, managerName: manager.name, asOf: formatDate(reportDate),
      hi: lines[0], intro: lines[2], stuck: stuck, onTrack: onTrack,
      typedNote: typed ? '* Status date added by the office; it is not in Discovered.' : '',
      reviewLine: (lines.filter(function (l) { return /^Also checking /.test(l); })[0] || ''),
      signature: (opts && opts.signature) || '', body: em.body, html: em.html
    };
  }

  function buildEmail(manager, reportDate, opts) {
    opts = opts || {};
    var stuck = manager.stuck;
    var onTrack = manager.onTrack || [];
    var asOf = formatDate(reportDate);
    var nAskOn = onTrack.filter(function (a) { return a.asks && a.asks.length; }).length;
    var subject = stuck.length
      ? 'Follow-up needed: ' + plural(stuck.length, 'candidate') + ' (as of ' + asOf + ')'
      : nAskOn ? 'Details needed for ' + plural(nAskOn, 'candidate') + ' (as of ' + asOf + ')'
      : 'No follow-ups needed' + (onTrack.length ? ': ' + plural(onTrack.length, 'candidate') + ' on track' : '') + ' (as of ' + asOf + ')';
    var hi = 'Hi ' + firstName(manager.name) + ',';
    var onTrackBit = onTrack.length
      ? ' ' + plural(onTrack.length, 'other candidate') + (onTrack.length === 1 ? ' is' : ' are') + ' on track (listed below, no action needed yet).'
      : '';
    var nUndated = stuck.filter(function (a) { return a.undated; }).length;
    var undatedBit = !nUndated ? '' : nUndated === stuck.length
      ? (nUndated === 1 ? ' The status date is' : ' The status dates are') + ' missing or unclear, so the waiting time is not known.'
      : ' ' + nUndated + (nUndated === 1 ? ' has' : ' have') + ' a missing or unclear status date and ' + (nUndated === 1 ? 'is' : 'are') + ' listed last.';
    // With the missing details asked for under each name, the opening line points there instead.
    var nAsk = stuck.filter(function (a) { return a.asks && a.asks.length; }).length;
    if (nAsk) undatedBit = ' ' + (nAsk === stuck.length ? (nAsk === 1 ? 'We are missing details' : 'We are missing details for all of them') : 'For ' + nAsk + ' of them we are missing details') + ': please reply with what is asked for under the name.';
    var intro = stuck.length
      ? plural(stuck.length, 'candidate') + (stuck.length === 1 ? ' needs' : ' need') + ' a next step' + (nUndated < stuck.length ? ', most overdue first' : '') + ' (as of ' + asOf + ').' + undatedBit + ' If a status is out of date, just let me know.' + onTrackBit
      : (nAskOn ? 'None of your candidates are stuck as of ' : 'Good news: none of your candidates are stuck as of ') + asOf + '.' + (nAskOn ? ' We are missing details for ' + plural(nAskOn, 'candidate') + ': please reply with what is asked for under the name.' : '') + (onTrack.length ? ' ' + plural(onTrack.length, 'candidate') + (onTrack.length === 1 ? ' is' : ' are') + ' on track (listed below).' : '');
    function timeLeft(app) { return app.daysLeft === 0 ? 'last day' : plural(app.daysLeft, 'day') + ' left'; }
    // Status date as used for the count; "*" when the office typed it in (not in the export).
    var typedDates = 0;
    function statusDate(app) {
      if (app.undated) return undatedText(app);
      if (!app.date) return '—';
      var typed = (app.corrected || []).indexOf('status date') !== -1;
      if (typed) typedDates++;
      return formatDate(app.date) + (typed ? '*' : '');
    }
    var TYPED_NOTE = '* Status date added by the office; it is not in Discovered.';
    var reviewItems = [];
    (manager.review || []).forEach(function (a) {
      var t = (a.name || '(no name)') + (a.job ? ' (' + a.job + ')' : '') + ': ' + checkReason(a);
      if (reviewItems.indexOf(t) === -1) reviewItems.push(t);   // two rows of one person are named once
    });
    var reviewLine = reviewItems.length
      ? 'Also checking ' + plural(reviewItems.length, 'record') + ' before they can be judged: ' + reviewItems.join('; ') + '.'
      : '';
    var sign = opts.signature || '';

    // ---- plain text: one line per candidate ----
    var lines = [hi, '', intro];
    if (stuck.length) {
      lines.push('');
      stuck.forEach(function (app, i) {
        lines.push((i + 1) + '. ' + (app.name || '(no name)') + ' (' + (app.job || 'no job title') + ') | ' +
          (app.undated ? statusText(app) + ', ' + statusDate(app).replace(/^No/, 'no').replace(/^Check/, 'check') + ', waiting time unknown'
            : statusText(app) + ' since ' + statusDate(app) + ', ' + app.daysInStatus + 'd') + (app.overdueDays ? ', ' + app.overdueDays + 'd overdue' : '') + ' | ' + shortAction(app));
        var notes = emailNotes(app);
        if (notes.length) lines.push('   Note: ' + notes.join('; '));
      });
    }
    if (onTrack.length) {
      lines.push('');
      lines.push('On track (no action needed yet):');
      onTrack.forEach(function (app) {
        lines.push('- ' + onTrackName(app) + ' (' + (app.job || 'no job title') + ') | ' +
          app.statusLabel + ' since ' + statusDate(app) + ', ' + app.daysInStatus + 'd, ' + timeLeft(app));
        var otn = onTrackNotes(app);
        if (otn.length) lines.push('  Note: ' + otn.join('; '));
      });
    }
    if (typedDates) { lines.push(''); lines.push(TYPED_NOTE); }
    typedDates = 0;   // counted again for the HTML below
    if (reviewLine) { lines.push(''); lines.push(reviewLine); }
    lines.push('');
    lines.push('Thanks,');
    if (sign) lines.push(sign);

    // ---- HTML: a compact table (inline styles; email apps ignore <style>) ----
    var font = 'font-family:Arial,Helvetica,sans-serif;font-size:14px;color:#1d2430;';
    var th = 'style="text-align:left;padding:6px 10px;background:#f1f3f6;border-bottom:1px solid #d5dae2;font-size:12px;color:#5b6577;white-space:nowrap;"';
    var td = 'padding:6px 10px;border-bottom:1px solid #e6e9ee;vertical-align:top;';
    var h = '<div style="' + font + '">';
    h += '<p style="margin:0 0 10px;">' + escHtml(hi) + '</p>';
    h += '<p style="margin:0 0 12px;">' + escHtml(intro) + '</p>';
    if (stuck.length) {
      h += '<table cellpadding="0" cellspacing="0" style="border-collapse:collapse;' + font + '">' +
        '<tr><th ' + th + '>#</th><th ' + th + '>Candidate</th><th ' + th + '>Job</th><th ' + th + '>Status</th>' +
        '<th ' + th + '>Status date</th><th ' + th + '>Total wait time</th><th ' + th + '>Overdue by</th><th ' + th + '>Next step</th></tr>';
      stuck.forEach(function (app, i) {
        var notes = emailNotes(app);
        h += '<tr>' +
          '<td style="' + td + 'color:#5b6577;">' + (i + 1) + '</td>' +
          '<td style="' + td + '"><b>' + escHtml(app.name || '(no name)') + '</b>' +
            (app.email && (app.detailIssues || []).indexOf('email') !== -1 ? '<br><span style="font-size:12px;">' + escHtml(app.email) + '</span>' : app.email ? '<br><a href="mailto:' + escHtml(app.email) + '" style="color:#2457c5;font-size:12px;">' + escHtml(app.email) + '</a>' : '') +
            (notes.length ? '<br><span style="color:#9a5b00;font-size:12px;">' + escHtml(notes.join('; ')) + '</span>' : '') + '</td>' +
          '<td style="' + td + '">' + escHtml(app.job || '—') + '</td>' +
          '<td style="' + td + '">' + escHtml(statusText(app)) + '</td>' +
          '<td style="' + td + 'white-space:nowrap;">' + escHtml(statusDate(app)) + '</td>' +
          '<td style="' + td + 'white-space:nowrap;">' + (app.undated ? 'unknown' : plural(app.daysInStatus, 'day')) + '</td>' +
          '<td style="' + td + 'white-space:nowrap;' + (app.overdueDays === null ? '">unknown' : 'color:#a4262c;font-weight:bold;">' + (app.overdueDays ? plural(app.overdueDays, 'day') : '—')) + '</td>' +
          '<td style="' + td + '">' + escHtml(shortAction(app)) + '</td>' +
          '</tr>';
      });
      h += '</table>';
    }
    if (onTrack.length) {
      h += '<p style="margin:16px 0 6px;font-weight:bold;">On track <span style="font-weight:normal;color:#5b6577;font-size:13px;">(no action needed yet; least time left first)</span></p>' +
        '<table cellpadding="0" cellspacing="0" style="border-collapse:collapse;' + font + '">' +
        '<tr><th ' + th + '>Candidate</th><th ' + th + '>Job</th><th ' + th + '>Status</th><th ' + th + '>Status date</th><th ' + th + '>Total wait time</th><th ' + th + '>Time left</th></tr>';
      onTrack.forEach(function (app) {
        h += '<tr>' +
          '<td style="' + td + '">' + escHtml(onTrackName(app)) +
            (onTrackNotes(app).length ? '<br><span style="color:#9a5b00;font-size:12px;">' + escHtml(onTrackNotes(app).join('; ')) + '</span>' : '') + '</td>' +
          '<td style="' + td + '">' + escHtml(app.job || '—') + '</td>' +
          '<td style="' + td + '">' + escHtml(app.statusLabel) + '</td>' +
          '<td style="' + td + 'white-space:nowrap;">' + escHtml(statusDate(app)) + '</td>' +
          '<td style="' + td + 'white-space:nowrap;">' + plural(app.daysInStatus, 'day') + '</td>' +
          '<td style="' + td + 'white-space:nowrap;color:#1d7a46;">' + escHtml(timeLeft(app)) + '</td>' +
          '</tr>';
      });
      h += '</table>';
    }
    if (typedDates) h += '<p style="margin:8px 0 0;color:#5b6577;font-size:12px;">' + escHtml(TYPED_NOTE) + '</p>';
    if (reviewLine) h += '<p style="margin:12px 0 0;color:#5b6577;font-size:13px;">' + escHtml(reviewLine) + '</p>';
    h += '<p style="margin:14px 0 0;">Thanks,' + (sign ? '<br>' + escHtml(sign) : '') + '</p></div>';

    return { to: opts.to || '', subject: subject, body: lines.join('\n') + '\n', html: h };
  }

  return {
    DEFAULT_RULES: DEFAULT_RULES,
    COLUMNS: COLUMNS,
    cloneRules: cloneRules,
    parseCsv: parseCsv,
    mapColumns: mapColumns,
    parseDate: parseDate,
    formatDate: formatDate,
    isoDate: isoDate,
    toReportDate: toReportDate,
    analyze: analyze,
    managerBreakdown: managerBreakdown,
    managerKey: managerKey,
    isEmail: function (v) { return !!idEmail(clean(v)); },
    buildEmail: buildEmail,
    emailModel: emailModel,
    otherJobNotes: otherJobNotes,
    keyOf: keyOf
  };
});
