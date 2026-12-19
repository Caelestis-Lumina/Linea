const {chromium}=require('playwright'),{pathToFileURL}=require('url'),assert=require('assert/strict');
(async()=>{
const browser=await chromium.launch({channel:'msedge',headless:true,args:['--mute-audio']});
try{
const p=await browser.newPage({viewport:{width:1340,height:840}});
const errors=[];p.on('pageerror',e=>errors.push(e.message));
p.setDefaultTimeout(3800);
const press=k=>p.keyboard.press(k), click=id=>p.click('#'+id), focus=()=>p.evaluate(()=>document.activeElement.id),wait=n=>p.waitForTimeout(n), shot=async name=>{await wait(440);await p.screenshot({path:'build/tests/'+name+'.png'})};
await p.goto(pathToFileURL('build/tests/host/studio.html').href);
await p.waitForFunction(()=>ready);
await p.fill('#en','Is this the last train to the coast?');await p.fill('#zh','这是去海边的末班车吗？');
await press('Tab');assert.equal(await focus(),'play');
await click('fullscreen');await p.waitForFunction(()=>document.fullscreenElement!==null);
await shot('cinema');
await p.keyboard.down('Alt');await wait(180);await shot('hint-glass');
assert((await p.locator('#hintStrip').boundingBox()).y<55);
await p.keyboard.up('Alt');await wait(270);assert(!await p.isVisible('#hintStrip'));
await press('Tab');await shot('glass');
assert.equal(await focus(),'en');
await press('ArrowLeft');const caret=await p.evaluate(()=>document.activeElement.selectionStart);
await press('Tab');assert.equal(await focus(),'zh');await press('Tab');assert.equal(await focus(),'play');
await wait(350);assert(!(await p.isVisible('#write')));await press('Shift+Tab');await press('Shift+Tab');assert.equal(await focus(),'en');
assert.equal(await p.evaluate(()=>document.activeElement.selectionStart),caret);
await press('Shift+Tab');await click('theme');await press('Tab');await shot('glass-dark');
await press('Alt+u');await shot('glass-answer');
await press('Shift+Tab');await wait(350);await press('Space');await wait(2600);
assert(await p.evaluate(()=>document.body.classList.contains('quietView')));
await p.keyboard.down('Alt');await wait(550);assert(await p.isVisible('#hintStrip'));assert(await p.evaluate(()=>document.body.classList.contains('quietView')));await p.keyboard.up('Alt');
await press('Space');await click('fullscreen');await wait(240);assert(!(await p.evaluate(()=>!!document.fullscreenElement)));
assert.equal(await p.inputValue('#en'),'Is this the last train to the coast?');
assert.equal(await p.evaluate(()=>proj.points.length),2);
console.log('PASS fullscreen, direction and tab order, glass and focus, no added markers, auto-hide, drafts');
assert.deepEqual(errors,[]);
}finally{await browser.close()}
})().catch(e=>{console.error(String(e.stack||e).slice(0,840));process.exitCode=1});
