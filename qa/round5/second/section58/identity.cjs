const C=require('../../../../src/core'),H='Candidate Name,Email,Job Title,Hiring Manager,Status,Status Date,Assessment Score\n';
const row=(name='Alex Lee',email='not-an-email',job='Tech',mgr='Dana Wu',status='Offer Sent',date='2026-11-01')=>[name,email,job,mgr,status,date,''].join(',');
function test(label,rows,opt={}){const r=C.analyze(H+rows.join('\n'),{reportDate:'2026-12-01',guess:true,askManager:true,...opt});console.log(label,r.applications.map(a=>[a.name,a.lines,a.outcome,a.heldForPick]),'held',r.held.length);for(let m of r.managers)console.log(m.name,C.buildEmail(m,r.reportDate,{}).body.split('\n').filter(x=>/Alex|Shares|Also applied|also applied|Other job|conflict|Bob|held|Mike Torres/.test(x)));return r}
test('broken different names',[row(),row('Bob',undefined,'Tech','Mike Torres')]);
test('broken same name different jobs',[row(),row('Alex Lee',undefined,'Driver','Mike Torres')]);
test('broken same name same job',[row(),row('Alex Lee',undefined,'Tech','Dana Wu','Rejected','2026-11-20')]);
let pair=[row('Alex Lee','alex@example.com'),row('Alex Lee','alex@example.com','Tech','Mike Torres','New candidate','2026-11-20')];
let a=test('ordinary held',pair).applications[0];test('picked',pair,{rowChoices:{[a.key]:3}});
test('held other job',[...pair,row('Alex Lee','alex@example.com','Driver','Chris')]);
test('held common address',[...pair,row('Bob','alex@example.com','Tech','Chris')]);
test('partial pair',[row('Alex Lee',''),row('Alex Lee','','Tech','Mike Torres','New candidate','2026-11-20')],{cellEdits:{2:{email:'alex@example.com'}}});
test('distinct valid addresses',[row('Alex Lee',''),row('Alex Lee','','Tech','Mike Torres','New candidate','2026-11-20')],{cellEdits:{2:{email:'alex@example.com'},3:{email:'other@example.com'}}});
