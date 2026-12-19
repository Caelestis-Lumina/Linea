const {chromium}=require('playwright'),{pathToFileURL}=require('url'),assert=require('assert/strict'),fs=require('fs');
(async()=>{
 const b=await chromium.launch({channel:'msedge',headless:true,args:['--mute-audio']});
 try{
  const p=await b.newPage({viewport:{width:1380,height:870},acceptDownloads:true});
  p.setDefaultTimeout(4000);
  const errors=[];p.on('pageerror',e=>errors.push(e.message));
  const ev=s=>p.evaluate(s), click=id=>p.click('#'+id),wait=ms=>p.waitForTimeout(ms);
  const blank=async()=>assert.deepEqual(await ev("[$('en').value,$('zh').value,$('historyList').hidden,$('historyList').textContent,$('answers').hidden]"),['','',true,'',true]);
  const captions=async(type='双语',only=false)=>{
   const [dl]=await Promise.all([p.waitForEvent('download'),ev("download('"+type+"',"+only+")")]);
   return fs.readFileSync(await dl.path(),'utf8');
  };
  const write=async(en,zh)=>{await p.fill('#en',en);await p.fill('#zh',zh)};
  const records=()=>p.locator('#historyList article [lang=zh-CN]').allTextContents();
  await p.goto(pathToFileURL('build/tests/host/studio.html').href);await p.waitForFunction(()=>ready);
  const lines=['要出发了吗？','这是开往海边的末班车吗？','这是最后一班去海边的火车吗？','这是去海边的末班车吗？'];
  for(let i=0;i<4;i++){
   await blank();
   await write('Is this the last train to the coast?',lines[i]);
   await click('confirm');await click('next');await blank();
   if(i===0)await write('I thought we had plenty of time.','我还以为时间很充裕呢。');
   await click('prev');await blank();
  }
  await click('history');assert.deepEqual(await records(),lines.slice(1).reverse());
  await wait(400);await p.mouse.move(2,2);await p.screenshot({path:'build/tests/history.png'});
  await click('history');await blank();
  await click('history');await click('replay');await wait(100);await blank();
  await ev('stop();jump(0)');await click('confirm');assert(await ev('row().ok'));
  await write('trial','');await p.fill('#en','');await click('history');assert.deepEqual(await records(),lines.slice(1).reverse());
  await p.keyboard.press('Escape');await blank();await ev('snap()');await p.reload();await p.waitForFunction(()=>ready);
  await blank();await click('history');assert.deepEqual(await records(),lines.slice(1).reverse());
  await click('next');await blank();await click('prev');
  let srt=await captions();assert(srt.includes(lines[3])&&!srt.includes(lines[2])&&srt.includes('时间很充裕'));
  await ev("proj.rounds.push({rows:{},idx:0,pos:0});loadRound(1)");await blank();
  assert.equal(await captions(),srt);
  await write('This is a trial.','第二轮');await ev('loadRound(0)');await blank();
  await click('history');assert.deepEqual(await records(),['第二轮',lines[3],lines[2]]);await click('history');
  await write('Most recent','重回第一轮');await ev('jump(1);jump(0)');await blank();
  let result=await captions('中文');assert(result.includes('重回第一轮')&&result.includes('时间很充裕')&&!result.includes('第二轮')&&!result.includes('Most recent'));
  await click('history');assert.deepEqual(await records(),['重回第一轮','第二轮',lines[3]]);
  await click('history');await ev('snap()');assert(!await ev("JSON.stringify(read(key)).includes('最后一班')"));
  await ev("jump(1);proj.reachedEnd=true");await write('New second','后段');await click('confirm');await ev('jump(0)');
  const confirmed=await captions('双语',true);assert(confirmed.includes('后段')&&!confirmed.includes('重回第一轮')&&!confirmed.includes(lines[3]));
  await p.focus('#en');await p.keyboard.press('Control+z');await blank();
  await ev("proj.rounds=[{rows:{0:{en:'a',zh:'旧版'}},idx:0,pos:0},{rows:{0:{en:'b',zh:'新版',ok:true}},idx:0,pos:0}];round=1;revisions.enter(true);render()");
  await blank();await click('history');assert.deepEqual(await records(),['新版','旧版']);await click('history');
  assert((await captions('中文',true)).includes('新版'));
  assert.deepEqual(errors,[]);console.log('PASS last three, blind visits, blank restore, reload, latest export, confirmed-only, legacy migration, keyboard safety');
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
