const {chromium}=require('playwright');(async()=>{const b=await chromium.launch({args:['--use-gl=swiftshader','--enable-webgl','--ignore-gpu-blocklist']});
const o=__dirname+'/captures/';const p=await b.newPage({viewport:{width:1300,height:820}});p.on('pageerror',e=>console.log('ERR',e.stack.slice(0,400)));
await p.addInitScript(()=>{const M={},subs=[];window.M=M;window.writes=[];const snap=(k)=>({id:k.split('/').pop(),exists:!!M[k],data:()=>M[k],metadata:{fromCache:false}});
const fire=k=>subs.forEach(s=>s(k));const col=c=>({docs:Object.keys(M).filter(k=>k.startsWith(c+'/')).map(snap),metadata:{fromCache:false}});
window.remote=(k,v)=>{v?M[k]=v:delete M[k];fire(k)};
const db={doc:k=>({set:async v=>{await new Promise(r=>setTimeout(r,30));writes.push(k);remote(k,JSON.parse(JSON.stringify(v)))},delete:async()=>{writes.push('-'+k);remote(k)},onSnapshot:f=>{subs.push(x=>x===k&&f(snap(k)));setTimeout(()=>f(snap(k)),20)}}),
collection:c=>({onSnapshot:f=>{subs.push(x=>x.startsWith(c+'/')&&f(col(c)));setTimeout(()=>f(col(c)),30)}})};window.claude={use:async n=>n=='db'?db:null}});
const ok=(n,v)=>console.log(v?'ok  ':'FAIL',n);const M=()=>p.evaluate(()=>M);const W=ms=>p.waitForTimeout(ms);
await p.goto('http://localhost:8123/index.html');await p.waitForSelector('#load',{state:'hidden',timeout:60000});
ok('vide: rien ecrit',(await p.evaluate(()=>writes.length))===0);
await p.click('.opt >> nth=1');await W(2200);let m=await M();ok('boucle 18 jours',Object.keys(m).filter(k=>k.startsWith('days/')).length===18);await p.screenshot({path:o+'e1.png'});
await p.click('#mod');await p.click('.opt >> nth=0');await p.waitForFunction(()=>Object.keys(M).filter(k=>k.startsWith('days/')).length===13,null,{timeout:9000}).catch(()=>{});m=await M();ok('alpes 13 jours',Object.keys(m).filter(k=>k.startsWith('days/')).length===13);await p.screenshot({path:o+'e2.png'});
await p.click('.row >> nth=6');await W(300);const id=await p.evaluate(()=>document.querySelector('.day.on').dataset.id);
await p.fill('#f-act','Brasserie <b>saké</b>');await p.keyboard.press('Enter');await W(200);m=await M();ok('activité',m['days/'+id].acts.at(-1).t==='Brasserie <b>saké</b>');ok('focus gardé',await p.evaluate(()=>document.activeElement.id)==='f-act');
await p.fill('#f-night','Chez Hana');await W(900);m=await M();ok('nuit',m['days/'+id].night==='Chez Hana');
await p.click('#f-stop');await p.fill('#f-stop','kanaz');await p.click('.sug button >> nth=0');await W(300);m=await M();ok('étape',m['days/'+id].stops.join()==='takayama,kanazawa');
await p.click('.chip .mv');await W(200);m=await M();ok('ordre',m['days/'+id].stops.join()==='kanazawa,takayama');
await p.click('#undo');await p.click('#undo');await W(300);m=await M();ok('annuler x2',m['days/'+id].stops.join()==='takayama');
await p.fill('#f-stop','Café Momo');await p.click('.sug button >> text=Placer');await W(1500);await p.mouse.click(500,350);await W(400);m=await M();const pl=Object.entries(m).find(([k])=>k.startsWith('places/'));console.log(pl);ok('lieu posé',pl&&pl[1].name==='Café Momo');
await p.focus('#f-note');await p.keyboard.type('abc');await p.evaluate(i=>{const k='days/'+i;const c=JSON.parse(JSON.stringify(M['days/'+Object.keys(M).filter(k=>k.startsWith('days/'))[0].slice(5)]));const k0=Object.keys(M).filter(k=>k.startsWith('days/'))[0];c.title='Modifié par Claude';remote(k0,c)},id);await W(1200);m=await M();ok('note gardée malgré modif distante',m['days/'+id].note.includes('abc'));ok('modif distante visible',(await p.textContent('.row >> nth=0')).includes('Modifié par Claude'));
await p.click('text=Plus tard');await W(300);ok('déplacé',await p.evaluate(()=>[...document.querySelectorAll('.day')].findIndex(x=>x.classList.contains('on')))===7);
await p.click('[data-do=after]');await W(300);await p.click('[data-do=delday]');await W(300);m=await M();ok('ajout+suppr',Object.keys(m).filter(k=>k.startsWith('days/')).length===13);
const n=await p.evaluate(()=>writes.length);await W(1500);ok('pas de boucle d\'écriture',n===await p.evaluate(()=>writes.length));
await p.click('.row >> nth=4');await W(1800);await p.screenshot({path:o+'e3.png'});await b.close()})()
