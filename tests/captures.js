const {chromium}=require('playwright');(async()=>{const b=await chromium.launch({args:['--use-gl=swiftshader','--enable-webgl','--ignore-gpu-blocklist']});
const o=__dirname+'/captures/';
for(const [n,w,h] of [['d',1300,820],['m',400,820]]){const p=await b.newPage({viewport:{width:w,height:h}});p.on('pageerror',e=>console.log(n,'ERR',e.stack.slice(0,400)));p.on('console',m=>m.type()=='error'&&console.log(n,m.text().slice(0,200)));
await p.goto('http://localhost:8123/index.html');await p.waitForSelector('#load',{state:'hidden',timeout:60000});await p.click('.opt >> nth=0');await p.waitForTimeout(3500);await p.screenshot({path:o+n+'1.png'});
await p.click('.row >> nth=4');await p.waitForTimeout(3500);await p.screenshot({path:o+n+'2.png'});
console.log(n,await p.evaluate(()=>[document.documentElement.scrollWidth,innerWidth]));
if(n=='d'){await p.click('#ride');await p.waitForTimeout(9000);await p.screenshot({path:o+'d3.png'});await p.click('#ride');await p.click('#v2');await p.click('#all');await p.click('#ideas');await p.waitForTimeout(3500);await p.screenshot({path:o+'d4.png'});}
await p.close()}await b.close()})()
