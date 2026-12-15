const C=require('../../../../src/core'),log=console.log,H='Candidate Name,Email,Job Title,Hiring Manager,Status,Status Date,Assessment Score\n',row=(name='Ada',email='a@example.com',mgr='Dana',status='Offer Sent',dt='2026-11-30',score='')=>[name,email,'Tech',mgr,status,dt,score].join(','),run=(rows,o)=>C.analyze(H+rows.join('\n'),{guess:true,askManager:true,reportDate:'2026-12-01',...o});
function report(label,r){log(label,r.applications.map(a=>[a.name,a.outcome,a.assignedManager,a.conflict]));for(let m of r.managers)log(m.name,C.buildEmail(m,r.reportDate,{}).body)}
for(let status of ['Rejected','Hired','Withdrawn'])for(let dt of ['2026-11-12','2026-11-15','2026-11-16']){let r=run([row('Ada',undefined,'Dana',status,'2026-11-15'),row('Ada',undefined,'Dana','New candidate',dt)]);log(status,dt,r.applications[0].outcome,r.managers.map(m=>C.buildEmail(m,r.reportDate,{}).body.includes('applied again')))}
const extra=[row('Ben','b@example.com'),row('Cat','c@example.com','Mike')];
report('conflict',run([...extra,row(),row('Ada',undefined,'Mike','New candidate','2026-11-20')]));
report('invalid address',run([row('Ada','not-an-email','Dana','Offer Sent','2026-10-11'),row('Bob','not-an-email','Mike','Offer Sent','2026-11-01')]));
report('missing',run([row('Ali',''),row('Bob','bad'),row('','c@example.com'),row('Dee','d@example.com','Dana','Assessment Completed','2026-11-29','105'),row('Ed','e@example.com','Dana',''),row('Flo','f@example.com','Dana','Offer Sent','')]));
let pair=[row('Bea',''),row('Bea','','Dana','New candidate','2026-11-01')];for(let cellEdits of [{},{2:{email:'bea@example.com'}},{2:{email:'bea@example.com'},3:{email:'bea@example.com'}}])report('pair '+Object.keys(cellEdits).length,run(pair,{cellEdits}));

