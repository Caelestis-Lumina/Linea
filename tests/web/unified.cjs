const {chromium}=require('playwright'),{pathToFileURL}=require('url'),assert=require('assert/strict');
(async()=>{
const b=await chromium.launch({channel:'msedge',headless:true,args:['--mute-audio']});
try{
 const p=await b.newPage({viewport:{width:1400,height:855}});
 const problems=[];p.on('pageerror',e=>problems.push(e.message));
 const run=s=>p.evaluate(s),press=s=>p.keyboard.press(s),click=id=>p.click('#'+id),wait=ms=>p.waitForTimeout(ms);
 const shot=async name=>{await wait(310);await p.mouse.move(4,10);await wait(270);await p.screenshot({path:'build/tests/'+name+'.png'})};
 p.setDefaultTimeout(4000);
 await p.goto(pathToFileURL('build/tests/host/studio.html').href);await p.waitForFunction(()=>ready);
 await wait(1750);
 await press('Tab');await p.keyboard.insertText('Is this the last train to the coast?');
 await press('Tab');await p.keyboard.insertText('这是去海边的末班车吗？');
 await run("player.currentTime=1.23");await wait(170);await shot('window-write');
 await run("$('zh').setSelectionRange(3,7,'backward')");
 const check=async (field,a,b,full)=>{
  await p.waitForFunction(v=>!!document.fullscreenElement===v,full);await wait(310);
  let values=await run("[document.activeElement.id,document.activeElement.selectionStart,document.activeElement.selectionEnd,player.currentTime,$('write').inert,body.classList.contains('writing')]");
  console.log(full?'full':'window',values);assert.deepEqual(values,[field,a,b,1.23,false,true]);
 };
 await click('fullscreen');await check('zh',3,7,true);
 assert.equal(await run("$('zh').selectionDirection"),'backward');
 await click('fullscreen');await check('zh',3,7,false);
 await press('Shift+Tab');await press('ArrowLeft');
 const caret=await run("$('en').selectionStart");
 assert.equal(caret,(await p.inputValue('#en')).length-1);
 await click('fullscreen');await check('en',caret,caret,true);
 await shot('unified-full');
 await run('document.exitFullscreen()');await check('en',caret,caret,false);
 await press('Alt+u');assert(await run("!$('answers').hidden && $('peek').hidden"));
 await press('Alt+u');await press('Shift+Tab');await press('Alt+u');
 assert(await run("!$('peek').hidden && $('answers').hidden&&!body.classList.contains('writing')"));
 await wait(380);await p.screenshot({path:'build/tests/window-peek.png'});
 await press('Tab');assert(await run("$('peek').hidden&&document.activeElement.id==='en'"));
 await press('Shift+Tab');await press('Space');await wait(1950);
 assert(await run("getComputedStyle($('dock')).opacity==='0'&&!player.paused"));
 await p.screenshot({path:'build/tests/window-quiet.png'});
 await press('Space');await wait(360);await run("jump(0)");
 await click('theme');await press('Tab');await shot('unified-night');
 for(const [width,height] of [[1104,696],[900,650],[768,600],[700,536],[670,530],[1280,720],[1600,940]]){
  await p.setViewportSize({width,height});await wait(100);
  const dims=await run("[document.body.scrollWidth,document.body.scrollHeight,$('write').clientHeight,$('en').clientHeight,$('reference').clientHeight,$('dock').clientWidth,document.querySelector('.transport').scrollWidth,document.querySelector('.transport').clientWidth,$('write').scrollWidth-$('write').clientWidth]");
  const fits=await run("Array.from(document.querySelectorAll('.transport button')).every(b=>!b.offsetWidth || b.getBoundingClientRect().right<=$('dock').getBoundingClientRect().right && b.getBoundingClientRect().left>=$('dock').getBoundingClientRect().left)");
  console.log(width,height,dims.join(' '),fits);assert(dims[0]<=width&&fits&&dims[8]<3);
  if(width===1104||width===768)await shot('unified-'+width);
 }
 assert.deepEqual(problems,[]);console.log('PASS window and fullscreen share selection, focus and shortcuts');
}finally{await b.close()}
})().catch(e=>{console.error(String(e.stack||e).slice(0,1000));process.exitCode=1})
