const fs=require('fs'),C=require('../../../src/core'),log=console.log,assert=require('assert'),H='Candidate Name,Email,Job Title,Hiring Manager,Status,Status Date,Assessment Score\n',run=(s,o)=>C.analyze(s,{guess:true,askManager:true,reportDate:'2026-12-01',...o});
let seed=51,rand=n=>(seed=seed*16807%2147483647)%n,pick=a=>a[rand(a.length)],n=0,checks=0;
function check(r){
const rows=C.managerBreakdown(r),c=r.counts;assert(!r.fatal);assert.equal(c.applications,c.closed+c.stuck+c.review+c.onTrack);
let total=0;for(const m of rows){assert.equal(m.inFile-m.removed-m.combined+m.movedIn-m.movedOut,m.finished+m.review+m.onTrack+m.stuck);total+=m.inFile;checks++}
assert.equal(total,c.dataRows);const lines=r.applications.flatMap(a=>a.allRecords.map(x=>x.line)).concat(r.removed.map(x=>x.line));assert.equal(new Set(lines).size,c.dataRows);
for(const m of r.managers){for(const a of [...m.stuck,...m.onTrack,...m.review])assert.equal(C.managerKey(a.assignedManager),m.key);assert.equal(rows.find(x=>x.key===m.key).stuck,m.stuck.length)}
n++;return rows}
for(const file of ['data/sample.csv','tests/fixtures/messy.csv',...fs.readdirSync('data/owner-tests').filter(f=>f.endsWith('.csv')).map(f=>'data/owner-tests/'+f),...Array(100).fill('')]){
let s=file?fs.readFileSync(file,'utf8'):H+Array.from({length:100},()=>{let i=rand(65);return ['P'+i,'p'+i+'@example.com','Job',pick(['','Dana','Mike']),pick(['','On Hold','Rejected','New candidate','Offer Sent','Rejectd']),pick(['2026-11-30','','11/12/26','2026-10-01','2026-02-29']),pick(['',101,90])].join(',')}).join('\n');
let r=run(s),rows=check(r);if(file){log(file,rows.map(m=>[m.name,m.inFile,m.combined,m.stuck,m.review,m.onTrack,m.finished]),[r.counts.stuck,r.counts.review,r.counts.onTrack,r.counts.closed]);if(file.includes('sample'))for(const k of ['stuck','on-track','closed'])log(k,r.applications.filter(a=>a.outcome===k).map(a=>a.line).sort((a,b)=>a-b).join(','));for(let m of r.managers)log(m.name,C.buildEmail(m,r.reportDate,{}).body.split('\n').filter(x=>/Bea Lake|Hal Ito|Ray Ru/.test(x)))}
let o={assignments:{},overrides:{},removedLines:{}};for(let a of r.applications){if(!a.assignedManager)o.assignments[a.key]='Test Manager';if(!a.date)o.overrides[a.key]={date:'2026-11-30'}}
check(run(s,o));for(let a of r.applications)if(rand(5)===0)o.removedLines[a.line]=true;check(run(s,o));check(run(s,{...o,reportDate:'2026-11-15'}))}
log(n,checks)
let line=(status,d='2026-11-01',m='Dana Wu',job='Tech',email='a@example.com')=>['Ada',email,job,m,status,d,''].join(','),test=(rows,o)=>run(H+rows.join('\n'),o);
for(let [first,last,d] of [['Rejected','New candidate'],['Hired','New candidate'],['Withdrawn','New candidate'],['Hired','Rejected'],['Offer Sent','New candidate'],['Offer Sent','New candidate',''],['Offer Sent','New candidate','2026-11-20']]){
let pair=[line(first,d),line(last,'2026-11-20','Mike Torres')],a=test(pair).applications[0],o={rowChoices:{[a.key]:3}},b=test(pair,o).applications[0],c=test(pair,{...o,removedLines:{3:true}}).applications[0];log(first,last,d,a.line,a.assignedManager,a.outcome,'change',b.line,b.assignedManager,b.outcome,'delete',c.line,c.notes)}
for(const rows of [[line('Offer Sent','12 Nov 2026'),line('Offer Sent','11/12/2026')],Array(2).fill(line('Offer Sent',undefined,undefined,'TBD')),[line('Offer Sent',undefined,'dana wu')],[line('Offer Sent',undefined,'"Mike Torres, Jr."')]]){let r=test(rows);log(rows[0],r.applications.length,r.applications[0].conflict,r.applications[0].notes,C.buildEmail(r.managers[0],r.reportDate,{}).body.slice(0,20))}
log(run('sep=,\n'+H+line('Offer Sent')).fatal);
let pair=[line('New candidate','','','Tech',''),line('Assessment Completed','2026-11-28','','Tech','')], [a,b]=test(pair).applications;
let r=test(pair,{cellEdits:{2:{email:'a@example.com'},3:{email:'a@example.com'}},overrides:{[a.key]:{date:'2026-11-03'},[b.key]:{score:'82'}},assignments:{[a.key]:'Dana Wu'}});log(r.applications.map(x=>[x.lines,x.line,x.date,x.scoreRaw,x.assignedManager,x.notes]))
