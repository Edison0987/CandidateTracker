// TEMPORARY, for a recording. Used only by index-timer.html. To remove: delete both files.
// Starts when a file is uploaded; stops by itself on "You have completed the process".
(function () {
  'use strict';
  var started = 0, ended = 0;
  var box = document.createElement('div');
  box.id = 'tempTimer';
  box.style.cssText = 'position:fixed;left:16px;bottom:16px;z-index:2147483647;background:#1d2430;color:#fff;border-radius:10px;' +
    'padding:10px 14px;font:600 14px "Segoe UI",Arial,sans-serif;box-shadow:0 4px 16px rgba(0,0,0,.35);text-align:left;line-height:1.3';
  box.innerHTML = '<div id="ttLabel" style="font-size:12px;font-weight:400;opacity:.85"></div>' +
    '<div id="ttTime" style="font-size:28px;font-variant-numeric:tabular-nums">00:00.0</div>' +
    '<button type="button" id="ttStop" style="font-size:12px;padding:2px 10px;margin-right:6px">Stop</button>' +
    '<button type="button" id="ttReset" style="font-size:12px;padding:2px 10px">Reset</button>';
  function $(id) { return box.querySelector('#' + id); }
  function start() { started = performance.now(); ended = 0; draw(); }
  function stop() { if (started && !ended) ended = performance.now(); draw(); }
  function text(ms) {
    var t = Math.floor(ms / 100), m = Math.floor(t / 600), s = Math.floor(t / 10) % 60;
    return (m < 10 ? '0' : '') + m + ':' + (s < 10 ? '0' : '') + s + '.' + t % 10;
  }
  function draw() {
    // An open window locks the rest of the page, so the timer moves into it to stay visible and clickable.
    var open = document.querySelectorAll('dialog[open]'), host = open.length ? open[open.length - 1] : document.body;
    if (box.parentNode !== host) host.appendChild(box);
    var done = document.getElementById('doneNote');
    if (started && !ended && done && !done.classList.contains('left') && document.getElementById('fixDialog').open) ended = performance.now();
    $('ttLabel').textContent = !started ? 'Starts when you upload a file' : ended ? 'Finished' : 'Timing…';
    $('ttTime').textContent = text(started ? (ended || performance.now()) - started : 0);
    $('ttTime').style.color = ended ? '#7ee2a0' : '#fff';
    $('ttStop').style.display = started && !ended ? '' : 'none';
    $('ttReset').style.display = started ? '' : 'none';
  }
  $('ttStop').addEventListener('click', stop);
  $('ttReset').addEventListener('click', function () { started = ended = 0; draw(); });
  // Before the tool's own handlers, so reading the file is part of the time.
  document.addEventListener('change', function (e) { if (e.target.id === 'file' && e.target.files.length) start(); }, true);
  document.addEventListener('drop', function (e) {
    if (e.target.closest && e.target.closest('#drop') && e.dataTransfer && e.dataTransfer.files.length) start();
  }, true);
  setInterval(draw, 100);
  draw();
})();
