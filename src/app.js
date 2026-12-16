/*
 * Pulse — page logic. All the deciding happens in core.js;
 * this file only reads the file, keeps settings, and draws the page.
 *
 * Settings (managers, emails, job -> manager defaults, one-off assignments,
 * thresholds, sign-off) are kept in this browser's localStorage. They are never
 * written back into the export file.
 */
(function () {
  'use strict';
  var Core = window.StuckCore;
  // The stored names keep the tool's first name ("Stuck Candidates", now Pulse, decision 78): renaming
  // them would lose the managers, addresses and rules already saved in people's browsers.
  var STORE_KEY = 'stuckCandidates.settings.v1';

  // ---------------------------------------------------------------- settings
  function loadSettings() {
    var s = {};
    try { s = JSON.parse(localStorage.getItem(STORE_KEY) || '{}') || {}; } catch (e) { s = {}; }
    return {
      managers: Array.isArray(s.managers) ? s.managers : [],       // [{ name, email }]
      jobDefaults: s.jobDefaults && typeof s.jobDefaults === 'object' ? s.jobDefaults : {}, // { jobKey: { job, manager } }
      assignments: s.assignments && typeof s.assignments === 'object' ? s.assignments : {}, // { appKey: manager }
      // Candidates left on "skip" although their job has a saved rule: { appKey: 'YYYY-MM-DD' last seen in an export }.
      skips: s.skips && typeof s.skips === 'object' ? s.skips : {},
      assignmentSeen: s.assignmentSeen && typeof s.assignmentSeen === 'object' ? s.assignmentSeen : {}, // { appKey: 'YYYY-MM-DD' last seen in an export }
      thresholds: s.thresholds && typeof s.thresholds === 'object' ? s.thresholds : {},     // { statusKey: days }
      // Statuses that end the process (never stuck). null = the defaults (Rejected, Hired, Withdrawn).
      finished: Array.isArray(s.finished) ? s.finished : null,
      // Spellings that mean a known status, e.g. { "assessment completedd": "assessment completed" }.
      statusAliases: s.statusAliases && typeof s.statusAliases === 'object' ? s.statusAliases : {},
      // Statuses added by the office: [{ label, thresholdDays, action }].
      extraStatuses: Array.isArray(s.extraStatuses) ? s.extraStatuses : [],
      signature: typeof s.signature === 'string' ? s.signature : ''
    };
  }
  var settings = loadSettings();
  function saveSettings() {
    // Picks for candidates identified only by their row number ("line:...") are kept
    // for this session only: next week a different person may be on that row.
    var stored = JSON.parse(JSON.stringify(settings));
    Object.keys(stored.assignments).forEach(function (k) {
      if (k.indexOf('line:') === 0) { delete stored.assignments[k]; delete stored.assignmentSeen[k]; }
    });
    Object.keys(stored.skips).forEach(function (k) { if (k.indexOf('line:') === 0) delete stored.skips[k]; });
    try { localStorage.setItem(STORE_KEY, JSON.stringify(stored)); }
    catch (e) { toast('Could not save settings in this browser: ' + e.message); }
  }

  // Saved one-off picks are forgotten once their candidate hasn't appeared in an
  // export for this long, so old choices can't pile up or resurface.
  var ASSIGNMENT_KEEP_DAYS = 30;
  function tidyAssignments(result) {
    var today = Core.isoDate(Core.toReportDate());
    var present = {};
    result.applications.forEach(function (a) { present[a.key] = true; });
    Object.keys(settings.assignments).forEach(function (k) {
      if (present[k] || !settings.assignmentSeen[k]) settings.assignmentSeen[k] = today;
      var ageDays = (Core.toReportDate(today) - Core.toReportDate(settings.assignmentSeen[k])) / 86400000;
      if (ageDays > ASSIGNMENT_KEEP_DAYS) { delete settings.assignments[k]; delete settings.assignmentSeen[k]; }
    });
    Object.keys(settings.skips).forEach(function (k) {
      if (present[k]) settings.skips[k] = today;
      else if ((Core.toReportDate(today) - Core.toReportDate(settings.skips[k])) / 86400000 > ASSIGNMENT_KEEP_DAYS) delete settings.skips[k];
    });
    Object.keys(settings.assignmentSeen).forEach(function (k) { if (!settings.assignments[k]) delete settings.assignmentSeen[k]; });
  }

  function finishedLabels() {
    if (settings.finished) return settings.finished.slice();
    var d = Core.DEFAULT_RULES.closedStatuses;
    return Object.keys(d).map(function (k) { return d[k].label; });
  }

  function currentRules() {
    var rules = Core.cloneRules(Core.DEFAULT_RULES);
    settings.extraStatuses.forEach(function (x) {
      var k = Core.keyOf(x.label);
      if (!k || rules.statuses[k]) return;
      var action = String(x.action || '').trim() || 'Follow up on this candidate.';
      rules.statuses[k] = { label: x.label, rank: null, thresholdDays: x.thresholdDays, custom: true,
        reason: 'No progress recorded in "' + x.label + '"', action: action, short: action.length > 40 ? action.slice(0, 38) + '…' : action };
    });
    Object.keys(settings.thresholds).forEach(function (k) {
      var n = settings.thresholds[k];
      if (rules.statuses[k] && typeof n === 'number' && n >= 0) rules.statuses[k].thresholdDays = n;
    });
    rules.closedStatuses = {};
    finishedLabels().forEach(function (label) {
      var k = Core.keyOf(label);
      if (k && !rules.statuses[k]) rules.closedStatuses[k] = { label: label, rank: 100 };
    });
    rules.aliases = {};
    Object.keys(settings.statusAliases).forEach(function (from) {
      var to = settings.statusAliases[from];
      if (rules.statuses[to] || rules.closedStatuses[to]) rules.aliases[from] = to;
    });
    return rules;
  }

  function findManager(name) {
    var k = Core.keyOf(name);
    for (var i = 0; i < settings.managers.length; i++) {
      if (Core.keyOf(settings.managers[i].name) === k) return settings.managers[i];
    }
    return null;
  }
  function upsertManager(name, email) {
    name = String(name || '').replace(/\s+/g, ' ').trim();
    if (!name) return null;
    var m = findManager(name);
    if (!m) { m = { name: name, email: '' }; settings.managers.push(m); }
    if (email !== undefined) m.email = String(email || '').trim();
    saveSettings();
    return m;
  }

  // ------------------------------------------------------------------- state
  var state = {
    csvText: null, fileName: '', reportDate: '', result: null,
    overrides: {},       // { appKey: { status, date, score } } typed in by the user, this file only
    rowChoices: {},      // { appKey: line | 'hold' } which of several disagreeing rows to use ('hold': don't guess), this file only
    noStatusGuess: {},   // { statusKey: true } typos the office said not to correct (decision 54), this file only
    removedLines: {},    // { line: true } rows deleted under "Multiple applications for the same candidate", this file only
    rowEdits: {},        // { line: { name, email, job, manager, status, date, score } } damaged rows corrected in step 8, this file only
    cellEdits: {},       // { line: { email, name, score, keep } } missing or wrong details typed in step 8 (or "Keep as is"), this file only
    passOn: {},          // { kind: 'fill' } kinds of missing details the office fills in itself; the others are asked of the hiring manager (decision 68), this file only
    fixStatus: 'none',   // 'new' (just uploaded) | 'pending' (lists held back) | 'done'
    droppedList: [],     // candidates whose picked row was removed: shown on the summary until the office confirms
    sendFail: {},        // { managerKey: text } why the last try to send failed (no sent mark)
    sent: {},            // { managerKey: { app, at } } emails marked as sent when Send was clicked, this file only
    autoWizard: false    // open the fix wizard once the upload log is closed
  };

  function todayIso() { return Core.isoDate(Core.toReportDate()); }
  state.reportDate = todayIso();

  // ------------------------------------------------------------------ helpers
  var $ = function (id) { return document.getElementById(id); };
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  // Keyboard shortcuts for any computer: we can't know if it is Windows or a Mac.
  var PASTE_KEYS = 'Ctrl+V (Windows) or ⌘ Cmd+V (Mac)';
  var COPY_KEYS = 'Ctrl+C (Windows) or ⌘ Cmd+C (Mac)';
  function plural(n, one, many) { return n + ' ' + (n === 1 ? one : (many || one + 's')); }
  var WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

  var toastTimer;
  function toast(msg) {
    var open = Array.prototype.filter.call(document.querySelectorAll('dialog[open]'), function (d) { return d.id !== 'sendDialog'; });
    var host = open.length ? open[open.length - 1] : document.body;
    if ($('toast').parentNode !== host) host.appendChild($('toast'));
    var t = $('toast'); t.textContent = msg; t.classList.add('show');
    clearTimeout(toastTimer); toastTimer = setTimeout(function () { t.classList.remove('show'); }, Math.max(2600, String(msg).length * 55));
  }

  // The hidden copy boxes go in the top open window (dialog): while a window like the fix
  // window is open, the rest of the page is locked and nothing in it can be copied.
  function copyHost() {
    var open = Array.prototype.filter.call(document.querySelectorAll('dialog[open]'), function (d) { return d.id !== 'sendDialog'; });
    return open.length ? open[open.length - 1] : document.body;
  }
  function copyText(text, done) {
    function fallback() {
      var ta = document.createElement('textarea');
      ta.value = text; ta.style.position = 'fixed'; ta.style.opacity = '0';
      var host = copyHost(); host.appendChild(ta); ta.select();
      var ok = false; try { ok = document.execCommand('copy'); } catch (e) { ok = false; }
      host.removeChild(ta);
      toast(ok ? 'Copied' : 'Could not copy automatically; select the text and press ' + COPY_KEYS);
      if (done) done(ok);
    }
    if (navigator.clipboard && window.isSecureContext) {
      navigator.clipboard.writeText(text).then(function () { toast('Copied'); if (done) done(true); }, fallback);
    } else fallback();
  }

  /**
   * Copies formatted HTML (with a plain-text fallback) so a table pasted into
   * Gmail or Outlook keeps its layout. Tries the modern clipboard API, then the
   * older "select and copy" method, which also carries formatting.
   */
  function copyRich(html, plain, msg, done) {
    msg = msg || 'Copied. Paste it into a new email';
    var finished = false;
    function end(ok) { if (!finished) { finished = true; if (done) done(ok !== false); } }   // done(false) when nothing could be copied (QA R5-2)
    function fallback() {
      var box = document.createElement('div');
      box.contentEditable = 'true';
      box.innerHTML = html;
      box.style.position = 'fixed'; box.style.left = '-9999px'; box.style.top = '0';
      var host = copyHost(); host.appendChild(box);
      var range = document.createRange(); range.selectNodeContents(box);
      var sel = window.getSelection(); sel.removeAllRanges(); sel.addRange(range);
      var ok = false; try { ok = document.execCommand('copy'); } catch (e) { ok = false; }
      sel.removeAllRanges(); host.removeChild(box);
      if (ok) { toast(msg); end(true); }
      else copyText(plain, end);
    }
    if (navigator.clipboard && navigator.clipboard.write && window.ClipboardItem && window.isSecureContext) {
      var item = new ClipboardItem({
        'text/html': new Blob([html], { type: 'text/html' }),
        'text/plain': new Blob([plain], { type: 'text/plain' })
      });
      navigator.clipboard.write([item]).then(function () { toast(msg); end(true); }, fallback);
    } else fallback();
  }

  function download(filename, text, type) {
    var blob = new Blob([text], { type: type || 'text/plain;charset=utf-8' });
    var a = document.createElement('a');
    a.href = URL.createObjectURL(blob); a.download = filename;
    document.body.appendChild(a); a.click(); document.body.removeChild(a);
    setTimeout(function () { URL.revokeObjectURL(a.href); }, 1000);
  }

  // ---- one folder for the PDFs (decision 67) ----
  // A page may not make a folder in Downloads by itself, but Chrome and Edge let the user choose
  // (or create) one, which the tool can then save into. The browser may forget the permission when
  // the page is closed: then the tool asks again. Other browsers, and anyone who prefers it, use
  // Downloads. Nothing outside the chosen folder is read or written.
  var FOLDER_KEY = 'stuckCandidates.pdfFolder';   // { use: 'folder' | 'downloads', name }
  var FOLDER_NAME = 'Pulse';
  var pdfFolder = { dir: null, ok: false, skip: false, next: null, instant: false };
  function folderPossible() { return typeof window.showDirectoryPicker === 'function' && window.isSecureContext; }
  function folderPref() { try { return JSON.parse(localStorage.getItem(FOLDER_KEY)) || {}; } catch (e) { return {}; } }
  function setFolderPref(p) { try { localStorage.setItem(FOLDER_KEY, JSON.stringify(p)); } catch (e) { /* asked again next time */ } }
  function folderReady() { return !!(pdfFolder.dir && pdfFolder.ok); }
  /** Where the next PDF goes, for messages: 'Downloads' or the folder's name. */
  function saveName() { return folderReady() ? pdfFolder.dir.name : 'Downloads'; }
  function saveWhere(name) { return name && name !== 'Downloads' ? 'the folder "' + name + '"' : 'your Downloads folder'; }

  /** The folder's handle is kept in the browser's own database (it cannot go in localStorage). */
  function folderDb(mode, work) {
    return new Promise(function (resolve, reject) {
      var q = indexedDB.open('stuckCandidates', 1);
      q.onupgradeneeded = function () { q.result.createObjectStore('handles'); };
      q.onerror = function () { reject(q.error); };
      q.onsuccess = function () {
        try {
          var t = q.result.transaction('handles', mode), r = work(t.objectStore('handles'));
          t.oncomplete = function () { q.result.close(); resolve(r && r.result); };
          t.onerror = t.onabort = function () { reject(t.error); };
        } catch (e) { reject(e); }
      };
    });
  }
  function rememberFolder(dir) {
    return folderDb('readwrite', function (s) { return dir ? s.put(dir, 'pdf') : s.delete('pdf'); }).catch(function () { /* asked again next time */ });
  }
  function loadFolder() {
    if (!folderPossible() || folderPref().use !== 'folder') return;
    folderDb('readonly', function (s) { return s.get('pdf'); }).then(function (dir) {
      if (!dir || pdfFolder.dir) return;
      pdfFolder.dir = dir;
      return dir.queryPermission({ mode: 'readwrite' }).then(function (p) { pdfFolder.ok = p === 'granted'; });
    }).catch(function () { /* asked again when needed */ }).then(renderFolderSetting);
  }

  /** Saves a file in the chosen folder (replacing one with the same name), or in Downloads. */
  function saveFile(filename, data, type, onDownloads) {   // onDownloads: called if the folder failed
    if (!folderReady()) { download(filename, data, type); return; }
    var dir = pdfFolder.dir, safe = filename.replace(/[\\/:*?"<>|]/g, '_');
    dir.getFileHandle(safe, { create: true }).then(function (f) { return f.createWritable(); }).then(function (w) {
      return w.write(new Blob([data], { type: type })).then(function () { return w.close(); });
    }).catch(function (e) {
      // The folder was moved or deleted, the permission ended, or the old PDF is open in another app.
      if (e && (e.name === 'NotFoundError' || e.name === 'NotAllowedError')) pdfFolder.ok = false;
      download(filename, data, type);
      if (onDownloads) onDownloads();
      toast('"' + filename + '" could not be saved in the folder "' + dir.name + '" (is it open in another app, or was the folder moved?). It is in your Downloads folder instead.');
      renderFolderSetting();
    });
  }

  /**
   * Makes sure the folder is ready, then runs next(). Asks the first time, and again when the
   * browser has dropped the permission. instant: next() needs no fresh click (it only saves files).
   */
  function withFolder(next, instant) {
    if (folderReady() || !folderPossible() || pdfFolder.skip || folderPref().use === 'downloads') { next(); return; }
    openFolderDialog(next, instant);
  }
  function openFolderDialog(next, instant) {
    pdfFolder.next = next; pdfFolder.instant = !!instant;
    var d = $('folderDialog'), name = pdfFolder.dir ? pdfFolder.dir.name : folderPref().name;
    d._step = pdfFolder.dir && next ? 'allow' : 'choose';
    $('folderError').textContent = '';
    $('folderNo').classList.remove('hidden');
    $('folderNo').textContent = d._step === 'allow' ? 'Use Downloads this time' : 'Use Downloads instead';
    if (d._step === 'allow') {
      $('folderTitle').textContent = 'Save the PDFs in "' + name + '" again?';
      $('folderBody').innerHTML = '<p>The browser asks for your permission again each time the page is opened. Click <b>Allow</b>, then <b>Allow</b> (or "Save changes") in the browser\'s message. If it offers <b>Allow on every visit</b>, choose that and it stops asking.</p>';
      $('folderGo').textContent = 'Allow';
    } else {
      $('folderTitle').textContent = 'Choose a folder for the PDFs';
      $('folderBody').innerHTML = '<p>So your Downloads folder does not fill up, the tool can keep its PDFs together in one folder.</p>' +
        (name ? '<p>Last time you used <b>' + esc(name) + '</b>: choose it again.</p>' : '<ol><li>Click <b>Choose a folder…</b> below.</li><li>In the window that opens, click <b>New folder</b> and name it <b>' + FOLDER_NAME + '</b>, unless it is already there.</li><li>Open it and click <b>Select folder</b>, then allow the tool to save there.</li></ol>') +
        '<p class="muted small">Downloads itself cannot be chosen, only a folder inside it. The tool only uses the folder you choose.</p>';
      $('folderGo').textContent = 'Choose a folder…';
    }
    if (!d.open) { if (typeof d.showModal === 'function') d.showModal(); else d.setAttribute('open', ''); }
    $('folderGo').focus();
  }
  function closeFolderDialog() { if ($('folderDialog').open) $('folderDialog').close(); }
  /** The folder is ready: go on at once if the browser still counts the click, else ask for one more. */
  function folderDone() {
    pdfFolder.ok = true;
    pdfFolder.skip = false;
    setFolderPref({ use: 'folder', name: pdfFolder.dir.name });
    rememberFolder(pdfFolder.dir);
    renderFolderSetting();
    var next = pdfFolder.next;
    if (!next) { closeFolderDialog(); toast('PDFs will be saved in the folder "' + pdfFolder.dir.name + '"'); return; }
    if (pdfFolder.instant || (navigator.userActivation && navigator.userActivation.isActive)) { closeFolderDialog(); next(); return; }
    $('folderDialog')._step = 'go';
    $('folderTitle').textContent = 'The folder is ready';
    $('folderBody').innerHTML = '<p>PDFs will be saved in <b>' + esc(pdfFolder.dir.name) + '</b>. You can change this in ⚙ Settings.</p>';
    $('folderError').textContent = '';
    $('folderNo').classList.add('hidden');
    $('folderGo').textContent = 'Continue with the email →';
    $('folderGo').focus();
  }
  $('folderGo').addEventListener('click', function () {
    var step = $('folderDialog')._step;
    $('folderError').textContent = '';
    if (step === 'go') { closeFolderDialog(); pdfFolder.next(); return; }
    if (step === 'allow') {
      pdfFolder.dir.requestPermission({ mode: 'readwrite' }).then(function (p) {
        if (p === 'granted') folderDone();
        else $('folderError').textContent = 'The browser did not get permission. Click Allow to try again, or use Downloads this time.';
      }).catch(function () { pdfFolder.dir = null; openFolderDialog(pdfFolder.next, pdfFolder.instant); });
      return;
    }
    window.showDirectoryPicker({ id: 'stuck-candidates', mode: 'readwrite', startIn: 'downloads' }).then(function (dir) {
      pdfFolder.dir = dir;
      folderDone();
    }).catch(function (e) {
      $('folderError').textContent = e && e.name === 'AbortError' ? 'No folder chosen yet.' : 'That folder cannot be used. Choose another one, or use Downloads.';
    });
  });
  $('folderNo').addEventListener('click', function () {
    if ($('folderDialog')._step === 'allow') pdfFolder.skip = true;   // until the page is opened again
    else useDownloads();
    var next = pdfFolder.next;
    closeFolderDialog();
    if (next) next();
  });
  $('folderCancel').addEventListener('click', closeFolderDialog);
  function useDownloads() {
    pdfFolder.dir = null; pdfFolder.ok = false;
    setFolderPref({ use: 'downloads' });
    rememberFolder(null);
    renderFolderSetting();
  }
  /** ⚙ Settings, "Folder for the PDFs". */
  function renderFolderSetting() {
    var can = folderPossible(), pref = folderPref(), on = pref.use === 'folder' || folderReady();
    var name = pdfFolder.dir ? pdfFolder.dir.name : pref.name;
    $('folderNow').textContent = !can ? 'PDFs are saved in your Downloads folder. Choosing another folder works in Chrome and Edge only.'
      : on ? 'PDFs are saved in the folder "' + name + '".' + (folderReady() ? '' : ' The tool asks for permission again when it saves the next one.')
      : pref.use === 'downloads' ? 'PDFs are saved in your Downloads folder.' : 'Not chosen yet: the tool asks when it saves the first PDF.';
    $('folderSet').classList.toggle('hidden', !can);
    $('folderSet').textContent = on ? 'Choose another folder…' : 'Choose a folder…';
    $('folderUnset').classList.toggle('hidden', !can || pref.use === 'downloads');
  }
  $('folderSet').addEventListener('click', function () { openFolderDialog(null); });
  $('folderUnset').addEventListener('click', function () { useDownloads(); toast('PDFs will be saved in your Downloads folder'); });
  renderFolderSetting();
  loadFolder();

  function csvCell(v) {
    v = String(v == null ? '' : v);
    // Guard against spreadsheet formula injection, and quote when needed.
    if (/^[=+\-@]/.test(v)) v = "'" + v;
    return /[",\r\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v;
  }

  function slug(s) { return String(s).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'manager'; }

  // ------------------------------------------------------------- upload log
  // A step-by-step account of what happened to the file, shown in a dialog.
  // The real work takes milliseconds; the lines are revealed one at a time so a
  // person can follow them. Every line is built from the actual result.
  var LOG_KEY = 'stuckCandidates.showUploadLog';
  var LOG_MAX_MS = 2500;    // from choosing the file to the last line, reading included: done within 3 seconds
  var LOG_STEP_MAX_MS = 300;
  var ICONS = { ok: '✓', info: '•', warn: '!', bad: '✕', working: '◌' };
  var log = { steps: [], shown: 0, timer: null, fileLabel: '', failed: false, finished: false, rendered: 0 };

  function logEnabled() {
    try { return localStorage.getItem(LOG_KEY) !== '0'; } catch (e) { return true; }
  }
  $('logAuto').checked = logEnabled();
  $('logAuto').addEventListener('change', function (e) {
    try { localStorage.setItem(LOG_KEY, e.target.checked ? '1' : '0'); } catch (err) { /* not saved */ }
  });

  function fileSizeText(bytes) {
    if (bytes < 1024) return bytes + ' bytes';
    if (bytes < 1024 * 1024) return Math.round(bytes / 1024) + ' KB';
    return (bytes / 1024 / 1024).toFixed(1) + ' MB';
  }
  function list(items, max) {
    max = max || 6;
    return items.length > max ? items.slice(0, max).join(', ') + ' and ' + (items.length - max) + ' more' : items.join(', ');
  }
  var FORMAT_EXAMPLE = { 'YYYY-MM-DD': 'like 2026-11-10', 'MM/DD/YYYY': 'like 11/10/2026 (month first)', 'D Mon YYYY': 'like 10 Nov 2026', 'Mon D YYYY': 'like Nov 10, 2026' };
  var PROBLEM_TEXT = { missing: 'blank', invalid: 'not a real date', unrecognised: 'in a format the tool does not know', 'day-first': 'written day-first (DD/MM/YYYY)' };

  // Short, plain lines for an office manager: what was found and what needs a look.
  // Names and numbers come from the real result; the details are on the page.
  function buildLogSteps(file, r, ms) {
    var s = [];
    function add(kind, text, detail) { s.push({ kind: kind, text: text, detail: detail || '' }); }
    var c = r.counts;
    var st = r.stats || {};
    function names(arr) { return list(arr.map(function (a) { return a.name || '(no name)'; }).filter(function (n, i, all) { return all.indexOf(n) === i; })); }

    if (r.fatal && !r.columns) { add('bad', 'Could not read this file', r.fatal); return s; }
    var cols = r.columns;
    if (cols && cols.missingOptional.length) add('warn', 'Some columns are missing: ' + cols.missingOptional.join(', '), 'Carried on without them.');
    if (cols && cols.duplicateHeadings.length) add('warn', 'A column appears twice: ' + cols.duplicateHeadings.join(', '), 'Used the first one.');
    if (r.fatal) { add('bad', 'Could not read this file', r.fatal); return s; }

    add('ok', 'Opened your file: ' + plural(c.dataRows, 'candidate row') + ' found');

    // Problems with the file itself, in a few words each.
    var notes = r.fileNotes.join('\n');
    if (/swallowed/.test(notes)) add('warn', 'Some rows are jumbled together (a stray quote mark)', 'They need a check.');
    if (/could not be read reliably/.test(notes)) add('warn', 'Some rows look damaged', 'They need a check.');
    if (/day-first|both ways/.test(notes)) add('warn', 'Dates are written in different ways', 'Unclear dates need a check.');
    if (/treated as blank/.test(notes)) add('info', 'Ignored filler values like "N/A" or "TBD"');

    var badDates = Object.keys(st.dateProblems || {}).reduce(function (n, p) { return n + st.dateProblems[p]; }, 0);
    if (badDates) add('warn', plural(badDates, 'candidate has', 'candidates have') + ' no date or a date that can\'t be read', 'They count as stuck (not if they are finished). You can fill in the date, or leave it to the hiring manager.');

    var rd = r.reportDate;
    add('info', 'Counting days up to ' + (state.reportDate === todayIso() ? 'today, ' : '') + WEEKDAYS[rd.getUTCDay()].slice(0, 3) + ' ' + Core.formatDate(rd));
    if (r.latestStatusDate) {
      var gap = Math.round((rd - r.latestStatusDate) / 86400000);
      if (gap > 7) add('warn', 'The newest date in the file is ' + gap + ' days old', 'If this is an old export, change the report date.');
    }

    var apps = r.applications;
    if (c.duplicateRowsMerged) add('ok', 'Removed ' + plural(c.duplicateRowsMerged, 'duplicate'),
      names(apps.filter(function (a) { return a.notes.some(function (n) { return /duplicate rows merged/.test(n); }); })));
    var replaced = apps.filter(function (a) { return a.notes.some(function (n) { return /replaced by the latest/.test(n); }); });
    if (replaced.length) add('ok', 'Kept the latest entry for ' + plural(replaced.length, 'candidate'));
    var conflicts = apps.filter(function (a) { return a.reviewReasons.some(function (n) { return /went backwards|Conflicting rows|different hiring managers/.test(n); }); });
    if (conflicts.length) add('warn', plural(conflicts.length, 'candidate has', 'candidates have') + ' clashing details', names(conflicts));
    if (r.multiJobCandidates.length) add('info', plural(r.multiJobCandidates.length, 'person', 'people') + ' applied for more than one job');
    var unknown = apps.filter(function (a) { return a.reviewReasons.some(function (n) { return /Unknown status|No status$/.test(n); }); });
    if (unknown.length) add('warn', plural(unknown.length, 'candidate has', 'candidates have') + ' a missing or unknown status');
    var scoreFlags = apps.filter(function (a) { return (a.warnings || []).some(function (w) { return /assessment score/.test(w); }); });
    if (scoreFlags.length) add('warn', plural(scoreFlags.length, 'score does', 'scores do') + ' not match the status');

    add('ok', c.stuck + ' stuck · ' + c.review + ' to check · ' + c.onTrack + ' on track · ' + c.closed + ' finished');
    var auto = apps.filter(function (a) { return a.managerSource === 'job-default' || a.managerSource === 'assigned'; });
    if (auto.length) add('info', plural(auto.length, 'candidate') + ' given a manager from your saved choices');
    if (c.unassigned) add('warn', plural(c.unassigned, 'candidate has', 'candidates have') + ' no manager');

    var noAddress = r.managers.filter(function (m) { var rec = findManager(m.name); return !rec || !rec.email; }).map(function (m) { return m.name; });
    add('ok', 'Drafted ' + plural(r.managers.length, 'email') + ' (nothing is sent yet)',
      noAddress.length ? 'No email address yet for ' + list(noAddress) + '.' : '');

    // The last line only gives the all-clear when it is true (QA N3).
    if (!lineCheckOk(c)) add('bad', 'Done, but the line count does not add up', 'Some lines of the file may be missing from the lists. Check the export.');
    else if (c.mergedLines) add('warn', 'Done, but ' + plural(c.mergedLines, 'line was', 'lines were') + ' run together by a stray quote mark',
      'Candidates on those lines may be hidden. See "Needs your attention", fix the quote in the export and upload it again.');
    else add('ok', 'Done. Every row is accounted for');
    return s;
  }

  function logLineHtml(step) {
    return '<li class="' + step.kind + '"><span class="ic" aria-hidden="true">' + ICONS[step.kind] + '</span>' +
      '<span class="tx">' + esc(step.text) + (step.detail ? '<span class="dt">' + esc(step.detail) + '</span>' : '') + '</span></li>';
  }

  // Lines already on screen are left alone (so they don't re-animate); only new
  // lines are appended. log.rendered = how many step lines are in the list.
  function resetLogList() { $('logList').innerHTML = ''; log.rendered = 0; }

  function renderLog() {
    var total = log.steps.length;
    var listEl = $('logList');
    var working = listEl.querySelector('li.working');
    if (working) listEl.removeChild(working);
    if (log.rendered > log.shown) resetLogList();
    if (log.shown > log.rendered) {
      listEl.insertAdjacentHTML('beforeend', log.steps.slice(log.rendered, log.shown).map(logLineHtml).join(''));
      log.rendered = log.shown;
    }
    if (!log.finished) listEl.insertAdjacentHTML('beforeend', logLineHtml({ kind: 'working', text: log.shown === 0 ? 'Opening the file…' : 'Working…' }));
    listEl.scrollTop = listEl.scrollHeight;
    var bar = $('logBar');
    bar.style.width = (total ? Math.round(100 * log.shown / total) : 5) + '%';
    bar.className = log.finished ? (log.failed ? 'failed' : 'done') : '';
    $('logTitle').textContent = !log.finished ? 'Reading your file…' : log.failed ? 'Could not read this file' : 'Finished reading your file';
    $('logFile').textContent = log.fileLabel;
    $('logSkip').classList.toggle('hidden', log.finished);
    $('logClose').textContent = log.finished && !log.failed ? 'Review Data' : 'Close';
  }

  function stopLogTimer() { if (log.timer) { clearTimeout(log.timer); log.timer = null; } }

  function finishLog() {
    stopLogTimer();
    log.shown = log.steps.length;
    log.finished = true;
    renderLog();
    $('logClose').focus();
    setTimeout(tourOnLog, 0);   // the tour's tip on "Review Data"
  }

  function openLogDialog() {
    var d = $('logDialog');
    if (!d.open) { if (typeof d.showModal === 'function') d.showModal(); else d.setAttribute('open', ''); }
  }

  // Called as soon as a file is chosen, before it has been read.
  function startLog(file) {
    stopLogTimer();
    resetLogList();
    log.steps = []; log.shown = 0; log.finished = false; log.failed = false;
    log.fileLabel = file.name + ' · ' + fileSizeText(file.size);
    log.startedAt = Date.now();
    renderLog();
    openLogDialog();
  }

  // Called once the file is read and analysed: reveal the real steps one by one.
  function playLog(steps, failed) {
    stopLogTimer();
    resetLogList();
    log.steps = steps; log.shown = 0; log.failed = failed; log.finished = false;
    renderLog();
    // Every line is timed against one finish time (reading the file counts too), so
    // the log is over within 3 seconds even if the page was busy in between.
    var deadline = (log.startedAt || Date.now()) + LOG_MAX_MS;
    function next() {
      var left = log.steps.length - log.shown;
      var wait = Math.min(LOG_STEP_MAX_MS, Math.max(0, (deadline - Date.now()) / Math.max(1, left)));
      log.timer = setTimeout(function () {
        log.shown++;
        if (log.shown >= log.steps.length) finishLog();
        else { renderLog(); next(); }
      }, wait);
    }
    next();
  }

  $('logSkip').addEventListener('click', finishLog);
  $('logClose').addEventListener('click', function () { finishLog(); $('logDialog').close(); afterLogClosed(); });
  $('logDialog').addEventListener('cancel', function () { finishLog(); setTimeout(afterLogClosed, 0); });

  // After an upload, the fix wizard follows the log (only once per upload).
  function afterLogClosed() {
    if (!state.autoWizard) return;
    state.autoWizard = false;
    // Everything happens in the window (decision 56), so it opens after every upload that could be read.
    if (state.result && !state.result.fatal) openWizard();
  }
  $('navLog').addEventListener('click', function (e) {
    e.preventDefault();
    if (!log.steps.length) return;
    finishLog(); // reopening shows the whole log at once
    openLogDialog();
    if (isNarrow()) { document.body.classList.remove('menu-open'); updateMenuBtn(); }
  });

  function updateNavLog() {
    var warnings = log.steps.filter(function (s) { return s.kind === 'warn' || s.kind === 'bad'; }).length;
    $('navLog').classList.toggle('disabled', !log.steps.length);
    var cnt = $('navLogCount');
    cnt.textContent = log.steps.length ? (warnings ? warnings + ' !' : '✓') : '';
    cnt.className = 'count' + (log.steps.length ? (log.failed ? ' bad' : warnings ? ' warn' : ' good') : '');
  }

  // ------------------------------------------------------------- file input
  /**
   * A manager or a skip chosen for a candidate known only by the row number ("line:...", because the
   * address is missing or broken) belongs to that file: in another file the row is someone else.
   * They are never stored, but the settings in use hold them too, so every new file clears them (QA 59-1).
   */
  function forgetRowChoices() {
    [settings.assignments, settings.assignmentSeen, settings.skips].forEach(function (map) {
      Object.keys(map).forEach(function (k) { if (k.indexOf('line:') === 0) delete map[k]; });
    });
  }
  /** Forgets what was typed, chosen and marked as sent for the last file. Settings stay. */
  function clearAnswers() {
    forgetRowChoices();
    state.overrides = {};
    state.rowChoices = {};
    state.noStatusGuess = {};
    state.removedLines = {};
    state.rowEdits = {};
    state.cellEdits = {};
    state.sent = {}; state.sendFail = {}; state.droppedList = [];
    state.passOn = {};
    resetWizard();
  }

  /** "Start again" on the last screen: back to the empty upload area, ready for another file. */
  function startAgain() {
    closeWizard();
    clearAnswers();
    state.csvText = null; state.result = null; state.fileName = ''; state.encodingNote = null;
    state.fixStatus = 'none'; state.autoWizard = false;
    state.reportDate = todayIso();
    log.steps = []; log.shown = 0; log.finished = false; log.failed = false;
    resetLogList();
    updateNavLog();
    $('file').value = '';   // so the same file can be chosen again
    $('filename').textContent = '';
    $('fatal').classList.add('hidden');
    $('results').classList.add('hidden');
    showView('report');
    render();
    window.scrollTo(0, 0);
    toast('Ready for the next file. Your managers and settings are kept');
  }

  function readFile(file) {
    if (!file) return;
    tourOnUpload();
    var showLog = logEnabled();
    if (showLog) startLog(file);
    var reader = new FileReader();
    reader.onload = function () {
      var t0 = (window.performance || Date).now();
      var decoded = decodeFile(reader.result);
      state.csvText = decoded.text;
      state.encodingNote = decoded.note;
      state.fileName = file.name;
      // A new file starts fresh: corrections typed for the last file don't carry over.
      clearAnswers();
      state.fixStatus = 'new';
      state.autoWizard = true;
      $('filename').textContent = 'Loaded: ' + file.name + ' (' + fileSizeText(file.size) + ')';
      showView('report');
      render();
      if (state.result && !state.result.fatal) { tidyAssignments(state.result); saveSettings(); }
      var ms = (window.performance || Date).now() - t0;
      var steps = buildLogSteps(file, state.result, ms);
      resetLogList();
      log.steps = steps; log.failed = !!state.result.fatal; log.fileLabel = file.name + ' · ' + fileSizeText(file.size);
      updateNavLog();
      if (showLog) playLog(steps, log.failed);
      else { log.shown = steps.length; log.finished = true; afterLogClosed(); }
    };
    reader.onerror = function () {
      var msg = 'Could not read the file: ' + (reader.error && reader.error.message);
      showFatal(msg);
      resetLogList();
      log.steps = [{ kind: 'bad', text: msg, detail: 'Try saving the export again, then upload the new file.' }];
      log.failed = true;
      updateNavLog();
      if (showLog) finishLog();
    };
    reader.readAsArrayBuffer(file);
  }

  /**
   * Reads the file's bytes as UTF-8; if they are not valid UTF-8 (typical of a CSV
   * saved by Excel on Windows), reads them as Windows-1252 instead, so "José" stays
   * "José" rather than "Jos�".
   */
  function decodeFile(buffer) {
    var bytes = new Uint8Array(buffer || new ArrayBuffer(0));
    if (typeof TextDecoder === 'undefined') {
      var s = ''; for (var i = 0; i < bytes.length; i++) s += String.fromCharCode(bytes[i]);
      return { text: s, note: null };
    }
    try {
      return { text: new TextDecoder('utf-8', { fatal: true }).decode(bytes), note: null };
    } catch (e) {
      try {
        return { text: new TextDecoder('windows-1252').decode(bytes),
          note: 'The file is not saved as UTF-8 (usual for Excel on Windows), so it was read as Windows-1252. Check names with accents look right.' };
      } catch (e2) {
        return { text: new TextDecoder('utf-8').decode(bytes), note: 'Some characters in the file could not be read and may show as �.' };
      }
    }
  }

  $('file').addEventListener('change', function (e) { readFile(e.target.files[0]); e.target.value = ''; });
  var drop = $('drop');
  ['dragenter', 'dragover'].forEach(function (ev) {
    drop.addEventListener(ev, function (e) { e.preventDefault(); drop.classList.add('over'); });
  });
  ['dragleave', 'drop'].forEach(function (ev) {
    drop.addEventListener(ev, function (e) { e.preventDefault(); drop.classList.remove('over'); });
  });
  drop.addEventListener('drop', function (e) {
    var f = e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0];
    if (f) readFile(f);
  });

  // ------------------------------------------------------------- report date
  $('reportDate').value = state.reportDate;
  $('reportDate').addEventListener('change', function (e) {
    if (e.target.value) { state.reportDate = e.target.value; render(); }
  });
  $('todayBtn').addEventListener('click', function () {
    state.reportDate = todayIso(); render();
  });

  function renderDateBar(result) {
    var d = Core.toReportDate(state.reportDate);
    var isToday = state.reportDate === todayIso();
    $('datebig').textContent = WEEKDAYS[d.getUTCDay()] + ' ' + Core.formatDate(d) + (isToday ? ' (today)' : '');
    // The same date is shown on the page and in the fix window (decision 57). Set a box only
    // when it differs, so typing a date in it is not interrupted.
    ['reportDate', 'fixDate'].forEach(function (id) { if ($(id).value !== state.reportDate) $(id).value = state.reportDate; });
    $('fixDateText').textContent = WEEKDAYS[d.getUTCDay()].slice(0, 3) + ' ' + Core.formatDate(d) + (isToday ? ' (today)' : '');
    $('fixToday').classList.toggle('hidden', isToday);
    var warn = $('dateWarn');
    warn.classList.add('hidden');
    $('fixDateWarn').classList.add('hidden');
    if (result && result.latestStatusDate) {
      var gap = Math.round((d - result.latestStatusDate) / 86400000);
      if (gap > 7) {
        warn.textContent = 'Check the date: the newest status date in this file is ' + Core.formatDate(result.latestStatusDate) +
          ', ' + gap + ' days before the report date. If this is an old export, set the report date to the day it was exported, or nearly everyone will show as stuck.';
        warn.classList.remove('hidden');
        $('fixDateWarn').textContent = warn.textContent;
        $('fixDateWarn').classList.remove('hidden');
      }
    }
  }

  // ------------------------------------------------------------------ render
  function showFatal(msg) {
    $('fatal').textContent = msg;
    $('fatal').classList.remove('hidden');
    $('results').classList.add('hidden');
  }

  function render() {
    renderMain();
    renderNav();
  }

  function renderMain() {
    renderSettings();
    if (state.csvText === null) { renderDateBar(null); return; }

    // QA R5-18: a row you picked and then removed is no longer a pick; the candidate is asked about again.
    state.droppedPicks = 0;
    // Put back by the office: nothing to confirm any more.
    state.droppedList = state.droppedList.filter(function (d) { return state.removedLines[d.line]; });
    Object.keys(state.rowChoices).forEach(function (k) {
      var v = state.rowChoices[k];
      if (v !== 'hold' && state.removedLines[v]) {
        var gone = state.result && state.result.applications ? state.result.applications.filter(function (x) { return x.key === k; })[0] : null;
        delete state.rowChoices[k]; state.droppedPicks++;
        delete wiz.handled['conflict|' + k];   // the earlier answer no longer exists
        state.droppedList.push({ line: v, lines: gone ? gone.lines.slice() : [v], name: gone ? gone.name : '', job: gone ? gone.job : '' });
      }
    });
    var unconfirmedLines = {};
    state.droppedList.forEach(function (d) { d.lines.forEach(function (l) { unconfirmedLines[l] = true; }); });
    var jobDefaults = {};
    Object.keys(settings.jobDefaults).forEach(function (k) { jobDefaults[k] = settings.jobDefaults[k].manager; });

    var result;
    try {
      result = Core.analyze(state.csvText, {
        reportDate: state.reportDate, rules: currentRules(),
        assignments: settings.assignments, jobDefaults: jobDefaults, skips: settings.skips,
        unconfirmedLines: unconfirmedLines,
        overrides: state.overrides,
        rowChoices: state.rowChoices,
        askManager: true,   // decision 68: missing details are asked of the hiring manager
        guess: true, noStatusGuess: state.noStatusGuess,   // decision 54: the tool's own guesses
        removedLines: state.removedLines,
        rowEdits: state.rowEdits,
        cellEdits: state.cellEdits
      });
    } catch (e) {
      // core.analyze is designed not to throw; if it does, say so plainly instead of a blank page.
      showFatal('Something went wrong reading this file: ' + e.message + '. Please send the file to support.');
      return;
    }
    state.result = result;
    wiz.previews = {};   // QA R5-1: a preview is never older than the numbers behind it
    renderDateBar(result);

    if (result.fatal) { showFatal(result.fatal); state.fixStatus = 'none'; return; }
    $('fatal').classList.add('hidden');
    $('results').classList.remove('hidden');
    if (state.encodingNote && result.fileNotes.indexOf(state.encodingNote) === -1) result.fileNotes.unshift(state.encodingNote);
    // Just uploaded: hold the manager lists back if anything needs filling in.
    if (state.fixStatus === 'new') state.fixStatus = fixRemaining(result).total ? 'pending' : 'done';

    // Managers named in the file become selectable (no email yet).
    result.managers.forEach(function (m) { if (m.name && !findManager(m.name)) settings.managers.push({ name: m.name, email: '' }); });
    saveSettings();
    renderSettings();

    renderStats(result);
    renderFileNotes(result);
    renderCorrections(result);
    var step = 1;
    $('unassignedWrap').classList.toggle('hidden', !result.unassigned.length);
    if (result.unassigned.length) { renderUnassigned(result); step++; }
    $('reviewWrap').classList.toggle('hidden', !result.review.length);
    if (result.review.length) { $('reviewNum').textContent = step++; renderReview(result); }
    $('multiWrap').classList.toggle('hidden', !result.multiRow.length);
    if (result.multiRow.length) { $('multiNum').textContent = step++; renderMulti(result); }
    $('emailNum').textContent = step;
    renderEmails(result);
    $('allCount').textContent = plural(result.applications.length, 'application');
    $('allTable').innerHTML = '';
    if ($('allDetails').open) renderAll(result);
  }

  function renderStats(r) {
    var c = r.counts;
    var stats = [
      [c.dataRows, 'candidate rows read', ''],
      [c.applications, 'applications', ''],
      [c.stuck, 'stuck', c.stuck ? 'bad' : 'good'],
      [c.review, 'need your attention', c.review ? 'warn' : ''],
      [c.unassigned, 'no manager assigned', c.unassigned ? 'warn' : ''],
      [c.onTrack, 'on track', 'good'],
      [c.closed, 'finished (rejected, hired…)', '']
    ];
    $('stats').innerHTML = stats.map(function (s) {
      return '<div class="stat ' + s[2] + '"><div class="n">' + s[0] + '</div><div class="l">' + esc(s[1]) + '</div></div>';
    }).join('');

    var combined = c.dataRows - (c.removedRows || 0) - c.duplicateRowsMerged - c.applications;
    var parts = [];
    if (c.duplicateRowsMerged) parts.push(plural(c.duplicateRowsMerged, 'exact duplicate row') + ' merged');
    if (combined) parts.push(plural(combined, 'row') + ' combined with another row for the same person and job');
    if (c.blankRows) parts.push(plural(c.blankRows, 'blank row') + ' skipped');
    if (c.removedRows) parts.push(plural(c.removedRows, 'row') + ' removed by you for this report');
    if (c.mergedLines) parts.push(plural(c.mergedLines, 'line') + ' swallowed into other rows by a stray quote mark (those rows need a check)');
    if (c.wrappedLines) parts.push(plural(c.wrappedLines, 'extra line') + ' inside quoted values, such as a note typed over two lines (read as part of their row)');
    // Checked against the physical lines of the file, not just the rows the reader produced.
    var lineCheck = lineCheckOk(c);
    $('reconcile').textContent = (lineCheck ? 'Every line of the file is accounted for: ' : 'Warning: the line count does not add up. ') +
      c.linesAfterHeader + ' lines → ' + c.dataRows + ' candidate rows → ' + c.applications + ' applications' +
      (parts.length ? ' (' + parts.join('; ') + ')' : '') + '. ' +
      c.stuck + ' stuck + ' + c.review + ' to check + ' + c.onTrack + ' on track + ' + c.closed + ' finished = ' +
      (c.stuck + c.review + c.onTrack + c.closed) + '.';
    $('reconcile').classList.toggle('note', !!c.mergedLines || !lineCheck);
  }

  /** Every line of the file is a candidate row, a blank row, part of a quoted value, or swallowed by a stray quote. */
  function lineCheckOk(c) { return c.dataRows + c.blankRows + c.mergedLines + (c.wrappedLines || 0) === c.linesAfterHeader; }

  function renderFileNotes(r) {
    var notes = r.fileNotes.slice();
    if (r.multiJobCandidates.length) {
      notes.push(plural(r.multiJobCandidates.length, 'person', 'people') + ' applied for more than one job; each application is checked separately: ' +
        r.multiJobCandidates.map(function (m) { return m.name + ' (' + m.jobs.join(', ') + ')'; }).join('; ') + '.');
    }
    var dupApps = r.applications.filter(function (a) { return a.notes.some(function (n) { return /duplicate rows merged|replaced by the latest|differ only/.test(n); }); });
    dupApps.forEach(function (a) {
      a.notes.forEach(function (n) {
        if (/duplicate rows merged|replaced by the latest|differ only/.test(n)) notes.push(a.name + ' (' + a.job + '): ' + n + '.');
      });
    });
    var rowProblems = r.applications.filter(function (a) { return a.notes.some(function (n) { return /fewer values|more values|could not be checked/.test(n); }); });
    rowProblems.forEach(function (a) {
      a.notes.forEach(function (n) {
        if (/fewer values|more values|could not be checked/.test(n)) notes.push((a.name || '(no name)') + ' (line ' + a.line + '): ' + n + '.');
      });
    });
    $('fileNotesWrap').classList.toggle('hidden', !notes.length);
    $('fileNotes').innerHTML = notes.map(function (n) { return '<li>' + esc(n) + '</li>'; }).join('');
  }

  function managerOptions(selected) {
    var names = settings.managers.map(function (m) { return m.name; }).sort(function (a, b) { return a.localeCompare(b); });
    return '<option value="">Choose a manager…</option>' +
      names.map(function (n) { return '<option' + (Core.keyOf(n) === Core.keyOf(selected) ? ' selected' : '') + '>' + esc(n) + '</option>'; }).join('') +
      '<option value="__new">+ Add a new manager…</option>';
  }

  function outcomeTag(app) {
    if (app.outcome === 'stuck') return '<span class="tag bad">stuck' + (app.daysInStatus === null ? ', no clear date' : ' ' + plural(app.daysInStatus, 'day')) + '</span>';
    if (app.outcome === 'review') return '<span class="tag warn">needs check</span>';
    if (app.outcome === 'on-track') return '<span class="tag good">on track</span>';
    return '<span class="tag">closed</span>';
  }

  function renderUnassigned(r) {
    var groups = {}, order = [];
    r.unassigned.forEach(function (a) {
      var k = a.job ? Core.keyOf(a.job) : '';
      if (!groups[k]) { groups[k] = { job: a.job, apps: [] }; order.push(k); }
      groups[k].apps.push(a);
    });
    $('unassigned').innerHTML = order.map(function (k) {
      var g = groups[k];
      var head = '<div class="jobgroup" data-job="' + esc(k) + '">' +
        '<h3>' + esc(g.job || '(no job title)') + ' <span class="muted small">' + plural(g.apps.length, 'candidate') + '</span></h3>' +
        '<div class="assignbar">Send all of these to <select class="groupSel">' + managerOptions('') + '</select>' +
        (g.job ? '<label class="small"><input type="checkbox" class="remember" checked> remember for future ' + esc(g.job) + ' candidates</label>' : '') +
        '<button type="button" class="primary groupAssign">Assign</button></div>';
      var rows = '<table><tr><th>Candidate</th><th>Status</th><th>Outcome</th><th>Assign just this one</th></tr>' +
        g.apps.map(function (a) {
          return '<tr><td>' + esc(a.name || '(no name)') + '<div class="muted small">' + esc(a.email) + '</div></td>' +
            '<td>' + esc(a.statusLabel || '') + '</td><td>' + outcomeTag(a) + '</td>' +
            '<td><select class="oneSel" data-key="' + esc(a.key) + '">' + managerOptions('') + '</select></td></tr>';
        }).join('') + '</table></div>';
      return head + rows;
    }).join('');

    Array.prototype.forEach.call($('unassigned').querySelectorAll('.jobgroup'), function (el) {
      var jobKey = el.getAttribute('data-job');
      var sel = el.querySelector('.groupSel');
      sel.addEventListener('change', function () { if (sel.value === '__new') askNewManager(sel); });
      el.querySelector('.groupAssign').addEventListener('click', function () {
        var name = sel.value;
        if (!name || name === '__new') { toast('Choose a manager first'); return; }
        var remember = el.querySelector('.remember');
        var g = groups[jobKey];
        if (remember && remember.checked && jobKey) {
          settings.jobDefaults[jobKey] = { job: g.job, manager: name };
          g.apps.forEach(function (a) { delete settings.skips[a.key]; });
        } else {
          g.apps.forEach(function (a) { settings.assignments[a.key] = name; delete settings.skips[a.key]; });
        }
        saveSettings();
        toast(plural(g.apps.length, 'candidate') + ' assigned to ' + name);
        render();
      });
      Array.prototype.forEach.call(el.querySelectorAll('.oneSel'), function (one) {
        one.addEventListener('change', function () {
          if (one.value === '__new') { askNewManager(one, function (name) { assignOne(one.getAttribute('data-key'), name); }); return; }
          if (one.value) assignOne(one.getAttribute('data-key'), one.value);
        });
      });
    });
  }

  function assignOne(key, name) {
    settings.assignments[key] = name;
    delete settings.skips[key];
    saveSettings();
    toast('Assigned to ' + name);
    render();
  }

  // People with more than one row: every application, and what the tool did with its rows.
  function renderMulti(r) {
    var html = '<tr><th>Job</th><th>Status</th><th class="num">Waiting</th><th>Outcome</th><th>Hiring manager</th><th>What the tool did</th></tr>';
    r.multiRow.forEach(function (p) {
      var apps = p.apps.length;
      html += '<tr class="person"><td colspan="6"><b>' + esc(p.name || '(no name)') + '</b> <span class="muted small">' + esc(p.email || '(no email)') + ' · ' +
        plural(apps, 'application') + (p.rowCount !== apps ? ' · ' + plural(p.rowCount, 'row') + ' in the file' : '') + '</span></td></tr>';
      p.apps.forEach(function (a) {
        var h = a.rowHandling || { kind: 'separate', text: '' };
        var action = '';
        if (h.kind === 'conflict') action = ' <button type="button" class="primary multi-pick">Pick the correct details</button>';
        else if (h.kind === 'resolved') action = ' <button type="button" class="link multi-undo" data-key="' + esc(a.key) + '">undo</button>';
        var tag = { conflict: '<span class="tag warn">clashing details</span>', resolved: '<span class="tag">you picked the correct details</span>',
          merged: '<span class="tag">merged</span>', replaced: '<span class="tag">latest used</span>', separate: '' }[h.kind] || '';
        var mgr = a.assignedManager ? esc(a.assignedManager) :
          '<a href="#unassignedWrap" class="multi-assign">none yet: assign</a>';
        // While rows disagree, show every status they claim rather than picking one.
        var statusText = h.kind === 'conflict' && a.conflictRows ? a.conflictRows.map(function (x) { return x.statusRaw || '(no status)'; }).join(' / ') : (a.statusLabel || a.statusRaw || '—');
        html += '<tr><td>' + esc(a.job || '(no job title)') + '</td><td>' + esc(statusText) + '</td>' +
          '<td class="num">' + (a.daysInStatus !== null && a.daysInStatus !== undefined && a.outcome !== 'review' ? plural(a.daysInStatus, 'day') : '—') + '</td>' +
          '<td>' + outcomeTag(a) + '</td><td>' + mgr + '</td><td class="what">' + tag + esc(h.text) + action + '</td></tr>';
      });
      // Rows deleted in the fix window: still shown, so nothing silently disappears.
      (p.removed || []).forEach(function (rec) {
        html += '<tr class="removed"><td>' + esc(rec.job || '(no job title)') + '</td><td>' + esc(rec.statusRaw || '—') + '</td>' +
          '<td class="num">—</td><td><span class="tag bad">removed by you</span></td><td>' + esc(rec.manager || '—') + '</td>' +
          '<td class="what">Line ' + rec.line + ' left out of this report (the file is not changed) ' +
          '<button type="button" class="link multi-restore" data-line="' + rec.line + '">undo</button></td></tr>';
      });
    });
    $('multiTable').innerHTML = html;
    Array.prototype.forEach.call($('multiTable').querySelectorAll('.multi-restore'), function (b) {
      b.addEventListener('click', function () { restoreLine(b.getAttribute('data-line')); });
    });
    Array.prototype.forEach.call($('multiTable').querySelectorAll('.multi-pick'), function (b) {
      b.addEventListener('click', function () { openWizardAt('conflict'); });
    });
    Array.prototype.forEach.call($('multiTable').querySelectorAll('.multi-undo'), function (b) {
      b.addEventListener('click', function () {
        var k = b.getAttribute('data-key');
        delete state.rowChoices[k];
        delete wiz.handled['conflict|' + k];
        render();
        toast('Undone');
      });
    });
    Array.prototype.forEach.call($('multiTable').querySelectorAll('.multi-assign'), function (l) {
      l.addEventListener('click', function (e) { e.preventDefault(); var t = $('unassignedWrap'); if (t) t.scrollIntoView(); });
    });
  }

  $('multiReview').addEventListener('click', function () { openWizardAt('multi'); });

  function restoreLine(line) {
    delete state.removedLines[line];
    render();
    toast('Line ' + line + ' is back in the report');
  }

  function renderReview(r) {
    $('reviewTable').innerHTML = '<tr><th>Candidate</th><th>Job</th><th>Manager</th><th>Status</th><th>Status date</th><th>What is wrong</th><th>Next step for you</th></tr>' +
      r.review.map(function (a) {
        return '<tr><td>' + esc(a.name || '(no name)') + '<div class="muted small">line ' + esc(a.lines.join(', ')) + '</div></td>' +
          '<td>' + esc(a.job || '—') + '</td><td>' + esc(a.assignedManager || '—') + '</td>' +
          '<td>' + esc(a.statusRaw || '—') + '</td><td>' + esc(a.dateRaw || '—') + '</td>' +
          '<td>' + a.reviewReasons.map(esc).join('<br>') + '</td><td>' + esc(nextStepFor(a)) + '</td></tr>';
      }).join('');
  }

  function emailFor(m) {
    var rec = findManager(m.name);
    return Core.buildEmail(m, state.result.reportDate, { to: rec ? rec.email : '', signature: settings.signature });
  }

  // ---- picture, PDF and ready email for one manager (src/export.js) ----
  var X = window.StuckExport;
  function emailAssets(m) {
    var rec = findManager(m.name);
    var model = Core.emailModel(m, state.result.reportDate, { to: rec ? rec.email : '', signature: settings.signature });
    var img = X.drawTableImage(model, document, 1.5);
    var pngUrl = img.canvas.toDataURL('image/png');
    return { model: model, size: { width: img.width, height: img.height }, pngUrl: pngUrl, pngBin: atob(pngUrl.split(',')[1]),
      pdf: X.buildPdf(model), pdfName: 'Follow-up list - ' + m.name + ' - ' + state.reportDate + '.pdf' };
  }
  /** Told whenever a PDF had to change letters it can't show (QA R3-2); '' when it didn't. */
  function pdfLetterNote(a) {
    var r = (a.pdf && a.pdf.replaced) || [];
    if (!r.length) return '';
    var ex = r.slice(0, 3).map(function (x) { return '"' + x.text + '" as "' + x.shown + '"'; }).join(', ');
    return ' Note: the PDF can\'t show some letters, so it writes ' + ex + (r.length > 3 ? ' and ' + (r.length - 3) + ' more' : '') +
      '. The picture in the email shows them correctly, and the PDF says so.';
  }
  // ---- "Send with…": Gmail, Outlook on the web, Outlook desktop, Apple Mail, or no email account ----
  // Web email: open its compose window with To and Subject filled in, with the email
  // (greeting + table picture) already copied, and the PDF downloaded to drag in.
  // Desktop apps: the ready email file (picture in the body, PDF attached).
  // Two choices with nothing to sign in to and no window: "save it" saves the ready email file
  // and the PDF (in the PDF folder, or Downloads); "copy" copies the email and downloads the PDF, to paste anywhere.
  var SEND_KEY = 'stuckCandidates.sendWith';
  var EML_TIP_KEY = 'stuckCandidates.emlTipShown';
  var SEND_APPS = {
    gmail: { label: 'Gmail', web: function (to, subject) { return 'https://mail.google.com/mail/?view=cm&fs=1&to=' + encodeURIComponent(to) + '&su=' + encodeURIComponent(subject); } },
    outlookweb: { label: 'Outlook on the web', web: function (to, subject) { return 'https://outlook.office.com/mail/deeplink/compose?to=' + encodeURIComponent(to) + '&subject=' + encodeURIComponent(subject); } },
    outlook: { label: 'Outlook (desktop app)' },
    applemail: { label: 'Apple Mail' },
    save: { label: 'No email account (save it)', button: 'Save email', save: true },
    copy: { label: 'Copy the email + PDF', button: 'Copy email + PDF', short: 'Copied', copy: true }
  };
  function sendChoice() { try { var v = localStorage.getItem(SEND_KEY); return SEND_APPS[v] ? v : ''; } catch (e) { return ''; } }
  function sendLabel() { var c = sendChoice(); return c ? (SEND_APPS[c].button || 'Send with ' + SEND_APPS[c].label.replace(' (desktop app)', '')) : 'Send email…'; }

  function openSendDialog(m) {
    var d = $('sendDialog');
    d._manager = m;
    $('sendRemember').checked = true;
    if (typeof d.showModal === 'function') d.showModal(); else d.setAttribute('open', '');
  }
  Array.prototype.forEach.call(document.querySelectorAll('#sendDialog [data-app]'), function (btn) {
    btn.addEventListener('click', function () {
      var d = $('sendDialog');
      var app = btn.getAttribute('data-app');
      if ($('sendRemember').checked) { try { localStorage.setItem(SEND_KEY, app); } catch (e) { /* not saved */ } }
      d.close();
      sendWith(app, d._manager);
      if ($('sendRemember').checked) renderEmails(state.result);   // buttons now say "Send with …"
    });
  });
  $('sendCancel').addEventListener('click', function () { $('sendDialog').close(); });

  function sendWith(app, m) {
    var conf = SEND_APPS[app];
    // These save a PDF: have its folder ready first (nothing is marked as sent until then).
    if ((conf.web || conf.save || conf.copy) && !folderReady() && folderPossible() && !pdfFolder.skip && folderPref().use !== 'downloads') {
      withFolder(function () { sendWith(app, m); }, conf.save);
      return;
    }
    var a = emailAssets(m), place = saveName();
    function inDownloads() { if (state.sent[Core.keyOf(m.name)]) { sentPlace(m, 'Downloads'); afterSentChange(); } }
    function mark() { markSent(m, app); sentPlace(m, place); setTimeout(afterSentChange, 0); }
    if (conf.save) {
      mark();
      saveFile('Follow-up email - ' + m.name + ' - ' + state.reportDate + '.eml',
        X.buildEml(a.model, a.pngBin, a.size, a.pdf.data, a.pdfName, window.btoa.bind(window)), 'message/rfc822', inDownloads);
      setTimeout(function () { saveFile(a.pdfName, binBytes(a.pdf.data), 'application/pdf', inDownloads); }, 400);
      toast('Saved in ' + saveWhere(place) + ': the ready email file (the table and the PDF are in it) and the PDF. Open the email file in an email app to send it, or attach the PDF to an email anywhere.' + pdfLetterNote(a));
      return;
    }
    if (conf.copy) {
      // Copy first: the browser's download pop-up can take the focus that copying needs.
      copyRich(X.imageEmailHtml(a.model, a.pngUrl, a.size, false), a.model.body,
        'Email copied, and the PDF is in ' + saveWhere(place) + '. Paste the email with ' + PASTE_KEYS + ' into a new message in any email you are signed in to, on this computer or another, and attach the PDF.' + pdfLetterNote(a),
        function (ok) {
          if (!ok) { sendFailed(m, 'Nothing was copied, so ' + m.name + ' is not marked as sent. Click the button to try again, or choose another way to send it ("change").'); return; }
          mark();
          saveFile(a.pdfName, binBytes(a.pdf.data), 'application/pdf', inDownloads);
        });
      return;
    }
    if (conf.web) {
      var url = conf.web(a.model.to || '', a.model.subject);
      var guide = webGuideOn();
      copyRich(X.imageEmailHtml(a.model, a.pngUrl, a.size, false), a.model.body,
        guide ? 'Email copied' : conf.label + ' is opening with the address and subject filled in. Click in the message and paste the email (' + PASTE_KEYS + '), then attach the PDF from ' + saveWhere(place) + '.' + pdfLetterNote(a),
        function (ok) {
          if (!ok) { sendFailed(m, 'Nothing was copied, so ' + m.name + ' is not marked as sent. Click the button to try again, or choose another way to send it ("change").'); return; }
          saveFile(a.pdfName, binBytes(a.pdf.data), 'application/pdf', function () { if (state.sent[Core.keyOf(m.name)]) { inDownloads(); } $('webGuideFolder').textContent = 'Downloads'; });
          var w = openCompose(url);
          if (w) mark();
          else sendFailed(m, 'Your browser blocked the ' + conf.label + ' window, so ' + m.name + ' is not marked as sent. Allow pop-ups for this page (the icon at the right of the address bar) and click the button again, or paste the email (' + PASTE_KEYS + ') into ' + conf.label + ' yourself.', guide);
          if (guide) showWebGuide(conf, a, m, url, !w);
        });
      return;
    }
    mark();
    var eml = X.buildEml(a.model, a.pngBin, a.size, a.pdf.data, a.pdfName, window.btoa.bind(window));
    download('Follow-up email - ' + m.name + ' - ' + state.reportDate + '.eml', eml, 'message/rfc822');
    var tipShown = false;
    try { tipShown = localStorage.getItem(EML_TIP_KEY) === '1'; } catch (e) { /* ignore */ }
    if (!tipShown) {
      $('emlTipApp').textContent = conf.label;
      var t = $('emlTipDialog');
      if (typeof t.showModal === 'function') t.showModal(); else t.setAttribute('open', '');
      if (pdfLetterNote(a)) toast(pdfLetterNote(a).trim());
    } else {
      toast('Email ready: it opens in ' + conf.label + ' with the table and the PDF attached. If it does not open by itself, click the download.' + pdfLetterNote(a));
    }
  }
  // Web email opens in a window on the left part of the screen; the steps show on the
  // right, in this page (a page cannot draw on Gmail's own page).
  var WEB_GUIDE_KEY = 'stuckCandidates.webGuideOff';
  var composeWin = null;
  function webGuideOn() { try { return localStorage.getItem(WEB_GUIDE_KEY) !== '1'; } catch (e) { return true; } }
  function openCompose(url) {
    var sc = window.screen || {};
    var sw = sc.availWidth || 1280, sh = sc.availHeight || 800;
    var w = Math.max(640, Math.round(sw * 0.6));
    composeWin = window.open(url, 'stuckCompose', 'popup=yes,width=' + w + ',height=' + sh + ',left=' + (sc.availLeft || 0) + ',top=' + (sc.availTop || 0));
    if (composeWin) { try { composeWin.focus(); } catch (e) { /* ignore */ } }
    return composeWin;
  }
  function showWebGuide(conf, a, m, url, blocked) {
    var d = $('webGuide');
    var app = conf.label.replace(' on the web', '');
    Array.prototype.forEach.call(d.querySelectorAll('.wg-app'), function (el) { el.textContent = app; });
    $('webGuideFor').textContent = (blocked ? 'Your browser blocked the window: click "Open ' + app + '" below. ' : app + ' is open in a window on the left, with the address and subject filled in. ') +
      'The email for ' + m.name + ' is copied, and the PDF is in ' + saveWhere(saveName()) + '.';
    $('webGuideFolder').textContent = saveName();
    $('webGuidePdf').textContent = a.pdfName;
    $('webGuideNote').textContent = pdfLetterNote(a).trim();
    $('webGuideOpen').textContent = (blocked ? 'Open ' : 'Show ') + app + (blocked ? '' : ' again');
    $('webGuideOff').checked = false;
    d._send = { conf: conf, a: a, url: url, m: m, place: saveName() };
    if (!d.open) { if (typeof d.showModal === 'function') d.showModal(); else d.setAttribute('open', ''); }
  }
  $('webGuideCopy').addEventListener('click', function () {
    var g = $('webGuide')._send; if (!g) return;
    copyRich(X.imageEmailHtml(g.a.model, g.a.pngUrl, g.a.size, false), g.a.model.body, 'Email copied again. Click in the message and paste it.');
  });
  $('webGuideOpen').addEventListener('click', function () {
    var g = $('webGuide')._send; if (!g) return;
    if (composeWin && !composeWin.closed) { try { composeWin.focus(); return; } catch (e) { /* fall through */ } }
    if (!openCompose(g.url)) { toast('Still blocked. Allow pop-ups for this page (the icon at the right of the address bar).'); return; }
    if (g.m && !state.sent[Core.keyOf(g.m.name)]) { markSent(g.m, Object.keys(SEND_APPS).filter(function (k) { return SEND_APPS[k] === g.conf; })[0]); sentPlace(g.m, g.place); afterSentChange(); }
  });
  $('webGuideDone').addEventListener('click', function () {
    if ($('webGuideOff').checked) { try { localStorage.setItem(WEB_GUIDE_KEY, '1'); } catch (e) { /* ignore */ } }
    $('webGuide').close();
  });

  $('emlTipOk').addEventListener('click', function () {
    try { localStorage.setItem(EML_TIP_KEY, '1'); } catch (e) { /* ignore */ }
    $('emlTipDialog').close();
  });

  // ---- sent marks: set when Send is clicked (the tool cannot see the email app), undo-able ----
  function listedKeys(m) { return (m.stuck || []).concat(m.onTrack || [], m.review || []).map(function (a) { return a.key; }); }
  /** Candidates added to a manager's email after it was marked as sent (e.g. given this manager later). */
  function addedSinceSent(m) {
    var s = state.sent[Core.keyOf(m.name)];
    return s ? listedKeys(m).filter(function (k) { return s.keys.indexOf(k) === -1; }).length : 0;
  }
  /** The sent mark; none if people were added since, because the manager has not been told about them. */
  function sentFor(m) {
    var s = state.sent[Core.keyOf(m.name)];
    if (!s || addedSinceSent(m)) return null;
    // R5-7: the mark belongs to the address it was sent to; a new address is not told yet.
    return s.to !== undefined && s.to !== ((findManager(m.name) || {}).email || '') ? null : s;
  }
  /** Sent, and nothing is different about the email since (the picture, names and counts). */
  function changedSinceSent(m) {
    var s = state.sent[Core.keyOf(m.name)];
    if (!s || !s.sig) return false;
    var now = draftSig(m);
    return !!now && now !== s.sig;
  }
  /** The whole email as it would be sent now, to compare with the one that was sent. */
  function draftSig(m) { try { var e = emailFor(m); return [e.subject, e.body, e.html].join('\n'); } catch (err) { return ''; } }
  /** Changed since it was sent, and the office has not said the earlier email is fine for exactly this version (decision 77). */
  function needsResend(m) { return !!sentFor(m) && changedSinceSent(m) && sentFor(m).okSig !== draftSig(m); }
  /** Nothing left to do for this manager: sent, and the same email still (or the earlier one accepted). */
  function settledFor(m) { return !!sentFor(m) && !needsResend(m); }
  function acceptSent(m) { var s = sentFor(m); if (s) s.okSig = draftSig(m); afterSentChange(); }
  function markSent(m, app) {
    delete state.sendFail[Core.keyOf(m.name)];
    state.sent[Core.keyOf(m.name)] = { app: app, at: new Date(), keys: listedKeys(m), to: (findManager(m.name) || {}).email || '', sig: draftSig(m) };
  }
  /** Copying or opening the email failed: no sent mark, and a note that stays until it works (QA R5-2). */
  function sendFailed(m, text, quiet) {
    delete state.sent[Core.keyOf(m.name)];
    state.sendFail[Core.keyOf(m.name)] = text;
    if (wiz.sending && $('fixDialog').open) showSendStep();
    else if (!quiet) { try { window.alert(text); } catch (e) { toast(text); } }
    afterSentChange();
  }
  /** Where that email's PDF was saved, for the note under the Send button. */
  function sentPlace(m, place) { state.sent[Core.keyOf(m.name)].place = place; }
  function unmarkSent(m) { delete state.sent[Core.keyOf(m.name)]; delete state.sendFail[Core.keyOf(m.name)]; afterSentChange(); }
  function sentText(s) {
    return (SEND_APPS[s.app].save ? 'Saved to ' + (s.place || 'Downloads') : SEND_APPS[s.app].short || SEND_APPS[s.app].label.replace(' (desktop app)', '')) + ', ' + s.at.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
  }
  function afterSentChange() {
    if (!state.result || state.result.fatal) return;
    if (state.fixStatus !== 'pending') renderEmails(state.result);
    renderNav();
    if (wiz.sending && $('fixDialog').open) showSendStep();
  }

  function binBytes(bin) { var b = new Uint8Array(bin.length); for (var i = 0; i < bin.length; i++) b[i] = bin.charCodeAt(i); return b; }

  function renderEmails(r) {
    // Until missing details are fixed (or skipped), show a notice instead of the lists.
    var gated = state.fixStatus === 'pending';
    $('fixGate').classList.toggle('hidden', !gated);
    $('emails').classList.toggle('hidden', gated);
    $('emailTools').classList.toggle('hidden', gated);
    if (gated) { renderGate(r); return; }
    if (!r.managers.length) {
      $('emails').innerHTML = '<div class="card muted">' + ((r.finishedManagers || []).length ? 'No open candidates have a hiring manager, so there are no emails to send this week.' :
        'No candidates have a hiring manager yet. Assign managers above to create emails.') + '</div>' + finishedCardsHtml(r);
      return;
    }
    $('emails').innerHTML = r.managers.map(function (m, idx) {
      var rec = findManager(m.name) || { email: '' };
      var em = emailFor(m);
      var table = m.stuck.length ? '<table style="margin-top:10px"><tr><th>Candidate</th><th>Job</th><th>Status</th><th class="num">Waiting</th><th class="num">Overdue by</th><th>Why</th><th>Next step</th></tr>' +
        m.stuck.map(function (a) {
          var notes = a.warnings.slice();
          Core.otherJobNotes(a).forEach(function (n) { notes.push(n); });
          var src = a.managerSource === 'assigned' ? ' <span class="tag">assigned by you</span>' :
            a.managerSource === 'job-default' ? ' <span class="tag">assigned by job rule</span>' : '';
          if (a.resolvedConflict) src += ' <span class="tag warn">you chose 1 of ' + a.resolvedConflict.rowCount + ' rows</span>';
          if (a.autoConflict) src += ' <span class="tag warn">tool used 1 of ' + a.autoConflict.rowCount + ' rows (furthest step)</span>';
          if (a.corrected && a.corrected.length) src += ' <span class="tag warn">you filled in: ' + esc(a.corrected.join(', ')) + '</span>';
          return '<tr><td>' + esc(a.name || '(no name)') + src + notes.map(function (n) { return '<div class="note">' + esc(n) + '</div>'; }).join('') + '</td>' +
            '<td>' + esc(a.job) + '</td><td>' + esc(a.statusLabel) + '</td><td class="num">' + (a.daysInStatus === null ? 'unknown' : plural(a.daysInStatus, 'day')) + '</td>' +
            '<td class="num overdue">' + (a.overdueDays === null ? 'unknown' : plural(a.overdueDays, 'day')) + '</td>' +
            '<td>' + esc(a.reason) + '</td><td>' + esc(a.action) + '</td></tr>';
        }).join('') + '</table>' : '<p class="muted">Nobody stuck for this manager.</p>';
      return '<div class="card" id="mgr-' + idx + '" data-idx="' + idx + '">' +
        '<div class="mgr-head"><h3>' + esc(m.name) + ' <span class="tag ' + (m.stuck.length ? 'bad' : 'good') + '">' + m.stuck.length + ' stuck' + '</span>' +
        (m.review.length ? ' <span class="tag warn">' + m.review.length + ' to check</span>' : '') +
        ((m.onTrack || []).length ? ' <span class="tag good">' + m.onTrack.length + ' on track</span>' : '') + '</h3>' +
        '<label class="to small">To: <input type="email" class="toInput" placeholder="manager@company.com" value="' + esc(rec.email) + '"></label></div>' +
        (rec.email ? '' : '<div class="note">No email address yet: type it above and it will be remembered.</div>') +
        table +
        '<details class="email-preview" style="margin-top:10px"><summary>Email preview</summary><div class="small" style="margin-top:6px"><b>Subject:</b> ' + esc(em.subject) + '</div>' +
        '<div class="email-html email-image-preview muted small">Preparing the preview…</div>' +
        // em.html is built by core.buildEmail with every value escaped.
        '<details class="small" style="margin-top:6px"><summary>Text version (used by "Copy as text")</summary><div class="email-html">' + em.html + '</div></details></details>' +
        '<div class="email-actions">' +
        '<button type="button" class="primary act-send">' + esc(sendLabel()) + '</button>' +
        (sendChoice() ? '<button type="button" class="link act-send-change" title="Choose another email app">change</button>' : '') +
        (sentFor(m) ? '<span class="sent-mark">' + (needsResend(m) ? '<span class="tag warn">Changed since sent</span>' : '<span class="tag good">Sent ✓</span>') + ' <span class="muted small">' + esc(sentText(sentFor(m))) + '</span> <button type="button" class="link act-unsend" title="Remove the sent mark">undo</button></span>' : '') +
        '<button type="button" class="act-copy" title="For Gmail or Outlook on the web: copies the email with the table as a picture; paste it into a new message">Copy email</button>' +
        '<button type="button" class="act-pdf" title="The full list as a PDF, to attach">Download PDF</button>' +
        '<button type="button" class="act-text" title="The email with a text table instead of a picture, for email apps that block pictures">Copy as text</button>' +
        '<button type="button" class="act-subject">Copy subject</button></div>' +
        '</div>';
    }).join('');

    Array.prototype.forEach.call($('emails').querySelectorAll('.card[data-idx]'), function (card) {
      var m = r.managers[+card.getAttribute('data-idx')];
      card.querySelector('.toInput').addEventListener('change', function (e) {
        upsertManager(m.name, e.target.value);
        toast('Saved email for ' + m.name);
        render();
      });
      card.querySelector('.act-text').addEventListener('click', function () { var em = emailFor(m); copyRich(em.html, em.body); });
      card.querySelector('.act-subject').addEventListener('click', function () { copyText(emailFor(m).subject); });
      card.querySelector('.act-copy').addEventListener('click', function () {
        var a = emailAssets(m);
        copyRich(X.imageEmailHtml(a.model, a.pngUrl, a.size, false), a.model.body,
          'Email copied with the table as a picture. Paste it into a new message (' + PASTE_KEYS + '). To attach the PDF too, use Download PDF.');
      });
      card.querySelector('.act-pdf').addEventListener('click', function () {
        withFolder(function () {
          var a = emailAssets(m);
          toast('PDF saved in ' + saveWhere(saveName()) + ' (' + plural(a.pdf.pages, 'page') + ').' + pdfLetterNote(a));
          saveFile(a.pdfName, binBytes(a.pdf.data), 'application/pdf');
        }, true);
      });
      card.querySelector('.act-send').addEventListener('click', function () {
        var choice = sendChoice();
        if (choice) sendWith(choice, m); else openSendDialog(m);
      });
      var unsend = card.querySelector('.act-unsend');
      if (unsend) unsend.addEventListener('click', function () { unmarkSent(m); });
      var change = card.querySelector('.act-send-change');
      if (change) change.addEventListener('click', function () { openSendDialog(m); });
      card.querySelector('.email-preview').addEventListener('toggle', function (e) {
        var box = card.querySelector('.email-image-preview');
        if (!e.target.open || box.getAttribute('data-done')) return;
        try {
          var a = emailAssets(m);
          box.classList.remove('muted', 'small');
          box.innerHTML = X.imageEmailHtml(a.model, a.pngUrl, a.size, false);
          box.setAttribute('data-done', '1');
        } catch (err) { box.textContent = 'Preview not available: ' + err.message; }
      });
    });
    $('emails').insertAdjacentHTML('beforeend', finishedCardsHtml(r));
  }

  /** Managers whose candidates are all finished: no email this week, but shown so the office knows. */
  function finishedTableHtml(fm) {
    return '<table class="small" style="margin-top:8px"><tr><th>Candidate</th><th>Job</th><th>Status</th><th>Status date</th></tr>' +
      fm.finished.map(function (a) {
        return '<tr><td>' + esc(a.name || '(no name)') + '</td><td>' + esc(a.job || '—') + '</td><td>' + esc(a.statusLabel || a.statusRaw) + '</td><td>' + esc(a.date ? Core.formatDate(a.date) : (a.dateRaw || '—')) + '</td></tr>';
      }).join('') + '</table>';
  }
  function finishedCardsHtml(r) {
    return (r.finishedManagers || []).map(function (fm, idx) {
      return '<div class="card finished-mgr" id="fmgr-' + idx + '"><div class="mgr-head"><h3>' + esc(fm.name) + ' <span class="tag">no email needed</span></h3></div>' +
        '<p class="muted small">All ' + plural(fm.finished.length, 'candidate is', 'candidates are') + ' finished (hired, rejected or withdrawn), so there is nothing to send this week.</p>' +
        finishedTableHtml(fm) + '</div>';
    }).join('');
  }

  $('downloadAll').addEventListener('click', function () {
    var r = state.result; if (!r || r.fatal) return;
    var text = r.managers.map(function (m) {
      var em = emailFor(m);
      return 'To: ' + em.to + '\nSubject: ' + em.subject + '\n\n' + em.body;
    }).join('\n\n==================================================\n\n');
    download('stuck-candidates-all-' + state.reportDate + '.txt', text);
  });

  $('downloadCsv').addEventListener('click', function () {
    var r = state.result; if (!r || r.fatal) return;
    var head = ['Hiring Manager', 'Manager Email', 'Candidate', 'Candidate Email', 'Job Title', 'Status', 'Status Date', 'Days in Status', 'Days Overdue', 'Why', 'Next Step', 'Notes', 'Source Lines'];
    var lines = [head.map(csvCell).join(',')];
    r.applications.filter(function (a) { return a.outcome === 'stuck'; }).forEach(function (a) {
      var rec = findManager(a.assignedManager);
      var notes = a.warnings.slice();
      Core.otherJobNotes(a).forEach(function (n) { notes.push(n); });
      lines.push([a.assignedManager || '(no hiring manager)', rec ? rec.email : '', a.name, a.email, a.job, a.statusLabel,
        a.undated ? a.dateRaw || '' : Core.isoDate(a.date), a.daysInStatus === null ? 'unknown' : a.daysInStatus, a.overdueDays === null ? 'unknown' : a.overdueDays, a.reason, a.action, notes.join(' | '), a.lines.join(' ')].map(csvCell).join(','));
    });
    download('stuck-candidates-' + state.reportDate + '.csv', '﻿' + lines.join('\r\n') + '\r\n', 'text/csv;charset=utf-8');
  });

  $('allDetails').addEventListener('toggle', function () {
    if ($('allDetails').open && state.result && !$('allTable').innerHTML) renderAll(state.result);
  });

  function renderAll(r) {
    var rows = r.applications.slice().sort(function (a, b) { return a.lines[0] - b.lines[0]; });
    $('allTable').innerHTML = '<table><tr><th>Line</th><th>Candidate</th><th>Job</th><th>Manager</th><th>Status</th><th>Status date</th><th>Decision</th><th>Notes</th></tr>' +
      rows.map(function (a) {
        var notes = a.reviewReasons.concat(a.warnings || [], a.notes);
        if (a.resolvedConflict) notes.unshift('Rows disagreed; you chose line ' + a.resolvedConflict.line + ' (' + a.resolvedConflict.statusRaw + ', ' + a.resolvedConflict.dateText + ')');
        if (a.autoConflict) notes.unshift('Rows disagreed; the tool used line ' + a.autoConflict.line + ' (' + a.autoConflict.statusRaw + ', ' + a.autoConflict.dateText + '), the furthest step');
        if (a.corrected && a.corrected.length) notes.unshift('You filled in: ' + a.corrected.join(', ') + ' (the export file is unchanged)');
        return '<tr><td>' + esc(a.lines.join(', ')) + '</td><td>' + esc(a.name || '(no name)') + '</td><td>' + esc(a.job) + '</td>' +
          '<td>' + esc(a.assignedManager || '—') + '</td><td>' + esc(a.statusRaw) + '</td><td>' + esc(a.dateRaw) + '</td>' +
          '<td>' + outcomeTag(a) + '</td><td class="small">' + notes.map(esc).join('<br>') + '</td></tr>';
      }).join('') + '</table>';
  }

  // ---------------------------------------------------------------- settings UI
  function renderSettings() {
    var mgrs = settings.managers.slice().sort(function (a, b) { return a.name.localeCompare(b.name); });
    $('mgrTable').innerHTML = mgrs.length ? '<tr><th>Name</th><th>Email</th><th></th></tr>' + mgrs.map(function (m) {
      return '<tr data-name="' + esc(m.name) + '"><td>' + esc(m.name) + '</td>' +
        '<td><input type="email" class="mgrEmail" value="' + esc(m.email) + '" placeholder="add email"></td>' +
        '<td><button type="button" class="link mgrDel">remove</button></td></tr>';
    }).join('') : '<tr><td class="muted">No managers yet. They are added automatically from the export, or add one here.</td></tr>';
    Array.prototype.forEach.call($('mgrTable').querySelectorAll('tr[data-name]'), function (tr) {
      var name = tr.getAttribute('data-name');
      tr.querySelector('.mgrEmail').addEventListener('change', function (e) { upsertManager(name, e.target.value); toast('Saved'); render(); });
      tr.querySelector('.mgrDel').addEventListener('click', function () {
        settings.managers = settings.managers.filter(function (m) { return Core.keyOf(m.name) !== Core.keyOf(name); });
        saveSettings(); render();
      });
    });

    var jd = Object.keys(settings.jobDefaults);
    var nAssign = Object.keys(settings.assignments).length, nSkip = Object.keys(settings.skips).length;
    $('jobDefTable').innerHTML = (jd.length ? jd.map(function (k) {
      return '<tr data-k="' + esc(k) + '"><td>' + esc(settings.jobDefaults[k].job) + '</td><td>→ ' + esc(settings.jobDefaults[k].manager) +
        '</td><td><button type="button" class="link jdDel">forget</button></td></tr>';
    }).join('') : '<tr><td class="muted">None yet.</td></tr>') +
      (nAssign ? '<tr><td colspan="2" class="muted">' + plural(nAssign, 'one-off assignment') + ' for individual candidates</td>' +
        '<td><button type="button" class="link" id="clearAssign">clear</button></td></tr>' : '') +
      (nSkip ? '<tr><td colspan="2" class="muted">' + plural(nSkip, 'candidate') + ' left on "skip": the rules above do not apply to ' + (nSkip === 1 ? 'this one' : 'them') + '</td>' +
        '<td><button type="button" class="link" id="clearSkips">clear</button></td></tr>' : '');
    Array.prototype.forEach.call($('jobDefTable').querySelectorAll('tr[data-k]'), function (tr) {
      tr.querySelector('.jdDel').addEventListener('click', function () {
        delete settings.jobDefaults[tr.getAttribute('data-k')]; saveSettings(); render();
      });
    });
    if ($('clearSkips')) $('clearSkips').addEventListener('click', function () { settings.skips = {}; saveSettings(); render(); });
    if ($('clearAssign')) $('clearAssign').addEventListener('click', function () { settings.assignments = {}; saveSettings(); render(); });

    var rules = currentRules();
    $('ruleTable').innerHTML = '<tr><th>Status</th><th>Stuck after more than</th></tr>' +
      Object.keys(rules.statuses).map(function (k) {
        var s = rules.statuses[k];
        var def = Core.DEFAULT_RULES.statuses[k];
        var changed = def && s.thresholdDays !== def.thresholdDays;
        return '<tr><td>' + esc(s.label) + (s.custom ? '<div class="muted small">Next step: ' + esc(s.action) + '</div>' : '') + '</td><td><input type="number" min="0" max="365" data-k="' + esc(k) + '" value="' + s.thresholdDays + '"> days' +
          (changed ? ' <span class="tag warn">changed</span>' : '') +
          (s.custom ? ' <span class="tag">added by you</span> <button type="button" class="link extraDel" data-label="' + esc(s.label) + '">remove</button>' : '') + '</td></tr>';
      }).join('') +
      '<tr><th colspan="2" style="padding-top:14px">Finished statuses <span class="muted" style="font-weight:normal">(never stuck, never in a manager\'s list)</span></th></tr>' +
      Object.keys(rules.closedStatuses).map(function (k) {
        return '<tr><td>' + esc(rules.closedStatuses[k].label) + '</td><td class="muted">finished · <button type="button" class="link finDel" data-label="' +
          esc(rules.closedStatuses[k].label) + '">remove</button></td></tr>';
      }).join('') +
      (Object.keys(rules.aliases).length ? '<tr><th colspan="2" style="padding-top:14px">Remembered spellings <span class="muted" style="font-weight:normal">(read as the status on the right)</span></th></tr>' +
        Object.keys(rules.aliases).map(function (from) {
          return '<tr><td>"' + esc(from) + '"</td><td>→ ' + esc(statusLabelOf(rules.aliases[from])) + ' · <button type="button" class="link aliasDel" data-from="' + esc(from) + '">remove</button></td></tr>';
        }).join('') : '') +
      '<tr><td colspan="2"><input type="text" id="finNew" placeholder="e.g. On Hold, Position closed" style="width:60%"> <button type="button" id="finAdd">Add finished status</button></td></tr>';
    Array.prototype.forEach.call($('ruleTable').querySelectorAll('input[data-k]'), function (inp) {
      inp.addEventListener('change', function () {
        var n = parseInt(inp.value, 10);
        if (isNaN(n) || n < 0) { toast('Enter a number of days (0 or more)'); return; }
        settings.thresholds[inp.getAttribute('data-k')] = n; saveSettings(); render();
      });
    });
    Array.prototype.forEach.call($('ruleTable').querySelectorAll('.finDel'), function (b) {
      b.addEventListener('click', function () {
        var label = b.getAttribute('data-label');
        settings.finished = finishedLabels().filter(function (l) { return Core.keyOf(l) !== Core.keyOf(label); });
        saveSettings(); render(); toast('"' + label + '" is no longer a finished status');
      });
    });
    Array.prototype.forEach.call($('ruleTable').querySelectorAll('.extraDel'), function (b) {
      b.addEventListener('click', function () {
        var label = b.getAttribute('data-label');
        settings.extraStatuses = settings.extraStatuses.filter(function (x) { return Core.keyOf(x.label) !== Core.keyOf(label); });
        delete settings.thresholds[Core.keyOf(label)];
        saveSettings(); render(); toast('"' + label + '" removed: candidates with it go back to "Needs your attention"');
      });
    });
    Array.prototype.forEach.call($('ruleTable').querySelectorAll('.aliasDel'), function (b) {
      b.addEventListener('click', function () {
        delete settings.statusAliases[b.getAttribute('data-from')];
        saveSettings(); render(); toast('Spelling removed');
      });
    });
    function addFinished() {
      var label = $('finNew').value.replace(/\s+/g, ' ').trim();
      if (!label) return;
      if (rules.statuses[Core.keyOf(label)]) { toast('"' + label + '" is an active status; it already has a stuck rule'); return; }
      var list = finishedLabels();
      if (!list.some(function (l) { return Core.keyOf(l) === Core.keyOf(label); })) list.push(label);
      settings.finished = list;
      saveSettings(); render(); toast('"' + label + '" now counts as finished');
    }
    $('finAdd').addEventListener('click', addFinished);
    $('finNew').addEventListener('keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); addFinished(); } });

    if (document.activeElement !== $('signature')) $('signature').value = settings.signature;
  }

  $('resetRules').addEventListener('click', function () { settings.thresholds = {}; settings.finished = null; saveSettings(); render(); });
  $('signature').addEventListener('change', function (e) { settings.signature = e.target.value.trim(); saveSettings(); render(); });

  // --------------------------------------------------------- add-manager dialog
  var dialogCallback = null;
  var dialogSelect = null;
  function askNewManager(selectEl, cb) {
    dialogSelect = selectEl; dialogCallback = cb || null;
    $('mgrName').value = ''; $('mgrEmail').value = '';
    if (typeof $('mgrDialog').showModal === 'function') $('mgrDialog').showModal();
    else {
      // Very old browsers: plain prompt fallback.
      var name = window.prompt('New hiring manager name:');
      finishNewManager(name, '');
    }
  }
  function finishNewManager(name, email) {
    var m = name ? upsertManager(name, email) : null;
    if (dialogSelect) {
      if (m) {
        var opt = document.createElement('option'); opt.textContent = m.name;
        dialogSelect.insertBefore(opt, dialogSelect.lastChild);
        dialogSelect.value = m.name;
      } else dialogSelect.value = '';
    }
    renderSettings();
    if (m && dialogCallback) dialogCallback(m.name);
    dialogSelect = null; dialogCallback = null;
  }
  $('mgrForm').addEventListener('submit', function (e) {
    e.preventDefault();
    var name = $('mgrName').value.trim();
    if (!name) { $('mgrName').focus(); return; }
    $('mgrDialog').close();
    finishNewManager(name, $('mgrEmail').value);
    toast('Added ' + name);
  });
  $('mgrCancel').addEventListener('click', function () { $('mgrDialog').close(); finishNewManager(null); });
  // Esc key closes the dialog without the Cancel button.
  $('mgrDialog').addEventListener('cancel', function () { finishNewManager(null); });
  $('addMgrBtn').addEventListener('click', function () { askNewManager(null, function () { render(); }); });

  // ------------------------------------------------------- fix missing details
  // A dialog with one screen per kind of missing detail. Each screen lists every
  // candidate in that group as a table with an input on each row, so the office
  // manager can fill in many at once. Blank rows are skipped.
  //
  // Order: rows that disagree first (the chosen row decides status and date), then
  // status, dates, scores, and hiring manager last. Filling in a status or date can
  // make a candidate newly stuck, which can create a new "no manager" case; asking
  // for managers last means nobody is asked about twice.
  var FIX_CATS = [
    // First, so rows that a typed email joins into one candidate are joined before any other
    // answer is given for them (product owner, 13 Dec, decision 52).
    { id: 'details', title: 'Missing emails and names', chip: 'Missing emails & names', field: 'detail', many: 'details',
      need: function (a) { return idIssues(a).length > 0; },
      show: function (a) { return idIssues(a).length > 0; } },
    // The tool now uses the furthest step by itself (decision 54); only a candidate the office
    // chose to "hold back" still needs a pick. The full list opens from the summary ("Change").
    { id: 'conflict', title: 'Clashing details', chip: 'Clashing details', field: 'clashing details choice',
      need: function (a) { return !!a.conflict; },
      show: function (a) { return !!a.conflict || !!a.resolvedConflict || !!a.autoConflict; } },
    { id: 'multi', title: 'Multiple applications for the same candidate', chip: 'Multiple applications', field: 'row',
      // A review screen: nothing on it holds the lists back, but everyone with more
      // than one row is listed so mistakes (copies, wrong rows) can be deleted.
      need: function () { return false; },
      show: function () { return false; } },
    { id: 'status', title: 'Missing status', chip: 'Missing status', field: 'status',
      need: function (a) { return !a.statusKey && !a.malformed; } },
    { id: 'date', title: 'Missing status dates', chip: 'Missing status dates', field: 'status date',
      need: function (a) { return a.outcome !== 'closed' && !a.date && !!a.dateProblem && !a.dateReadings && !a.malformed; } },
    // No score is assumed "not found" (decision 54): never holds anything back; opens from the summary.
    { id: 'score', title: 'Missing scores', chip: 'Missing scores', field: 'score entry', many: 'score entries',
      need: function () { return false; },
      show: function (a) { return a.statusKey === 'assessment completed' && a.outcome !== 'closed' && !(a.original ? a.original.scoreRaw : a.scoreRaw); } },
    { id: 'manager', title: 'No managers assigned', chip: 'No managers assigned', field: 'hiring manager',
      // need: still has no manager at all (holds the lists back).
      need: function (a) { return a.outcome !== 'closed' && !a.assignedManager; },
      // show: the export left the manager blank, even if a saved rule has filled it in,
      // so those automatic assignments can be seen and changed here.
      show: function (a) { return a.outcome !== 'closed' && !a.manager; } },
    { id: 'emails', title: 'No manager email', chip: 'No manager email', field: 'email address',
      // A check screen: every manager in the file (or assigned by you), and whether
      // their email address is saved. Missing addresses never hold the lists back.
      need: function () { return false; },
      show: function () { return false; } },
    // Everyone still in "Needs your attention" that the steps above don't cover.
    // Dates can be fixed here; the rest get a next step for the office manager.
    { id: 'attention', title: 'Needs your attention', chip: 'Needs your attention', field: 'date', many: 'dates',
      need: function (a) { return attentionFixes(a).length > 0; },
      // Also listed: a candidate held for the office with nothing to fill in anywhere, for the next step.
      show: function (a) {
        if (attentionFixes(a).length) return true;
        if (a.outcome !== 'review') return false;
        return !['details', 'conflict', 'status', 'date'].some(function (c) { return catById(c).need(a) && officeFills(c, a); });
      } }
  ];
  // ---- who fills in what is missing (decision 68) ----
  // Kinds of missing detail a hiring manager can clear up. The office chooses per kind; what it
  // does not fill in, or leaves blank, is asked in the manager's email.
  var KINDS = [
    { id: 'date', one: 'has no clear status date', many: 'have no clear status date' },
    { id: 'status', one: 'has no status', many: 'have no status' },
    { id: 'email', one: 'has a missing or broken email address', many: 'have a missing or broken email address' },
    { id: 'name', one: 'has no name', many: 'have no name' },
    { id: 'score', one: 'has a score that is not between 0 and 100', many: 'have a score that is not between 0 and 100' },
    { id: 'old', one: 'has a status date more than a year old', many: 'have a status date more than a year old' }
  ];
  /** The kinds one candidate misses ([] when finished, or when only the office can fix the row). */
  function kindsOf(a) {
    if (a.outcome !== 'stuck' && !(a.outcome === 'on-track' && a.passedOn)) return [];   // decision 72: on-track candidates can be asked about too
    var k = [], issue = dateIssue(a);
    if (catById('date').need(a) || issue === 'pick' || issue === 'future') k.push('date');
    if (issue === 'old') k.push('old');
    if (catById('status').need(a)) k.push('status');
    return k.concat(a.detailIssues || []);   // name, email, score
  }
  var KIND_SHORT = { date: 'a clear status date', status: 'the status', email: 'a valid email address', name: 'the name', score: 'a valid score', old: 'a recent status date (the one in the file is over a year old)' };
  function officeFillsKind(kind) { return state.passOn[kind] === 'fill'; }
  /** Candidates with something to choose about. */
  function choiceApps() { return state.result.applications.filter(function (a) { return kindsOf(a).length; }); }
  /** Is this part of "Please check" for the office? Yes if it chose to fill in that kind, or if nobody else can fix it. */
  function officeFills(catId, a) {
    if (a.outcome === 'review' || catId === 'conflict') return true;
    if (catId === 'date' || catId === 'status') return officeFillsKind(catId);
    if (catId === 'details') {
      var ids = idIssues(a), stored = wiz.detIssue[a.key] || (a.line != null ? wiz.detIssueByLine[a.line] : null);
      return (ids.length ? ids : stored ? stored.details : []).some(officeFillsKind);
    }
    if (attentionFixes(a).length) return true;   // only says so for a kind the office fills in
    var stored = attStored(a);
    return !stored || Object.keys(stored.fixes).some(function (f) { return officeFillsFix(stored.fixes[f]); });
  }
  /** Missing or broken email, missing name: step 1. (A score outside 0-100 stays in "Needs your attention".) */
  function idIssues(a) { return (a.detailIssues || []).filter(function (d) { return d !== 'score'; }); }
  // The screens of the fix window (decision 54, product owner 14 Dec): everything the tool can't
  // guess on one "Please check" screen, then "Hiring managers" (who gets them, and their email
  // addresses), then the summary and Send emails. The other screens (Clashing details, Missing
  // scores, Multiple applications) only open from a link, to change what the tool assumed.
  var SCREENS = [
    { id: 'check', title: 'Please check', chip: 'Please check', cats: ['details', 'conflict', 'status', 'date', 'attention'] },
    { id: 'managers', title: 'Hiring managers', chip: 'Hiring managers', cats: ['manager', 'emails'] }
  ];
  function screenOf(id) {
    for (var i = 0; i < SCREENS.length; i++) if (SCREENS[i].id === id || SCREENS[i].cats.indexOf(id) !== -1) return SCREENS[i];
    return null;
  }
  // Screens opened only from a link, to change what the tool assumed; they return where they were opened from.
  var EXTRA_SCREENS = ['conflict', 'score', 'multi'];
  function isExtra(id) { return EXTRA_SCREENS.indexOf(id) !== -1; }
  function screenIndex(id) { var s = screenOf(id); return s ? SCREENS.indexOf(s) : -1; }
  /** "step 1 (Please check)": numbers follow the order of the screens. */
  function stepNo(id) { return 'step ' + (screenIndex(id) + 1); }
  function stepRef(id) { var s = screenOf(id); return s ? stepNo(id) + ' (' + s.chip + ')' : '"' + catById(id).chip + '"'; }

  var EMAIL_RE = { test: Core.isEmail };   // the same check the tool uses to tell people apart

  // ---- "Needs your attention": what is wrong, and what the office manager should do ----
  /** A date problem that can be fixed in the fix window: 'pick' (read either way, or the
   *  wrong way round for this file), 'future', 'old'; null for anything else. */
  function dateIssue(a) {
    if ((a.outcome !== 'review' && !a.undated) || a.malformed) return null;
    if (a.dateIssue && a.dateIssue.kind === 'old') return 'old';
    if (a.dateReadings && a.dateReadings.length) return 'pick';
    if (a.dateIssue && a.dateIssue.kind === 'future') return 'future';
    if (a.date && a.reviewReasons.some(function (r) { return /more than a year before the report date/.test(r); })) return 'old';
    return null;
  }
  /** What can be fixed in step 8: 'row' (damaged row: edit its values), 'status' (unknown
   *  status: pick the right one or add it), 'date', or null (next step only). */
  function attentionFixes(a) {
    if (a.outcome !== 'review' && !a.undated && !a.passedOn) return [];
    if (a.malformed) return a.rowGuess ? ['row'] : [];
    if (a.conflict) return [];   // which status, date and score count depends on the row the office picks
    // Each problem on its own: a missing email, or one of these, never hides another (QA, 16 Dec).
    var fixes = unknownStatus(a) ? ['status'] : [];
    // A kind that is asked of the hiring manager is not for the office to fix.
    var issue = dateIssue(a), all = a.outcome === 'review';
    // (A very old date the office typed itself is always asked about: is it right?)
    var typedOld = issue === 'old' && (a.corrected || []).indexOf('status date') !== -1;
    if (issue && (all || typedOld || officeFillsKind(issue === 'old' ? 'old' : 'date'))) fixes.push('date');
    if (a.detailIssues && a.detailIssues.indexOf('score') !== -1 && (all || officeFillsKind('score'))) fixes.push('details');
    return fixes;
  }
  /** Was this kind of fix (as it was first shown) for the office? */
  function officeFillsFix(info) { return info.fix === 'status' || info.fix === 'row' || officeFillsKind(info.fix === 'details' ? 'score' : info.issue === 'old' ? 'old' : 'date'); }
  function attSig(a, fix) { return 'attention:' + (fix || '') + ':' + (fix === 'date' ? dateIssue(a) || '' : ''); }
  function unknownStatus(a) {
    if (!a.statusKey) return false;
    var rules = currentRules();
    return !rules.statuses[a.statusKey] && !rules.closedStatuses[a.statusKey];
  }
  /** The known status that looks most like what was typed ("Assessment completedd"), or ''. */
  function closestStatus(raw) {
    var rules = currentRules();
    var t = Core.keyOf(raw), best = '', bestD = Infinity;
    function dist(a, b) {
      var prev = [], cur, i, j;
      for (j = 0; j <= b.length; j++) prev[j] = j;
      for (i = 1; i <= a.length; i++) {
        cur = [i];
        for (j = 1; j <= b.length; j++) cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
        prev = cur;
      }
      return prev[b.length];
    }
    Object.keys(rules.statuses).concat(Object.keys(rules.closedStatuses)).forEach(function (k) {
      var d = dist(t, k);
      if (d < bestD) { bestD = d; best = k; }
    });
    return best && bestD <= Math.max(2, Math.round(t.length * 0.3)) ? best : '';
  }
  function statusLabelOf(k) {
    var rules = currentRules();
    return (rules.statuses[k] || rules.closedStatuses[k] || { label: k }).label;
  }
  var ROW_FIELDS = [['name', 'Name'], ['email', 'Email'], ['job', 'Job'], ['manager', 'Hiring manager'], ['status', 'Status'], ['date', 'Status date'], ['score', 'Score']];

  function nextStepFor(a) {
    if (a.malformed && a.rowGuess) return 'Click "Edit this row", check the values against Discovered (the tool has filled in its best guess) and save. This report only.';
    if (a.malformed) return 'This row of the export is damaged (often a stray quote mark or an unquoted comma), so its values may be in the wrong columns. Fix it in the file or in Discovered, then upload again.';
    if (a.unconfirmed) return 'You removed the row you had picked. Confirm the row that is left on the summary, or put the removed row back there ("Review rows again").';
    var issue = dateIssue(a);
    if (issue === 'pick') return 'Check the date in Discovered and pick the right one.';
    if (issue === 'future') return 'Check the status date in Discovered and type the right one. (If many dates are in the future, check the report date.)';
    if (issue === 'old') return 'Check the date in Discovered: type the right one, or tick "Date is correct".';
    if (a.pairHold && !a.pairOpen) return 'Nothing more to type here: this candidate waits until line ' + a.pairLines.join(', ') + ' (same name and job) has an email address or is marked "Keep as is".';
    if (idIssues(a).length) return 'Type the ' + idIssues(a).join(' and ') + ' in Fix missing details, ' + stepRef('details') + ', or tick "Keep as is".';
    if (a.conflict) return 'Pick the correct row in Fix missing details, ' + stepRef('conflict') + '.';
    if (!a.statusKey) return 'Add the status in Fix missing details, ' + stepRef('status') + '.';
    if (!a.date && a.dateProblem) return 'Add the status date in Fix missing details, ' + stepRef('date') + '.';
    if (unknownStatus(a)) return 'Pick the status it should be, or add it as a new status with its own day limit. Either is remembered for next time (⚙ Settings).';
    if (a.detailIssues && a.detailIssues.length) return detailNext(a.detailIssues, a.email);
    return 'Check this candidate in Discovered.';
  }
  /** Next step for a missing or wrong email, name or score. */
  function detailNext(issues, email) {
    var what = issues.map(function (d) { return d === 'email' ? (email ? 'the right email' : 'the email') : d === 'name' ? 'the name' : 'the right score (0 to 100)'; });
    return 'Look up ' + what.join(', ').replace(/, ([^,]*)$/, ' and $1') + ' in Discovered and type ' + (what.length > 1 ? 'them' : 'it') +
      (issues.indexOf('name') !== -1 ? ', remove the row if it is a test record,' : '') + ' or tick "Keep as is" to put them in the email unchanged.';
  }
  var DETAIL_FIELDS = { email: 'Email', name: 'Name', score: 'Score' };
  /** Boxes to type a missing or wrong email / name / score, "Keep as is", and (no name) "Remove this row". */
  function detailsCellHtml(a, info, only) {
    var fields = only ? [only] : info.details;
    // Two rows given the same email are one candidate now: one answer covers both rows (QA).
    var detLines = [info.line].concat((a.lines || []).filter(function (l) { return l !== info.line && state.cellEdits[l]; }));
    var ce = state.cellEdits[info.line] || {};
    var kept = ce.keep || (info.details.indexOf('score') !== -1 ? ce.keepScore : ce.keepId);
    var removed = !!state.removedLines[info.line];
    return (a.removedRow ? '<div class="small"><span class="tag bad">removed</span> Untick "Remove this row" and save to put it back.</div>' : '') +
      '<div class="att-details" data-line="' + esc(info.line) + '" data-lines="' + esc(detLines.join(',')) + '">' + fields.map(function (d) {
        var ph = d === 'email' ? (info.emailRaw ? 'was "' + info.emailRaw + '"' : 'name@example.com') : d === 'score' ? 'was ' + info.scoreRaw : 'Full name';
        return '<label class="att-dl"><span>' + DETAIL_FIELDS[d] + '</span><input type="' + (d === 'score' ? 'number' : d === 'email' ? 'email' : 'text') + '" class="att-d" data-f="' + d + '"' +
          (d === 'score' ? ' min="0" max="100" step="1"' : '') + ' placeholder="' + esc(ph) + '" value="' + esc(ce[d] || '') + '"' + (kept ? ' disabled' : '') + '></label>';
      }).join('') +
      '<label class="att-ok small"><input type="checkbox" class="att-keep"' + (kept ? ' checked' : '') + '> Keep as is</label>' +
      (fields.indexOf('name') !== -1 ? ' <label class="att-ok small"><input type="checkbox" class="att-remove"' + (removed ? ' checked' : '') + '> Remove this row</label>' : '') +
      '</div><div class="row-err"></div>';
  }
  function cellEditText(ce) {
    return Object.keys(ce).map(function (f) {
      return f === 'keep' ? 'Kept as is' : f === 'keepId' ? 'Email and name kept as is' : f === 'keepScore' ? 'Score kept as is' : DETAIL_FIELDS[f] + ' → ' + ce[f];
    }).join('; ');
  }
  /** Saves one row of boxes from detailsCellHtml; returns how many answers were given. */
  function saveDetailsRow(det, catId, key) {
    var dl = det.getAttribute('data-line');
    var keep = det.querySelector('.att-keep').checked;
    var rm = det.querySelector('.att-remove');
    var mine = {}, n = 0;
    Array.prototype.forEach.call(det.querySelectorAll('.att-d'), function (i) { mine[i.getAttribute('data-f')] = i.value.trim(); });
    // "Keep as is" covers only what this screen asks about: email and name, or the score.
    var keepFlag = 'score' in mine ? 'keepScore' : 'keepId';
    (det.getAttribute('data-lines') || dl).split(',').forEach(function (l) {
      // Values typed on another screen for this row (an email in step 1, a score later) are kept.
      var next = {};
      var prev = state.cellEdits[l] || {};
      Object.keys(prev).forEach(function (f) { if (f !== 'keep' && f !== keepFlag && !(f in mine)) next[f] = prev[f]; });
      if (prev.keep) next[keepFlag === 'keepId' ? 'keepScore' : 'keepId'] = true;   // an older "keep everything"
      if (keep) next[keepFlag] = true;
      else Object.keys(mine).forEach(function (f) { if (mine[f]) next[f] = mine[f]; });
      if (Object.keys(next).length) state.cellEdits[l] = next; else delete state.cellEdits[l];
    });
    if (keep || Object.keys(mine).some(function (f) { return mine[f]; })) n++;
    if (rm && rm.checked) { state.removedLines[dl] = true; n++; } else if (rm) delete state.removedLines[dl];
    // Listed on the summary from state.cellEdits, by line.
    // (An email and a name are saved one after the other: either counts as an answer for this row.)
    var now = state.cellEdits[dl] || {};
    wiz.handled[catId + '|' + key] = n || (catId === 'details' && (now.email || now.name || now.keepId || now.keep || state.removedLines[dl])) ? 'details' : 'skipped';
    return n;
  }
  function readingText(iso) { return Core.formatDate(Core.parseDate(iso).date); }

  /** Every hiring manager named in the file or assigned by the user, with their candidates. */
  function managersInFile() {
    var by = {};
    var order = [];
    state.result.applications.forEach(function (a) {
      var name = a.assignedManager || a.manager;
      if (!name) return;
      var k = Core.keyOf(name);
      if (!by[k]) { by[k] = { key: k, name: name, open: 0, stuck: 0, finished: 0, fromFile: false }; order.push(k); }
      var m = by[k];
      if (a.manager && Core.keyOf(a.manager) === k) m.fromFile = true;
      if (a.outcome === 'closed') m.finished++; else m.open++;
      if (a.outcome === 'stuck') m.stuck++;
    });
    return order.map(function (k) {
      var m = by[k];
      var rec = findManager(m.name);
      m.email = rec ? rec.email || '' : '';
      return m;
    }).sort(function (a, b) { return (a.email ? 1 : 0) - (b.email ? 1 : 0) || a.name.localeCompare(b.name); });
  }
  function missingEmailCount() {
    return state.result ? managersInFile().filter(function (m) { return !m.email && m.open; }).length : 0;
  }

  var wiz;
  function resetWizard() {
    // cat: id of the screen on show (null = not started); history: screens visited, for Back;
    // keys: candidates listed on each screen (kept so Back shows the same rows);
    // handled: 'cat|key' -> 'saved' | 'skipped'; summary: on the final screen.
    // sending: on the last screen (send the emails); sendIdx: which manager (= count when done).
    // attIssue / attIssueByLine: what was wrong with each row of "Needs your attention" when it was
    // first shown, so the screen still offers the fix (with the saved answer) after it is fixed.
    wiz = { cat: null, returnTo: null, checkShown: {}, checkNote: '', history: [], keys: {}, handled: {}, summary: false, sending: false, sendIdx: 0, previews: {}, attIssue: {}, attIssueByLine: {}, detIssue: {}, detIssueByLine: {} };
  }
  /** Starting the window again on what is still missing keeps the record of what was already answered (QA R5-5). */
  function restartWizard() {
    var old = wiz;
    resetWizard();
    Object.keys(old.handled).forEach(function (k) { if (old.handled[k] === 'saved') wiz.handled[k] = 'saved'; });
    ['attIssue', 'attIssueByLine', 'detIssue', 'detIssueByLine'].forEach(function (f) { wiz[f] = old[f]; });
    if (old.attText) wiz.attText = old.attText;
  }
  resetWizard();

  function catById(id) { return FIX_CATS.filter(function (c) { return c.id === id; })[0]; }
  function catIndex(id) { for (var i = 0; i < FIX_CATS.length; i++) if (FIX_CATS[i].id === id) return i; return -1; }
  function findApp(key) {
    var apps = state.result ? state.result.applications : [];
    for (var i = 0; i < apps.length; i++) if (apps[i].key === key) return apps[i];
    return null;
  }

  /** Missing details still to fill in, per group (optionally ignoring skipped/saved ones). */
  function fixRemaining(r, excludeHandled) {
    var out = { total: 0 };
    FIX_CATS.forEach(function (cat) {
      var n = r.applications.filter(function (a) {
        return cat.need(a) && (SCREENS[0].cats.indexOf(cat.id) === -1 || officeFills(cat.id, a)) && !(excludeHandled && wiz.handled[cat.id + '|' + a.key]);
      }).length;
      out[cat.id] = n; out.total += n;
    });
    // "Please check (N)" counts candidates: one who misses two things is in two groups, and counted once.
    out.check = r.applications.filter(function (a) {
      return SCREENS[0].cats.some(function (c) { return catById(c).need(a) && officeFills(c, a) && !(excludeHandled && wiz.handled[c + '|' + a.key]); });
    }).length;
    return out;
  }

  /** Candidates for one screen: those listed before (so Back keeps them) plus any that now need it. */
  function rowsFor(catId, onCheck) {
    // People, not applications: one row per person, listing every line of the file.
    if (catId === 'multi') return state.result.multiRow.slice();
    if (catId === 'emails') return managersInFile();
    if (catId === 'check') return checkRows();
    if (catId === 'managers') return rowsFor('manager').length ? rowsFor('manager') : managersInFile();
    var cat = catById(catId);
    // On "Please check", Clashing details lists only candidates held back for a pick.
    var pred = onCheck && catId === 'conflict' ? cat.need : (cat.show || cat.need);
    var store = onCheck ? 'check:' + catId : catId;
    var keys = (wiz.keys[store] || []).slice();
    state.result.applications.slice().sort(function (a, b) { return a.lines[0] - b.lines[0]; }).forEach(function (a) {
      if (pred(a) && keys.indexOf(a.key) === -1) keys.push(a.key);
    });
    var seen = {};
    return keys.map(function (k) {
      // A corrected damaged row can have a new key (its name or email changed): find it by its line.
      var app = findApp(k);
      var info = catId === 'attention' ? wiz.attIssue[k] : catId === 'details' ? wiz.detIssue[k] : null;
      if (!app && info && info.line != null) app = findAppByLine(info.line);
      // A row removed in this step stays listed (marked removed), so the removal can be undone here (QA).
      if (!app && info && info.who && state.removedLines[info.line]) {
        app = { key: k, removedRow: true, name: info.who.name, email: info.who.email, job: info.who.job, statusLabel: info.who.status,
          lines: info.who.lines, line: info.line, outcome: 'review', reviewReasons: info.reasons, detailIssues: info.details || [] };
      }
      return app;
    }).filter(function (a) { if (!a || seen[a.key] || (onCheck && !officeFills(catId, a))) return false; seen[a.key] = true; return true; });
  }
  /** Is there anything on this screen? "Please check" starts with the choice of who fills in what. */
  function screenHas(id) { return id === 'check' ? choiceApps().length > 0 || checkRows().length > 0 : rowsFor(id).length > 0; }
  /** "Please check": one row per candidate, with a part for each thing to fix. */
  function checkParts() {
    var parts = {};
    SCREENS[0].cats.forEach(function (c) { parts[c] = rowsFor(c, true); });
    return parts;
  }
  function checkRows() {
    var parts = checkParts(), seen = {}, out = [];
    SCREENS[0].cats.forEach(function (c) {
      parts[c].forEach(function (a) { if (!seen[a.key]) { seen[a.key] = true; out.push(a); } });
    });
    return out.sort(function (a, b) { return (a.lines[0] || 0) - (b.lines[0] || 0); });
  }
  function findAppByLine(line) {
    var apps = state.result ? state.result.applications : [];
    for (var i = 0; i < apps.length; i++) if (apps[i].lines.indexOf(Number(line)) !== -1) return apps[i];
    return null;
  }

  /** What step 1 shows for a row: its missing or broken email / name, or (once fixed) what it was. */
  function detInfo(a) {
    if (a.removedRow) return { info: wiz.detIssue[a.key], fixed: true };
    var live = idIssues(a);
    if (live.length) {
      var info = { details: live, line: a.line, emailRaw: a.email, next: detailNext(live, a.email) + (a.pairHold ? ' Line ' + a.pairWith.join(', ') + ' with the same name and job needs an answer too. The same email joins them into one; if they are two people, type each one\'s email or tick "Keep as is" on each.' : ''),
        reasons: a.reviewReasons.filter(function (r) { return /^No candidate name|^No email address|^Email address /.test(r); }),
        who: { name: a.name, email: a.email, job: a.job, status: a.statusLabel || a.statusRaw, lines: a.lines.slice() } };
      wiz.detIssue[a.key] = info;
      if (a.line != null) wiz.detIssueByLine[a.line] = info;
      return { info: info, fixed: false };
    }
    var stored = wiz.detIssue[a.key] || (a.line != null ? wiz.detIssueByLine[a.line] : null);
    if (stored) { wiz.detIssue[a.key] = stored; return { info: stored, fixed: true }; }
    return { info: { details: [], reasons: [], next: '' }, fixed: true };
  }
  /** What step 8 shows for a row: the live problem, or (once fixed) the problem it had. */
  function attStored(a) { return wiz.attIssue[a.key] || (a.line != null ? wiz.attIssueByLine[a.line] : null); }
  /** The fixes to show for one row: what is wrong now, and what was wrong and has been answered. [null]: a next step only. */
  function attShown(a) {
    var live = attentionFixes(a), stored = attStored(a), past = stored ? Object.keys(stored.fixes).filter(function (f) { return live.indexOf(f) === -1; }) : [];
    if (a.removedRow) return past.length ? past : [null];
    var done = past.filter(function (f) {
      // A date that is only right again because the report date changed was not answered.
      return officeFillsFix(stored.fixes[f]) && (f !== 'date' || /status date|old date/.test((a.corrected || []).join()));
    });
    var out = live.concat(done);
    return out.length ? out : past.length && a.outcome !== 'review' ? past.slice(0, 1) : [null];
  }
  function attInfo(a, fix) {
    var live = attentionFixes(a).indexOf(fix) !== -1 ? fix : null;
    var stored = attStored(a);
    if (live || (fix === null && a.outcome === 'review' && !a.removedRow)) {
      var info = { fix: live, issue: live === 'date' ? dateIssue(a) : null, readings: a.dateReadings ? a.dateReadings.slice() : null,
        reasons: live === 'date' && a.dateIssue ? [a.dateIssue.text] : a.reviewReasons.slice(), rowGuess: a.rowGuess, statusRaw: a.statusRaw, line: a.line, next: nextStepFor(a),
        details: live === 'details' ? ['score'] : null, emailRaw: a.email, scoreRaw: a.scoreRaw,
        who: { name: a.name, email: a.email, job: a.job, status: a.statusLabel || a.statusRaw, lines: a.lines.slice() } };
      if (live) {
        // One entry per row, with what was first wrong for each fix.
        stored = stored || { fixes: {} };
        stored.line = info.line; stored.who = info.who; stored.reasons = info.reasons; stored.fixes[live] = info;
        wiz.attIssue[a.key] = stored; if (a.line != null) wiz.attIssueByLine[a.line] = stored;
      }
      return { info: info, fixed: false };
    }
    if (stored && stored.fixes[fix]) { wiz.attIssue[a.key] = stored; return { info: stored.fixes[fix], fixed: true }; }
    return { info: { fix: null, reasons: [], next: nextStepFor(a) }, fixed: true };
  }

  /** Next screen after `fromId` that has anyone on it (null = go to the summary). */
  function nextCat(fromId) {
    for (var i = fromId ? screenIndex(fromId) + 1 : 0; i < SCREENS.length; i++) {
      if (screenHas(SCREENS[i].id)) return SCREENS[i].id;
    }
    return null;
  }
  /** After saving a screen: an extra screen (opened from a link) goes back where it came from. */
  function afterSave(catId) {
    if (isExtra(catId)) {
      var back = wiz.returnTo;
      wiz.returnTo = null;
      if (back && back !== 'summary' && screenHas(back)) { wiz.cat = back; showWizardStep(); return; }
      if (back === 'summary' || !nextCat(null)) { wiz.cat = null; wiz.summary = true; showWizardSummary(); return; }
      wiz.cat = nextCat(null); showWizardStep(); return;
    }
    var next = nextCat(catId);
    wiz.history.push(catId);
    if (next) { wiz.cat = next; showWizardStep(); }
    else { wiz.cat = null; wiz.summary = true; showWizardSummary(); }
  }

  function openWizard() {
    if (!state.result || state.result.fatal) return;
    var d = $('fixDialog');
    if (!d.open) { if (typeof d.showModal === 'function') d.showModal(); else d.setAttribute('open', ''); }
    if (wiz.summary) { if (wiz.sending) showSendStep(); else showWizardSummary(); return; }
    if (!wiz.cat) {
      var first = nextCat(null);
      if (!first) { wiz.summary = true; showWizardSummary(); return; }
      wiz.cat = first;
    }
    showWizardStep();
  }

  /** Opens the fix window straight at one screen (e.g. from "Choose the right row"). */
  function openWizardAt(catId) {
    if (!state.result || state.result.fatal) return;
    // A step that is now part of a screen opens that screen.
    var extra = isExtra(catId);
    if (!extra && screenOf(catId)) catId = screenOf(catId).id;
    if (extra ? !rowsFor(catId).length : !screenHas(catId)) { openWizard(); return; }
    if (catId === 'check') wiz.phase = 'fill';   // a link goes to the boxes, if there are any
    // An extra screen (Clashing details, Missing scores, Multiple applications) returns where it was opened from.
    if (extra) wiz.returnTo = wiz.summary && !wiz.sending ? 'summary' : (wiz.cat && !isExtra(wiz.cat) ? wiz.cat : null);
    else if (wiz.cat && wiz.cat !== catId && !wiz.summary) wiz.history.push(wiz.cat);
    wiz.summary = false;
    wiz.sending = false;
    wiz.cat = catId;
    var d = $('fixDialog');
    if (!d.open) { if (typeof d.showModal === 'function') d.showModal(); else d.setAttribute('open', ''); }
    showWizardStep();
  }

  function closeWizard() { if ($('fixDialog').open) $('fixDialog').close(); }

  // ---- the report date, changed from inside the window (decision 57) ----
  /** Anything typed or picked on "Please check" that is not saved yet. */
  function unsavedOnCheck() {
    var body = $('fixBody');
    if (body.querySelector('[data-editing]')) return true;
    return Array.prototype.some.call(body.querySelectorAll('.pc-part input, .pc-part select'), function (el) {
      if (el.type === 'checkbox' || el.type === 'radio') return el.checked !== el.defaultChecked;
      if (el.tagName !== 'SELECT') return el.value !== el.defaultValue;
      var def = Array.prototype.filter.call(el.options, function (o) { return o.defaultSelected; })[0] || el.options[0];
      return !!def && el.value !== def.value;
    });
  }
  /** Recounts everything for the new date and updates the screen on show, without losing typed answers. */
  function changeDateInWindow(iso) {
    if (iso === state.reportDate) return;
    var focused = document.activeElement;
    var current = wiz.sending ? sendItems()[wiz.sendIdx] : null;
    var choosing = wiz.cat === 'check' && wiz.phase !== 'fill';
    if (choosing) readChoices();
    var keepCheck = wiz.cat === 'check' && !choosing && unsavedOnCheck();
    state.reportDate = iso;
    render();
    // Candidates listed only because of the earlier date leave the list again; answered ones stay.
    if (!keepCheck) wiz.keys['check:attention'] = (wiz.keys['check:attention'] || []).filter(function (k) {
      var a = findApp(k), h = wiz.handled['attention|' + k];
      return (h && h !== 'skipped') || !a || a.edited || a.lines.some(function (l) { return state.cellEdits[l] || state.rowEdits[l]; });
    });
    if (!keepCheck && wiz.cat !== 'check') {
      Object.keys(wiz.checkShown).forEach(function (k) {
        // Something that is wrong again after another date change counts as new.
        var a = findApp(k), now = a ? attentionFixes(a).map(function (f) { return attSig(a, f); }) : null;
        if (now) wiz.checkShown[k] = wiz.checkShown[k].filter(function (s) { return s.indexOf('attention') !== 0 || now.indexOf(s) !== -1; });
      });
    }
    wiz.previews = {};       // the emails name the date and the days
    wiz.dateNote = wiz.dateSet = true;
    if (wiz.sending) {
      // Stay on the same manager, even if the order changed.
      var items = sendItems(), at = -1;
      if (current) items.forEach(function (m, i) { if (Core.keyOf(m.name) === Core.keyOf(current.name)) at = i; });
      wiz.sendIdx = !current ? items.length : at === -1 ? 0 : at;
      showSendStep();
    } else if (wiz.summary) showWizardSummary();
    else if (choosing) { if (screenHas('check')) showWizardStep(); else { wiz.cat = null; openWizard(); } }
    else if (wiz.cat === 'check' && !keepCheck) {
      var find = $('fixFilter').value, only = $('fixOnlyPossible').checked;
      showWizardStep();
      $('fixFilter').value = find; $('fixOnlyPossible').checked = only;
      $('fixFilter').dispatchEvent(new Event('input'));
    } else {
      // Boxes may hold answers not saved yet: leave the screen as it is, except for the latest date allowed.
      Array.prototype.forEach.call($('fixBody').querySelectorAll('input[type="date"]'), function (i) { i.max = iso; });
      managersInFile().forEach(function (m) {
        var box = $('fixBody').querySelector('.em-in[data-mgr="' + cssEsc(m.name) + '"]');
        if (box) box.closest('tr').querySelector('.em-week').textContent = weekText(m);
      });
      if ($('fixDateLimit')) $('fixDateLimit').textContent = Core.formatDate(Core.toReportDate(iso));
      renderWizardChrome(wiz.cat);
    }
    var nSent = state.result.managers.filter(sentFor).length;
    toast('Days are now counted up to ' + Core.formatDate(Core.toReportDate(iso)) +
      (nSent ? '. ' + plural(nSent, 'email') + ' already marked as sent used the earlier date' : ''));
    // Redrawing a screen moves the cursor to its first box: put it back, so the date can be typed.
    setTimeout(function () { if (focused === $('fixDate')) focused.focus(); }, 0);
  }
  /** Before sending (the summary and the Send screens): who is in no email because they have no
      hiring manager (decision 65). */
  function renderNoManagerNote(currentCat) {
    var none = currentCat === null || currentCat === 'send' ? state.result.applications.filter(catById('manager').need) : [];
    var stuck = none.filter(function (a) { return a.outcome === 'stuck'; }).length, rest = none.length - stuck;
    $('fixNoMgr').classList.toggle('hidden', !none.length);
    if (!none.length) return;
    $('fixNoMgrText').innerHTML = stuck
      ? '<b>' + plural(stuck, 'stuck candidate has', 'stuck candidates have') + ' no hiring manager</b>, so nobody will be told about them.' +
        (rest ? ' ' + plural(rest, 'other candidate') + (rest === 1 ? ' has' : ' have') + ' none either.' : '')
      : '<b>' + plural(rest, 'candidate has', 'candidates have') + ' no hiring manager</b>, so they are not in any email.';
  }
  $('fixNoMgrGo').addEventListener('click', function () { openWizardAt('managers'); });

  /** "This date brings up 2 more candidates to check", on every screen but Please check itself. */
  function renderDateNote(currentCat) {
    var n = wiz.dateNote && !(currentCat === 'check' && wiz.phase !== 'fill') ? newOnCheck() : 0;
    // Dates after the report date that are left to the hiring managers: said here, because an early
    // report date makes many of them.
    var nFuture = n || !wiz.dateSet ? 0 : state.result.applications.filter(function (a) { return a.outcome === 'stuck' && a.dateIssue && a.dateIssue.kind === 'future'; }).length;
    $('fixDateNote').classList.toggle('hidden', !n && !nFuture);
    if (nFuture) {
      $('fixDateNote').querySelector('span').textContent = plural(nFuture, 'candidate has', 'candidates have') + ' a status date after this report date, so ' + (nFuture === 1 ? 'it counts' : 'they count') + ' as stuck. If that is many, check the report date.';
      $('fixDateCheck').classList.add('hidden');
    }
    if (!n) return;
    $('fixDateNote').querySelector('span').textContent = 'With this report date there ' + (n === 1 ? 'is 1 more candidate' : 'are ' + n + ' more candidates') + ' to check' +
      (currentCat === 'check' ? '. Save to see ' + (n === 1 ? 'it' : 'them') + '.' : '.');
    $('fixDateCheck').textContent = n === 1 ? 'Show it' : 'Show them';
    $('fixDateCheck').classList.toggle('hidden', currentCat === 'check');
  }
  $('fixDate').addEventListener('change', function (e) {
    // While a year is being typed the box goes through 0002, 0020, 0202: wait for a real one.
    if (e.target.value && e.target.value >= '2000') changeDateInWindow(e.target.value);
  });
  $('fixDate').addEventListener('blur', function (e) { e.target.value = state.reportDate; });
  $('fixToday').addEventListener('click', function () { changeDateInWindow(todayIso()); });
  $('fixDateCheck').addEventListener('click', function () { openWizardAt('check'); });

  function renderWizardChrome(currentCat) {
    setTimeout(tourOnScreen, 0);   // the tour's tip for this screen, once it is drawn
    renderDateNote(currentCat);
    renderNoManagerNote(currentCat);
    $('fixLater').classList.remove('hidden');
    // Each screen starts at its top (the window may have been scrolled down on the last one).
    var screenKey = currentCat === 'send' ? 'send' + wiz.sendIdx : currentCat === 'check' ? 'check' + wiz.phase : String(currentCat);
    if (wiz.screenKey !== screenKey) { wiz.screenKey = screenKey; $('fixDialog').scrollTop = 0; }
    var left = fixRemaining(state.result, true);
    var atEnd = currentCat === null || currentCat === 'send';
    $('fixSub').textContent = currentCat === 'send' ? 'Send each manager their list. Nothing is sent until you press Send in your email app.' : 'Fill in what the export is missing. Nothing in the export file is changed.';
    var stillMissing = atEnd ? fixRemaining(state.result, false) : {};
    // Candidates (or managers' addresses) still missing on each screen.
    function missingOn(scr, counts) {
      var n = 0;
      if (scr.id === 'check') return counts.check || 0;
      scr.cats.forEach(function (c) { n += c === 'emails' ? missingEmailCount() : counts[c] || 0; });
      return n;
    }
    // An extra screen (Clashing details...) shows as part of the step it was opened from.
    var curScreen = !currentCat || currentCat === 'send' ? null : isExtra(currentCat) ? screenOf(wiz.returnTo) : screenOf(currentCat);
    $('fixSteps').innerHTML = SCREENS.map(function (scr, i) {
      var n = missingOn(scr, left);
      var cls = scr === curScreen ? 'current' : (n === 0 ? 'clear' : '');
      var here = scr.id !== currentCat ? 0 : scr.id === 'check' && wiz.phase !== 'fill' ? choiceApps().length + state.result.review.length : rowsFor(scr.id).length;
      var count = scr.id === currentCat ? '(' + here + ')' : (n === 0 ? '✓' : '(' + n + ')');
      // On the summary, a skipped step is not "done": say how many are still missing.
      var still = atEnd ? missingOn(scr, stillMissing) : 0;
      if (still) { count = '(' + still + ' missing)'; cls = ''; }
      return '<span class="fix-step ' + cls + '">' + (i + 1) + '. ' + esc(scr.chip) + ' ' + count + '</span>';
    }).join('');
    var nMgr = state.result.managers.length, nSent = state.result.managers.filter(settledFor).length;
    $('fixSteps').innerHTML += '<span class="fix-step ' + (currentCat === 'send' ? 'current' : (nMgr && nSent === nMgr ? 'clear' : '')) + '">' +
      (SCREENS.length + 1) + '. Send emails' + (nSent || currentCat === 'send' ? ' (' + nSent + ' of ' + nMgr + ' sent)' : '') + '</span>';
    var total = SCREENS.length + 1;
    var done = currentCat === 'send' ? total : currentCat === null ? SCREENS.length : Math.max(0, SCREENS.indexOf(curScreen));
    $('fixBar').style.width = Math.round(100 * done / total) + '%';
    $('fixBar').style.background = currentCat === 'send' ? 'var(--good)' : '';
  }

  function dateText(app) {
    var orig = app.original || {};
    if (app.corrected.indexOf('status date') !== -1) return Core.formatDate(app.date);
    if (app.date) return Core.formatDate(app.date);
    return orig.dateRaw ? '"' + orig.dateRaw + '" (unreadable)' : '—';
  }

  // ---- one screen: a table with an input per candidate ----
  function showWizardStep() {
    var catId = wiz.cat;
    if (catId === 'check') { showCheckStep(); return; }
    if (catId === 'managers') { showManagersStep(); return; }
    // The extra screens, opened from a link: Clashing details, Missing scores, Multiple applications.
    var cat = catById(catId);
    var rows = rowsFor(catId);
    wiz.keys[catId] = rows.map(function (a) { return a.key; });
    renderWizardChrome(catId);
    $('fixTitle').textContent = cat.title;
    $('fixError').textContent = '';

    var html;
    if (catId === 'conflict') {
      html = '<p class="fix-cat">' + plural(rows.length, 'candidate') + ' listed more than once for the same job, with details that disagree. ' +
        'The tool uses the <b>furthest step</b> (marked "tool\'s guess") and the manager\'s email asks them to check. ' +
        'If you know which row is right, pick it, or choose <b>Hold back</b> to keep the candidate out of the emails until you have checked.</p>' +
        '<div class="fix-table-wrap"><table class="fix-table"><tr><th>Candidate</th><th>Job</th><th>Which is correct?</th></tr>' +
        rows.map(function (a, idx) {
          return '<tr data-pick="1"><td><b>' + esc(a.name || '(no name)') + '</b><div class="muted small">' + esc(a.email || '(no email)') + '</div></td>' +
            '<td>' + esc(a.job || '—') + '</td><td>' + conflictPickHtml(a, 'pick-' + idx) + '</td></tr>';
        }).join('') + '</table></div>' +
        '<p class="fix-hint">What you pick is used for this report only, and the hiring manager\'s email notes that more than one record was found.</p>';
    } else if (catId === 'multi') {
      html = multiStepHtml(rows);
    } else {
      html = '<p class="fix-cat">' + plural(rows.length, 'candidate') + ' with "Assessment Completed" but no score in the export. ' +
        'The tool judges them as usual, and the manager\'s email says "No score on file". If you find a score in Discovered, type it. ' +
        'Choose <b>Retake needed</b> to put the candidate on the manager\'s list straight away with the next step "Arrange a retake".</p>' +
        '<div class="fix-table-wrap"><table class="fix-table"><tr><th>Candidate</th><th>Job</th><th>Status</th><th>Score (0–100), or why there is none</th></tr>' +
        rows.map(function (a) {
          var o = state.overrides[a.key] || {};
          var fl = o.scoreFlag || '';
          var cell = '<div class="score-cell"><input type="number" class="fix-in" data-key="' + esc(a.key) + '" min="0" max="100" step="1" inputmode="numeric" placeholder="score" value="' + esc(o.score || '') + '"' + (fl ? ' disabled' : '') + '>' +
            '<select class="score-flag" data-key="' + esc(a.key) + '"><option value="">or…</option>' +
            '<option value="notfound"' + (fl === 'notfound' ? ' selected' : '') + '>Score not found</option>' +
            '<option value="retake"' + (fl === 'retake' ? ' selected' : '') + '>Retake needed</option></select></div>' +
            '<input type="text" class="score-note' + (fl ? '' : ' hidden') + '" data-key="' + esc(a.key) + '" maxlength="80" placeholder="Reason (optional), e.g. test crashed" value="' + esc(o.scoreNote || '') + '">';
          return '<tr data-key="' + esc(a.key) + '"><td><b>' + esc(a.name || '(no name)') + '</b><div class="muted small">' + esc(a.email || '(no email)') + ' · line ' + esc(a.lines.join(', ')) + '</div></td>' +
            '<td>' + esc(a.job || '—') + '</td><td>' + esc(a.statusLabel || a.statusRaw || '—') + '</td>' +
            '<td>' + cell + '<div class="row-err"></div></td></tr>';
        }).join('') + '</table></div>';
    }
    // Tools for long lists: find a candidate, and fill every blank (visible) row at once.
    html = html.replace('</p>', '</p>' + fixToolsHtml(catId, rows.length));
    $('fixBody').innerHTML = html;
    wireFixTools(catId);
    wizardButtons(wiz.returnTo === 'summary' ? 'Save and go back →' : 'Save and continue →');
    if (catId === 'multi') wireMultiStep();
    if (catId === 'score') {
      Array.prototype.forEach.call($('fixBody').querySelectorAll('select.score-flag'), function (sel) {
        sel.addEventListener('change', function () {
          var tr = sel.closest('tr');
          var num = tr.querySelector('input.fix-in');
          var note = tr.querySelector('input.score-note');
          num.disabled = !!sel.value;
          if (sel.value) { num.value = ''; num.classList.remove('invalid'); tr.querySelector('.row-err').textContent = ''; }
          note.classList.toggle('hidden', !sel.value);
          if (sel.value) note.focus();
        });
      });
    }
    var first = $('fixBody').querySelector('.fix-in');
    if (first) setTimeout(function () { first.focus(); }, 0);
  }

  /** The footer buttons of a screen with boxes to fill in. */
  function wizardButtons(saveText) {
    $('fixBack').classList.remove('hidden');
    $('fixBack').disabled = !(wiz.history.length || (isExtra(wiz.cat) && wiz.returnTo));
    $('fixSkip').classList.add('hidden');
    $('fixSave').classList.remove('hidden');
    $('fixSave').textContent = saveText;
    $('fixCreate').classList.add('hidden');
  }
  function skipAllHtml() {
    return '<div style="margin-top:10px"><button type="button" class="link" id="fixSkipAll">Skip everything left and go to the emails</button></div>';
  }

  /** Radio buttons for the rows of one candidate that disagree. */
  function conflictPickHtml(a, name) {
    var chosen = state.rowChoices[a.key];
    var rowsList = a.conflictRows || [];
    var managersDiffer = rowsList.some(function (r) { return Core.keyOf(r.manager) !== Core.keyOf(rowsList[0].manager); });
    var guessLine = a.autoConflict ? a.autoConflict.line : null;
    return '<div class="fix-pick" data-key="' + esc(a.key) + '">' +
      rowsList.map(function (r) {
        return '<label class="pick-opt"><input type="radio" name="' + name + '" value="' + r.line + '"' + (chosen !== 'hold' && Number(chosen) === r.line ? ' checked' : '') + '> ' +
          '<b>' + esc(r.statusRaw || '(no status)') + '</b> · ' + esc(r.dateText) +
          (managersDiffer ? ' · ' + esc(r.manager || 'no manager') : '') +
          ' <span class="muted small">line ' + esc(r.lines.join(', ')) + '</span>' +
          (r.line === guessLine ? ' <span class="tag">tool\'s guess</span>' : '') + '</label>';
      }).join('') +
      (managersDiffer ? '' : '<label class="pick-opt muted"><input type="radio" name="' + name + '" value=""' + (!chosen ? ' checked' : '') + '> Let the tool decide (the furthest step)</label>') +
      '<label class="pick-opt muted"><input type="radio" name="' + name + '" value="hold"' + (chosen === 'hold' ? ' checked' : '') + '> Hold back until I check</label>' +
      '</div>';
  }

  /** The fix for a candidate in "Needs your attention": edit a damaged row, fix a status or a date, or a next step. */
  function attentionCellHtml(a, info) {
    var o = state.overrides[a.key] || {};
    var fix = info.fix;
    var issue = fix === 'date' ? info.issue : null;
    if (fix === 'row') {
      var edited = state.rowEdits[info.line];
      var vals = edited || info.rowGuess || {};
      return '<button type="button" class="att-edit-btn">' + (edited ? 'Cancel edit' : 'Edit this row') + '</button>' +
        '<div class="att-edit' + (edited ? '' : ' hidden') + '" data-line="' + esc(info.line) + '">' + ROW_FIELDS.map(function (f) {
          return '<label><span>' + esc(f[1]) + '</span><input type="text" class="att-f" data-f="' + f[0] + '" value="' + esc(vals[f[0]] || '') + '"></label>';
        }).join('') + '</div><div class="row-err"></div>' + (edited ? '<div class="muted small">Your corrected values. "Cancel edit" and save to go back to the file\'s values.</div>' : '');
    }
    if (fix === 'status') {
      var rulesNow = currentRules();
      var raw = info.statusRaw, rawKey = Core.keyOf(raw);
      var extra = settings.extraStatuses.filter(function (x) { return Core.keyOf(x.label) === rawKey; })[0];
      var chosen = extra ? '__new' : (settings.statusAliases[rawKey] || '');
      var near = closestStatus(raw);
      var optList = function (obj) { return Object.keys(obj).filter(function (k) { return k !== rawKey; }).map(function (k) { return '<option value="' + esc(k) + '"' + (k === chosen ? ' selected' : '') + '>' + esc(obj[k].label) + '</option>'; }).join(''); };
      return (near && near !== rawKey ? '<div class="att-picks"><button type="button" class="att-pick-status" data-v="' + esc(near) + '">Did you mean ' + esc(statusLabelOf(near)) + '?</button></div>' : '') +
        '<select class="att-status" data-raw="' + esc(raw) + '"><option value="">— leave for now —</option>' +
        '<optgroup label="Change it to">' + optList(rulesNow.statuses) + optList(rulesNow.closedStatuses) + '</optgroup>' +
        '<option value="__new"' + (chosen === '__new' ? ' selected' : '') + '>Keep "' + esc(raw) + '" as a new status…</option></select>' +
        '<div class="att-new' + (chosen === '__new' ? '' : ' hidden') + '">Stuck after more than <input type="number" class="att-days" min="0" max="365" value="' + esc(extra ? extra.thresholdDays : 7) + '"> days' +
        '<input type="text" class="att-action" maxlength="80" placeholder="Next step, e.g. Chase the background check" value="' + esc(extra ? extra.action || '' : '') + '"></div>' +
        '<div class="row-err"></div>';
    }
    if (fix === 'details') return detailsCellHtml(a, info);
    if (issue) {
      var readings = info.readings || [];
      return (issue === 'pick' ? '<div class="att-picks">' + readings.map(function (iso) {
          return '<button type="button" class="att-pick" data-v="' + esc(iso) + '">' + esc(readingText(iso)) + '</button>';
        }).join(readings.length > 1 ? ' <span class="muted small">or</span> ' : '') + '</div>' : '') +
        '<label class="pc-label pc-inline">Date <input type="date" class="fix-in" data-key="' + esc(a.key) + '" max="' + esc(state.reportDate) + '" value="' + esc(o.date || '') + '"' + (o.dateOk ? ' disabled' : '') + '></label>' +
        (issue === 'old' ? ' <label class="att-ok small"><input type="checkbox" class="fix-ok"' + (o.dateOk ? ' checked' : '') + '> Date is correct</label>' : '') +
        '<div class="row-err"></div>';
    }
    return '<span class="att-next">' + esc(info.next) + '</span>';
  }

  /**
   * One thing to check for one candidate on "Please check": what is wrong, and the boxes to fix it.
   * field: for part 'details', 'email' or 'name'; fix: for part 'attention', one of attShown (each has its own group).
   * Returns { html, fixed (answered already), canFix (has a box), sig (what was offered), group (of CHECK_GROUPS),
   *           must (in no manager's list until the office answers this) }.
   */
  function checkPartHtml(part, a, idx, field, fix) {
    var group = field || part, must = false;
    var o = state.overrides[a.key] || {};
    var why = [], cell = '', fixed = false, canFix = true, sig = part, attrs = '';
    if (part === 'details') {
      var di = detInfo(a);
      fixed = di.fixed;
      why = di.info.reasons.filter(function (r) { return /^No candidate name/.test(r) === (field === 'name'); });
      must = !fixed && field === 'email' && !!a.pairHold;
      if (must) why = [(a.email ? 'Email address "' + a.email + '" does not look like an email address' : 'No email address') + '. Same name and job as line ' + a.pairWith.join(', ') + ', so maybe the same person'];
      cell = detailsCellHtml(a, di.info, field);
    } else if (part === 'conflict') {
      fixed = !a.conflict; must = !fixed;
      why = a.reviewReasons.filter(function (r) { return /backwards|Conflicting rows|different hiring managers/.test(r); });
      if (!why.length) why = ['Rows for this job disagree'];
      cell = conflictPickHtml(a, 'pick-' + idx);
    } else if (part === 'status') {
      fixed = !!o.status; why = ['No status in the export'];
      var rules = currentRules();
      var opts = Object.keys(rules.statuses).map(function (k) { return [k, rules.statuses[k].label]; })
        .concat(Object.keys(rules.closedStatuses).map(function (k) { return [k, rules.closedStatuses[k].label]; }));
      cell = '<label class="pc-label">Status <select class="fix-in" data-key="' + esc(a.key) + '"><option value="">— skip —</option>' +
        opts.map(function (p) { return '<option value="' + esc(p[0]) + '"' + (Core.keyOf(o.status) === p[0] ? ' selected' : '') + '>' + esc(p[1]) + '</option>'; }).join('') + '</select></label>' +
        '<div class="row-err"></div>';
    } else if (part === 'date') {
      fixed = !!o.date;
      var orig = (a.original || {}).dateRaw;
      why = [orig ? 'Status date "' + orig + '" could not be read' : 'No status date in the export'];
      cell = '<label class="pc-label">Date <input type="date" class="fix-in" data-key="' + esc(a.key) + '" max="' + esc(state.reportDate) + '" value="' + esc(o.date || '') + '"></label>' +
        '<div class="row-err"></div>';
    } else {
      var ai = attInfo(a, fix), info = ai.info;
      fixed = ai.fixed; canFix = !!info.fix;
      group = info.fix === 'status' ? 'unknown' : info.fix === 'details' ? 'score' : info.fix === 'date' ? (info.issue === 'old' ? 'old' : 'date') : info.fix === 'row' || a.malformed ? 'row' : 'other';
      must = !fixed && ['unknown', 'row', 'other'].indexOf(group) !== -1;
      // Only what this group is about: the candidate's other problems are in their own groups.
      var about = { unknown: /^Unknown status/, score: /^Score /, date: /date/i, old: /date/i }[group];
      why = about ? info.reasons.filter(function (r) { return about.test(r); }) : info.reasons;
      if (!why.length) why = info.reasons;
      sig = 'attention:' + (info.fix || '') + ':' + (info.issue || '');
      if (info.fix === 'row' && state.rowEdits[info.line]) attrs = ' data-editing="1"';
      cell = attentionCellHtml(a, info);
    }
    var html = '<div class="pc-part' + (fixed ? ' pc-fixed' : '') + '" data-part="' + part + '" data-key="' + esc(a.key) + '"' + attrs + '>' +
      '<div class="pc-why">' + (fixed ? '<span class="tag good">fixed ✓</span> <span class="muted small">Was: </span>' : '') + why.map(esc).join('<br>') + '</div>' +
      cell + '</div>';
    return { html: html, fixed: fixed, canFix: canFix, sig: sig, group: group, must: must };
  }

  // ---- "Please check" in groups: one per thing that is missing, each with a title (decision 80) ----
  // Groups with someone only the office can fix come first; the rest keep this order.
  var BLANK = ' Leave a box blank to leave it to the hiring manager.';
  var CHECK_GROUPS = [
    { id: 'conflict', title: 'Rows that disagree', help: 'These rows are for the same person and job, but they say different things. Pick the right one.' },
    { id: 'row', title: 'Damaged rows', help: 'The tool could not read these rows reliably. Click "Edit this row", check the values against Discovered, and save.' },
    { id: 'unknown', title: 'Status the tool does not know', help: 'Pick the status it should be, or keep it as a new status with its own day limit. Your answer is remembered for next time.' },
    { id: 'other', title: 'Waiting for another answer', help: 'Each row says what it is waiting for.' },
    { id: 'date', title: 'No clear status date', help: 'Look up in Discovered when each one moved into their current status, and type the date.' + BLANK },
    { id: 'status', title: 'No status', help: 'Look up the current status in Discovered and choose it.' + BLANK },
    { id: 'email', title: 'Missing or broken email address', help: 'Look up the address in Discovered and type it. "Keep as is" uses the candidate without a correct address.' + BLANK,
      must: 'Rows marked "Needs you" have the same name and job, so they may be one person. Give each an answer: the same address joins them into one; different addresses, or "Keep as is" on each, keep them apart.' },
    { id: 'name', title: 'No name', help: 'Look up the name in Discovered and type it, or remove the row if it is a test record.' + BLANK },
    { id: 'score', title: 'Score not between 0 and 100', help: 'Type the right score, or tick "Keep as is" to use it unchanged.' + BLANK },
    { id: 'old', title: 'Status date more than a year old', help: 'Probably a typing mistake in Discovered. Type the right date, or tick "Date is correct".' + BLANK }
  ];
  function groupTitle(id) { return CHECK_GROUPS.filter(function (g) { return g.id === id; })[0].title; }
  /** "Fill" for a whole group: the same status or date in every blank box, or every either-way date read one way. */
  function groupToolsHtml(id, items) {
    if (id === 'status' && items.length > 1) {
      var rules = currentRules();
      return '<span class="fix-bulk">Same status for every blank box: <select id="fixBulkStatus"><option value="">choose…</option>' +
        [rules.statuses, rules.closedStatuses].map(function (set) { return Object.keys(set).map(function (k) { return '<option value="' + esc(k) + '">' + esc(set[k].label) + '</option>'; }).join(''); }).join('') +
        '</select> <button type="button" class="fixBulkApply" data-group="status">Fill</button></span>';
    }
    if (id !== 'date') return '';
    var nPick = items.filter(function (it) { return /class="att-pick"/.test(it.p.html); }).length;
    return (items.length > 1 ? '<span class="fix-bulk">Same date for every blank box: <input type="date" id="fixBulkDate" max="' + esc(state.reportDate) + '"> <button type="button" class="fixBulkApply" data-group="date">Fill</button></span>' : '') +
      // The file has no majority (decision 47), so there is no "usual" reading: offer both (QA).
      (nPick ? '<span class="fix-pickall">The ' + plural(nPick, 'date') + ' that can be read two ways: <button type="button" class="fixPickAll" data-i="0" title="e.g. 05/11/2026 = 11 May 2026">month-first (US)</button> ' +
        '<button type="button" class="fixPickAll" data-i="1" title="e.g. 05/11/2026 = 5 Nov 2026">day-first (UK)</button></span>' : '');
  }
  function groupHtml(g, items) {
    var nMust = items.filter(function (it) { return it.p.must; }).length, nFixed = items.filter(function (it) { return it.p.fixed; }).length;
    items = items.filter(function (it) { return it.p.must; }).concat(items.filter(function (it) { return !it.p.must; }));   // "Needs you" first
    var tools = groupToolsHtml(g.id, items), folded = !!(wiz.folded || {})[g.id];
    return '<tbody class="pc-group' + (nMust ? ' must' : '') + (folded ? ' folded' : '') + '" data-group="' + g.id + '">' +
      '<tr class="pc-title"><td colspan="4"><button type="button" class="pc-fold" aria-expanded="' + !folded + '"><span class="pc-arrow" aria-hidden="true">▾</span> ' + esc(g.title) + ' <span class="pc-n">(' + items.length + ')</span></button>' +
        (nMust ? ' <span class="tag bad">' + (nMust === items.length ? (nMust === 1 ? 'Needs you' : 'All need you') : nMust + (nMust === 1 ? ' needs you' : ' need you')) + '</span>' : '') +
        (nFixed ? ' <span class="tag good">' + nFixed + ' fixed ✓</span>' : '') + '</td></tr>' +
      '<tr class="pc-help"><td colspan="4">' + esc(g.help) + (nMust && g.must ? '<div class="pc-must">' + esc(g.must) + '</div>' : '') + (tools ? '<div class="pc-tools">' + tools + '</div>' : '') + '</td></tr>' +
      items.map(function (it) {
        var a = it.a, p = it.p, also = it.groups.filter(function (x) { return x !== g.id; }).map(groupTitle);
        return '<tr data-key="' + esc(a.key) + '"' + (!p.fixed && p.canFix ? ' data-possible' : '') + (p.fixed ? ' class="att-fixed"' : '') + '>' +
          '<td><b>' + esc(a.name || '(no name)') + '</b>' + (p.must && nMust < items.length ? ' <span class="tag bad">Needs you</span>' : '') +
          '<div class="muted small">' + esc(a.email || '(no email)') + ' · line ' + esc((a.lines || []).join(', ')) + '</div>' +
          (also.length ? '<div class="pc-also">Also under: ' + esc(also.join(', ')) + '</div>' : '') + '</td>' +
          '<td>' + esc(a.job || '—') + '</td><td>' + esc(a.statusLabel || a.statusRaw || '—') + '</td>' +
          '<td class="pc-cell">' + p.html + '</td></tr>';
      }).join('') + '</tbody>';
  }
  /** Click a group's title to fold it away; the answers in it are kept, and saved with the rest. */
  function foldGroup(tb, fold) {
    tb.classList.toggle('folded', fold);
    tb.querySelector('.pc-fold').setAttribute('aria-expanded', String(!fold));
    wiz.folded = wiz.folded || {};
    if (fold) wiz.folded[tb.getAttribute('data-group')] = true; else delete wiz.folded[tb.getAttribute('data-group')];
  }
  function wireGroups() {
    Array.prototype.forEach.call($('fixBody').querySelectorAll('.pc-fold'), function (b) {
      b.addEventListener('click', function () { var tb = b.closest('tbody'); foldGroup(tb, !tb.classList.contains('folded')); });
    });
  }

  /** "Please check", first: one line per kind of missing detail, and who fills it in. */
  function showChoices() {
    wiz.phase = 'choose';
    renderWizardChrome('check');
    $('fixTitle').textContent = 'Please check';
    $('fixError').textContent = '';
    var apps = choiceApps(), nOffice = state.result.review.length;
    function who(list) {
      var names = list.map(function (a) { return a.name || a.email || '(no name)'; });
      return names.slice(0, 4).join(', ') + (names.length > 4 ? ' and ' + (names.length - 4) + ' more' : '');
    }
    $('fixBody').innerHTML = '<p class="fix-cat"><b>Some details are missing in your file. Who fills them in?</b> ' +
      'If you leave it to the hiring manager, the email asks them for the missing details. A candidate with no usable date or status counts as stuck; one still within the time limit stays on track. Not sure? Just click Continue.</p>' +
      '<div id="choiceList">' + KINDS.map(function (k) {
        var list = apps.filter(function (a) { return kindsOf(a).indexOf(k.id) !== -1; });
        if (!list.length) return '';
        function opt(v, text) {
          return '<label><input type="radio" name="ch-' + k.id + '" value="' + v + '"' + ((v === 'fill') === officeFillsKind(k.id) ? ' checked' : '') + '> ' + text + '</label>';
        }
        return '<div class="choice" data-kind="' + k.id + '" role="group" aria-label="' + esc(k.many) + '"><div class="ch-what"><b>' + list.length + '</b> ' + esc(list.length === 1 ? k.one : k.many) +
          '<span class="ch-who">' + esc(who(list)) + '</span></div><div class="ch-opts">' +
          opt('ask', 'Leave it to the hiring manager') + opt('fill', list.length === 1 ? 'I\'ll fill it in now' : 'I\'ll fill them in now') + '</div></div>';
      }).join('') + '</div>' +
      (nOffice ? '<div class="choice only-you"><div class="ch-what"><b>' + nOffice + '</b> ' + (nOffice === 1 ? 'needs' : 'need') + ' you: the tool can\'t read the row, or doesn\'t know the status. ' +
        (nOffice === 1 ? 'It is' : 'They are') + ' on the next screen.<span class="ch-who">' + esc(who(state.result.review)) + '</span></div></div>' : '');
    wizardButtons('Continue →');
    setTimeout(function () { $('fixSave').focus({ preventScroll: true }); }, 0);
  }
  function readChoices() {
    Array.prototype.forEach.call($('fixBody').querySelectorAll('.choice[data-kind]'), function (el) {
      var on = el.querySelector('input:checked');
      if (on && on.value === 'fill') state.passOn[el.getAttribute('data-kind')] = 'fill'; else delete state.passOn[el.getAttribute('data-kind')];
    });
  }
  function saveChoices() {
    readChoices();
    wiz.phase = 'fill';
    if (checkRows().length) showCheckStep(); else afterSave('check');
  }

  /** "Please check", then: the candidates the office fills in or must fix, grouped by what is missing (decision 80). */
  function showCheckStep() {
    if ((wiz.phase !== 'fill' || !checkRows().length) && choiceApps().length) { showChoices(); return; }
    wiz.phase = 'fill';
    var parts = checkParts();
    SCREENS[0].cats.forEach(function (c) { wiz.keys['check:' + c] = parts[c].map(function (a) { return a.key; }); });
    var rows = checkRows();
    wiz.keys.check = rows.map(function (a) { return a.key; });
    wiz.dateNote = false;   // everything to check is on this screen
    renderWizardChrome('check');
    $('fixTitle').textContent = 'Please check';
    $('fixError').textContent = wiz.checkNote || '';
    wiz.checkNote = '';
    var inPart = {};
    SCREENS[0].cats.forEach(function (c) { parts[c].forEach(function (a) { (inPart[a.key] = inPart[a.key] || []).push(c); }); });
    wiz.checkShown = {};
    var nOpen = 0, nFixed = 0, nNext = 0, nAsk = rows.filter(function (a) { return a.outcome === 'stuck' && (a.asks || []).length; }).length;
    var nOut = rows.filter(function (a) { return a.outcome === 'review'; }).length;
    var inGroup = {};   // group id -> [{ a, p, groups: every group this candidate is in }]
    rows.forEach(function (a, idx) {
      var ps = [];
      inPart[a.key].forEach(function (c) {
        if (c === 'attention') { attShown(a).forEach(function (f) { ps.push(checkPartHtml(c, a, idx, null, f)); }); return; }
        if (c !== 'details') { ps.push(checkPartHtml(c, a, idx)); return; }
        // Email and name each have their own group; one left to the hiring manager is not asked here.
        var fields = detInfo(a).info.details, mine = fields.filter(function (d) { return a.outcome === 'review' || officeFillsKind(d); });
        (mine.length ? mine : fields).forEach(function (d) { ps.push(checkPartHtml(c, a, idx, d)); });
      });
      wiz.checkShown[a.key] = ps.map(function (p) { return p.sig; });
      if (ps.every(function (p) { return p.fixed; })) nFixed++; else if (ps.some(function (p) { return !p.fixed && p.canFix; })) nOpen++; else nNext++;
      var groups = ps.map(function (p) { return p.group; });
      ps.forEach(function (p) { (inGroup[p.group] = inGroup[p.group] || []).push({ a: a, p: p, groups: groups }); });
    });
    var body = CHECK_GROUPS.filter(function (g) { return inGroup[g.id]; }).map(function (g, i) {
      return { g: g, i: i, must: inGroup[g.id].some(function (it) { return it.p.must; }) };
    }).sort(function (x, y) { return y.must - x.must || x.i - y.i; }).map(function (x) { return groupHtml(x.g, inGroup[x.g.id]); }).join('');
    var html = '<p class="fix-cat">' + plural(rows.length, 'candidate') + ' to fill in, grouped by what is missing. ' +
      (nOpen ? 'Look them up in Discovered and type what you know. ' : '') +
      (nAsk ? '<b>Leave a box blank to leave it to the hiring manager.</b> ' : '') +
      (nOut ? '<b>' + nOut + '</b> ' + (nOut === 1 ? 'needs' : 'need') + ' you, and ' + (nOut === 1 ? 'is' : 'are') + ' <b>not</b> in the managers\' lists until ' + (nOut === 1 ? 'it is' : 'they are') + ' fixed. ' : '') +
      (nFixed ? nFixed + ' fixed (marked ✓): you can still change your answer. ' : '') +
      (nNext ? 'For ' + plural(nNext, 'other') + ', the next step says what to do.' : '') + '</p>' +
      fixToolsHtml('check', rows.length) +
      '<div class="fix-table-wrap att-wrap"><table class="fix-table att-table"><tr><th>Candidate</th><th>Job</th><th>Status</th><th>What to fill in</th></tr>' +
      body + '</table></div>' +
      '<p class="fix-hint">Dates cannot be after the report date (<span id="fixDateLimit">' + esc(Core.formatDate(Core.toReportDate(state.reportDate))) + '</span>). ' +
      'What you type is used for this report only; the export file is not changed. Candidates who are finished (rejected, hired...) are not listed.</p>' +
      skipAllHtml();
    $('fixBody').innerHTML = html;
    wireFixTools('check');
    wireGroups();
    wireDetailBoxes();
    wizardButtons(nextCat('check') ? 'Save and continue →' : 'Save and finish →');
    if (choiceApps().length) $('fixBack').disabled = false;   // back to who fills in what
    $('fixSkipAll').addEventListener('click', function () { if (keepTyped()) goToSend(); });
    // The first answer of the first group, so the screen opens at its top.
    var first = $('fixBody').querySelector('.pc-part input, .pc-part select, .pc-part button');
    if (first) setTimeout(function () { first.focus({ preventScroll: true }); }, 0);
  }
  /** "Keep as is" and "Remove this row" switch the boxes of a missing email or name off. */
  function wireDetailBoxes() {
    // A missing email and a missing name of one row are in two groups: "Keep as is" and "Remove" are about the row.
    var all = Array.prototype.slice.call($('fixBody').querySelectorAll('.att-details')), byRow = {};
    function rowId(d) { return d.getAttribute('data-line') + (d.querySelector('[data-f=score]') ? '|score' : ''); }
    all.forEach(function (d) { (byRow[rowId(d)] = byRow[rowId(d)] || []).push(d); });
    all.forEach(function (det) {
      var keep = det.querySelector('.att-keep'), rm = det.querySelector('.att-remove');
      var row = byRow[rowId(det)];
      function each(sel, fn) { row.forEach(function (d) { Array.prototype.forEach.call(d.querySelectorAll(sel), fn); }); }
      function sync() {
        var off = keep.checked || row.some(function (d) { var r = d.querySelector('.att-remove'); return r && r.checked; });
        each('.att-d', function (i) { i.disabled = off; });
      }
      keep.addEventListener('change', function () { each('.att-keep', function (k) { k.checked = keep.checked; }); if (keep.checked) each('.att-remove', function (r) { r.checked = false; }); sync(); });
      if (rm) rm.addEventListener('change', function () { if (rm.checked) each('.att-keep', function (k) { k.checked = false; }); sync(); });
      sync();
    });
  }
  /** Candidates on "Please check" with something new to fix since the screen was drawn (after saving). */
  function newOnCheck() {
    var parts = checkParts(), n = 0, counted = {};
    SCREENS[0].cats.forEach(function (c) {
      parts[c].forEach(function (a) {
        if (counted[a.key]) return;
        var sigs = c === 'attention' ? attentionFixes(a).map(function (f) { return attSig(a, f); }) : (c === 'details' ? idIssues(a).length > 0 : catById(c).need(a)) ? [c] : [];
        if (sigs.some(function (sig) { return (wiz.checkShown[a.key] || []).indexOf(sig) === -1; })) { counted[a.key] = true; n++; }
      });
    });
    return n;
  }

  /** "Hiring managers": who gets the candidates with no manager, and every manager's email address. */
  function showManagersStep() {
    var unassigned = rowsFor('manager');
    wiz.keys.manager = unassigned.map(function (a) { return a.key; });
    var mgrs = managersInFile();
    renderWizardChrome('managers');
    $('fixTitle').textContent = 'Hiring managers';
    $('fixError').textContent = '';
    var html = '';
    if (unassigned.length) {
      html += '<h4 class="sum-head">Who gets these candidates?</h4>' +
        '<p class="fix-cat">' + plural(unassigned.length, 'candidate') + ' with no hiring manager in the export, grouped by job. ' +
        'Choose a manager for each, or use <b>Set all to</b> for a whole job; leave it on "skip" to decide later. They are not in any email until they have a manager.</p>' +
        fixToolsHtml('managers', unassigned.length + mgrs.length) +
        '<div id="mgrPart">' + managerTableHtml(unassigned) + '</div>';
    }
    html += '<div id="emPart">' + (mgrs.length ? '<h4 class="sum-head">Email addresses</h4>' +
      emailsStepHtml(mgrs).replace('</p>', '</p>' + (unassigned.length ? '' : fixToolsHtml('managers', mgrs.length))) : '') + '</div>' + skipAllHtml();
    $('fixBody').innerHTML = html;
    wireFixTools('managers');
    if (unassigned.length) wireManagerTable();
    var om = $('fixOnlyMissing');
    if (om) om.addEventListener('change', function () { $('fixFilter').dispatchEvent(new Event('input')); });
    wizardButtons(nextCat('managers') ? 'Save and continue →' : 'Save and finish →');
    $('fixSkipAll').addEventListener('click', function () { goToSend(); });
    var first = $('fixBody').querySelector('.fix-in');
    if (first) setTimeout(function () { first.focus(); }, 0);
  }

  // ---- tools for long lists (nothing is hidden unless the user types a search) ----
  function fixToolsHtml(catId, n) {
    var bulk = '';
    if (catId === 'managers') {
      bulk = '<label class="fix-bulk"><input type="checkbox" id="fixOnlyMissing"> Only show what is missing</label>';
    }
    if (catId === 'check') {
      // "Fill" is in the title of the group it fills (groupToolsHtml).
      bulk = '<label class="fix-bulk"><input type="checkbox" id="fixOnlyPossible"> Only show rows I can fix</label>';
    }
    if (catId === 'multi') {
      var nSuggest = state.result.multiRow.reduce(function (n, p) { return n + p.rows.filter(function (x) { return x.suggestDelete && !x.removed; }).length; }, 0);
      bulk = '<label class="fix-bulk"><input type="checkbox" id="fixOnlyPossible"> Only show possible errors</label>' +
        (nSuggest ? '<button type="button" id="fixDeleteSuggested">Delete all suggested (' + nSuggest + ')</button>' : '');
    }
    var noun = catId === 'managers' ? 'row' : 'candidate';
    var many = catId === 'multi' ? 'people' : null;
    if (catId === 'multi') noun = 'person';
    return '<div class="fix-tools"><input type="search" id="fixFilter" placeholder="' + (catId === 'managers' ? 'Find a candidate, job or manager…' : 'Find a candidate (name, email or job)…') + '" autocomplete="off">' +
      '<span class="muted small" id="fixShown">' + plural(n, noun, many) + '</span>' + bulk + '</div>';
  }

  function wireFixTools(catId) {
    var body = $('fixBody');
    var filter = $('fixFilter');
    /** Candidates, not rows: one who misses two things is in two groups. */
    function people(rows) { var seen = {}; rows.forEach(function (tr, i) { seen[tr.getAttribute('data-key') || i] = true; }); return Object.keys(seen).length; }
    function candidateRows() { return Array.prototype.slice.call(body.querySelectorAll('tr[data-key], tr[data-pick], tbody[data-pick]')); }
    filter.addEventListener('input', function () {
      var q = filter.value.trim().toLowerCase();
      var onlyPossible = ($('fixOnlyPossible') && $('fixOnlyPossible').checked) || ($('fixOnlyMissing') && $('fixOnlyMissing').checked);
      var shown = [];
      candidateRows().forEach(function (tr) {
        var hit = (!q || tr.textContent.toLowerCase().indexOf(q) !== -1) && (!onlyPossible || tr.hasAttribute('data-possible'));
        tr.classList.toggle('hidden', !hit);
        if (hit) shown.push(tr);
      });
      // "Please check": a group with nobody left to show goes too; a search opens folded groups.
      Array.prototype.forEach.call(body.querySelectorAll('.pc-group'), function (tb) {
        tb.classList.toggle('hidden', !tb.querySelector('tr[data-key]:not(.hidden)'));
        if (q && tb.classList.contains('folded')) foldGroup(tb, false);
      });
      // Job headings on the managers screen follow their candidates.
      Array.prototype.forEach.call(body.querySelectorAll('tr.grp'), function (g) {
        var job = g.getAttribute('data-job');
        var any = Array.prototype.some.call(body.querySelectorAll('tr[data-key][data-job="' + cssEsc(job) + '"]'), function (tr) { return !tr.classList.contains('hidden'); });
        g.classList.toggle('hidden', !any);
      });
      $('fixShown').textContent = q || onlyPossible ? people(shown) + ' of ' + people(candidateRows()) + ' shown (the rest are kept, just hidden)' : plural(people(candidateRows()), catId === 'managers' ? 'row' : catId === 'multi' ? 'person' : 'candidate', catId === 'multi' ? 'people' : null);
    });
    filter.addEventListener('keydown', function (e) { if (e.key === 'Enter') e.preventDefault(); });
    Array.prototype.forEach.call(body.querySelectorAll('.fixPickAll'), function (pickAll) {
      pickAll.addEventListener('click', function () {
        var idx = Number(pickAll.getAttribute('data-i')), filled = 0;
        candidateRows().forEach(function (tr) {
          if (tr.classList.contains('hidden')) return;
          var picks = tr.querySelectorAll('.att-pick');   // [month-first, day-first]
          var inp = picks.length ? picks[0].closest('.pc-part, td').querySelector('.fix-in') : null;
          if (picks.length === 2 && inp && !inp.value && !inp.disabled) { inp.value = picks[idx].getAttribute('data-v'); filled++; }
        });
        toast(filled ? 'Filled ' + plural(filled, 'date') + ' ' + (idx ? 'day-first' : 'month-first') + '. Check them, then save' : 'No blank dates to fill');
      });
    });
    Array.prototype.forEach.call(body.querySelectorAll('.att-pick'), function (b) {
      b.addEventListener('click', function () {
        var inp = b.closest('.pc-part, td').querySelector('.fix-in');
        if (inp && !inp.disabled) { inp.value = b.getAttribute('data-v'); inp.classList.remove('invalid'); }
      });
    });
    Array.prototype.forEach.call(body.querySelectorAll('.att-edit-btn'), function (b) {
      b.addEventListener('click', function () {
        var tr = b.closest('.pc-part, tr'), form = tr.querySelector('.att-edit');
        var open = form.classList.toggle('hidden') === false;
        if (open) tr.setAttribute('data-editing', '1'); else tr.removeAttribute('data-editing');
        b.textContent = open ? 'Cancel edit' : 'Edit this row';
        if (open) { var first = form.querySelector('input'); if (first) first.focus(); }
      });
    });
    Array.prototype.forEach.call(body.querySelectorAll('.att-status'), function (sel) {
      sel.addEventListener('change', function () {
        sel.closest('.pc-part, td').querySelector('.att-new').classList.toggle('hidden', sel.value !== '__new');
      });
    });
    Array.prototype.forEach.call(body.querySelectorAll('.att-pick-status'), function (b) {
      b.addEventListener('click', function () {
        var sel = b.closest('.pc-part, td').querySelector('.att-status');
        sel.value = b.getAttribute('data-v');
        sel.dispatchEvent(new Event('change'));
      });
    });
    Array.prototype.forEach.call(body.querySelectorAll('.fix-ok'), function (c) {
      c.addEventListener('change', function () {
        var inp = c.closest('.pc-part, td').querySelector('.fix-in');
        if (inp) { inp.disabled = c.checked; if (c.checked) inp.value = ''; }
      });
    });
    // "Please check": fill every blank box of one group, in the rows shown.
    Array.prototype.forEach.call(body.querySelectorAll('.fixBulkApply'), function (apply) {
      apply.addEventListener('click', function () {
        var part = apply.getAttribute('data-group');
        var v = $(part === 'date' ? 'fixBulkDate' : 'fixBulkStatus').value;
        if (!v) { toast(part === 'date' ? 'Pick a date first' : 'Choose a status first'); return; }
        var filled = 0;
        Array.prototype.forEach.call(apply.closest('tbody').querySelectorAll('tr[data-key]:not(.hidden) .fix-in'), function (inp) {
          if (!inp.value && !inp.disabled) { inp.value = v; filled++; }
        });
        toast(filled ? 'Filled ' + plural(filled, 'blank row') + '. Check them, then save' : 'No blank rows to fill');
      });
    });
  }

  // ---- hiring manager screen: grouped by job, "set all" per job ----
  function managerTableHtml(rows) {
    var groups = {}, order = [];
    rows.forEach(function (a) {
      var k = a.job ? Core.keyOf(a.job) : '';
      if (!groups[k]) { groups[k] = { job: a.job, apps: [] }; order.push(k); }
      groups[k].apps.push(a);
    });
    wiz.mgrGroups = groups;
    var html = '<div class="fix-table-wrap"><table class="fix-table">';
    order.forEach(function (k) {
      var g = groups[k];
      var saved = k && settings.jobDefaults[k] ? settings.jobDefaults[k].manager : '';
      function currentOf(a) { return settings.skips[a.key] ? '' : settings.assignments[a.key] || saved || ''; }
      var first = currentOf(g.apps[0]), common = g.apps.every(function (a) { return currentOf(a) === first; }) ? first : '';
      html += '<tr class="grp" data-job="' + esc(k) + '"><td colspan="3"><b>' + esc(g.job || '(no job title)') + '</b> <span class="muted small">' + plural(g.apps.length, 'candidate') + '</span>' +
        (saved ? '<div class="small" style="margin-top:4px">Your saved rule gives these to <b>' + esc(saved) + '</b>. Keep it, choose someone else, or pick "skip" for a candidate it should not apply to.</div>' : '') +
        (g.apps.length > 1 || g.job ? '<div class="grp-bar">' +
          (g.apps.length > 1 ? 'Set all to <select class="grp-sel">' + managerOptions(common).replace('Choose a manager…', '— choose —') + '</select>' : '') +
          (g.job ? '<label class="small"><input type="checkbox" class="grp-remember"' + (saved || !settings.jobDefaults[k] ? ' checked' : '') + '> remember for future ' + esc(g.job) + ' candidates</label>' : '') +
          '</div>' : '') + '</td></tr>';
      g.apps.forEach(function (a) {
        var current = currentOf(a);
        var from = settings.skips[a.key] ? (saved ? 'skipped by you: your saved rule is not used' : '') : settings.assignments[a.key] ? 'chosen by you earlier' : saved ? 'from your saved rule' : '';
        html += '<tr data-key="' + esc(a.key) + '" data-job="' + esc(k) + '"' + (current ? '' : ' data-possible="1"') + '><td><b>' + esc(a.name || '(no name)') + '</b><div class="muted small">' + esc(a.email || '(no email)') + ' · line ' + esc(a.lines.join(', ')) + '</div></td>' +
          '<td>' + esc(a.statusLabel || a.statusRaw || '—') + '</td>' +
          '<td><select class="fix-in" data-key="' + esc(a.key) + '">' + managerOptions(current).replace('Choose a manager…', '— skip —') + '</select>' +
          (from ? '<div class="muted small">' + esc(from) + '</div>' : '') + '<div class="row-err"></div></td></tr>';
      });
    });
    html += '</table></div>';
    html += '<div id="fixEmails" class="fix-emails"></div>';
    return html;
  }

  function refreshManagerSelects() {
    Array.prototype.forEach.call($('fixBody').querySelectorAll('select.fix-in, select.grp-sel'), function (s) {
      var v = s.value;
      s.innerHTML = managerOptions(v === '__new' ? '' : v).replace('Choose a manager…', s.classList.contains('grp-sel') ? '— choose —' : '— skip —');
    });
  }

  // Email boxes for the managers picked on this screen (typed values survive redraws).
  function renderFixEmails() {
    var box = $('fixEmails');
    if (!box) return;
    setTimeout(updateSide, 0);   // the guide may have this part to explain now
    var typed = {};
    Array.prototype.forEach.call(box.querySelectorAll('input[data-mgr]'), function (i) { typed[i.getAttribute('data-mgr')] = i.value; });
    var names = [], listed = {};
    Array.prototype.forEach.call($('fixBody').querySelectorAll('.em-in'), function (i) { listed[Core.keyOf(i.getAttribute('data-mgr'))] = true; });
    Array.prototype.forEach.call($('fixBody').querySelectorAll('select.fix-in'), function (s) {
      if (s.value && s.value !== '__new' && names.indexOf(s.value) === -1 && !listed[Core.keyOf(s.value)]) names.push(s.value);
    });
    if (!names.length) { box.innerHTML = ''; return; }
    box.innerHTML = '<h4>Email addresses for the managers you chose <span class="muted small">(optional, used in the "To" line)</span></h4>' +
      names.map(function (n) {
        var rec = findManager(n);
        var v = typed.hasOwnProperty(n) ? typed[n] : (rec ? rec.email : '');
        return '<label class="fix-email-row"><span>' + esc(n) + '</span><input type="email" data-mgr="' + esc(n) + '" value="' + esc(v) + '" placeholder="name@company.com"></label>';
      }).join('');
  }

  function wireManagerTable() {
    var body = $('fixBody');
    function handleNew(sel, after) {
      askNewManager(null, function (name) {
        refreshManagerSelects();
        sel.value = name;
        if (after) after(name);
        renderFixEmails();
      });
      // If the dialog is cancelled, put the select back to blank.
      sel.value = '';
    }
    Array.prototype.forEach.call(body.querySelectorAll('select.grp-sel'), function (g) {
      g.addEventListener('change', function () {
        var job = g.closest('tr').getAttribute('data-job');
        function applyAll(name) {
          Array.prototype.forEach.call(body.querySelectorAll('tr[data-key][data-job="' + job + '"] select.fix-in'), function (s) { s.value = name; });
          renderFixEmails();
        }
        if (g.value === '__new') handleNew(g, applyAll);
        else applyAll(g.value);
      });
    });
    Array.prototype.forEach.call(body.querySelectorAll('select.fix-in'), function (s) {
      s.addEventListener('change', function () {
        // The group box shows the manager only while every row in the job has it.
        var tr = s.closest('tr[data-job]'), job = tr && tr.getAttribute('data-job'), gsel = job && body.querySelector('tr.grp[data-job="' + cssEsc(job) + '"] select.grp-sel');
        if (gsel) {
          var vals = Array.prototype.map.call(body.querySelectorAll('tr[data-key][data-job="' + cssEsc(job) + '"] select.fix-in'), function (x) { return x.value; });
          gsel.value = vals.every(function (v) { return v && v === vals[0]; }) ? vals[0] : '';
        }
        if (s.value === '__new') handleNew(s);
        else renderFixEmails();
      });
    });
    renderFixEmails();
  }

  // ---- "Hiring manager email addresses": every manager, saved address or a box to add one ----
  function weekText(m) {
    return m.open ? plural(m.open, 'open candidate') + (m.stuck ? ' (' + m.stuck + ' stuck)' : '') : 'only finished candidates (no email this week)';
  }
  function emailsStepHtml(mgrs) {
    var missing = mgrs.filter(function (m) { return !m.email; }).length;
    var html = '<p class="fix-cat">' + plural(mgrs.length, 'hiring manager') + ' in this file. ' +
      (missing ? '<b>' + plural(missing, 'email address is', 'email addresses are') + ' not saved yet</b>; type them in below (optional: an email without an address can still be copied). '
        : 'Every email address is saved. ') +
      'Saved addresses can be changed here too, and are remembered for next week.</p>' +
      '<div class="fix-table-wrap"><table class="fix-table emails-step"><tr><th>Hiring manager</th><th>This week</th><th>Email address</th></tr>' +
      mgrs.map(function (m) {
        return '<tr data-pick="1"' + (m.email ? '' : ' data-possible="1"') + '><td><b>' + esc(m.name) + '</b>' +
          (m.fromFile ? '' : '<div class="muted small">assigned by you</div>') + '</td>' +
          '<td class="small em-week">' + esc(weekText(m)) + '</td>' +
          '<td><input type="email" class="fix-in em-in" data-mgr="' + esc(m.name) + '" value="' + esc(m.email) + '" placeholder="name@company.com" autocomplete="off"> ' +
          (m.email ? '<span class="tag good">saved</span>' : '<span class="tag warn">not saved</span>') + '<div class="row-err"></div></td></tr>';
      }).join('') + '</table></div>' +
      '<p class="fix-hint">Addresses are kept in this browser and used in each email\'s "To" line. They can also be changed under ⚙ Settings → Hiring managers.</p>';
    return html;
  }

  // ---- "Multiple applications or rows": every line per person, keep or delete ----
  // The file's manager, else one assigned in this tool, else say none is assigned yet.
  function managerCell(x) {
    if (x.manager) return esc(x.manager);
    var app = x.appKey ? findApp(x.appKey) : null;
    if (app && app.assignedManager) return esc(app.assignedManager) + ' <span class="muted small">(assigned by you)</span>';
    return '<span class="muted">No manager assigned yet</span>';
  }

  function multiStepHtml(people) {
    var lines = 0, toCheck = 0, suggested = 0;
    people.forEach(function (p) {
      lines += p.rows.length;
      toCheck += p.rows.filter(function (x) { return x.possible && !x.suggestDelete && !x.removed; }).length;
      suggested += p.rows.filter(function (x) { return x.suggestDelete && !x.removed; }).length;
    });
    // People with something to look at come first.
    function weight(p) {
      if (p.rows.some(function (x) { return x.suggestDelete && !x.removed; })) return 0;
      if (p.rows.some(function (x) { return x.possible && !x.removed; })) return 1;
      return 2;
    }
    var sorted = people.slice().sort(function (a, b) { return weight(a) - weight(b) || (a.name || '').localeCompare(b.name || ''); });

    var html = '<p class="fix-cat ms-intro">' +
      '<span class="ms-stat">' + plural(people.length, 'person', 'people') + ' with more than one row</span>' +
      '<span class="ms-stat">' + plural(lines, 'row') + '</span>' +
      (suggested ? '<span class="ms-stat bad">' + suggested + ' suggested for deletion</span>' : '') +
      (toCheck ? '<span class="ms-stat warn">' + toCheck + ' to check</span>' : '') +
      '<span class="ms-lead">Rows for different jobs are normal. Only delete a row that is a mistake.</span></p>' +
      '<div class="fix-table-wrap"><table class="fix-table multi-step">' +
      '<thead><tr><th class="num">Line</th><th>Job</th><th>Status</th><th>Status date</th><th>Manager</th><th class="num">Score</th><th class="ms-act">Keep or delete</th></tr></thead>' +
      sorted.map(function (p) {
        var nSuggest = p.rows.filter(function (x) { return x.suggestDelete && !x.removed; }).length;
        var nCheck = p.rows.filter(function (x) { return x.possible && !x.suggestDelete && !x.removed; }).length;
        var jobs = {};
        p.rows.forEach(function (x) { jobs[Core.keyOf(x.job)] = true; });
        var nJobs = Object.keys(jobs).length;
        var head = '<tr class="ms-person"><td colspan="7"><b>' + esc(p.name || '(no name)') + '</b>' +
          '<span class="muted small"> · ' + esc(p.email || '(no email)') + ' · ' + plural(p.rows.length, 'row') + ', ' + plural(nJobs, 'job') + '</span>' +
          (nSuggest ? ' <span class="tag bad">' + nSuggest + ' suggested for deletion</span>' : '') +
          (nCheck ? ' <span class="tag warn">' + nCheck + ' to check</span>' : '') +
          (!nSuggest && !nCheck ? ' <span class="tag good">looks fine</span>' : '') + '</td></tr>';
        var body = p.rows.map(function (x) {
          var nm = 'keep-' + x.line;
          var tag = x.removed ? '' : x.chosen ? '<span class="tag good">your choice</span>' :
            x.suggestDelete ? '<span class="tag bad">suggested: delete</span>' :
              x.possible ? '<span class="tag warn">check</span>' : '';
          var row = '<tr class="multi-line' + (x.removed ? ' is-removed' : '') + (x.note || tag ? ' has-note' : '') + '" data-line="' + x.line + '">' +
            '<td class="num muted">' + x.line + '</td>' +
            '<td><b>' + esc(x.job || '(no job title)') + '</b></td>' +
            '<td>' + esc(x.statusRaw || '(no status)') + '</td>' +
            '<td>' + esc(x.dateText) + '</td>' +
            '<td>' + managerCell(x) + '</td>' +
            '<td class="num">' + (x.scoreRaw ? esc(x.scoreRaw) : '<span class="muted">–</span>') + '</td>' +
            '<td class="ms-act"><span class="ml-choice seg">' +
            '<label><input type="radio" name="' + nm + '" value="keep"' + (x.removed ? '' : ' checked') + '><span>Keep</span></label>' +
            '<label class="del' + (x.suggestDelete ? ' suggest' : '') + '"><input type="radio" name="' + nm + '" value="delete"' + (x.removed ? ' checked' : '') + '><span>Delete</span></label>' +
            '</span></td></tr>';
          if (x.note || tag) {
            row += '<tr class="ml-note-row' + (x.removed ? ' is-removed' : '') + '" data-for="' + x.line + '"><td></td><td colspan="6">' +
              tag + (tag && x.note ? ' ' : '') + esc(x.note) + '</td></tr>';
          }
          return row;
        }).join('');
        return '<tbody data-pick="1" data-person="' + esc(p.key) + '"' + (nSuggest || nCheck ? ' data-possible="1"' : '') + '>' + head + body + '</tbody>';
      }).join('') + '</table></div>' +
      '<p class="fix-hint">Delete leaves the row out of this report only; the export file is not changed, and you can set it back to Keep here. Check in Discovered if unsure.</p>';
    return html;
  }

  function wireMultiStep() {
    var body = $('fixBody');
    Array.prototype.forEach.call(body.querySelectorAll('.multi-line input[type=radio]'), function (r) {
      r.addEventListener('change', function () {
        var box = r.closest('.multi-line');
        var del = r.value === 'delete' && r.checked;
        box.classList.toggle('is-removed', del);
        var note = body.querySelector('.ml-note-row[data-for="' + box.getAttribute('data-line') + '"]');
        if (note) note.classList.toggle('is-removed', del);
      });
    });
    var delAll = $('fixDeleteSuggested');
    if (delAll) delAll.addEventListener('click', function () {
      var n = 0;
      Array.prototype.forEach.call(body.querySelectorAll('.ml-choice .del.suggest input'), function (r) {
        if (!r.checked) { r.checked = true; r.dispatchEvent(new Event('change')); n++; }
      });
      toast(n ? plural(n, 'suggested row') + ' set to Delete. Click Save to apply' : 'Every suggested row is already set to Delete');
    });
    var only = $('fixOnlyPossible');
    if (only) only.addEventListener('change', function () {
      var f = $('fixFilter');
      if (f) f.dispatchEvent(new Event('input'));
    });
  }

  // ---- save the whole screen ----
  /** Checks the boxes inside one element (a row, or one fix on "Please check"); returns how many are wrong. */
  function validateEl(el, catId) {
    var errors = 0;
    Array.prototype.forEach.call(el.querySelectorAll('.fix-in'), function (inp) {
      var msg = '';
      var v = String(inp.value || '').trim();
      if (v && (catId === 'date' || catId === 'attention')) {
        if (!Core.parseDate(v).date) msg = 'Not a valid date';
        else if (v > state.reportDate) msg = 'After the report date';
      } else if (v && catId === 'emails') {
        if (!EMAIL_RE.test(v)) msg = 'Not an email address';
      } else if (v && catId === 'score') {
        var n = Number(v);
        if (!/^\d+(\.\d+)?$/.test(v) || n < 0 || n > 100) msg = 'Enter 0 to 100';
      }
      var holder = inp.closest('.pc-part') || inp.closest('td') || inp.parentNode;
      var err = holder.querySelector('.row-err');
      if (err) err.textContent = msg;
      inp.classList.toggle('invalid', !!msg);
      if (msg) errors++;
    });
    if (catId === 'attention' || catId === 'details') {
      var msg = '';
      var sel = el.querySelector('.att-status');
      if (sel && sel.value === '__new') {
        var dv = String(el.querySelector('.att-days').value || '').trim();
        if (!/^\d+$/.test(dv) || +dv > 365) msg = 'Enter the number of days (0 to 365)';
      }
      Array.prototype.forEach.call(el.querySelectorAll('.att-d'), function (i) {
        var v = i.value.trim(), f = i.getAttribute('data-f'), bad = '';
        if (v && f === 'email' && !EMAIL_RE.test(v)) bad = 'Not an email address';
        if (v && f === 'score' && (!/^\d+(\.\d+)?$/.test(v) || +v > 100)) bad = 'Enter a score from 0 to 100';
        i.classList.toggle('invalid', !!bad);
        if (bad) msg = bad;
      });
      if (el.getAttribute('data-editing')) {
        var nm = el.querySelector('.att-f[data-f="name"]').value.trim();
        var st = el.querySelector('.att-f[data-f="status"]').value.trim();
        var dt = el.querySelector('.att-f[data-f="date"]').value.trim();
        if (!nm || !st || !dt) msg = 'Name, status and status date are needed';
        else if (!Core.parseDate(dt).date) msg = 'The status date is not a date the tool can read';
      }
      var e2 = el.querySelector('.row-err');
      if (e2 && (msg || !el.querySelector('.fix-in'))) e2.textContent = msg;   // a corrected mistake is no longer marked
      if (msg) errors++;
    }
    return errors;
  }
  /** Save stopped: says who and what, and goes there, also when a search or a folded group hides it (QA, 16 Dec). */
  function showSaveErrors(errors) {
    var body = $('fixBody');
    var err = Array.prototype.filter.call(body.querySelectorAll('.row-err'), function (e) { return !!e.textContent; })[0];
    var box = err && (err.closest('.pc-part') || err.closest('td') || err.parentNode);
    var inp = (box && (box.querySelector('.invalid') || box.querySelector('.att-edit:not(.hidden) input, .att-days, input, select'))) || body.querySelector('.invalid');
    var row = inp && inp.closest('tr');
    if (row && row.classList.contains('hidden')) {
      ['fixOnlyPossible', 'fixOnlyMissing'].forEach(function (id) { if ($(id)) $(id).checked = false; });
      $('fixFilter').value = '';
      $('fixFilter').dispatchEvent(new Event('input'));
    }
    var tb = inp && inp.closest('.pc-group.folded');
    if (tb) foldGroup(tb, false);
    var name = row && row.querySelector('b') ? row.querySelector('b').textContent : inp && inp.getAttribute('data-mgr') || '';
    var label = !inp ? '' : inp.classList.contains('att-d') ? DETAIL_FIELDS[inp.getAttribute('data-f')] : inp.type === 'date' ? 'Date' : inp.hasAttribute('data-mgr') ? 'Email address' : '';
    $('fixError').textContent = (name ? name + ' needs fixing' : plural(errors, 'row needs', 'rows need') + ' fixing (marked in red)') +
      (err ? '. ' + (label ? label + ': ' + err.textContent.charAt(0).toLowerCase() + err.textContent.slice(1) : err.textContent) : '') + '. Correct it, or clear it to skip.' +
      (name && errors > 1 ? ' ' + plural(errors - 1, 'more row needs', 'more rows need') + ' fixing too (marked in red).' : '');
    if (inp && $('fixDialog').open) {
      inp.focus({ preventScroll: true });
      inp.scrollIntoView({ block: 'center' });
    }
  }

  /** Saves a status or a date typed for one candidate; returns 1 if one was given. */
  function saveFieldEl(catId, el) {
    var inp = el.querySelector('.fix-in');
    if (!inp) return 0;
    var key = inp.getAttribute('data-key');
    var v = String(inp.value || '').trim();
    var o = state.overrides[key] || {};
    var field = catId === 'status' ? 'status' : 'date';
    var n = 0;
    if (v) { o[field] = v; wiz.handled[catId + '|' + key] = 'saved'; n = 1; }
    else { delete o[field]; wiz.handled[catId + '|' + key] = 'skipped'; }
    if (Object.keys(o).length) state.overrides[key] = o; else delete state.overrides[key];
    return n;
  }
  /** Saves the row picked for a candidate whose rows disagree (or "let the tool decide", or "hold back"). */
  function saveConflictEl(el) {
    var box = el.classList.contains('fix-pick') ? el : el.querySelector('.fix-pick');
    if (!box) return 0;
    var key = box.getAttribute('data-key');
    var picked = box.querySelector('input[type=radio]:checked');
    var v = picked ? picked.value : '';
    if (!v) { delete state.rowChoices[key]; wiz.handled['conflict|' + key] = 'skipped'; return 0; }
    state.rowChoices[key] = v === 'hold' ? 'hold' : Number(v);
    if (v !== 'hold') state.droppedList = state.droppedList.filter(function (d) { return d.lines.indexOf(Number(v)) === -1; });   // a new pick settles it
    wiz.handled['conflict|' + key] = v === 'hold' ? 'skipped' : 'saved';
    return v === 'hold' ? 0 : 1;
  }
  /** Saves one candidate's fix from "Needs your attention"; returns { n, settings } (settings: Settings changed). */
  function saveAttentionEl(el, key) {
    wiz.attText = wiz.attText || {};
    var form = el.querySelector('.att-edit');
    if (form) {
      var line = form.getAttribute('data-line');
      if (el.getAttribute('data-editing')) {
        var vals = {};
        Array.prototype.forEach.call(form.querySelectorAll('.att-f'), function (i) { vals[i.getAttribute('data-f')] = i.value.trim(); });
        state.rowEdits[line] = vals;
        return { n: 1 };
      }
      if (state.rowEdits[line]) delete state.rowEdits[line];   // "Cancel edit" on a saved correction: back to the file's values
      return { n: 0 };
    }
    var det = el.querySelector('.att-details');
    if (det) return { n: saveDetailsRow(det, 'attention', key) };
    var sel = el.querySelector('.att-status');
    if (sel) {
      var changed = false;
      var raw = sel.getAttribute('data-raw'), rawKey = Core.keyOf(raw);
      var hadExtra = settings.extraStatuses.some(function (x) { return Core.keyOf(x.label) === rawKey; });
      var hadAlias = !!settings.statusAliases[rawKey];
      // Whatever was saved before for this spelling is replaced (or, with "leave for now", removed).
      settings.extraStatuses = settings.extraStatuses.filter(function (x) { return Core.keyOf(x.label) !== rawKey; });
      delete settings.statusAliases[rawKey];
      if ((hadExtra || hadAlias) && !sel.value) { changed = true; delete wiz.attText[key]; }
      if (sel.value === '__new') {
        var days = parseInt(el.querySelector('.att-days').value, 10);
        var action = el.querySelector('.att-action').value.trim();
        settings.extraStatuses.push({ label: raw, thresholdDays: days, action: action });
        wiz.attText[key] = 'New status "' + raw + '": stuck after ' + plural(days, 'day') + (action ? ', next step "' + action + '"' : '') + ' (remembered)';
      } else if (sel.value) {
        settings.statusAliases[rawKey] = sel.value;
        wiz.attText[key] = 'Status "' + raw + '" → ' + statusLabelOf(sel.value) + ' (spelling remembered)';
      }
      if (sel.value) { wiz.handled['attention|' + key] = 'saved'; return { n: 1, settings: true }; }
      wiz.handled['attention|' + key] = 'skipped';
      return { n: 0, settings: changed };
    }
    var inp = el.querySelector('input.fix-in');
    if (!inp) return { n: 0 };   // next step only: nothing to save
    var v = String(inp.value || '').trim();
    var ok = el.querySelector('input.fix-ok');
    var o = state.overrides[key] || {};
    delete o.date; delete o.dateOk;
    if (v) o.date = v; else if (ok && ok.checked) o.dateOk = true;
    var n = o.date || o.dateOk ? 1 : 0;
    wiz.handled['attention|' + key] = n ? 'saved' : 'skipped';
    if (Object.keys(o).length) state.overrides[key] = o; else delete state.overrides[key];
    return { n: n };
  }

  /** "Please check": every fix on the screen is checked, then saved together. */
  function saveCheckParts() {
    var body = $('fixBody');
    var parts = Array.prototype.slice.call(body.querySelectorAll('.pc-part'));
    var errors = 0;
    parts.forEach(function (p) { errors += validateEl(p, p.getAttribute('data-part')); });
    if (errors) return { errors: errors, saved: 0 };   // showSaveErrors goes to the first one
    var saved = 0, settingsChanged = false, best = {};
    parts.forEach(function (p) {
      var part = p.getAttribute('data-part'), key = p.getAttribute('data-key');
      if (part === 'details') { var det = p.querySelector('.att-details'); if (det) saved += saveDetailsRow(det, 'details', key); }
      else if (part === 'conflict') saved += saveConflictEl(p);
      else if (part === 'status' || part === 'date') saved += saveFieldEl(part, p);
      else {
        var r = saveAttentionEl(p, key), h = 'attention|' + key, rank = ['skipped', 'details', 'saved'];
        saved += r.n; if (r.settings) settingsChanged = true;
        // One record per candidate: a blank in one group does not undo the answer in another.
        if (h in best && rank.indexOf(best[h]) > rank.indexOf(wiz.handled[h])) wiz.handled[h] = best[h];
        if (wiz.handled[h]) best[h] = wiz.handled[h];
      }
    });
    if (settingsChanged) saveSettings();
    render();   // recompute with the new values (lists stay held back)
    return { errors: 0, saved: saved };
  }
  /**
   * QA R5-4: leaving "Please check" (Back, Skip, Finish later, Esc) keeps what was typed instead of
   * dropping it. Returns false if a typed answer has a mistake: the screen stays so it can be fixed.
   */
  function keepTyped() {
    if (wiz.summary || wiz.cat !== 'check' || !$('fixBody')) return true;
    if (wiz.phase !== 'fill') { if ($('fixBody').querySelector('.choice[data-kind]')) readChoices(); return true; }
    if (!unsavedOnCheck()) return true;
    var r = saveCheckParts();
    if (r.errors) { showSaveErrors(r.errors); return false; }
    if (r.saved) toast('Kept ' + plural(r.saved, 'answer') + ' you typed');
    return true;
  }
  function saveCheck() {
    var r = saveCheckParts();
    if (r.errors) { showSaveErrors(r.errors); return; }
    var saved = r.saved;
    toast(saved ? 'Saved ' + plural(saved, 'answer') : 'Nothing filled in');
    // An answer can bring up something else to check (a typed status shows the date is in the future...).
    var fresh = newOnCheck();
    if (fresh) {
      wiz.checkNote = 'Your answers brought up ' + plural(fresh, 'more thing') + ' to check, shown below. Fill it in, or save again to skip it.';
      showCheckStep();
      return;
    }
    afterSave('check');
  }

  /** Who gets the candidates with no manager (remember-for-job rules first, then one-off picks). */
  function saveManagerPicks(body) {
    var savedCount = 0;
    var groups = wiz.mgrGroups || {};
    Object.keys(groups).forEach(function (job) {
      var grpRow = body.querySelector('tr.grp[data-job="' + cssEsc(job) + '"]');
      var remember = grpRow && grpRow.querySelector('.grp-remember');
      var allPicks = Array.prototype.map.call(body.querySelectorAll('tr[data-key][data-job="' + cssEsc(job) + '"] select.fix-in'), function (s) { return s.value; });
      var picks = allPicks.filter(function (v) { return v && v !== '__new'; });
      // The job-wide manager: the pick when EVERY candidate in the job got the same one (none left on skip).
      // The group box is not looked at: a row set back to skip, or to someone else, always wins over it (QA R5 recheck 1).
      var jobManager = picks.length && picks.length === allPicks.length && picks.every(function (p) { return p === picks[0]; }) ? picks[0] : '';   // QA R5-17: a skipped row is never given a manager nobody chose
      if (job && remember && remember.checked && jobManager) {
        settings.jobDefaults[job] = { job: groups[job].job, manager: findManager(jobManager) ? findManager(jobManager).name : jobManager };
      } else if (job && remember && !remember.checked && settings.jobDefaults[job]) {
        delete settings.jobDefaults[job];
      }
      groups[job].apps.forEach(function (a) {
        var s = body.querySelector('select.fix-in[data-key="' + cssEsc(a.key) + '"]');
        var v = s ? s.value : '';
        // Following the saved rule is not a one-off pick (so forgetting the rule later frees them too).
        var jobRule = job && settings.jobDefaults[job];
        var coveredByJob = v && jobRule && Core.keyOf(v) === Core.keyOf(jobRule.manager);
        if (v && v !== '__new' && !coveredByJob) settings.assignments[a.key] = v;
        else if (!v || coveredByJob) delete settings.assignments[a.key];
        // "Skip" beats the job's saved rule, now and when this candidate is in a later export (decision 76).
        // The rule itself stays for the others, unless "remember" is unticked.
        if (!v && jobRule) settings.skips[a.key] = todayIso();
        else delete settings.skips[a.key];
        if (v && v !== '__new') { wiz.handled['manager|' + a.key] = 'saved'; savedCount++; }
        else wiz.handled['manager|' + a.key] = 'skipped';
      });
    });
    Array.prototype.forEach.call(body.querySelectorAll('#fixEmails input[data-mgr]'), function (i) {
      if (!String(i.value || '').trim() && !findManager(i.getAttribute('data-mgr'))) return;   // QA R4-13
      upsertManager(i.getAttribute('data-mgr'), i.value);
    });
    return savedCount;
  }
  /** Saves the managers' email addresses typed or changed; returns { added, changed }. */
  function saveManagerEmails(inputs) {
    var added = 0, changed = 0;
    inputs.forEach(function (inp) {
      var name = inp.getAttribute('data-mgr');
      var v = String(inp.value || '').trim();
      var rec = findManager(name);
      var old = rec ? rec.email || '' : '';
      if (v === old && rec) return;
      if (!v && !rec) return;   // a blank box adds nothing to Settings (QA R4-13)
      if (!old && v) added++; else if (v !== old) changed++;
      upsertManager(name, v);
    });
    return { added: added, changed: changed };
  }
  function saveManagers() {
    var mgrPart = $('mgrPart'), emPart = $('emPart');
    var errors = emPart ? validateEl(emPart, 'emails') : 0;
    var fe = $('fixEmails');
    if (fe) errors += validateEl(fe, 'emails');
    if (errors) { showSaveErrors(errors); return; }
    var picked = mgrPart ? saveManagerPicks(mgrPart) : 0;
    var em = emPart ? saveManagerEmails(Array.prototype.slice.call(emPart.querySelectorAll('.em-in'))) : { added: 0, changed: 0 };
    saveSettings();
    render();
    var said = [picked ? plural(picked, 'manager') + ' chosen' : '', em.added ? plural(em.added, 'address', 'addresses') + ' added' : '', em.changed ? em.changed + ' changed' : ''].filter(Boolean);
    toast(said.length ? said.join(', ') : 'No changes');
    afterSave('managers');
  }

  function wizardSave() {
    if (wiz.summary || !wiz.cat) return;
    var catId = wiz.cat;
    if (catId === 'check') { if (wiz.phase === 'fill') saveCheck(); else saveChoices(); return; }
    if (catId === 'managers') { saveManagers(); return; }
    var body = $('fixBody');
    var errors = 0;
    Array.prototype.forEach.call(body.querySelectorAll('tr[data-key]'), function (tr) { errors += validateEl(tr, catId); });
    if (errors) { showSaveErrors(errors); return; }

    var savedCount = 0;
    if (catId === 'multi') {
      var before = Object.keys(state.removedLines).length;
      Array.prototype.forEach.call(body.querySelectorAll('.multi-line'), function (box) {
        var line = box.getAttribute('data-line');
        var del = box.querySelector('input[value=delete]');
        if (del && del.checked) state.removedLines[line] = true; else delete state.removedLines[line];
      });
      var after = Object.keys(state.removedLines).length;
      render();
      toast((after ? plural(after, 'row') + ' removed from this report' + (after !== before ? '' : ' (no change)') : 'All rows kept') +
        (state.droppedPicks ? '. ' + plural(state.droppedPicks, 'candidate') + ' had that row picked as the right one: in no email until you confirm what is left, on the summary' : ''));
      afterSave(catId);
      return;
    }
    if (catId === 'conflict') {
      Array.prototype.forEach.call(body.querySelectorAll('.fix-pick'), function (box) { savedCount += saveConflictEl(box); });
    } else if (catId === 'score') {
      Array.prototype.forEach.call(body.querySelectorAll('tr[data-key]'), function (tr) {
        var key = tr.getAttribute('data-key');
        var v = String(tr.querySelector('input.fix-in').value || '').trim();
        var flag = tr.querySelector('select.score-flag').value;
        var note = String(tr.querySelector('input.score-note').value || '').trim();
        var o = state.overrides[key] || {};
        delete o.score; delete o.scoreFlag; delete o.scoreNote;
        if (flag) { o.scoreFlag = flag; if (note) o.scoreNote = note; }
        else if (v) o.score = v;
        if (flag || v) { wiz.handled['score|' + key] = 'saved'; savedCount++; } else wiz.handled['score|' + key] = 'skipped';
        if (Object.keys(o).length) state.overrides[key] = o; else delete state.overrides[key];
      });
    }
    render();   // recompute with the new values (lists stay held back)
    if (savedCount) toast('Saved ' + plural(savedCount, catById(catId).field, catById(catId).many));
    afterSave(catId);
  }

  // CSS.escape fallback for attribute selectors (keys contain "@" and "|").
  function cssEsc(s) {
    return window.CSS && CSS.escape ? CSS.escape(s) : String(s).replace(/["\\]/g, '\\$&');
  }

  function wizardBack() {
    if (!keepTyped()) return;
    // An extra screen goes back to where it was opened from.
    if (isExtra(wiz.cat) && wiz.returnTo) {
      var back = wiz.returnTo;
      wiz.returnTo = null;
      if (back === 'summary') { wiz.cat = null; wiz.summary = true; showWizardSummary(); return; }
      wiz.cat = back; showWizardStep(); return;
    }
    if (wiz.cat === 'check' && wiz.phase === 'fill' && !wiz.summary && choiceApps().length) { showChoices(); return; }
    if (!wiz.history.length) return;
    wiz.summary = false;
    wiz.cat = wiz.history.pop();
    showWizardStep();
  }

  // What was changed, as one table grouped by step: who, which job, and the new value.
  function changeText(catId, app) {
    var o = state.overrides[app.key] || {};
    if (catId === 'conflict') {
      var line = state.rowChoices[app.key];
      var others = (app.lines || []).filter(function (l) { return l !== Number(line); });
      var rowsC = app.conflictRows || [];
      var usedRow = rowsC.filter(function (r) { return r.line === Number(line); })[0];
      var otherMgrs = rowsC.filter(function (r) { return r.line !== Number(line) && r.manager && usedRow && Core.managerKey(r.manager) !== Core.managerKey(usedRow.manager); }).map(function (r) { return r.manager; });
      var mgrNote = usedRow && usedRow.manager && otherMgrs.length ? ' (' + usedRow.manager + ' gets the email; the other ' + (otherMgrs.length === 1 ? 'row says ' : 'rows say ') + otherMgrs.join(', ') + ')' : '';
      return 'Used line ' + line + mgrNote + (app.statusRaw ? ' (' + app.statusRaw + (app.date ? ', ' + Core.formatDate(app.date) : '') + ')' : '') +
        (others.length ? '; ' + (others.length === 1 ? 'line ' : 'lines ') + others.join(', ') + ' combined into it' : '');
    }
    if (catId === 'status') return 'Status → ' + (app.statusLabel || o.status);
    if (catId === 'date') return 'Status date → ' + (app.date ? Core.formatDate(app.date) : o.date);
    if (catId === 'score') {
      if (o.scoreFlag) return (o.scoreFlag === 'retake' ? 'Retake needed' : 'Score not found') + (o.scoreNote ? ' ("' + o.scoreNote + '")' : '');
      return 'Score → ' + o.score;
    }
    if (catId === 'manager') return 'Hiring manager → ' + (app.assignedManager || '—');
    var dateAnswer = o.date || o.dateOk;
    if (catId === 'attention' && wiz.attText && wiz.attText[app.key]) return wiz.attText[app.key] + (dateAnswer ? '; ' + changeText('attentionDate', app) : '');
    if (catId === 'attention' || catId === 'attentionDate') return o.dateOk ? 'Old date confirmed as correct (' + Core.formatDate(app.date) + ')' : 'Status date → ' + (app.date ? Core.formatDate(app.date) : o.date);
    return catById(catId).field;
  }
  var MISSING_TEXT = { details: 'Email or name still missing', conflict: 'Clashing details not resolved', status: 'Status still missing', date: 'Status date still missing',
    score: 'Score still missing', manager: 'Still no hiring manager', attention: 'Still to check' };

  // Per hiring manager: rows in the file -> what happened to them -> what is in the email.
  function breakdownHtml(list) {
    if (!list.length) return '';
    function n(v, sign, cls) {
      return v ? '<td class="num ' + (cls || '') + '">' + sign + v + '</td>' : '<td class="num muted">0</td>';
    }
    var h = '<div id="sumBreakdown"><h4 class="sum-head">Each hiring manager: from the file to the email</h4>' +
      '<div class="fix-table-wrap mgr-wrap"><table class="fix-table mgr-table"><thead><tr>' +
      '<th>Hiring manager</th>' +
      '<th class="num" title="Candidate rows with this manager in the export file">In the file</th>' +
      '<th class="num" title="Rows you removed for this report">Removed by you</th>' +
      '<th class="num" title="Extra rows for the same person and job, combined into one">Combined</th>' +
      '<th class="num" title="Candidates who ended up under a different manager (−), or came from another manager or from no manager (+)">Moved</th>' +
      '<th class="num" title="Hired, rejected, withdrawn...: no email line">Finished</th>' +
      '<th class="num" title="Still being checked (Needs your attention): named at the end of the email">Being checked</th>' +
      '<th class="num" title="Listed in the email as on track, no action needed yet">On track</th>' +
      '<th class="num" title="Listed in the email as needing a next step">Stuck</th>' +
      '</tr></thead><tbody>';
    list.forEach(function (m) {
      var moved = (m.movedOut ? '−' + m.movedOut : '') + (m.movedOut && m.movedIn ? ' ' : '') + (m.movedIn ? '+' + m.movedIn : '');
      h += '<tr><td>' + (m.key ? '<button type="button" class="link mgr-pick" data-key="' + esc(m.key) + '">' + esc(m.name) + '</button>' +
          (m.inFile && m.damaged === m.inFile ? ' <span class="muted small" title="Read from a damaged row whose columns may be shifted, so this may not be a manager">(damaged row)</span>' : '')
          : '<button type="button" class="link mgr-pick" data-key="">No manager in the file</button>') + '</td>' +
        '<td class="num"><b>' + m.inFile + '</b></td>' + n(m.removed, '−', 'bad') + n(m.combined, '−') +
        (moved ? '<td class="num">' + moved + '</td>' : '<td class="num muted">0</td>') +
        n(m.finished, '') + n(m.review, '', 'warn') + n(m.onTrack, '') +
        '<td class="num"><b class="' + (m.stuck ? 'bad' : '') + '">' + m.stuck + '</b></td></tr>';
    });
    h += '</tbody></table></div>' +
      '<p class="small muted mgr-note">Each line adds up: in the file − removed − combined ± moved = finished + being checked + on track + stuck. ' +
      'The email\'s follow-up list is the "Stuck" number; on track candidates are listed below it, and "being checked" ones are named at the end. ' +
      'Finished candidates get no line. ' + (state.result.held.length ? plural(state.result.held.length, 'candidate is', 'candidates are') + ' held for you (the right row is not settled yet): counted under "No manager in the file", and in no email. ' : '') + 'Candidates with no manager are not in any email until they get one in ' + stepRef('manager') + '. Click a name to see their rows below.</p></div>';
    return h;
  }
  function wireSummaryFilter() {
    var sel = $('sumMgr');
    if (!sel) return;
    function apply() {
      var k = sel.value, shown = 0;
      var trs = Array.prototype.slice.call(document.querySelectorAll('#sumTable tbody tr'));
      trs.forEach(function (tr) {
        if (tr.classList.contains('sum-group')) return;
        var on = k === '*' || tr.getAttribute('data-m').indexOf('|' + k + '|') !== -1;
        tr.classList.toggle('hidden', !on);
        if (on) shown++;
      });
      // Hide a step's heading when none of its rows are shown.
      trs.forEach(function (tr, i) {
        if (!tr.classList.contains('sum-group')) return;
        var any = false;
        for (var j = i + 1; j < trs.length && !trs[j].classList.contains('sum-group'); j++) if (!trs[j].classList.contains('hidden')) any = true;
        tr.classList.toggle('hidden', !any);
      });
      $('sumMgrCount').textContent = k === '*' ? '' : (shown ? plural(shown, 'row') : 'Nothing changed for this manager');
    }
    sel.addEventListener('change', apply);
    Array.prototype.forEach.call(document.querySelectorAll('.mgr-pick'), function (b) {
      b.addEventListener('click', function () {
        sel.value = b.getAttribute('data-key');
        apply();
        sel.scrollIntoView({ block: 'nearest' });
      });
    });
  }

  /** What the tool assumed by itself (decision 54), each with a way to change it. */
  function assumedHtml() {
    var conflicts = [], typos = [], scores = [], undated = [];
    state.result.applications.forEach(function (a) {
      var kinds = kindsOf(a);
      if (kinds.length) {
        undated.push({ a: a, text: 'Missing: ' + kinds.map(function (k) { return KIND_SHORT[k]; }).join(', ') + (a.outcome === 'stuck' ? '. Counted as stuck; ' : '. Still on track; ') +
          (a.assignedManager ? 'left to ' + a.assignedManager + ', and the email asks for it' : 'nobody is asked for it until you choose a hiring manager'),
          btn: '<button type="button" class="link asm-fill" data-kinds="' + esc(kinds.join(',')) + '">Fill it in myself</button>' });
      }
      if (a.autoConflict) {
        var rowsText = (a.conflictRows || []).map(function (r) { return (r.statusRaw || 'no status') + ' on ' + r.dateText; }).join(', then ');
        conflicts.push({ a: a, text: 'Rows disagree (' + rowsText + '). Used ' + (a.autoConflict.statusRaw || 'no status') + ' (' + a.autoConflict.dateText + '), the furthest step' +
          (a.outcome === 'closed' ? ': finished, so not in any email' : '; the email asks the manager to check'),
          btn: '<button type="button" class="link asm-open" data-cat="conflict">Change</button>' });
      }
      if (a.statusGuessFrom) {
        typos.push({ a: a, text: 'Status "' + a.statusRaw + '" read as ' + (a.statusLabel || '') + ' (it looks like a typo)',
          btn: '<button type="button" class="link asm-typo" data-k="' + esc(a.statusGuessFrom) + '">Undo</button>' });
      }
      if (catById('score').show(a) && !a.scoreRaw && !a.scoreFlag) {
        scores.push({ a: a, text: 'No score in the export: judged as usual, and the email says "No score on file"',
          btn: '<button type="button" class="link asm-open" data-cat="score">Add a score</button>' });
      }
    });
    var items = undated.concat(conflicts, typos, scores);
    var nMulti = state.result.multiRow.length;
    if (!items.length && !nMulti) return '';
    var h = '<div id="sumAssumed"><h4 class="sum-head">What the tool assumed for you</h4>' +
      '<p class="fix-cat">So you have less to fill in, the tool decided these by itself. Check them, and change any that are wrong.</p>';
    if (items.length) {
      h += '<div class="fix-table-wrap"><table class="fix-table sum-table"><thead><tr><th>Candidate</th><th>Job</th><th>What the tool assumed</th><th></th></tr></thead><tbody>' +
        items.map(function (it) {
          return '<tr><td><b>' + esc(it.a.name || '(no name)') + '</b></td><td>' + esc(it.a.job || '—') + '</td><td>' + esc(it.text) + '</td><td>' + it.btn + '</td></tr>';
        }).join('') + '</tbody></table></div>';
    }
    if (nMulti) {
      h += '<p class="small">' + plural(nMulti, 'person has', 'people have') + ' more than one row. Exact copies and older rows were combined by the tool (listed under "What you changed"). ' +
        '<button type="button" class="link asm-open" data-cat="multi">Review or delete rows</button></p>';
    }
    return h + '</div>';
  }
  function wireAssumed() {
    Array.prototype.forEach.call($('fixBody').querySelectorAll('.asm-fill'), function (b) {
      b.addEventListener('click', function () {
        b.getAttribute('data-kinds').split(',').forEach(function (k) { state.passOn[k] = 'fill'; });
        openWizardAt('check');
      });
    });
    Array.prototype.forEach.call($('fixBody').querySelectorAll('.asm-open'), function (b) {
      b.addEventListener('click', function () { openWizardAt(b.getAttribute('data-cat')); });
    });
    Array.prototype.forEach.call($('fixBody').querySelectorAll('.asm-typo'), function (b) {
      b.addEventListener('click', function () {
        // Not corrected any more: the status is asked about on "Please check".
        state.noStatusGuess[b.getAttribute('data-k')] = true;
        render();
        toast('Undone. That status is now asked about under Please check');
        openWizardAt('check');
      });
    });
  }

  /** A picked row was removed: the candidate is held until the office confirms the row that is left (decision 76). */
  function droppedPickHtml() {
    if (!state.droppedList.length) return '';
    return '<div class="needs-you" id="sumDropped" role="note">' + state.droppedList.map(function (d, i) {
      var a = state.result.applications.filter(function (x) { return x.lines.some(function (l) { return d.lines.indexOf(l) !== -1; }); })[0];
      var ok = '<button type="button" class="link dropped-ok"' + (i ? '' : ' id="sumDroppedOk"') + ' data-i="' + i + '">That is right</button>';
      var now = !a ? 'No other row is left, so this candidate is out of the report. ' + ok
        : a.conflict ? 'The rows that are left still clash, so this candidate is in no email until you pick one under Please check.'
        : 'The row that is left says <b>' + esc(a.statusLabel || a.statusRaw || 'no status') + '</b>' + (a.date ? ', ' + esc(Core.formatDate(a.date)) : '') +
          (a.assignedManager ? ', under <b>' + esc(a.assignedManager) + '</b>' : ', with no hiring manager') +
          (currentRules().closedStatuses[a.statusKey] ? ' (finished, so in no email)' : '') + '. This candidate is in no email until you confirm it. ' + ok;
      return '<p style="margin:0 0 6px"><b>' + esc(d.name || '(no name)') + '</b>: you removed the row you had picked. ' + now + '</p>';
    }).join('') + '<button type="button" class="link asm-open" data-cat="multi">Review rows again</button></div>';
  }
  function needsYouHtml() {
    var seen = {}, list = [];
    state.result.applications.forEach(function (a) {
      if (seen[a.key]) return;
      // Held out of every email until the office fixes it (a blank box is passed on to the manager, so it is not listed here).
      if (a.outcome === 'review' && !a.unconfirmed) { seen[a.key] = true; list.push(a); }
    });
    if (!list.length) return '';
    var names = list.slice(0, 8).map(function (a) { return esc(a.name || '(no name)'); }).join(', ') + (list.length > 8 ? ' and ' + (list.length - 8) + ' more' : '');
    return '<div class="needs-you" role="note"><b>' + plural(list.length, 'candidate needs', 'candidates need') + ' you:</b> ' + names + '. ' +
      (list.length === 1 ? 'This candidate is' : 'These candidates are') + ' in no manager\'s list until fixed. <button type="button" class="link" id="sumFixThem">Fix ' + (list.length === 1 ? 'it' : 'them') + '</button></div>';
  }

  function showWizardSummary() {
    wiz.sending = false;
    renderWizardChrome(null);
    $('fixTitle').textContent = 'Ready to create the lists';
    $('fixError').textContent = '';
    var byCat = {}, skipped = [], nSaved = 0;
    Object.keys(wiz.handled).forEach(function (k) {
      var catId = k.split('|')[0];
      var app = findApp(k.slice(catId.length + 1));
      if (!app || !catById(catId)) return;   // e.g. an application whose rows were all removed
      if (wiz.handled[k] === 'saved') {
        (byCat[catId] = byCat[catId] || []).push({ app: app, text: changeText(catId, app) }); nSaved++;
        // e.g. a date picked under Needs your attention that is more than a year old
        if (catById(catId).need(app)) skipped.push({ app: app, text: (kindsOf(app).length ? 'Still missing ' + kindsOf(app).map(function (k) { return KIND_SHORT[k]; }).join(', ') + ': left to the hiring manager' : (MISSING_TEXT[catId] || 'Still to check') + ': ' + (app.reviewReasons[0] || '')) });
      }
      else if (catById(catId).need(app)) skipped.push({ app: app, text: kindsOf(app).length ? 'Left to the hiring manager' : MISSING_TEXT[catId] || 'Skipped' });
    });
    var removed = state.result.removed || [];
    // Damaged rows corrected in step 8 (their candidate may now have a different key).
    var edits = Object.keys(state.rowEdits).map(function (line) {
      var app = state.result.applications.filter(function (a) { return a.lines.indexOf(Number(line)) !== -1; })[0];
      return { line: line, app: app || { name: state.rowEdits[line].name, job: state.rowEdits[line].job } };
    });
    nSaved += edits.length;
    // Step 1 answers (email, name) and "Needs your attention" answers (score), listed under their own step.
    var typedIn = [], typedScore = [];
    Object.keys(state.cellEdits).forEach(function (line) {
      var ce = state.cellEdits[line], app = findAppByLine(line) || { name: ce.name || '', job: '' };
      var id = {}, sc = {};
      Object.keys(ce).forEach(function (f) { (f === 'score' || f === 'keepScore' ? sc : id)[f] = ce[f]; });
      if (Object.keys(id).length) typedIn.push({ line: line, app: app, text: cellEditText(id) + ' (line ' + line + ')' });
      if (Object.keys(sc).length) typedScore.push({ line: line, app: app, text: cellEditText(sc) + ' (line ' + line + ')' });
    });
    nSaved += typedIn.length + typedScore.length;
    var noAddr = managersInFile().filter(function (m) { return !m.email && m.open; }).map(function (m) { return m.name; });

    // Hiring manager as written on that line of the file (what the office counts in the
    // export); one added in step 6 or from Settings says so. m.keys: the managers it counts for.
    function mgrOfRec(rec) {
      var file = rec.fileManager != null ? rec.fileManager : (rec.manager || '');
      return { text: file || '—', keys: [Core.managerKey(file)] };
    }
    function mgrOfApp(app) {
      var rec = (app.allRecords || []).filter(function (r) { return r.line === app.line; })[0];
      var file = rec ? (rec.fileManager != null ? rec.fileManager : rec.manager || '') : (app.manager || '');
      var final = app.assignedManager || '';
      var keys = [Core.managerKey(file), Core.managerKey(final)];
      if (app.edited) return { text: (final || '—') + ' (corrected by you)', keys: keys };
      if (file) return { text: file + (final && Core.managerKey(final) !== Core.managerKey(file) ? ' → ' + final : ''), keys: keys };
      if (!final) return { text: '—', keys: keys };
      return { text: final + (app.managerSource === 'assigned' ? ' (added by you)' : app.managerSource === 'job-default' ? ' (your rule for ' + (app.job || 'this job') + ')' : ' (from another row)'), keys: keys };
    }
    function row(name, job, change, cls, m) {
      return '<tr data-m="|' + esc(m.keys.join('|')) + '|"><td><b>' + esc(name || '(no name)') + '</b></td><td>' + esc(job || '—') + '</td><td>' + esc(m.text) + '</td><td class="' + (cls || '') + '">' + change + '</td></tr>';
    }
    function group(title, n, cls) {
      return '<tr class="sum-group ' + (cls || '') + '"><td colspan="4">' + esc(title) + ' <span class="muted small">(' + n + ')</span></td></tr>';
    }
    // Rows the tool combined by itself (same person and job): exact copies, older statuses.
    var combined = [];
    state.result.applications.forEach(function (app) {
      if (state.rowChoices[app.key]) return;   // listed under "Clashing details"
      (app.allRecords || []).forEach(function (rec) {
        if (rec.line !== app.line) combined.push({ app: app, rec: rec });
      });
    });
    combined.sort(function (a, b) { return a.rec.line - b.rec.line; });
    var breakdown = Core.managerBreakdown(state.result);

    var html = '<div class="fix-summary">';
    // The same summary boxes as on the page, with your changes already counted in.
    renderStats(state.result);
    html += '<h4 class="sum-head">This week\'s results, with your changes</h4><div class="stats sum-stats">' + $('stats').innerHTML + '</div>' +
      '<div class="small muted sum-reconcile' + ($('reconcile').classList.contains('note') ? ' note' : '') + '">' + esc($('reconcile').textContent) + '</div>' +
      breakdownHtml(breakdown) +
      droppedPickHtml() +
      needsYouHtml() +
      assumedHtml() +
      '<div id="sumChanged"><h4 class="sum-head">What you changed</h4>';
    html += '<p class="fix-cat ms-intro">' +
      '<span class="ms-stat good">' + plural(nSaved, 'detail') + ' filled in</span>' +
      (removed.length ? '<span class="ms-stat bad">' + plural(removed.length, 'row') + ' removed</span>' : '') +
      (skipped.length ? '<span class="ms-stat warn">' + skipped.length + ' still missing</span>' : '') +
      '<span class="ms-stat' + (noAddr.length ? ' warn' : ' good') + '">' + (noAddr.length ? plural(noAddr.length, 'manager') + ' without an email address' : 'All manager emails saved') + '</span></p>';

    if (!nSaved && !removed.length && !skipped.length && !combined.length && !typedIn.length && !typedScore.length) {
      var left = fixRemaining(state.result, false);
      html += left.total ? '<p>You haven\'t changed anything yet. ' + plural(left.total, 'detail is', 'details are') + ' still open (see the steps above); those candidates are left out of the managers\' lists until that is fixed.</p>'
        : '<p>Nothing needed changing. The lists are ready.</p>';
    } else {
      html += '<div class="sum-filter"><label>Show rows for <select id="sumMgr"><option value="*">all hiring managers</option>' +
        breakdown.map(function (m) { return '<option value="' + esc(m.key) + '">' + esc(m.key ? m.name : 'no manager in the file') + '</option>'; }).join('') +
        '</select></label> <span id="sumMgrCount" class="muted small"></span></div>';
      html += '<div class="fix-table-wrap"><table class="fix-table sum-table" id="sumTable"><thead><tr><th>Candidate</th><th>Job</th><th>Hiring manager (in the file)</th><th>What changed</th></tr></thead><tbody>';
      FIX_CATS.forEach(function (cat) {
        var items = byCat[cat.id] || [];
        if (cat.id === 'multi' && removed.length) {
          html += group(cat.chip + ': rows removed', removed.length, 'bad');
          removed.forEach(function (rec) {
            html += row(rec.name, rec.job, 'Removed line ' + rec.line + ' <span class="muted">(' + esc(rec.statusRaw || 'no status') + ')</span>', 'sum-removed', mgrOfRec(rec));
          });
        }
        if (cat.id === 'multi' && combined.length) {
          html += group('Rows combined by the tool (same person and job)', combined.length);
          combined.forEach(function (c) {
            html += row(c.rec.name || c.app.name, c.rec.job || c.app.job, 'Line ' + c.rec.line + ' <span class="muted">(' + esc(c.rec.statusRaw || 'no status') + ')</span> combined into line ' + c.app.line +
              (c.app.statusRaw ? ' <span class="muted">(' + esc(c.app.statusRaw) + ')</span>' : ''), '', mgrOfRec(c.rec));
          });
        }
        if (cat.id === 'details' && typedIn.length) {
          html += group(cat.chip + ': typed in or kept', typedIn.length);
          typedIn.forEach(function (e) { html += row(e.app.name, e.app.job, esc(e.text), '', e.app.key ? mgrOfApp(e.app) : { text: '—', keys: [''] }); });
        }
        if (cat.id === 'attention' && typedScore.length) {
          html += group(cat.chip + ': scores typed in or kept', typedScore.length);
          typedScore.forEach(function (e) { html += row(e.app.name, e.app.job, esc(e.text), '', e.app.key ? mgrOfApp(e.app) : { text: '—', keys: [''] }); });
        }
        if (cat.id === 'attention' && edits.length) {
          html += group(cat.chip + ': rows corrected', edits.length);
          edits.forEach(function (e) {
            var m = e.app.key ? mgrOfApp(e.app) : { text: (state.rowEdits[e.line].manager || '—') + ' (corrected by you)', keys: [Core.managerKey(state.rowEdits[e.line].manager || '')] };
            html += row(e.app.name, e.app.job, 'Corrected the values on line ' + esc(e.line), '', m);
          });
        }
        if (!items.length) return;
        html += group(cat.chip, items.length);
        items.forEach(function (it) { html += row(it.app.name, it.app.job, esc(it.text), '', mgrOfApp(it.app)); });
      });
      if (skipped.length) {
        html += group('Skipped: still missing', skipped.length, 'warn');
        skipped.forEach(function (it) { html += row(it.app.name, it.app.job, esc(it.text), 'sum-missing', mgrOfApp(it.app)); });
      }
      html += '</tbody></table></div>';
    }
    html += '</div>';   // #sumChanged
    if (skipped.length) html += '<p class="fix-hint">What you left blank is left to the hiring manager: the email asks for it. Candidates who need you (a status the tool does not know, a damaged row) or have no hiring manager are left out of the managers\' lists until that is fixed.</p>';
    if (noAddr.length) html += '<p class="fix-hint">No email address yet for ' + esc(noAddr.join(', ')) + '. Their emails can still be copied.</p>';
    html += '<p class="fix-hint">Nothing in the export file is changed. To undo something, go ← Back to its screen and clear it.</p></div>';
    $('fixBody').innerHTML = html;
    wireSummaryFilter();
    wireAssumed();
    Array.prototype.forEach.call($('fixBody').querySelectorAll('.dropped-ok'), function (b) {
      b.addEventListener('click', function () { state.droppedList.splice(+b.getAttribute('data-i'), 1); render(); showWizardSummary(); });
    });
    if ($('sumFixThem')) $('sumFixThem').addEventListener('click', function () { openWizardAt('check'); });
    $('fixBack').classList.toggle('hidden', !wiz.history.length);
    $('fixBack').disabled = false;
    $('fixSkip').classList.add('hidden');
    $('fixSave').classList.add('hidden');
    $('fixCreate').classList.remove('hidden');
    $('fixCreate').textContent = 'Next: send the emails →';
    setTimeout(function () { $('fixCreate').focus(); }, 0);
  }

  // ---- last screen: send the emails, one manager at a time ----
  // The lists are created on the page when this starts; each Send marks that manager as sent.
  function goToSend(idx) {
    if (!state.result || state.result.fatal) return;
    state.fixStatus = 'done';
    render();
    wiz.summary = true;
    wiz.cat = null;
    wiz.sending = true;
    wiz.previews = {};
    if (idx != null) wiz.sendIdx = idx;
    wiz.sendIdx = Math.min(wiz.sendIdx || 0, sendItems().length);
    var d = $('fixDialog');
    if (!d.open) { if (typeof d.showModal === 'function') d.showModal(); else d.setAttribute('open', ''); }
    showSendStep();
  }
  function sendNext() {
    if (wiz.sendIdx >= sendItems().length) {
      closeWizard();
      var n = state.result.managers.length, s = state.result.managers.filter(settledFor).length;
      toast(n ? s + ' of ' + n + ' emails sent. Click "Continue" under the file to open them again.' : 'Done');
      return;
    }
    wiz.sendIdx++;
    showSendStep();
  }
  function sendBack() {
    if (wiz.sendIdx > 0) { wiz.sendIdx--; showSendStep(); } else showWizardSummary();
  }
  function sendPreview(m) {
    var k = Core.keyOf(m.name) + '|' + ((findManager(m.name) || {}).email || '');
    if (!wiz.previews[k]) {
      try {
        var a = emailAssets(m);
        wiz.previews[k] = X.imageEmailHtml(a.model, a.pngUrl, a.size, false);
      } catch (err) { return '<p class="muted">Preview not available: ' + esc(err.message) + '</p>'; }
    }
    return wiz.previews[k];
  }
  var SENT_HOW = {
    web: 'In the email window: click in the message, paste the email (' + PASTE_KEYS + ', or right-click and choose Paste), attach the PDF from {where} (paperclip), then press Send there.',
    desktop: 'The email opens in your email app with the table and the PDF already in it (if it does not, click the download). Press Send there.',
    save: 'The ready email file and the PDF are in {where}. To send it, open the email file in an email app (the table and the PDF are already in it) and press Send there, or attach the PDF to an email anywhere.',
    copy: 'The email is copied and the PDF is in {where}. Open a new message in any email you are signed in to (on this computer or another), paste the email with ' + PASTE_KEYS + ', attach the PDF and press Send.'
  };

  /** Everyone on the send screens: managers to email, then those with nothing to send. */
  function sendItems() {
    return state.result.managers.concat((state.result.finishedManagers || []).map(function (fm) { return Object.assign({ finishedOnly: true }, fm); }));
  }
  function sendNavHtml(mgrs, i) {
    return '<div class="send-nav" aria-label="Managers">' + mgrs.map(function (x, j) {
      var cls = (j === i ? ' current' : '') + (x.finishedOnly ? ' none' : settledFor(x) ? ' sent' : '');
      return '<button type="button" class="send-chip' + cls + '" data-j="' + j + '"' + (x.finishedOnly ? ' title="No email needed"' : '') + '>' +
        esc(x.name) + (x.finishedOnly ? ' –' : settledFor(x) ? ' ✓' : '') + '</button>';
    }).join('') + '</div>';
  }
  function wireSendNav() {
    Array.prototype.forEach.call($('fixBody').querySelectorAll('.send-chip'), function (b) {
      b.addEventListener('click', function () { wiz.sendIdx = +b.getAttribute('data-j'); showSendStep(); });
    });
  }

  function showSendStep() {
    var mgrs = sendItems(), n = mgrs.length, i = wiz.sendIdx;
    renderWizardChrome('send');
    $('fixError').textContent = '';
    $('fixSkip').classList.add('hidden');
    $('fixSave').classList.add('hidden');
    $('fixCreate').classList.remove('hidden');
    $('fixBack').classList.remove('hidden');
    $('fixBack').disabled = false;
    if (i >= n) { showSendDone(); return; }

    var m = mgrs[i];
    $('fixTitle').textContent = 'Send the emails: ' + (i + 1) + ' of ' + n;
    $('fixCreate').textContent = i < n - 1 ? 'Next manager →' : 'Finish →';
    if (m.finishedOnly) {
      $('fixBody').innerHTML = '<div class="send-step">' + sendNavHtml(mgrs, i) +
        '<div class="send-head"><div class="fix-name">' + esc(m.name) + ' <span class="tag">no email needed</span></div>' +
        '<div class="fix-hint">All ' + plural(m.finished.length, 'candidate is', 'candidates are') + ' finished (hired, rejected or withdrawn), so there is nothing to send ' + esc(m.name) + ' this week. Shown so you know.</div></div>' +
        finishedTableHtml(m) + sendReconcileHtml(m) + '</div>';
      wireSendNav();
      setTimeout(function () { $('fixCreate').focus(); }, 0);
      return;
    }
    var rec = findManager(m.name) || { email: '' };
    var sent = sentFor(m);
    var nOn = (m.onTrack || []).length;
    var body = '<div class="send-step">' + sendNavHtml(mgrs, i) +
      '<div class="send-head">' +
        '<div class="fix-name">' + esc(m.name) + ' <span class="tag ' + (m.stuck.length ? 'bad' : 'good') + '">' + m.stuck.length + ' stuck</span>' +
          (m.review.length ? ' <span class="tag warn">' + m.review.length + ' to check</span>' : '') +
          (nOn ? ' <span class="tag good">' + nOn + ' on track</span>' : '') + '</div>' +
        '<div class="send-meta"><b>To:</b> ' + (rec.email ? esc(rec.email) :
          '<span class="send-noaddr">No email address saved</span> <button type="button" class="link" id="sendAddEmail">Add it in ' + stepRef('emails') + '</button>') + '</div>' +
        '<div class="send-meta"><b>Subject:</b> ' + esc(emailFor(m).subject) + '</div>' +
        (m.stuck.length ? '' : '<div class="fix-hint">Nobody is stuck for ' + esc(m.name) + '. The email still goes out so they know their candidates are on track.</div>') +
      '</div>' +
      '<div class="send-actions">' +
        '<button type="button" class="primary" id="sendNow">' + esc(sendLabel()) + '</button>' +
        (sendChoice() ? '<button type="button" class="link" id="sendChange" title="Choose another email app">change</button>' : '') +
        (sent ? '<span class="sent-mark">' + (needsResend(m) ? '<span class="tag warn">Changed since sent</span>' : '<span class="tag good">Sent ✓</span>') + ' <span class="muted small">' + esc(sentText(sent)) + '</span> <button type="button" class="link" id="sendUndo">undo</button></span>'
              : addedSinceSent(m) ? '<span class="tag warn">Send again</span> <span class="small">' + plural(addedSinceSent(m), 'candidate was', 'candidates were') + ' added after you sent this email</span>'
              : '<span class="muted small">Not sent yet</span>') +
      '</div>' +
      (sent && needsResend(m) ? '<p class="send-fail" role="alert" id="sendChanged">The email below is different from the one you sent (new date, counts or wording). Send it again, or say that the one you sent is fine. <button type="button" class="link" id="sendAccept">The email I sent is fine</button></p>'
        : sent && changedSinceSent(m) ? '<p class="small muted" id="sendAccepted">The email has changed since you sent it. You said the one you sent is fine.</p>' : '') +
      (state.sendFail[Core.keyOf(m.name)] && !sent ? '<p class="send-fail" role="alert">' + esc(state.sendFail[Core.keyOf(m.name)]) + '</p>' : '') +
      (sent && !needsResend(m) ? '<p class="send-how">' + esc(SEND_APPS[sent.app].save ? SENT_HOW.save : SEND_APPS[sent.app].copy ? SENT_HOW.copy : SEND_APPS[sent.app].web ? SENT_HOW.web : SENT_HOW.desktop).replace('{where}', esc(saveWhere(sent.place))) + '</p>' : '') +
      '<div class="send-preview" aria-label="Email preview">' + sendPreview(m) + '</div>' +
      sendReconcileHtml(m) +
      '<p class="fix-hint">Clicking Send marks the email as sent: the tool cannot see your email app, so use undo if you did not send it. Sent marks are for this report only.</p>' +
      '</div>';
    $('fixBody').innerHTML = body;
    wireSendNav();
    $('sendNow').addEventListener('click', function () {
      var choice = sendChoice();
      if (choice) sendWith(choice, m); else openSendDialog(m);
    });
    if ($('sendChange')) $('sendChange').addEventListener('click', function () { openSendDialog(m); });
    if ($('sendAccept')) $('sendAccept').addEventListener('click', function () { acceptSent(m); toast('Kept as sent'); });
    if ($('sendUndo')) $('sendUndo').addEventListener('click', function () { unmarkSent(m); });
    if ($('sendAddEmail')) $('sendAddEmail').addEventListener('click', function () { openWizardAt('managers'); });
    setTimeout(function () { (settledFor(m) ? $('fixCreate') : $('sendNow')).focus(); }, 0);
  }

  // Under the preview: how this manager's rows in the file become this email, and every
  // row that is not in the stuck list (with its spreadsheet row number), to check against the file.
  // [what, heading, short explanation]: the order of the count line on the Send screen.
  var RECON_GROUPS = [
    ['removed', 'Removed by you', 'left out of this report'],
    ['combined', 'Combined', 'extra rows for the same person and job'],
    ['movedOut', 'Moved to someone else', 'now under another manager, or no manager'],
    ['added', 'Added', 'not under this manager in the file'],
    ['finished', 'Finished', 'hired, rejected, withdrawn: no line in the email'],
    ['review', 'Being checked', 'named at the end of the email'],
    ['onTrack', 'On track', 'listed under "On track" in the email']
  ];
  function sendReconcileHtml(m) {
    var b = Core.managerBreakdown(state.result).filter(function (x) { return x.key === m.key; })[0];
    if (!b) return '';
    var parts = [];
    function minus(n, text) { if (n) parts.push('− ' + n + ' ' + text); }
    minus(b.removed, 'removed by you');
    minus(b.combined, 'combined');
    minus(b.movedOut, 'moved to someone else');
    if (b.movedIn) parts.push('+ ' + b.movedIn + ' added');
    minus(b.finished, 'finished');
    minus(b.review, 'being checked');
    minus(b.onTrack, 'on track');
    var line = '<b>' + plural(b.inFile, 'row') + '</b> in the file' + (parts.length ? ' ' + parts.join(' ') : '') +
      (m.finishedOnly ? ' = <b>0 stuck</b>, so no email' : ' = <b>' + b.stuck + ' stuck</b> in this email');
    function how(it) {
      return it.how === 'assigned' ? 'you assigned it in ' + stepNo('manager') : it.how === 'job-default' ? 'your rule for ' + (it.job || 'this job')
        : it.how === 'damaged' ? 'damaged row, so its manager is not trusted' : it.app && it.app.edited ? 'you corrected the row' : 'from another row of this candidate';
    }
    var OUT = { stuck: 'in the stuck list', review: 'being checked (named at the end of the email)', onTrack: 'listed under "On track"', finished: 'finished, so no line in the email' };
    function why(it) {
      if (it.what === 'removed') return '<span class="bad">Removed by you</span>' + (it.status ? ', status ' + esc(it.status) : '');
      if (it.what === 'combined') return 'Combined into row ' + esc(it.intoRow || it.intoLine) + ' (same person and job)' + (it.status ? '; this row said ' + esc(it.status) : '');
      if (it.what === 'movedOut') return it.to ? 'Moved to <b>' + esc(it.to) + '</b> (' + esc(how(it)) + ')'
        : it.how === 'held' ? 'Held for you: in no email until you pick or confirm the right row'
        : 'No manager now (' + esc(how(it)) + '): see "Needs your attention"';
      var pre = it.moved ? '<span class="good">Added</span>: ' + (it.from ? 'the file says ' + esc(it.from) : 'no manager in the file') + ', ' + esc(how(it)) + '; ' : '';
      if (it.what === 'finished') return pre + 'Finished (' + esc(it.status || '—') + '): no line in the email';
      if (it.what === 'review') return pre + '<span class="warn">Being checked</span>: ' + esc(it.reason || 'needs your attention') + '. Named at the end of the email';
      if (it.what === 'onTrack') return pre + 'On track (' + esc(it.status) + '): listed under "On track" in the email';
      return pre + OUT[it.what];
    }
    var items = b.items.filter(function (it) { return !(it.what === 'stuck' && !it.moved); });
    var anyDiff = items.some(function (it) { return it.row && it.row !== it.line; });
    var h = '<details class="send-recon"><summary><span class="send-recon-t">From the file to this email:</span> ' + line +
      (items.length ? ' <span class="link-like">Show the ' + plural(items.length, 'row') + ' not in the stuck list</span>' : '') + '</summary>';
    if (items.length) {
      h += '<div class="fix-table-wrap"><table class="fix-table sum-table"><thead><tr><th class="num">Row</th><th>Candidate</th><th>Job</th><th>Why it is not in the stuck list</th></tr></thead><tbody>' +
        // Grouped in the order of the count line above, so each number can be checked at a glance.
        RECON_GROUPS.map(function (g) {
          // A candidate added to this manager who is not stuck counts twice in the line ("+ added"
          // and e.g. "− on track"), so it is listed under both headings.
          var list = items.filter(function (it) { return g[0] === 'added' ? it.moved : it.what === g[0]; });
          if (!list.length) return '';
          return '<tr class="sum-group' + (g[0] === 'removed' ? ' bad' : '') + '"><td colspan="4">' + esc(g[1]) + ' <span class="muted small">(' + list.length + ')</span>' +
              ' <span class="muted small recon-what">' + esc(g[2]) + '</span></td></tr>' +
            list.map(function (it) {
              return '<tr><td class="num">' + esc(it.row || it.line) + (anyDiff && it.row !== it.line ? '<div class="muted small">line ' + esc(it.line) + '</div>' : '') + '</td>' +
                '<td><b>' + esc(it.name || '(no name)') + '</b></td><td>' + esc(it.job || '—') + '</td><td>' + why(it) + '</td></tr>';
            }).join('');
        }).join('') + '</tbody></table></div>';
    }
    h += '<p class="small muted">Row numbers are as in Excel or Google Sheets (the heading is row 1).' +
      (anyDiff ? ' Other screens of the tool say "line", which is one more after a value written over two lines; both are shown where they differ.' : '') +
      (function () {
        var rest = b.stuck - items.filter(function (it) { return it.what === 'stuck'; }).length;
        return rest ? ' The other ' + (rest === 1 ? 'row with ' + esc(b.name) + ' in the file is' : rest + ' rows with ' + esc(b.name) + ' in the file are') + ' in the stuck list.' : '';
      })() + '</p></details>';
    return h;
  }

  function showSendDone() {
    var items = sendItems();
    var mgrs = state.result.managers, n = mgrs.length;
    var nSent = mgrs.filter(sentFor).length;
    var notSent = n - nSent;
    var changed = mgrs.filter(needsResend), nChanged = changed.length;   // decision 77
    // QA R5 question 5: candidates in no email (no hiring manager, or still waiting for the office) are not "completed".
    var inNoEmail = state.result.applications.filter(function (a) { return a.outcome === 'review' || catById('manager').need(a); }).length;
    var allDone = items.length && !notSent && !nChanged && !inNoEmail;
    $('fixTitle').textContent = !items.length ? 'No emails to send' : !allDone ? 'Almost done' : 'All done';
    $('fixLater').classList.add('hidden');   // Close does the same here
    if (allDone && $('fixNoMgr').classList.contains('hidden')) $('fixSub').textContent = 'This file is finished.';
    // The closing note: finished, or what is left; either way, start again with another file.
    var body = '<div class="fix-summary"><div class="done-note' + (allDone ? '' : ' left') + '" id="doneNote" role="status">' +
      (!items.length ? '<h4>There are no emails to send</h4><p>Assign hiring managers first, or start again with another file.</p>'
        : notSent ? '<h4>' + plural(notSent, 'email is', 'emails are') + ' not marked as sent yet</h4><p>Click <b>Open</b> below to send ' + (notSent === 1 ? 'it' : 'them') + '. If you are finished with this file, you can start again with another one.</p>'
        : nChanged ? '<h4>' + plural(nChanged, 'email has', 'emails have') + ' changed since you sent ' + (nChanged === 1 ? 'it' : 'them') + '</h4><p>For ' + esc(list(changed.map(function (m) { return m.name; }))) + '. Click <b>Review</b> below, then send ' + (nChanged === 1 ? 'it' : 'each one') + ' again or say that the email you sent is fine.</p>'
        : inNoEmail ? '<h4>The emails are sent, but ' + plural(inNoEmail, 'candidate is', 'candidates are') + ' in no manager\'s list</h4><p>' + (inNoEmail === 1 ? 'This candidate has' : 'These candidates have') + ' no hiring manager, or still ' + (inNoEmail === 1 ? 'needs' : 'need') + ' you, so no manager was asked to follow up. Go back to fix ' + (inNoEmail === 1 ? 'it' : 'them') + ', or start again with another file.</p>'
        : '<h4>✓ You have completed the process</h4><p>' + (n ? (n === 1 ? 'The email is' : n === 2 ? 'Both emails are' : 'All ' + n + ' emails are') + ' marked as sent. ' : 'Every candidate in this file is finished, so no emails were needed. ') +
          'You can close this page, or start again with another file.</p>') +
      '<div class="done-ask"><button type="button"' + (allDone ? ' class="primary"' : '') + ' id="startAgain">Start again with a new file</button></div></div>';
    if (!items.length) {
      body += '<p>No candidate has a hiring manager yet, so there are no emails to send. Assign managers in ' + stepRef('manager') + '.</p>';
    } else {
      body += '<p class="fix-cat ms-intro"><span class="ms-stat ' + (nSent === n && !nChanged ? 'good' : 'warn') + '">' + (nSent - nChanged) + ' of ' + plural(n, 'email') + ' sent</span>' +
        (nChanged ? '<span class="ms-stat warn">' + nChanged + ' changed since sent</span>' : '') +
        (items.length > n ? '<span class="ms-stat">' + plural(items.length - n, 'manager') + ' with no email needed</span>' : '') +
        (nSent < n ? '<span class="ms-stat">' + (n - nSent) + ' not sent</span>' : '') + '</p>' +
        '<div class="fix-table-wrap"><table class="fix-table sum-table"><thead><tr><th>Manager</th><th>To</th><th class="num">Stuck</th><th>Email</th></tr></thead><tbody>' +
        items.map(function (m, j) {
          var rec = findManager(m.name) || { email: '' };
          if (m.finishedOnly) {
            return '<tr><td><b>' + esc(m.name) + '</b></td><td>' + (rec.email ? esc(rec.email) : '—') + '</td><td class="num">0</td>' +
              '<td><span class="tag">No email needed</span> <span class="muted small">all ' + m.finished.length + ' finished</span></td></tr>';
          }
          var s = sentFor(m);
          return '<tr><td><b>' + esc(m.name) + '</b></td><td>' + (rec.email ? esc(rec.email) : '<span class="send-noaddr">No address</span>') + '</td>' +
            '<td class="num">' + m.stuck.length + '</td>' +
            '<td>' + (s && needsResend(m) ? '<span class="tag warn">Changed since sent</span> <button type="button" class="link send-open" data-j="' + j + '">Review</button>'
              : s ? '<span class="tag good">Sent ✓</span> <span class="muted small">' + esc(sentText(s)) + '</span>'
                        : '<span class="tag warn">' + (addedSinceSent(m) ? 'Send again: list changed' : 'Not sent') + '</span> <button type="button" class="link send-open" data-j="' + j + '">Open</button>') + '</td></tr>';
        }).join('') + '</tbody></table></div>';
    }
    body += '<p class="fix-hint">To see an email again, click "Continue" under the file on the page.</p></div>';
    $('fixBody').innerHTML = body;
    $('fixCreate').textContent = 'Close';
    $('startAgain').addEventListener('click', function () {
      if (items.length && !notSent && !nChanged) { startAgain(); return; }
      // Not finished: ask first, because the answers for this file are cleared.
      var ask = $('doneNote').querySelector('.done-ask');
      ask.innerHTML = '<span>Start again' + (notSent ? ' without sending ' + (notSent === 1 ? 'it' : 'them') : nChanged ? ' without sending the changed ' + (nChanged === 1 ? 'email' : 'emails') : '') + '? What you filled in for this file will be cleared.</span>' +
        '<button type="button" id="startYes">Yes, start again</button><button type="button" class="primary" id="startNo">No, stay here</button>';
      $('startYes').addEventListener('click', startAgain);
      $('startNo').addEventListener('click', showSendStep);
      $('startNo').focus();
    });
    Array.prototype.forEach.call($('fixBody').querySelectorAll('.send-open'), function (b) {
      b.addEventListener('click', function () { wiz.sendIdx = +b.getAttribute('data-j'); showSendStep(); });
    });
    setTimeout(function () { $('fixCreate').focus(); }, 0);
  }

  function createListsNow() {
    state.fixStatus = 'done';
    closeWizard();
    render();
    var el = $('emailsWrap');
    if (el) el.scrollIntoView();
    toast('Lists created');
  }

  $('fixSave').addEventListener('click', wizardSave);
  $('fixBack').addEventListener('click', function () { if (wiz.sending) sendBack(); else wizardBack(); });
  $('fixCreate').addEventListener('click', function () { if (wiz.sending) sendNext(); else goToSend(); });
  $('sendGuide').addEventListener('click', function () {
    var mgrs = state.result ? state.result.managers : [];
    var first = 0;
    while (first < mgrs.length && settledFor(mgrs[first])) first++;
    goToSend(first < mgrs.length ? first : 0);
  });
  $('fixLater').addEventListener('click', function () { if (!keepTyped()) return; closeWizard(); toast('Click "Continue" under the file to carry on'); });
  $('continueBtn').addEventListener('click', function () {
    if (!state.result || state.result.fatal) return;
    // Coming back after finishing: start again on whatever is still missing.
    if (wiz.summary && !wiz.sending && fixRemaining(state.result).total > 0) restartWizard();
    openWizard();
  });
  $('fixDialog').addEventListener('keydown', function (e) {
    // Enter in a text/number/date box saves the screen (not inside dropdowns or buttons).
    if (e.key === 'Enter' && e.target.id === 'fixDate') { e.preventDefault(); return; }
    if (e.key === 'Enter' && e.target.tagName === 'INPUT' && e.target.type !== 'checkbox') { e.preventDefault(); wizardSave(); }
  });
  $('navFix').addEventListener('click', function (e) {
    e.preventDefault();
    if (!state.result || state.result.fatal) return;
    if (isNarrow()) { document.body.classList.remove('menu-open'); updateMenuBtn(); }
    // Coming back after finishing: start again on whatever is still missing.
    if (wiz.summary && !wiz.sending && fixRemaining(state.result).total > 0) restartWizard();
    openWizard();
  });

  function renderGate(r) {
    var left = fixRemaining(r);
    $('fixGate').innerHTML = '<h3>Fill in missing details before the lists are created</h3>' +
      (left.total ? '<p>Some candidates are missing information the tool needs:</p><ul>' +
        FIX_CATS.filter(function (c) { return left[c.id]; }).map(function (c) { return '<li>' + esc(c.title) + ': <b>' + left[c.id] + '</b></li>'; }).join('') + '</ul>'
        : '<p>Everything is filled in.</p>') +
      '<div class="email-actions"><button type="button" class="primary" id="gateFix">' + (left.total ? 'Fill them in now' : 'Review') + '</button>' +
      '<button type="button" id="gateSkip">' + (left.total ? 'Skip and create the lists anyway' : 'Create the lists') + '</button></div>';
    $('gateFix').addEventListener('click', openWizard);
    $('gateSkip').addEventListener('click', createListsNow);
  }

  function renderCorrections(r) {
    var items = [];
    r.applications.forEach(function (a) {
      if (a.resolvedConflict) {
        items.push('<li>' + esc((a.name || '(no name)') + (a.job ? ' (' + a.job + ')' : '') + ': clashing details; using ' +
          a.resolvedConflict.statusRaw + ', ' + a.resolvedConflict.dateText + ' (line ' + a.resolvedConflict.line + ')') +
          ' <button type="button" class="link corrUndo" data-key="' + esc(a.key) + '" data-f="row">undo</button></li>');
      }
      if (!a.corrected || !a.corrected.length) return;
      var o = state.overrides[a.key] || {};
      var parts = [];
      if (o.status) parts.push({ f: 'status', text: 'status → ' + a.statusRaw });
      if (o.date && a.corrected.indexOf('status date') !== -1) parts.push({ f: 'date', text: 'status date → ' + Core.formatDate(a.date) });
      if (o.dateOk) parts.push({ f: 'dateOk', text: 'status date ' + Core.formatDate(a.date) + ' confirmed as correct' });
      if (o.score) parts.push({ f: 'score', text: 'score → ' + o.score });
      if (o.scoreFlag) parts.push({ f: 'scoreFlag', text: (o.scoreFlag === 'retake' ? 'retake needed' : 'score not found') + (o.scoreNote ? ' ("' + o.scoreNote + '")' : '') });
      parts.forEach(function (p) {
        items.push('<li>' + esc((a.name || '(no name)') + (a.job ? ' (' + a.job + ')' : '') + ': ' + p.text) +
          ' <button type="button" class="link corrUndo" data-key="' + esc(a.key) + '" data-f="' + p.f + '">undo</button></li>');
      });
    });
    (r.removed || []).forEach(function (rec) {
      items.push('<li>' + esc((rec.name || '(no name)') + (rec.job ? ' (' + rec.job + ')' : '') + ': line ' + rec.line + ' removed from this report') +
        ' <button type="button" class="link corrRestore" data-line="' + rec.line + '">undo</button></li>');
    });
    Object.keys(state.rowEdits).forEach(function (line) {
      var v = state.rowEdits[line];
      items.push('<li>' + esc((v.name || '(no name)') + (v.job ? ' (' + v.job + ')' : '') + ': line ' + line + ' values corrected by you') +
        ' <button type="button" class="link corrRowEdit" data-line="' + esc(line) + '">undo</button></li>');
    });
    Object.keys(state.cellEdits).forEach(function (line) {
      var ce = state.cellEdits[line], a = findAppByLine(line) || {};
      var txt = cellEditText(ce).toLowerCase();
      items.push('<li>' + esc((a.name || ce.name || '(no name)') + (a.job ? ' (' + a.job + ')' : '') + ': line ' + line + ' ' + txt) +
        ' <button type="button" class="link corrCell" data-line="' + esc(line) + '">undo</button></li>');
    });
    $('corrWrap').classList.toggle('hidden', !items.length);
    $('corrList').innerHTML = items.join('');
    Array.prototype.forEach.call($('corrList').querySelectorAll('.corrCell'), function (b) {
      b.addEventListener('click', function () { delete state.cellEdits[b.getAttribute('data-line')]; render(); toast('Undone'); });
    });
    Array.prototype.forEach.call($('corrList').querySelectorAll('.corrRowEdit'), function (b) {
      b.addEventListener('click', function () { delete state.rowEdits[b.getAttribute('data-line')]; render(); toast('Undone'); });
    });
    Array.prototype.forEach.call($('corrList').querySelectorAll('.corrRestore'), function (b) {
      b.addEventListener('click', function () { restoreLine(b.getAttribute('data-line')); });
    });
    Array.prototype.forEach.call($('corrList').querySelectorAll('.corrUndo'), function (b) {
      b.addEventListener('click', function () {
        var k = b.getAttribute('data-key'), f = b.getAttribute('data-f');
        if (f === 'row') {
          delete state.rowChoices[k];
          delete wiz.handled['conflict|' + k];
          render();
          toast('Undone');
          return;
        }
        if (state.overrides[k]) {
          delete state.overrides[k][f];
          if (f === 'scoreFlag') delete state.overrides[k].scoreNote;
          if (!Object.keys(state.overrides[k]).length) delete state.overrides[k];
        }
        // Let the wizard ask about it again.
        var cat = { status: 'status', date: 'date', score: 'score', scoreFlag: 'score', dateOk: 'attention' }[f];
        delete wiz.handled[cat + '|' + k];
        if (f === 'date') delete wiz.handled['attention|' + k];
        render();
        toast('Undone');
      });
    });
  }

  // ------------------------------------------------------------------ sidebar
  function setCount(id, n, tone) {
    var el = $(id);
    el.textContent = n;
    el.className = 'count' + (tone ? ' ' + tone : '');
  }

  function renderNav() {
    var r = state.result;
    var d = Core.toReportDate(state.reportDate);
    $('navDate').textContent = WEEKDAYS[d.getUTCDay()].slice(0, 3) + ' ' + Core.formatDate(d) + (state.reportDate === todayIso() ? ' (today)' : '');
    var fixLeft = r && !r.fatal && state.csvText !== null ? fixRemaining(r).total : 0;
    // The only way back into the window once it is closed (decision 56).
    var canContinue = !!(r && !r.fatal && state.csvText !== null);
    $('continueBtn').classList.toggle('hidden', !canContinue);
    if (canContinue) $('continueBtn').textContent = 'Continue with ' + (state.fileName || 'this file') + ' →';
    $('navFix').classList.toggle('disabled', !(r && !r.fatal && state.csvText !== null));
    setCount('navFixCount', fixLeft ? fixLeft : (r && !r.fatal ? '✓' : ''), fixLeft ? 'warn' : (r && !r.fatal ? 'good' : ''));

    var ok = r && !r.fatal && state.csvText !== null;
    $('navResults').classList.toggle('hidden', !ok);
    $('navHint').classList.toggle('hidden', !!ok);
    if (!ok) {
      $('navHint').textContent = state.csvText === null ? 'Upload a file to see results.' : 'This file could not be read; see the message on the page.';
      $('navManagers').innerHTML = '';
      updateActiveNav();
      return;
    }
    var c = r.counts;
    setCount('navCountAll', c.applications, '');
    setCount('navCountUnassigned', c.unassigned, c.unassigned ? 'warn' : 'good');
    setCount('navCountReview', c.review, c.review ? 'warn' : 'good');
    setCount('navCountStuck', c.stuck, c.stuck ? 'bad' : 'good');
    // Sections with nothing in them are hidden on the page, so grey them out here.
    $('navUnassigned').classList.toggle('disabled', !c.unassigned);
    $('navReview').classList.toggle('disabled', !c.review);
    var nMulti = r.multiRow.length;
    setCount('navCountMulti', nMulti, r.multiRow.some(function (p) { return p.apps.some(function (x) { return x.conflict; }); }) ? 'warn' : '');
    $('navMulti').classList.toggle('disabled', !nMulti);

    // While the lists are held back (missing details not yet fixed), the managers'
    // email cards are hidden, so don't offer links to them.
    $('navManagers').innerHTML = state.fixStatus === 'pending' ? '' : r.managers.map(function (m, idx) {
      return '<a class="sub" href="#mgr-' + idx + '" data-target="mgr-' + idx + '">' + esc(m.name) + (settledFor(m) ? ' <span class="sent-tick" title="Email sent">✓</span>' : '') +
        ' <span class="count ' + (m.stuck.length ? 'bad' : 'good') + '">' + m.stuck.length + '</span></a>';
    }).join('') + (state.fixStatus === 'pending' ? '' : (r.finishedManagers || []).map(function (fm, idx) {
      return '<a class="sub muted-link" href="#fmgr-' + idx + '" data-target="fmgr-' + idx + '" title="All candidates finished: no email needed">' + esc(fm.name) + ' <span class="count">–</span></a>';
    }).join(''));
    updateActiveNav();
  }

  // The title bar wraps onto more lines on narrow screens; keep the sidebar just below it.
  function measureHeader() {
    var h = document.querySelector('header.top').offsetHeight;
    document.documentElement.style.setProperty('--header-h', h + 'px');
  }
  window.addEventListener('resize', measureHeader);
  measureHeader();

  // Highlight the menu item for the part of the page currently on screen.
  function updateActiveNav(clicked) {
    var headerH = document.querySelector('header.top').offsetHeight;
    var links = Array.prototype.slice.call(document.querySelectorAll('#nav a[data-target]'));
    // Only links whose section is on the current screen (report or settings) count.
    var visible = links.filter(function (a) { var el = $(a.getAttribute('data-target')); return el && el.offsetParent !== null; });
    var current = null;
    if (clicked && visible.indexOf(clicked) !== -1) {
      current = clicked;
    } else {
      var best = -Infinity;
      visible.forEach(function (a) {
        var top = $(a.getAttribute('data-target')).getBoundingClientRect().top;
        if (top <= headerH + 60 && top > best) { best = top; current = a; }
      });
      // Scrolled right to the bottom of a long page: the last section wins.
      var scrollable = document.documentElement.scrollHeight > window.innerHeight + 10;
      if (scrollable && window.scrollY > 0 && (window.innerHeight + window.scrollY) >= document.documentElement.scrollHeight - 4 && visible.length) {
        current = visible[visible.length - 1];
      }
      if (!current && visible.length) current = visible[0];
    }
    links.forEach(function (a) { a.classList.toggle('active', a === current); });
  }
  // Only a dozen links to check, so this is cheap enough to run on every scroll.
  window.addEventListener('scroll', function () { updateActiveNav(); }, { passive: true });

  // Two screens: the weekly report, and Settings (reached only from the menu).
  var SETTINGS_TARGETS = { settingsWrap: true };
  function showView(view) {
    var settingsOn = view === 'settings';
    $('reportView').classList.toggle('hidden', settingsOn);
    $('settingsWrap').classList.toggle('hidden', !settingsOn);
  }

  $('nav').addEventListener('click', function (e) {
    var a = e.target.closest('a[data-target]');
    if (!a) return;
    e.preventDefault();
    var target = a.getAttribute('data-target');
    showView(SETTINGS_TARGETS[target] ? 'settings' : 'report');
    if (target === 'allWrap' && !$('allDetails').open) $('allDetails').open = true;
    var el = $(target);
    if (el) {
      // Jumping to the first item of a screen means "top of that screen".
      if (target === 'drop' || target === 'settingsWrap') window.scrollTo(0, 0);
      else el.scrollIntoView(); // smooth via CSS scroll-behavior
    }
    // On narrow screens the menu floats over the page, so close it after a jump.
    if (isNarrow()) { document.body.classList.remove('menu-open'); updateMenuBtn(); }
    updateActiveNav(a);
  });

  $('backToReport').addEventListener('click', function () {
    showView('report');
    window.scrollTo(0, 0);
    updateActiveNav();
  });

  // Show / hide the menu. On wide screens the choice is remembered; on narrow
  // screens the menu is a pop-over that starts closed.
  var SIDEBAR_KEY = 'stuckCandidates.sidebarHidden';
  var narrowQuery = window.matchMedia('(max-width: 900px)');
  function isNarrow() { return narrowQuery.matches; }
  function menuShown() {
    return isNarrow() ? document.body.classList.contains('menu-open') : !document.body.classList.contains('sidebar-hidden');
  }
  function updateMenuBtn() {
    var shown = menuShown();
    $('menuBtn').textContent = shown ? (isNarrow() ? '✕ Close menu' : 'Hide menu') : '☰ ' + (isNarrow() ? 'Menu' : 'Show menu');
    $('menuBtn').setAttribute('aria-expanded', shown ? 'true' : 'false');
  }
  function setSidebarHidden(hidden) {
    document.body.classList.toggle('sidebar-hidden', hidden);
    try { localStorage.setItem(SIDEBAR_KEY, hidden ? '1' : '0'); } catch (e) { /* not saved; still works */ }
    updateMenuBtn();
    updateActiveNav();
  }
  $('menuBtn').addEventListener('click', function () {
    if (isNarrow()) { document.body.classList.toggle('menu-open'); updateMenuBtn(); }
    else setSidebarHidden(menuShown());
  });
  if (narrowQuery.addEventListener) narrowQuery.addEventListener('change', updateMenuBtn);
  else if (narrowQuery.addListener) narrowQuery.addListener(updateMenuBtn);
  try { document.body.classList.toggle('sidebar-hidden', localStorage.getItem(SIDEBAR_KEY) === '1'); } catch (e) { /* default: shown */ }
  updateMenuBtn();

  // ------------------------------------------------------------------- tour
  // A short guided tour (decisions 55, 56 and 58), so nobody needs the README. It starts every time
  // the page opens, unless switched off in Settings (stored as '1'). Step 1 is on the page (the
  // upload area) and step 2 on the upload log, when it has finished (left out if the log is switched
  // off; decision 59). The others are tips inside the Fix missing details window, each shown the
  // first time its screen opens: Please check, Hiring managers, the summary, Send emails. Skip and
  // Finish last until the page is opened again; "Take the tour" at the top right starts it at any time.
  var TOUR_OFF_KEY = 'stuckCandidates.tourOff';
  // running: the tour is on (tips show as their screens open); shown: tips already shown this run;
  // cur: index of the tip on show (-1 = none).
  // side: per window screen, once "Got it" was clicked on its tip, where the card beside the window
  // is (see SIDE_TIPS below).
  var tour = { running: false, shown: {}, side: {}, cur: -1 };
  function visible(el) { return !!el && el.getClientRects().length > 0 && !el.closest('.hidden'); }
  function fileLoaded() { return !!(state.result && !state.result.fatal && state.csvText !== null); }
  var TOUR_STEPS = [
    { id: 'upload', title: 'Upload your weekly export',
      target: function () { return $('drop'); },
      text: function () {
        return fileLoaded() ? 'To start a new week, drop the new export here. Click Next to carry on with this file in the window.'
          : 'Export last week\'s applicants from Discovered as a CSV file, then drag it here or click Choose file. A window then walks you through the rest, one screen at a time. The file stays on this computer.';
      },
      next: function () { return fileLoaded() ? 'Next →' : 'Got it'; } },
    { id: 'log', title: 'Your file is loaded',
      target: function () { return $('logClose'); },
      text: function () {
        var n = state.result.counts.dataRows;
        return 'The tool has finished loading your file and read ' + (n === 1 ? 'its 1 row' : 'all ' + n + ' rows') + '. ' +
          (log.steps.some(function (s) { return s.kind === 'warn'; }) ? 'Lines marked "!" need a look, and the next screens help you with them. ' : '') +
          'Click Review Data to go to the next step.';
      },
      next: function () { return 'Next →'; } },
    { id: 'check', title: 'Who fills in what is missing?',
      target: function () { return $('choiceList'); },
      text: function () { return 'Some details are missing in your file. "Leave it to the hiring manager" is already picked: the email asks for the missing details (candidates with no usable date or status count as stuck; the others stay on track while they are within the time limit). Want to type some yourself? Pick "I\'ll fill it in now" on that line. Not sure? Just click Continue.'; } },
    { id: 'fill', title: 'Fill in what you know',
      target: function () { return $('fixBody').querySelector('.fix-table-wrap'); },
      text: function () { return 'The candidates are grouped by what is missing. Each group has a title that says what to fill in; click a title to fold its group away.' + ($('fixBody').querySelector('.pc-group.must') ? ' Groups with a red label come first: those candidates are in no list until you answer.' : '') + ' Look each one up in Discovered and type what you know on the right.'; } },
    { id: 'managers', title: 'Hiring managers',
      target: function () { return $('mgrPart') ? $('mgrPart').querySelector('.fix-table-wrap') : $('emPart'); },
      text: function () {
        return $('mgrPart') ? 'These candidates have no hiring manager in the export. Choose one for each, or use "Set all to" for a whole job at once. Leave it on "skip" to decide later.'
          : 'Every candidate has a hiring manager. Add any email address that is missing: it goes in the "To" line of their email and is remembered for next week.';
      } },
    { id: 'summary', title: 'This week\'s results',
      target: function () { return $('fixBody').querySelector('.sum-stats'); },
      text: function () { return 'These are this week\'s numbers, with your answers counted in: how many candidates are stuck, on track, or still need your attention.'; } },
    { id: 'send', title: 'Send the emails',
      target: function () { return $('sendNow'); },
      text: function () { return 'Each hiring manager gets one email with their list. Click here, choose your email app and press Send there; then click "Next manager". Nothing is sent until you press Send.' +
        ($('fixNoMgr').classList.contains('hidden') ? '' : ' Before you finish, look at the red bar above: those candidates have no hiring manager, so they are in no email.'); },
      next: function () { return 'Finish'; } }
  ];
  function tourIndex(id) { for (var i = 0; i < TOUR_STEPS.length; i++) if (TOUR_STEPS[i].id === id) return i; return -1; }
  /** Which tip belongs to the window screen on show (null: none, or the window is closed). */
  function windowStepId() {
    if (!$('fixDialog').open) return null;
    if (wiz.sending) return state.result && wiz.sendIdx < sendItems().length && $('sendNow') ? 'send' : null;
    if (wiz.summary) return 'summary';
    if (wiz.cat === 'check') return wiz.phase === 'fill' ? 'fill' : 'check';
    return wiz.cat === 'managers' ? 'managers' : null;
  }

  function tourOff() { try { return localStorage.getItem(TOUR_OFF_KEY) === '1'; } catch (e) { return false; } }
  function tourStart() {
    tour.running = true;
    tour.shown = {};
    tour.side = {};
    showTip(0);
  }
  function tourEnd() {
    tour.running = false;
    hideTip();
  }
  function hideTip() {
    tour.cur = -1;
    $('tour').classList.add('hidden');
    if ($('tour').parentNode !== document.body) document.body.appendChild($('tour'));
    updateSide();
  }
  // ---- the card beside the window (decisions 60 to 62) ----
  // After "Got it" on a screen's main tip, the guide goes on without the dark background, so the
  // boxes can be used: one card for each further part of the screen, shown when the user scrolls to
  // it or clicks Next (which scrolls there), and last the button that goes to the next screen. That
  // button has a ring all the time.
  // tour.side[screen] = { seen: parts already shown, cur: the part on show, or 'more' (there are
  // parts out of view), 'save' (the last card), 'done' (Got it on the last card) or 'closed' (Esc) }.
  var SIDE_TIPS = {
    check: [
      { id: 'date', title: 'The report date', el: function () { return $('fixDateBar'); },
        text: function () { return 'Days are counted up to this date. If your export is from another day, change it here and everything is counted again.'; } }
    ],
    fill: [
      { id: 'tools', title: 'For long lists', el: function () { return $('fixBody').querySelector('.fix-tools'); },
        text: function () { return 'Type a name, email or job to find a candidate.' + ($('fixBody').querySelector('.fixBulkApply') ? ' "Fill", under a group\'s title, puts the same answer in every blank box of that group.' : ''); } }
    ],
    managers: [
      { id: 'chosen', title: 'The managers you chose', el: function () { return $('fixEmails'); },
        text: function () { return 'Type the email address of each manager you just chose. It goes in the "To" line of their email. You can leave it blank.'; } },
      { id: 'emails', title: 'Email addresses', el: function () { return $('mgrPart') ? $('emPart') : null; },
        text: function () { return 'These are the managers named in your file. Add or correct their email addresses; they are remembered for next week. You can leave them blank.'; } }
    ],
    summary: [
      { id: 'nomanager', title: 'No hiring manager', el: function () { return $('fixNoMgr'); },
        text: function () { return 'These candidates are in no email, because the tool doesn\'t know who to tell. Click "Choose a hiring manager" to fix it now, or Next to carry on without them.'; } },
      { id: 'breakdown', title: 'Each hiring manager', el: function () { return $('sumBreakdown'); },
        text: function () { return 'How each manager\'s rows in your file became their email. "Stuck" is the number on their follow-up list. Click a name to see their rows.'; } },
      { id: 'assumed', title: 'What the tool decided', el: function () { return $('sumAssumed'); },
        text: function () { return 'To save you time, the tool decided these by itself. Check them, and change any that are wrong.'; } },
      { id: 'changed', title: 'What you changed', el: function () { return $('sumChanged'); },
        text: function () { return 'Everything you filled in, skipped or removed, and the rows the tool combined. To undo something, go Back to its screen.'; } }
    ]
  };
  function nextButton(id) { return id === 'summary' ? $('fixCreate') : $('fixSave'); }
  function sideParts(id) {
    return SIDE_TIPS[id].filter(function (p) { var el = p.el(); return visible(el) && el.offsetHeight > 10; });
  }
  /** The part of the window between its top and its button bar. */
  function viewBand() {
    return { top: Math.max(0, $('fixDialog').getBoundingClientRect().top), bottom: $('fixDialog').querySelector('.fix-foot').getBoundingClientRect().top };
  }
  function inView(el) {
    var r = el.getBoundingClientRect(), v = viewBand();
    return r.top < v.bottom - 70 && r.bottom > v.top + 50;
  }
  function partById(id, partId) { return sideParts(id).filter(function (p) { return p.id === partId; })[0] || null; }
  function unseenParts(id) { return sideParts(id).filter(function (p) { return !tour.side[id].seen[p.id]; }); }
  function showPart(id, p) { tour.side[id].seen[p.id] = true; tour.side[id].cur = p.id; }

  /** "Got it" on a screen's main tip: carry on beside the window. */
  function startSide(id) {
    tour.side[id] = { seen: {}, cur: 'more' };
    var p = sideParts(id).filter(function (x) { return inView(x.el()); })[0];
    if (p) {
      showPart(id, p);
      if (p.el().getBoundingClientRect().top < viewBand().top + 8) p.el().scrollIntoView({ block: 'start', behavior: 'instant' });
    }
    hideTip();
  }
  /** Next on the card: the next part, scrolled into view; after the last one, the button. */
  function sideNext() {
    var id = windowStepId(), st = tour.side[id];
    if (!st) return;
    var parts = sideParts(id), at = -1;
    parts.forEach(function (p, i) { if (p.id === st.cur) at = i; });
    if (st.cur === 'save') st.cur = 'done';
    else {
      // The next part; after the last one, any that was jumped over.
      var p = parts.filter(function (x, i) { return i > at && !st.seen[x.id]; })[0] || unseenParts(id)[0];
      if (!p) st.cur = 'save';
      else {
        showPart(id, p);
        var r = p.el().getBoundingClientRect(), v = viewBand();
        if (r.top < v.top + 8 || r.bottom > v.bottom - 8) p.el().scrollIntoView({ block: 'start', behavior: 'instant' });
      }
    }
    updateSide();
  }
  function closeSide() { var st = tour.side[windowStepId()]; if (st) st.cur = 'closed'; updateSide(); }

  /** Works out which card belongs beside the window now, and shows it. */
  function updateSide() {
    var id = tour.running && tour.cur < 0 ? windowStepId() : null;
    var st = id && SIDE_TIPS[id] ? tour.side[id] : null;
    Array.prototype.forEach.call($('fixDialog').querySelectorAll('.tour-outline'), function (el) { el.classList.remove('tour-outline'); });
    $('fixSave').classList.toggle('nudged', !!st && id !== 'summary');
    $('fixCreate').classList.toggle('nudged', !!st && id === 'summary');
    if (st) {
      var cur = partById(id, st.cur), vTop = viewBand().top;
      var left = unseenParts(id), near = left.filter(function (p) { return inView(p.el()); });
      // (best one whose heading can be seen, not just its last lines)
      var fresh = near.filter(function (p) { return p.el().getBoundingClientRect().top >= vTop - 10; })[0] || near[0];
      // A part stays on show while its heading is in view; once that has scrolled away, the first
      // new part that comes into view takes over.
      if (!cur || !inView(cur.el()) || (fresh && cur.el().getBoundingClientRect().top < vTop - 10)) {
        if (fresh) showPart(id, fresh);
        else if (left.length && st.cur !== 'closed') st.cur = 'more';   // also a part that has just appeared
        else if (st.cur !== 'done' && st.cur !== 'closed') st.cur = 'save';
      }
    }
    var on = !!st && st.cur !== 'closed' && st.cur !== 'done';
    $('saveTip').classList.toggle('hidden', !on);
    if (on) {
      var step = TOUR_STEPS[tourIndex(id)], part = partById(id, st.cur), last = st.cur === 'save';
      var title, html;
      if (part) { title = part.title; html = esc(part.text()); part.el().classList.add('tour-outline'); }
      else if (last) {
        title = 'When you are done';
        html = 'Click <b>' + esc(nextButton(id).textContent.replace(/\s*→\s*$/, '')) + '</b> to go to the next step.';
      } else {
        var up = unseenParts(id)[0].el().getBoundingClientRect().top < viewBand().top;
        title = 'There is more ' + (up ? 'above' : 'below');
        html = 'When you are done here, scroll ' + (up ? 'up' : 'down') + ' to the next part, or click Next.';
      }
      $('saveTipCount').textContent = 'Step ' + (tourSteps().indexOf(step) + 1) + ' of ' + tourSteps().length;
      $('saveTipTitle').textContent = title;
      if ($('saveTipText').innerHTML !== html) $('saveTipText').innerHTML = html;
      $('saveTipOk').textContent = last ? 'Got it' : 'Next →';
    }
    placeSide();
  }
  /** While the tour is on, the window moves left if that makes room for the card on its right. */
  function placeWindow() {
    var d = $('fixDialog'), W = window.innerWidth, room = 250 + 16 + 12;
    var dw = d.open ? d.offsetWidth : 0;
    var shift = tour.running && dw && W - dw >= room + 12 && (W - dw) / 2 < room;
    d.style.marginLeft = shift ? (W - room - dw) + 'px' : '';
    d.style.marginRight = shift ? 'auto' : '';
    return W - dw >= room + 12;
  }
  /** Puts the card to the right of the window, level with what it is about; on a narrow screen,
      inside the window above its buttons (or above the part, if it would cover it). */
  function placeSide() {
    var right = placeWindow(), card = $('saveTip');
    if (card.classList.contains('hidden') || !$('fixDialog').open) return;
    var id = windowStepId(), st = tour.side[id];
    if (!st) return;
    var W = window.innerWidth, H = window.innerHeight, edge = 12, v = viewBand();
    var cw = card.offsetWidth, ch = card.offsetHeight;
    var part = partById(id, st.cur), b = nextButton(id).getBoundingClientRect();
    var left, top, aim;
    if (right) {
      left = $('fixDialog').getBoundingClientRect().right + 16;
      if (part) {
        var r = part.el().getBoundingClientRect(), t = Math.max(r.top, v.top), m = (t + Math.min(r.bottom, v.bottom)) / 2;
        aim = Math.min(t + 30, m); top = aim - 30;
      } else { aim = b.top + b.height / 2; top = aim - ch + 36; }
    } else {
      left = b.right - cw; top = b.top - ch - 18; aim = b.left + b.width / 2;
      if (part) {
        var pr = part.el().getBoundingClientRect();
        if (pr.bottom > top && pr.top - ch - 14 >= edge) top = pr.top - ch - 14;
      }
    }
    left = Math.max(edge, Math.min(left, W - cw - edge)); top = Math.max(edge, Math.min(top, H - ch - edge));
    card.classList.toggle('right', right && st.cur !== 'more');
    card.classList.toggle('above', !right && st.cur === 'save');
    card.style.left = left + 'px'; card.style.top = top + 'px';
    card.style.setProperty('--arrow', Math.max(16, Math.min(aim - (right ? top : left), (right ? ch : cw) - 16)) + 'px');
  }
  $('saveTipOk').addEventListener('click', sideNext);
  $('saveTipSkip').addEventListener('click', function () { tourSkip(); });
  function tipId() { return tour.cur < 0 ? null : TOUR_STEPS[tour.cur].id; }
  /** The steps of this tour: the upload log's only when the log is shown after an upload. */
  function tourSteps() { 
    var loaded = fileLoaded();
    return TOUR_STEPS.filter(function (s) {
      if (tour.shown[s.id]) return true;
      if (s.id === 'log') return logEnabled();
      if (s.id === 'check') return !loaded || choiceApps().length > 0;      // who fills in what
      if (s.id === 'fill') return loaded && checkRows().length > 0;         // only with something to fill in
      return true;
    });
  }
  /** The upload log has finished: point at "Review Data" (not if the file could not be read). */
  function tourOnLog() {
    if (tour.running && !tour.shown.log && $('logDialog').open && log.finished && !log.failed) showTip(tourIndex('log'));
  }
  /** Opens the finished log again (Back from Please check, or a tour restarted with a file loaded). */
  function tourToLog() {
    state.autoWizard = true;   // "Review Data" opens the window
    tour.shown.log = false;
    openLogDialog();
    finishLog();
  }
  /** A window screen has just been drawn: show its tip the first time, while the tour is on. */
  function tourOnScreen() {
    updateSide();
    if (!tour.running || tipId() === 'log') return;
    var id = windowStepId();
    if (!id) { if (tour.cur > 0) hideTip(); return; }
    if (tour.shown[id]) { if (tour.cur > 0 && TOUR_STEPS[tour.cur].id !== id) hideTip(); return; }
    showTip(tourIndex(id));
  }
  function showTip(i) {
    var s = TOUR_STEPS[i];
    tour.cur = i;
    tour.shown[s.id] = true;
    // Inside the window, the tip must be part of it (the window is above the page and blocks it).
    var holder = s.id === 'log' ? $('logDialog') : i > 0 && $('fixDialog').open ? $('fixDialog') : document.body;
    if ($('tour').parentNode !== holder) holder.appendChild($('tour'));
    if (i === 0) showView('report');
    $('tourCount').textContent = 'Step ' + (tourSteps().indexOf(s) + 1) + ' of ' + tourSteps().length;
    $('tourTitle').textContent = s.title;
    $('tourText').textContent = s.text();
    $('tourNext').textContent = s.next ? s.next() : 'Got it →';
    $('tourBack').disabled = i === 0;
    $('tour').classList.remove('hidden');
    updateSide();   // the card beside the window is put away while a tip is open
    var el = s.target();
    // Jump, don't glide (the page scrolls smoothly otherwise), so the highlight and card are in place at once.
    if (el) el.scrollIntoView({ block: i === 0 ? 'center' : 'nearest', behavior: 'instant' });
    placeTour();
    setTimeout(placeTour, 60);
    setTimeout(function () { $('tourNext').focus(); }, 0);
  }
  /** Darkens everything but the element, rings it, and puts the card next to it. */
  function placeTour() {
    if (tour.cur < 0) return;
    var el = TOUR_STEPS[tour.cur].target();
    var W = window.innerWidth, H = window.innerHeight, pad = 6;
    var r = el && visible(el) ? el.getBoundingClientRect() : null;
    var box = r ? { l: Math.max(0, r.left - pad), t: Math.max(0, r.top - pad), r: Math.min(W, r.right + pad), b: Math.min(H, r.bottom + pad) }
      : { l: W / 2, t: H / 2, r: W / 2, b: H / 2 };
    var sh = $('tour').querySelectorAll('.tour-shade');
    function at(n, l, t, w, h) { var st = sh[n].style; st.left = l + 'px'; st.top = t + 'px'; st.width = Math.max(0, w) + 'px'; st.height = Math.max(0, h) + 'px'; }
    at(0, 0, 0, W, box.t);                          // above
    at(1, 0, box.b, W, H - box.b);                  // below
    at(2, 0, box.t, box.l, box.b - box.t);          // left
    at(3, box.r, box.t, W - box.r, box.b - box.t);  // right
    var ring = $('tour').querySelector('.tour-ring').style;
    ring.display = r ? '' : 'none';
    ring.left = box.l + 'px'; ring.top = box.t + 'px'; ring.width = (box.r - box.l) + 'px'; ring.height = (box.b - box.t) + 'px';
    var card = $('tour').querySelector('.tour-card');
    // Beside the window if there is room (a little narrower if need be), so it covers nothing.
    var gap = 14, beside = tour.cur > 0 && r ? W - 12 - (box.r + gap) : 0;
    card.style.width = beside >= 240 && beside < 360 ? beside + 'px' : '';
    var cw = card.offsetWidth, ch = card.offsetHeight, left, top;
    if (!r) { left = (W - cw) / 2; top = (H - ch) / 2; }
    else if (box.r + gap + cw <= W - 12 && (box.r - box.l < W / 2 || beside >= 240)) { left = box.r + gap; top = box.t; }     // to the right
    else if (box.b + gap + ch <= H - 12) { left = box.l; top = box.b + gap; }                              // below
    else if (box.t - gap - ch >= 12) { left = box.l; top = box.t - gap - ch; }                            // above
    else { left = W - cw - 24; top = H - ch - 24; }                                                       // over a big element: bottom right
    card.style.left = Math.max(12, Math.min(left, W - cw - 12)) + 'px';
    card.style.top = Math.max(12, Math.min(top, H - ch - 12)) + 'px';
  }
  window.addEventListener('resize', function () { updateSide(); placeTour(); });
  window.addEventListener('scroll', function () {
    placeTour();
    placeSide();
    clearTimeout(tour.scrollTimer);   // a new part may have come into view: look when the scrolling stops
    tour.scrollTimer = setTimeout(updateSide, 150);
  }, true);
  // An answer can bring up a new part (a manager chosen: a box for their address).
  $('fixBody').addEventListener('change', function () { setTimeout(updateSide, 0); });

  $('tourNext').addEventListener('click', function () {
    var i = tour.cur;
    if (i === TOUR_STEPS.length - 1) { tourEnd(); toast('That\'s the whole tour.' + tourAgainText()); return; }
    if (tipId() === 'log') { $('logClose').click(); return; }
    if (SIDE_TIPS[tipId()]) { startSide(tipId()); return; }
    hideTip();
    // Step 1: with a file loaded, carry on in the window; with none, the next tip shows after the upload.
    // A restarted tour opens the window at its first screen, so every tip can be seen (answers are kept).
    if (i === 0 && fileLoaded()) {
      wiz.summary = false; wiz.sending = false; wiz.returnTo = null; wiz.history = []; wiz.phase = 'choose'; wiz.cat = nextCat(null);
      if (logEnabled() && log.steps.length) tourToLog(); else openWizard();
    }
  });
  // Back: the window goes back a screen and shows that screen's tip; from the first
  // screen, back to the upload log (or to step 1 if the log is switched off).
  $('tourBack').addEventListener('click', function () {
    var i = tour.cur;
    if (i <= 0) return;
    for (var j = 0; j <= i; j++) { tour.shown[TOUR_STEPS[j].id] = false; delete tour.side[TOUR_STEPS[j].id]; }
    var id = TOUR_STEPS[i].id;
    hideTip();
    if (id === 'send') { wiz.sendIdx = 0; sendBack(); return; }
    if (id === 'fill' && choiceApps().length) { wizardBack(); return; }
    if (id !== 'check' && id !== 'log' && wiz.history.length) { wizardBack(); return; }
    closeWizard();
    if (id !== 'log' && logEnabled() && log.steps.length) { tourToLog(); return; }
    if ($('logDialog').open) $('logDialog').close();
    showTip(0);
  });
  function tourAgainText() {
    return tourOff() ? ' "Take the tour" at the top right shows it again' : ' It shows again next time you open the page; you can switch it off in ⚙ Settings';
  }
  function tourSkip() { tourEnd(); toast('Tour skipped.' + tourAgainText()); }
  $('tourSkip').addEventListener('click', tourSkip);
  document.addEventListener('keydown', function (e) {
    // Esc closes the card on the save button first, not the window with what is typed in it.
    if (e.key === 'Escape' && tour.cur < 0 && $('fixDialog').open && !$('saveTip').classList.contains('hidden')) { e.preventDefault(); e.stopPropagation(); closeSide(); return; }
    if (tour.cur < 0) return;
    // Esc skips the tour (and does not close the window behind it).
    if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); tourSkip(); }
  }, true);
  $('fixDialog').addEventListener('cancel', function (e) { if (tour.cur > 0) e.preventDefault(); });
  // "close" comes a moment later, when the next tip may already be on show in the other window.
  $('fixDialog').addEventListener('close', function () {
    if (tour.cur > 0 && tipId() !== 'log') hideTip();
    keepTyped();   // Esc or the corner button: what was typed is kept (QA R5-4)
  });
  $('logDialog').addEventListener('close', function () { if (tipId() === 'log') hideTip(); });
  $('tourBtn').addEventListener('click', tourStart);
  /** A file was chosen while step 1 was on show: step aside (the next tip shows in the window). */
  function tourOnUpload() { if (tour.cur === 0) hideTip(); }
  $('tourEvery').checked = !tourOff();
  $('tourEvery').addEventListener('change', function (e) {
    try { localStorage.setItem(TOUR_OFF_KEY, e.target.checked ? '0' : '1'); } catch (err) { /* not saved */ }
    if (!e.target.checked) tourEnd();   // a tour still waiting for an upload stops too
  });
  // Every time the page opens (decision 58), unless switched off in Settings.
  if (!tourOff()) setTimeout(tourStart, 400);

  render();
})();
