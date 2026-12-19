const {chromium}=require('playwright'),{pathToFileURL}=require('url'),assert=require('assert/strict');
(async()=>{
 const b=await chromium.launch({channel:'msedge',headless:true,args:['--mute-audio']});
 try{
 const p=await b.newPage({viewport:{width:1440,height:860}});
 p.setDefaultTimeout(3500);
 const errors=[];p.on('pageerror',e=>{errors.push(e.message);console.log(e.message)});
 const get=expr=>p.evaluate(expr),press=k=>p.keyboard.press(k),wait=n=>p.waitForTimeout(n),click=id=>p.click('#'+id);
 const times=()=>get("proj.points.map(p=>p.t)"),pos=()=>get("player.currentTime");
 const shot=async n=>p.screenshot({path:'build/tests/'+n+'.png'});
 const geometry=()=>get("Array.from(document.querySelectorAll('.transport button,#time,#duration,#media')).flatMap(b=>{let r=b.getBoundingClientRect();return [r.x,r.y,r.width,r.height]})");
 async function flip(){
  await wait(250);const before=await geometry();
  await click('wavebutton');await wait(330);
  const after=await geometry();
  const changes=before.map((v,i)=>Math.abs(v-after[i]));console.log('shift',Math.max(...changes));
  assert(Math.max(...changes)<.1);
 }
 async function hit(k){
  let r=await p.locator('#ticks b').nth(k-1).boundingBox();return [r.x+r.width/2,r.y+5];
 }
 async function drag(index,n,cancel=false){
  const [x,y]=await hit(index);
  await p.mouse.move(x,y);await p.mouse.down();await p.mouse.move(x+n,y+2,{steps:7});
  if(cancel)await press('Escape');
  await p.mouse.up();await wait(100);
 }
 await p.goto(pathToFileURL('build/tests/host/studio.html').href);await p.waitForFunction(()=>ready);
 await get("player.currentTime=6.62");await wait(80);await press('Alt+m');
 await get("player.currentTime=8.1");await wait(80);
 assert.deepEqual(await times(),[0,3.2,6.62]);
 await wait(2580);await shot('dock-normal');await flip();
 assert(await get("Array.from($('ticks').children).every(el=>el.getBoundingClientRect().top>=$('track').getBoundingClientRect().top && el.getBoundingClientRect().bottom<=$('track').getBoundingClientRect().bottom-10)"));
 assert(await get("!$('marks')&&!$('undo')&&!$('editMark')&&$('track').classList.contains('expanded')"));
 await shot('dock-wave');
 await p.mouse.move(...await hit(2));await p.mouse.down();
 await p.mouse.move((await hit(2))[0]+44,(await hit(2))[1],{steps:6});await wait(240);
 assert(await get("!$('markTip').hidden"));await shot('dock-adjust');
 await p.mouse.up();await wait(100);const changed=(await times())[2];
 console.log('drag',changed,await pos(),await get('document.activeElement.id'));
 assert(changed>6.62&&await pos()===8.1);
 await press('ArrowRight');assert.equal((await times())[2],+(changed+.1).toFixed(3));
 await press('Shift+ArrowLeft');assert.equal((await times())[2],+(changed+.09).toFixed(3));
 await press('Control+z');await press('Control+z');assert.equal((await times())[2],changed);
 await press('Control+z');assert.equal((await times())[2],6.62);
 await press('Control+Shift+z');assert.equal((await times())[2],changed);
 await drag(1,250,true);assert.equal((await times())[1],3.2);
 await drag(1,460);assert(Math.abs((await times())[1]-changed+.09)<.002);await press('Control+z');
 await p.mouse.dblclick(...await hit(1));await wait(160);
 assert(await get("$('panel').open"));
 await p.getByRole('button',{name:'删除标记，合并相邻两段'}).click();assert.deepEqual(await times(),[0,changed]);
 await press('Control+z');assert.deepEqual(await times(),[0,3.2,changed]);
 await press('Control+Shift+z');assert.deepEqual(await times(),[0,changed]);
 await press('Control+z');
 const bounds=await p.locator('#track').boundingBox();
 await p.mouse.click(bounds.x+.22*bounds.width,bounds.y+bounds.height-5);assert(Math.abs(await pos()-3)<.3);
 await p.mouse.click(bounds.x+.73*bounds.width,bounds.y+bounds.height/2);assert(Math.abs(await pos()-10.2)<.3);
 assert.deepEqual(await times(),[0,3.2,changed]);
 await flip();await press('Alt+f');await p.waitForFunction(()=>!!document.fullscreenElement);await wait(400);
 await flip();await shot('dock-full');await drag(1,-14);assert((await times())[1]<3.2);
 await press('Control+z');await flip();await press('Alt+f');await p.waitForFunction(()=>!document.fullscreenElement);
 await get("jump(0)");await press('Tab');await p.keyboard.type('abc');
 await press('ArrowLeft');assert.equal(await get("$('en').selectionStart"),2);
 await press('Control+z');assert.notEqual(await p.inputValue('#en'),'abc');assert.deepEqual(await times(),[0,3.2,changed]);
 await press('Control+Shift+z');assert.equal(await p.inputValue('#en'),'abc');assert.deepEqual(await times(),[0,3.2,changed]);
 await press('Alt+f');await p.waitForFunction(()=>!!document.fullscreenElement);assert.equal(await get("document.activeElement.id"),'en');
 await press('Alt+f');await p.waitForFunction(()=>!document.fullscreenElement);assert.equal(await get("document.activeElement.id"),'en');
 await press('Shift+Tab');await p.waitForFunction(()=>!document.body.classList.contains('cinema'));
 assert.equal(await get("document.activeElement.id"),'play');
 await get("player.currentTime=2.15");await press('Alt+m');assert.equal((await times()).length,4);
 await get("jump(1)");await press('Tab');await p.keyboard.type('new');await press('Shift+Tab');
 await press('Control+z');assert.equal(await p.inputValue('#en'),'');assert.equal(await get('row().en'),'abc new');
 await press('Control+Shift+z');assert.equal(await p.inputValue('#en'),'');assert.equal(await get('row().en'),'abc');await get('jump(1)');assert.equal(await p.inputValue('#en'),'');assert.equal(await get('row().en'),'new');
 await p.reload();await p.waitForFunction(()=>ready);assert.equal((await times()).length,4);
 assert.deepEqual(errors,[]);console.log('PASS drag, clamp, keyboard, undo/redo, text isolation, persistence, fullscreen shortcut');
 }finally{await b.close()}
})().catch(e=>{console.error(String(e.stack||e).slice(0,1200));process.exitCode=1});
