for(const app of ['gmail','outlookweb','outlook','applemail','save','copy']){
log(app);await start(row);await L('.em-in').fill('dana@example.com');await click('#fixSave');await click('#fixCreate');await p.evaluate(x=>window.refuse=x,app==='copy');await click('#sendNow');await click('[data-app='+app+']');
if(await vis('#folderDialog')){await click('#folderCancel');log('cancel',await txt('#fixSteps'));await click('#sendNow');await click('#folderNo')}
await wt(580);log(await txt('#fixSteps'),await txt('#toast'),await txt('#webGuideNote'));for(const s of ['#webGuideDone','#emlTipOk'])if(await vis(s))await click(s);await click('#fixCreate');log((await txt('#fixBody')).slice(0,175))
}
