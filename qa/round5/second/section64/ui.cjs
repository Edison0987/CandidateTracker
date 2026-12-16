const fs=require('fs'),path=require('path'),dir=__dirname;
process.env.TEMP=process.env.TMP=dir;
const pw=require(path.join(process.env.USERPROFILE,'.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright'));
const url=require('url').pathToFileURL(path.resolve('index.html')).href;
const header='Candidate Name,Email,Job Title,Hiring Manager,Status,Status Date,Assessment Score\n',log=console.log,wt=ms=>new Promise(r=>setTimeout(r,ms));
(async()=>{
const b=await pw.chromium.launch({executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:true,downloadsPath:dir,args:['--disable-background-networking']});
try{
let p,L=s=>p.locator(s),click=async s=>{await L(s).click();await wt(70)},txt=(s='#fixDialog')=>L(s).innerText(),vis=s=>L(s).isVisible(),date=async d=>{await L('#fixDate').fill(d);await wt(100)},snap=async()=>log((await txt()).slice(0,380),await L('#fixDialog button:visible,#fixBody input:visible,#fixBody select:visible').evaluateAll(a=>a.slice(0,25).map(e=>e.id||e.outerHTML.slice(0,110))));
async function start(f,app='',tour=false,width=1280,addr=url){
if(p)await p.context().close();p=await b.newPage({viewport:{width,height:800}});p.setDefaultTimeout(2700);
p.on('pageerror',e=>log('ERROR',e.message));p.on('download',d=>{log('download',d.suggestedFilename());d.saveAs(path.join(dir,d.suggestedFilename())).catch(()=>{})});
await p.route('**/*',r=>/^(file:|blob:|http:\/\/127\.0\.0\.1:)/.test(r.request().url())?r.continue():r.abort());
await p.addInitScript(({app,tour})=>{if(!tour){localStorage['stuckCandidates.tourOff']='1';localStorage['stuckCandidates.showUploadLog']='0'}if(app)localStorage['stuckCandidates.sendWith']=app;window.open=u=>{console.log(u);return null};Object.defineProperty(navigator,'clipboard',{value:{writeText:()=>Promise.reject(Error()),write:()=>window.refuse?Promise.reject(Error()):Promise.resolve()}});document.execCommand=()=>!window.refuse},{app,tour});
await p.goto(addr);await L('#reportDate').fill('2026-12-01');if(f)await upload(f)}
async function upload(f){await L('#file').setInputFiles(f.endsWith('.csv')?f:{name:'qa.csv',mimeType:'text/csv',buffer:Buffer.from(header+f)});await L('#fixDialog').waitFor({timeout:30000})}
const row='Ada,a@example.com,Tech,Dana Wu,Offer Sent,2026-11-01,',blank=row.replace('2026-11-01',''),sample='data/sample.csv',messy='tests/fixtures/messy.csv';
await eval('(async()=>{'+fs.readFileSync(path.join(dir,process.argv[2]||'case.js'),'utf8')+'})()')
}finally{await b.close()}
})()

