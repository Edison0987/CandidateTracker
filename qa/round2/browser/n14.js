const path = require('path'); const os = require('os');
const { launch, openPage, sleep } = require('./cdp');
(async () => {
  const ROOT = path.resolve(__dirname, '../../..');
  const { proc, port } = await launch(path.join(os.tmpdir(), 'qa-n14'), 9335);
  const page = await openPage(port, 'file:///' + path.join(ROOT, 'index.html').replace(/\\/g, '/'));
  await page.waitFor('document.readyState==="complete"');
  await page.eval(`localStorage.clear(); localStorage.setItem('stuckCandidates.showUploadLog','0'); true`);
  await page.send('Page.reload'); await sleep(400);
  await page.eval(`(()=>{const i=document.getElementById('reportDate'); i.value='2026-12-01'; i.dispatchEvent(new Event('change',{bubbles:true})); return true})()`);
  await page.upload('#file', path.join(__dirname, 'tmp', 'old-future-dates.csv')); await sleep(700);
  const title = await page.eval(`document.getElementById('fixTitle').textContent`);
  const names = await page.eval(`[...document.querySelectorAll('#fixBody tr[data-key]')].map(t => t.cells[0].textContent.slice(0, 20))`);
  const review = await page.eval(`[...document.querySelectorAll('#reviewTable tr')].slice(1).map(t => t.cells[0].textContent.slice(0, 12))`);
  console.log(JSON.stringify({ firstScreen: title, rowsOnDateScreen: names, needsHumanCheck: review }));
  await page.screenshot(path.join(__dirname, 'shots', 'N14-old-future-dates.png'));
  page.close(); proc.kill();
})();
