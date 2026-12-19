const {chromium}=require('playwright'),{pathToFileURL}=require('url'),assert=require('assert/strict');
(async()=>{
const browser=await chromium.launch({channel:'msedge',headless:true,args:['--mute-audio']});
try{
const p=await browser.newPage({viewport:{width:1340,height:840}});
const errors=[];p.on('pageerror',e=>errors.push(e.message));
p.setDefaultTimeout(3500);
const press=k=>p.keyboard.press(k),click=id=>p.click('#'+id),wait=n=>p.waitForTimeout(n),get=expr=>p.evaluate(expr);
const visible=id=>p.isVisible('#'+id);
const enter=async()=>{await click('fullscreen');await p.waitForFunction(()=>!!document.fullscreenElement);await wait(300)};
await p.goto(pathToFileURL('build/tests/host/studio.html').href);await p.waitForFunction(()=>ready);
await p.fill('#en','my draft');await p.fill('#zh','不会被覆盖');await press('Tab');await enter();
await press('Space');await wait(1850);
assert(await get("!player.paused && document.body.classList.contains('quietView') && getComputedStyle($('dock')).opacity==='0'"));
await press('Alt+u');await wait(350);
assert(await visible('peek'));assert(!await visible('write'));
assert(await get("player.paused && $('write').inert && !$('answers').offsetWidth && !$('peek').hidden && getComputedStyle($('dock')).opacity==='0' && !watching"));
assert.match(await p.innerText('#peekZh'),/末班车/);
await p.screenshot({path:'build/tests/fullscreen-subtitles.png'});
await press('Alt+u');assert(!await visible('peek'));
for(const altKey of [false,true]){
 const accepted=await p.evaluate(altKey=>window.dispatchEvent(new KeyboardEvent('keydown',{code:'KeyU',key:'u',ctrlKey:true,altKey,bubbles:true,cancelable:true})),altKey);
 assert(accepted);assert(!await visible('peek'));assert(!await visible('write'));
}
await press('Alt+u');assert(await visible('peek'));
await press('Space');await wait(150);assert(!await visible('peek'));assert(await get('!player.paused'));
await press('Alt+u');assert(await visible('peek'));
await press('Tab');await wait(290);assert(!await visible('peek'));assert(await visible('write'));
assert.equal(await get('document.activeElement.id'),'en');assert.equal(await p.inputValue('#en'),'my draft');
await press('Alt+u');assert(await visible('answers'));assert(!await visible('peek'));
await press('Alt+u');await click('revealType');await press('Shift+Tab');await wait(320);
for(const keys of [['Alt','u'],['Alt','u']]){
 for (const k of keys)await p.keyboard.down(k);
 assert(await visible('peek'));assert(!await visible('write'));
 await p.keyboard.up(keys[0]);assert(!await visible('peek'));
 for(const k of keys.slice(1).reverse())await p.keyboard.up(k)
}
await p.mouse.move(400,330);await wait(340);await click('prefs');await p.getByLabel('观影时查看字幕').selectOption('play');await click('close');
await get('jump(0)');await press('Space');await wait(400);await p.keyboard.down('Alt');await p.keyboard.down('u');
assert(await get("!player.paused && !$('peek').hidden && $('peekEn').textContent.includes('train')"));
await get('player.currentTime=4.1');await wait(200);
assert.match(await p.innerText('#peekZh'),/充裕/);
await p.keyboard.up('u');await p.keyboard.up('Alt');assert(!await visible('peek'));
assert(await get("!player.paused&&!watching&&proj.points.length===2&&current().rows[0].en==='my draft'&&current().rows[0].zh==='不会被覆盖'&&!current().rows[0].ok"));
assert.deepEqual(errors,[]);
console.log('PASS controls idle, fullscreen subtitles, Alt+U only, Ctrl untouched, toggle/hold, resume, playing, editor, preservation');
}finally{await browser.close()}
})().catch(e=>{console.error(String(e.stack||e).slice(0,1050));process.exitCode=1});
