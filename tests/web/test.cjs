const {chromium}=require('playwright'),{pathToFileURL}=require('url'),fs=require('fs'),assert=require('assert/strict');
(async()=>{
const browser=await chromium.launch({channel:'msedge',headless:true,args:['--mute-audio']});
try{
const page=await browser.newPage({viewport:{width:1366,height:800},acceptDownloads:true});
const err=[];
page.on('pageerror',e=>err.push(String(e)));
page.on('console',m=>{if(m.type()==='error')console.log(m.text().slice(0,160))});
page.setDefaultTimeout(4000);
const click=async id=>{
 if(['round','export','keys','tracks'].includes(id)&&!await page.isVisible('#actions'))await page.click('#more');
 return page.click('#'+id);
},key=k=>page.keyboard.press(k),sleep=t=>page.waitForTimeout(t);
const see=async id=>await page.isVisible('#'+id);
const text=id=>page.innerText('#'+id);
const value=id=>page.inputValue('#'+id);
const button=async name=>page.getByRole('button',{name,exact:true}).click();
const get=expr=>page.evaluate(expr);
const ready=()=>page.waitForFunction(()=>ready && player.readyState > 0);
await page.goto(pathToFileURL('build/tests/host/studio.html').href);
await ready();
assert.equal(await text('segment'),'第 01 段');
await key('Tab');assert.equal(await get('document.activeElement.id'),'en');
await page.fill('#en','abcd');await key('ArrowLeft');assert.equal(await get("document.getElementById('en').selectionStart"),3);
await key('Tab');assert.equal(await get('document.activeElement.id'),'zh');
await key('Tab');assert.equal(await get('document.activeElement.id'),'play');
await key('Space');await sleep(330);await key('Space');
assert.equal(await get('proj.points.length'),2);
assert.equal(await get('document.activeElement.id'),'play');assert(await get('player.paused'));
await key('Shift+Tab');assert.equal(await get('document.activeElement.id'),'zh');
await key('Shift+Tab');assert.equal(await get('document.activeElement.id'),'en');
assert.equal(await get("document.getElementById('en').selectionStart"),3);
await key('Shift+Tab');assert.equal(await get('document.activeElement.id'),'play');
assert.equal(await value('en'),'abcd');
await click('prefs');await key('Tab');assert(await get("document.querySelector('dialog').contains(document.activeElement)"));await click('close');
console.log('PASS Tab / Shift+Tab, focus after pause, draft, caret, modal navigation');
await key('Alt+]');assert.equal(await get('idx'),1);assert(await get('player.paused'));await click('prev');await click('theme');assert.equal(await get('document.documentElement.dataset.theme'),'dark');
await page.fill('#en','coast');await page.focus('#en');await key('Space');assert.equal(await value('en'),'coast ');
await key('Tab');assert.equal(await get('document.activeElement.id'),'zh');
await page.fill('#zh','海边');await key('Enter');assert.match(await text('counter'),/1 \//);
await key('Alt+u');assert(await see('answers'));assert.match(await text('ansEn'),/last train/);assert.equal(await value('en'),'coast ');
await key('Alt+[');assert(!await see('answers'));await sleep(260);assert(await get('player.currentTime>0 && player.currentTime<1 && !player.paused'));
await page.waitForFunction(()=>player.paused && player.currentTime >= 3.19);
assert.equal(await get('proj.points.length'),2);
await click('play');await sleep(670);await key('Space');await sleep(80);
assert.equal(await get('proj.points.length'),2);
assert(await get('player.paused'));
await key('Alt+[');await sleep(190);assert(await get('player.currentTime>=3.2 && player.currentTime<3.82'));
await page.waitForFunction(()=>player.paused);assert.equal(await get('proj.points.length'),2);
await page.keyboard.down('Alt');assert(!await see('hintStrip'));await sleep(525);assert(await see('hintStrip'));await page.keyboard.up('Alt');await sleep(270);assert(!await see('hintStrip'));
await key('Alt+m');assert(await get('player.paused'));
assert.equal(await get('proj.points.length'),3);
assert.equal(await text('segment'),'第 02 段');assert.equal(await value('en'),'');
await click('revealType');await page.keyboard.down('Alt');await page.keyboard.down('u');assert(await see('answers'));await page.keyboard.up('u');await page.keyboard.up('Alt');assert(!await see('answers'));
await click('wavebutton');await sleep(270);await page.locator('#ticks b').nth(1).dblclick();await button('+ 0.1 秒');await button('应用并重听');await sleep(250);await key('Space');assert.equal(await get('proj.points.length'),3);
await key('Control+z');await click('prev');assert.equal(await value('zh'),'');await click('history');assert.match(await text('historyList'),/海边/);await click('history');
assert(await see('wave'));await click('wavebutton');assert(!await see('wave'));
await click('export');const [download]=await Promise.all([page.waitForEvent('download'),button('双语字幕　·　SRT')]);let str=fs.readFileSync(await download.path(),'utf8');assert(str.includes('海边'));assert(!str.includes('last train'));
await click('round');await button('＋　新一轮盲听');assert.equal(await value('zh'),'');assert.equal(await value('en'),'');assert.equal(await get('proj.points.length'),3);
await key('Space');await sleep(350);await key('Space');assert.equal(await get('proj.points.length'),3);
await click('keys');await button('Alt+[');await key('F8');await click('close');await key('F8');await sleep(180);assert(await get('!player.paused'));await key('Space');
await page.reload();await ready();assert.equal(await get('round'),1);assert.equal(await get('prefs.keys.back'),'F8');assert.equal(await get('prefs.theme'),'dark');
await click('round');await page.locator('#content button').first().click();assert.equal(await value('zh'),'');assert.equal(await get('row().zh'),'海边');
console.log('PASS sample, seek, pause, marker, replay, answer modes, shortcut edit, export, rounds, reload');
const bytes=await page.evaluate(async()=>{
 let cv=document.createElement('canvas');cv.width=256;cv.height=144;
 let ctx=cv.getContext('2d'),stream=cv.captureStream(12);
 const ac=new AudioContext();await ac.resume();const osc=ac.createOscillator(),dest=ac.createMediaStreamDestination();osc.connect(dest);osc.start();stream.addTrack(dest.stream.getAudioTracks()[0]);
 let rec=new MediaRecorder(stream,{mimeType:'video/webm;codecs=vp8,opus'}),chunks=[];
 rec.ondataavailable=e=>chunks.push(e.data);let done=new Promise(r=>rec.onstop=r);
 rec.start();for(let n=0;n<22;n++){ctx.fillStyle='rgb(40,'+(80+n)+',80)';ctx.fillRect(0,0,256,144);await new Promise(r=>setTimeout(r,75))}
 rec.stop();await done;await ac.close();return [...new Uint8Array(await new Blob(chunks).arrayBuffer())]
});
fs.writeFileSync('build/tests/import.webm',Buffer.from(bytes));
const load=async()=>{
 await click('open');
 await page.setInputFiles('#pickVideo','build/tests/import.webm');await page.waitForFunction(()=>ready && player===movie);await sleep(150);
};
await load();await click('tracks');
for(const [id,caption] of [['En','My line'],['Zh','我的台词']]){
 await page.setInputFiles('#pick'+id,{name:id+'.srt',mimeType:'application/x-subrip',buffer:Buffer.from('1\n00:00:00,000 --> 00:00:01,200\n'+caption+'\n\n2\n00:00:01,220 --> 00:00:01,650\nHIDDEN\n')});await page.waitForFunction(k=>proj[k].length===2,id.toLowerCase())
}
await click('close');await click('watch');await click('play');await sleep(200);assert.equal(await text('subZh'),'我的台词');
await key('Tab');assert.equal(await text('subEn'),'');await click('play');await sleep(470);await click('play');assert.equal(await get('proj.points.length'),1);await key('Alt+m');assert.equal(await get('proj.points.length'),2);
await page.keyboard.down('Alt');await page.keyboard.down('u');assert.equal(await text('peekEn'),'My line');await page.keyboard.up('u');await page.keyboard.up('Alt');
await key('Tab');await page.keyboard.down('Alt');await page.keyboard.down('u');assert.equal(await text('ansEn'),'My line');await page.keyboard.up('u');await page.keyboard.up('Alt');
await page.fill('#en','Draft');await page.fill('#zh','草稿');
await click('wavebutton');await sleep(300);console.log('video wave',await see('wave'));
await click('title');await button('返回《海岸列车》示例');await sleep(100);await load();assert.equal(await value('zh'),'');await click('history');assert.match(await text('historyList'),/草稿/);
assert.deepEqual(err,[]);
console.log('PASS video, two reference tracks, watch/study switching, click markers, answer scoping, re-import, zero script errors');
}finally{await browser.close()}
})().catch(e=>{console.error(String(e.stack||e).slice(0,920));process.exitCode=1});
