const {chromium}=require('playwright'),{pathToFileURL}=require('url');
(async()=>{
let b=await chromium.launch({channel:'msedge',headless:true,args:['--mute-audio']});
try{
const p=await b.newPage({viewport:{width:1340,height:840}});
p.setDefaultTimeout(3500);
p.on('pageerror',e=>console.log(e.stack?.slice(0,500)));p.on('console',msg=>console.log(msg.text().slice(0,250)));
await p.goto(pathToFileURL('build/tests/host/studio.html').href);await p.waitForTimeout(400);
console.log(await p.title(),await p.locator('body').innerText().then(x=>x.slice(0,520)));
await p.screenshot({path:'build/tests/day.png'});
await p.keyboard.press('Tab');await p.keyboard.down('Alt');await p.waitForTimeout(540);
await p.screenshot({path:'build/tests/keyboard.png'});await p.keyboard.up('Alt');
await p.click('#theme');await p.click('#reveal');await p.fill('#en','Is this the last train to the coast?');await p.fill('#zh','这是去海边的最后一班火车吗？');
await p.waitForTimeout(360);
await p.screenshot({path:'build/tests/night.png'});
for(let [width,height] of [[1280,720],[1024,720],[900,675],[390,844],[320,700]]){
 await p.setViewportSize({width,height});await p.waitForTimeout(80);
 console.log(width,height,await p.evaluate(()=>[document.body.scrollWidth,document.body.scrollHeight,[...document.querySelectorAll('div,button')].filter(x=>x.offsetWidth&&x.scrollWidth>x.offsetWidth+1).map(x=>x.id).slice(0,20)]));
}
}finally{await b.close()}
})().catch(e=>{console.error(String(e).slice(0,500));process.exitCode=1});
