const C=require('../../../src/core'),X=require('../../../src/export'),log=console.log,run=(rows,o)=>C.analyze('Candidate Name,Email,Job Title,Hiring Manager,Status,Status Date,Assessment Score\n'+rows.join('\n'),{guess:true,askManager:true,reportDate:'2026-12-01',...o}),row='A,a@example.com,Job,Dana Wu,Offer Sent,2026-11-01,',model=r=>C.emailModel(r.managers[0],r.reportDate,{});
let pair=['12 Nov 2026','11/12/2026'].map(d=>row.replace('2026-11-01',d)),a=run(pair).applications[0];log('different dates',a.autoConflict,a.notes,a.line,run(pair).counts);
let x=[row.replace('Offer Sent','Assessment Completed').replace('11-01','11-30')],r=run(x,{overrides:{[run(x).applications[0].key]:{scoreFlag:'retake'}}});log('retake',r.applications[0].overdueDays,model(r).stuck[0].overdue);
let m=model(run([row.replace('Dana Wu','"Dana ""D"" Wu"')]));log(X.buildEml(m,'png',{width:10,height:10},'pdf','Report '+m.managerName+'.pdf',btoa).split('\n').filter(x=>x.includes('filename')));
for(let i of [36,60]){let pdf=X.buildPdf(model(run(Array.from({length:i},(_,j)=>row.replace('Job','Office Assistant Department '+j)))));log(i,pdf.pages,Math.min(...[...pdf.data.matchAll(/ (-?[\d.]+) Td /g)].map(x=>+x[1])))}
for(const s of [row.replace('Offer Sent','On Hold'),row+',extra']){let r=run([row.replace('A,a','B,b'),s]);log(r.applications.map(a=>[a.name,a.outcome,a.malformed,a.assignedManager]),model(r).reviewLine)}
let test=run([row.replace('Offer Sent','New candidate').replace('11-01','11-30')]);log('on track',C.buildEmail(test.managers[0],test.reportDate,{}).body)

