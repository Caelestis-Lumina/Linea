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
 const cursor=id=>run("getComputedStyle($('"+id+"')).cursor");
 const pointers=async()=>{
  const nib=await cursor('art'),hand=await cursor('play'),write=await cursor('en');
  assert(write.endsWith('3 26, text'));assert.equal(await cursor('zh'),write);
  assert(nib.endsWith('2 2, default')&&hand.endsWith('12 3, pointer'));
  for(const css of [nib,hand,write]){
   assert(await p.evaluate(async style=>{
    const img=new Image();img.src=style.match(/url\("([^"]+)"\)/)[1];
    await img.decode();
    return img.naturalWidth===32&&img.naturalHeight===32;
   },css));
  }
  return [nib,hand,write];
 };
 const dayCursors=await pointers();
 await click('more');await click('credits');
 const project='https://github.com/Caelestis-Lumina/IELTS_tool';
 const address=p.getByText(project,{exact:true});
 assert(await address.isVisible());
 await p.evaluate(()=>{Object.defineProperty(navigator,'clipboard',{configurable:true,value:{writeText:async s=>{window.copiedText=s}}})});
 await address.click();assert.equal(await run('window.copiedText'),project);
 await p.evaluate(()=>{delete navigator.clipboard;delete window.copiedText});
 const search=p.getByRole('searchbox');
 await search.fill('ggml-org');assert(await p.getByText('https://github.com/ggml-org/llama.cpp',{exact:true}).isVisible());
 await search.fill('silero');assert(await p.getByText(/Silero VAD/).isVisible());
 await search.fill('imageio-ffmpeg');assert(await p.getByText('imageio-ffmpeg',{exact:true}).isVisible());
 await search.fill('no-such-project');assert(await p.getByText('没有匹配的项目。').isVisible());
 await click('close');
 assert.equal(await cursor('split'),'col-resize');
 await p.emulateMedia({forcedColors:'active'});assert.equal(await cursor('art'),'default');
 await p.emulateMedia({forcedColors:'none'});
 await click('prefs');
 const custom=p.getByRole('checkbox',{name:'使用 Linea 指针'});
 await custom.uncheck();assert.equal(await cursor('play'),'pointer');
 assert.equal(await cursor('en'),'text');
 await p.reload();await p.waitForFunction(()=>ready);
 assert.equal(await cursor('art'),'default');
 await click('prefs');await custom.check();await click('close');
 assert.deepEqual(await pointers(),dayCursors);
 await wait(1750);
 const flow=()=>run("$('flow').toDataURL()");
 const initial=await flow();await wait(300);assert.notEqual(await flow(),initial);
 assert(await run("getComputedStyle($('write')).backdropFilter.includes('glassBend')"));
 await click('prefs');
 const motion=p.getByRole('checkbox',{name:'窗口背景缓慢流动'});
 await motion.uncheck();await wait(150);
 const paused=await flow();await wait(270);assert.equal(await flow(),paused);
 await motion.check();await click('close');
 await p.emulateMedia({reducedMotion:'reduce'});
 await wait(130);const reduced=await flow();await wait(300);assert.equal(await flow(),reduced);
 await p.emulateMedia({reducedMotion:'no-preference'});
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
 assert(await run("getComputedStyle($('ambient')).display==='none'"));
 const inCinema=await flow();await wait(280);assert.equal(await flow(),inCinema);
 assert.equal(await run("$('zh').selectionDirection"),'backward');
 await click('fullscreen');await check('zh',3,7,false);
 assert(await run("getComputedStyle($('ambient')).display!=='none'"));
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
 const nightCursors=await pointers();
 assert(nightCursors.every((value,i)=>value!==dayCursors[i]));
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
