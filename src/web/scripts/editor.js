'use strict';
const $=id=>document.getElementById(id);
const paths={
 shelf:'M3 4h5v16H3ZM11 4h3v16h-3ZM16.5 5l3.5-1 3 15-3.5 1Z',
 refresh:'M20 10a8 8 0 1 0-1.7 7M20 4v6h-6',
 heart:'M12 21 3.8 13C-1.5 7.4 5.6.3 11 5.4l1 1 1-1C18.4.3 25.5 7.4 20.2 13Z',
 cut:'M8.2 8.2 21 21M8.2 15.8 21 3M9 6a3.5 3.5 0 1 1-7 0 3.5 3.5 0 1 1 7 0ZM9 18a3.5 3.5 0 1 1-7 0 3.5 3.5 0 1 1 7 0Z',
 more:'M4 12a.8.8 0 1 0 0 .01M12 12a.8.8 0 1 0 0 .01M20 12a.8.8 0 1 0 0 .01',
 pen:'M4 16L16 4a2.9 2.9 0 1 1 4 4L8 20l-5 1zM14 6l4 4',
 shrink:'M4 9h5V4m6 0v5h5m0 6h-5v5m-6 0v-5H4',
 down:'M6 9l6 6 6-6',folder:'M3 19V5h7l2 3h9v3M3 19h16l3-8H6z',
 moon:'M20 15A9 9 0 0 1 9 3a9.3 9.3 0 1 0 11 12Z',
 sun:'M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5M17 12a5 5 0 1 1-10 0 5 5 0 1 1 10 0Z',
 sliders:'M3 6h3m4 0h11M3 12h11m4 0h3M3 18h5m4 0h9M10 6a2 2 0 1 1-4 0 2 2 0 1 1 4 0Zm8 6a2 2 0 1 1-4 0 2 2 0 1 1 4 0Zm-6 6a2 2 0 1 1-4 0 2 2 0 1 1 4 0Z',
 audio:'M2 10v4m4-8v12M10 3v18m4-14v10m4-12v14m4-9v4',
 expand:'M4 9V4h5m6 0h5v5m0 6v5h-5M9 20H4v-5',
 play:'M6 4q0-1 1-.5l13 8q1 .5 0 1l-13 8q-1 .5-1-.5Z',pause:'M6 4h3v16H6zM15 4h3v16h-3z',
 replay:'M3 4v6h6M3 10a9 9 0 1 1 1 7',skip:'M4 5v14l12-7zM20 5v14',
 sound:'M3 9h4l5-5v16l-5-5H3zM16 8q4 4 0 8M19 5q6 7 0 14',mute:'M3 9h4l5-5v16l-5-5H3zM16 9l6 6m0-6-6 6',
 cc:'M4 4h16q2 0 2 2v12q0 2-2 2H4q-2 0-2-2V6q0-2 2-2ZM10 10Q6 7 6 12t4 2m8-4q-4-3-4 2t4 2',
 flag:'M5 22V4q4-3 8 0t7-1v10q-4 3-7 1t-8 0',
 plus:'M12 4v16m-8-8h16',undo:'M4 5v6h6M4 11q4-6 11-4t5 10q-1 3-5 3',left:'M15 6l-6 6 6 6',right:'M9 6l6 6-6 6',
 eye:'M2 12Q12-4 22 12 12 28 2 12Zm13 0a3 3 0 1 1-6 0 3 3 0 1 1 6 0Z',
 eyeOff:'M3 3l18 18M9.7 4.7C14 3.5 18.7 6.4 22 12q-1 2-3.2 4M6 6.5Q3.5 8.4 2 12q7 11.4 15.6 5.6M9.9 9.9a3 3 0 0 0 4.2 4.2',
 swap:'M3 8h17l-4-4m5 12H4l4 4',return:'M20 5v10H4m5 5-5-5 5-5',
 layers:'M2 7l10-5 10 5-10 5zM2 12l10 5 10-5M2 17l10 5 10-5',
 download:'M12 2v13m-5-5 5 5 5-5M4 16v5h16v-5',keyboard:'M2 5h20v14H2zM6 9h.2M10 9h.2M14 9h.2M18 9h.2M6 12h.2M10 12h.2M14 12h.2M18 12h.2M8 15.5h8',close:'M5 5l14 14M19 5 5 19'
};
function icon(name){
 return '<svg class="ico" aria-hidden="true" viewBox="0 0 24 24" fill="'+(['play','pause'].includes(name)?'currentColor':'none')+'" stroke="currentColor" stroke-width="1.75" stroke-linejoin="round" stroke-linecap="round"><path d="'+paths[name]+'"/></svg>';
}
document.querySelectorAll('[data-i]').forEach(el=>el.outerHTML=icon(el.dataset.i));
const child=(id,sel='span')=>$(id).querySelector(sel);
function toast(t){
 if($('panel').open){let note=$('panelNote');if(!note){note=document.createElement('p');note.id='panelNote';$('content').append(note)}note.textContent=t;return}
 $('toast').textContent=t;$('toast').hidden=false;clearTimeout(toast.timer);toast.timer=setTimeout(()=>$('toast').hidden=true,2550);
}
const clamp=(x,min,max)=>Math.min(max,Math.max(min,x));
const pad=n=>String(n).padStart(2,'0');
const time=(s,ms=false)=>{let n=Math.max(0,Math.round((s||0)*1000));return (n>=3600000?pad(Math.floor(n/3600000))+':':'')+pad(Math.floor(n/60000)%60)+':'+pad(Math.floor(n/1000)%60)+(ms?'.'+Math.floor(n%1000/100):'')};
function read(k){try{return JSON.parse(localStorage.getItem('tingye.1.'+k))}catch{return null}}
let fail=false;
function write(k,v){try{localStorage.setItem('tingye.1.'+k,JSON.stringify(v));fail=false}catch{fail=true;toast('本地存储空间不足，请及时导出字幕。')}}
const defaultKeys={play:'Space',back:'Alt+[',forward:'Alt+]',mark:'Alt+M',reveal:'Alt+U',confirm:'Enter',skip:'Alt+I',fullscreen:'Alt+F'};
const keyNames={play:'播放 / 暂停',back:'回到上一标记并重听',forward:'下一标记',mark:'手动打点',reveal:'查看原文',confirm:'确认本段',skip:'跳过并继续',fullscreen:'进入 / 退出全屏'};
const prefs={theme:'light',hold:false,peekPause:true,width:59,size:21,seekStep:3,rate:1,...read('prefs')};
const prior={play:'F2',replay:'F3',reveal:'F4',switch:'Ctrl+J',confirm:'Enter',skip:'F6',mark:'F7'};
const savedKeys=prefs.keys||{};
prefs.keys={...defaultKeys};
for(const [k,v] of Object.entries(savedKeys)){
 if(k in defaultKeys && (prefs.layoutVersion===2||v!==prior[k]))prefs.keys[k]=v;
}
if(!savedKeys.fullscreen){
 const other=Object.keys(savedKeys).find(k=>k!=='fullscreen'&&prefs.keys[k]===defaultKeys.fullscreen);
 if(other)prefs.keys[other]=['Alt+Shift+F','Alt+G','Alt+Shift+G','Alt+V','Alt+Shift+V','Alt+H','Alt+Shift+H'].find(v=>!Object.values(prefs.keys).includes(v));
}
prefs.layoutVersion=2;
const system=matchMedia('(prefers-color-scheme:dark)');
function applyPrefs(){
 let theme=prefs.theme==='system'?(system.matches?'dark':'light'):prefs.theme;
 document.documentElement.dataset.theme=theme;
 document.documentElement.classList.toggle('systemCursor',prefs.customCursor===false);
 window.refreshFlow?.();
 $('theme').innerHTML=icon(theme==='dark'?'sun':'moon');
 document.documentElement.style.setProperty('--pos',prefs.width+'%');
 document.documentElement.style.setProperty('--type',prefs.size+'px');
 child('reveal','kbd').textContent=prefs.keys.reveal;
 for(const el of document.querySelectorAll('[data-hint]'))el.textContent=prefs.keys[el.dataset.hint];
 child('revealType').textContent=prefs.hold?'按住预览':'单击查看';
 for(const [id,label] of Object.entries(keyNames))if($(id))$(id).title=label+'  '+prefs.keys[id];
 $('fullscreen').title=(document.fullscreenElement?'退出全屏':'全屏')+'  '+prefs.keys.fullscreen;
 $('speed').textContent=Number.isInteger(prefs.rate)?prefs.rate.toFixed(1)+'×':prefs.rate+'×';
 player.playbackRate=prefs.rate;
 write('prefs',prefs);if(!$('wave').hidden)timeline.draw();
}
system.addEventListener('change',applyPrefs);
$('theme').onclick=()=>{prefs.theme=document.documentElement.dataset.theme==='dark'?'light':'dark';applyPrefs()};
const cues=__CUES__, enText=["Is this the last train to the coast?","I thought we had plenty of time.","They've moved the departure up by fifteen minutes.","We can still make it if we hurry."], zhText=['这是去海边的末班车吗？','我还以为时间很充裕呢。','他们把发车时间提前了十五分钟。','我们抓紧点，还能赶上。'];
const demoRef=a=>cues.map(([s,e],i)=>({s,e,t:a[i]}));
const sample=$('sample'),movie=$('movie');
let player=sample, key='sample',name='海岸列车',proj,idx=0,round=0,watching=false;
let duration=14.051,repeatEnd=null,holdKey='',frame=0,pendingSave=null,file=null,mediaURL=null,ready=false;
let vis=false,rebind='',drawing=false,importID=0;
const current=()=>proj.rounds[round];
const start=()=>proj.points[idx].t;
const end=()=>proj.points[idx+1]?.t??duration;
const unfinished=()=>idx===proj.points.length-1&&!proj.reachedEnd;
const active=()=>proj.points[idx].id;
const row=()=>current().rows[active()]||{};
const ref=lang=>proj[lang].filter(r=>r.e>start()+.015&&r.s<end()-.015).map(r=>r.t).join(' ');
function find(t){
 let lo=0,hi=proj.points.length;
 while(lo<hi){const mid=(lo+hi)>>1;if(proj.points[mid].t<=t+.001)lo=mid+1;else hi=mid}
 return Math.max(0,lo-1);
}
function preservePosition(){
 for(const r of proj.rounds)r.idx=find(Math.max(0,(r.pos||0)-.025));
}
function snap(){
 clearTimeout(pendingSave);
 if(!proj||!ready)return;
 current().pos=player.currentTime;current().idx=idx;proj.round=round;proj.watching=watching;
 write(key,proj);updateState();
}
function schedule(){clearTimeout(pendingSave);pendingSave=setTimeout(snap,240)}
function resetProject(){
 let demo=player===sample;
 proj=read(key)||{points:demo?[{id:0,t:0},{id:1,t:3.2}]:[{id:0,t:0}],rounds:[{rows:{},pos:0,idx:0}],round:0,nextId:2,watching:false,
 en:demo?demoRef(enText):[],zh:demo?demoRef(zhText):[],enName:demo?'示例英文':'',zhName:demo?'示例中文':'',showEn:true,showZh:true};
 round=proj.round;idx=clamp(current().idx,0,proj.points.length-1);watching=proj.watching;window.markerTools?.reset();repeatEnd=null;ready=true;
 $('art').hidden=$('tag').hidden=!demo;movie.hidden=demo;
 $('filename').textContent=name;$('duration').textContent=time(duration);$('seek').max=duration;
 player.currentTime=clamp(current().pos,0,duration);player.playbackRate=prefs.rate;
 $('dock').classList.remove('showMarks');$('wave').hidden=true;$('track').classList.remove('expanded');$('wavebutton').classList.remove('active');
 hideAnswer();render();paint();updatePlay();
 window.refreshAmbient?.();
 queueMicrotask(()=>window.localAssistant?.attach());
}
function updateState(){
 if(!proj)return;
 let d=revisions.visible();
 $('state').textContent=fail?'未能保存':d.ok?'本段已确认':d.skip?'已跳过 · 草稿保留':(d.en||d.zh)?'草稿已保存':d.seen?'已看原文 · 待重听':'';
 child('confirm').textContent=d.ok?'取消确认':'确认本段';
 const count=proj.points.filter(p=>current().rows[p.id]?.ok).length;
 $('counter').textContent='已确认 '+count+' / '+proj.points.length+' 段';
}
function render(){
 $('watch').classList.toggle('active',watching);
 $('watch').setAttribute('aria-pressed',watching);
 $('segment').textContent='第 '+pad(idx+1)+' 段';
 $('span').textContent=time(start(),true)+' – '+(unfinished()?'待打点':time(end(),true));
 child('round').textContent='第 '+(round+1)+' 轮';
 $('prev').disabled=idx===0;$('next').disabled=idx>=proj.points.length-1;
 $('wavebutton').title='音频波形与标记 · '+(proj.points.length-1)+' 个标记'+(duration>60?' · 展开一分钟，拖至边缘连续移动':'');
 revisions.enter();
 timeline.marks();
 $('tracks').classList.toggle('active',watching&&(mkv.picture()||proj.showEn||proj.showZh));
 updateState();paint();
}
function paint(){
 if(!ready)return;
 let t=player.currentTime;
 if(!$('peek').hidden)window.screenCaptions?.refresh(t);
 timeline.follow(t);
 $('seek').value=t;$('time').textContent=time(t);$('needle').style.left=timeline.percent(t)+'%';
 mkv.drawPictures();
 const textVisible=watching&&!mkv.picture();
 for(const lang of ['en','zh']){
  const cap=textVisible&&proj['show'+(lang==='en'?'En':'Zh')]?
     (lang==='en'&&!proj.en.length?window.localAssistant?.caption(t)||'':proj[lang].filter(c=>c.s<=t&&c.e>t).map(c=>c.t).join(' ')):'';
  const el=$(lang==='en'?'subEn':'subZh');if(el.textContent!==cap)el.textContent=cap;
 }
}
function updatePlay(){
 $('play').innerHTML=icon(player.paused?'play':'pause');$('play').setAttribute('aria-label',player.paused?'播放':'暂停');
}
function tick(){
 if(repeatEnd!==null&&player.currentTime>=repeatEnd-.012){let t=repeatEnd;stop();player.currentTime=t;paint();snap();return}
 // Follow ordinary viewing across marks, but never interrupt a live edit or a sentence replay.
 if(repeatEnd===null&&!document.body.classList.contains('writing')&&!$('track').classList.contains('movingMark')
    &&(player.currentTime<start()||player.currentTime>=end())){
  const i=find(player.currentTime);
  if(i!==idx){idx=i;render()}
 }
 paint();
 if(!player.paused)frame=requestAnimationFrame(tick);
}
function stop(){player.pause();repeatEnd=null;cancelAnimationFrame(frame);updatePlay()}
function run(from,to=null){
 if(!ready)return;
 stop();hideAnswer();
 if(from!=null)player.currentTime=clamp(from,0,duration);
 repeatEnd=to;player.playbackRate=prefs.rate;
 player.play().catch(e=>{if(e.name!=='AbortError')toast('此文件暂时无法播放，请尝试 MP4 或 WebM。')});
}
function markAt(t){
 if(t<.09||t>=duration-.09){if(t>=duration-.09)proj.reachedEnd=true;idx=find(Math.max(0,t-.02));toast('起止位置已经是分段边界');return false}
 let prev=find(t),pt=proj.points[prev];
 if(Math.abs(pt.t-t)<.09||Math.abs((proj.points[prev+1]?.t??duration)-t)<.09){
  idx=Math.abs(pt.t-t)<.09?Math.max(0,prev-1):prev;
  toast('这里已经有标记');return false;
 }
 window.markerTools.insert(prev+1,{id:proj.nextId++,t});
 return true;
}
function pauseAt(){
 const replaying=repeatEnd!==null;
 stop();
 if(replaying){snap();return}
 idx=find(Math.max(0,player.currentTime-.025));
 hideAnswer();render();snap();
}
function toggle(){
 if(!ready)return;
 if(!player.paused){pauseAt();return}
 if(player.currentTime>=duration-.04){idx=0;render();run(0)}else run(null);
}
function replay(){
 const t=player.currentTime;
 const i=t>start()+.05?find(t-.025):idx;
 if(i!==idx){idx=i;render()}
 const last=t>start()+.05&&t<end()?t:end();
 if(unfinished()&&last===duration&&t<duration-.05){toast('先播放一小段，再按重听');return}
 run(start(),last);
}
let lastBack=-Infinity;
function previousMark(){
 const t=player.currentTime;
 const again=performance.now()-lastBack<620&&Math.abs(t-start())<1.1;
 const i=again?Math.max(0,idx-1):find(Math.max(0,t-.045));
 const limit=proj.points[i+1]?.t??duration;
 const until=t-proj.points[i].t>.05?Math.min(t,limit):limit;
 idx=i;hideAnswer();render();
 lastBack=performance.now();
 if(unfinished()&&t<=start()+.05){toast('这里是第一个标记');return}
 run(start(),until);
}
function nextMark(){
 lastBack=-Infinity;
 const next=proj.points.findIndex(p=>p.t>player.currentTime+.045);
 if(next<0){toast('后面还没有标记');return}
 const playing=!player.paused;
 jump(next);
 if(playing)run(start());
}
function jump(i){
 if(i<0||i>=proj.points.length)return;
 stop();idx=i;hideAnswer();player.currentTime=start();render();snap();
}
function skip(){
 if(!player.paused)pauseAt();
 if(unfinished()){toast('请先在本段末尾手动打点');return}
 if(revisions.dirty()||!row().ok)current().rows[active()]={...row(),skip:true,ok:false};
 hideAnswer();updateState();snap();
 if(idx===proj.points.length-1){toast('已到最后一段，可从右上角菜单开始新一轮');return}
 const t=end();jump(idx+1);run(t);
}
function confirmLine(){
 if(document.fullscreenElement&&!document.body.classList.contains('writing'))return;
 if(unfinished()){toast('请先在本段末尾手动打点');return}
 let d=row();
 if(!revisions.dirty()||!d.en?.trim()||!d.zh?.trim()){toast('请先写好英文和中文，或跳过这一段');return}
 d.ok=!d.ok;d.skip=false;current().rows[active()]=d;updateState();snap();
}
function edit(){
 revisions.edit();
 $('state').textContent='保存中…';child('confirm').textContent='确认本段';schedule();
}
$('en').oninput=$('zh').oninput=edit;
for(const id of ['history','theme','replay','reveal','revealType','speed','volume','wavebutton','confirm']){
 $(id).addEventListener('mousedown',e=>{if(document.activeElement?.tagName==='TEXTAREA')e.preventDefault()});
}
function hideAnswer(){
 revisions.hide();
 window.screenCaptions?.hide();
 window.localAssistant?.dismiss();
 vis=false;holdKey='';$('answers').hidden=true;
 child('reveal').textContent='查看原文';$('ansEn').textContent=$('ansZh').textContent='';
}
function showAnswer(){
 if(!ready)return;
 revisions.hide();
 if(document.fullscreenElement&&!document.body.classList.contains('writing')){window.screenCaptions.toggle();return}
 if(!player.paused)pauseAt();
 if(vis){
  const aiActive=window.localAssistant?.isTranslation();
  hideAnswer();if(!aiActive)return
 }
 if(window.localAssistant?.hasTranscript()&&(!proj.en.length||unfinished())){window.localAssistant.english();return}
 if(unfinished()){toast('请先手动打点，避免提前显示后面的台词');return}
 let a=ref('en'),b=ref('zh');
 if(!a&&!b){toast(proj.en.length||proj.zh.length?'这段时间内没有对应的参考字幕':'请从字幕菜单导入英文或中文字幕');return}
 $('ansEn').textContent=a;$('ansZh').textContent=b;$('answers').hidden=false;vis=true;
 child('reveal').textContent='收起原文';current().rows[active()]={...row(),seen:true};snap();
}
$('reveal').onclick=e=>{if(!prefs.hold||e.detail===0)showAnswer()};
$('reveal').onpointerdown=e=>{if(prefs.hold){$('reveal').setPointerCapture(e.pointerId);showAnswer()}};
$('reveal').onpointerup=$('reveal').onpointercancel=()=>{if(prefs.hold)hideAnswer()};
$('revealType').onclick=()=>{hideAnswer();prefs.hold=!prefs.hold;applyPrefs()};
$('play').onclick=toggle;$('media').onclick=e=>{if(!e.target.closest('button')){$('play').focus({preventScroll:true});toggle()}};
$('replay').onclick=replay;$('skip').onclick=skip;$('confirm').onclick=confirmLine;
$('prev').onclick=()=>jump(idx-1);$('next').onclick=()=>jump(idx+1);
$('mark').onclick=()=>{
 if(!ready)return;
 hideAnswer();const added=markAt(player.currentTime);
 if(added){repeatEnd=null;toast('已打点　'+time(player.currentTime,true))}
 render();snap();
};
$('seek').oninput=()=>{stop();hideAnswer();player.currentTime=+$('seek').value;idx=find(player.currentTime);render();schedule()};
$('speed').onclick=()=>{const speeds=[.5,.75,.9,1,1.25,1.5];prefs.rate=speeds[(speeds.indexOf(prefs.rate)+1)%speeds.length];applyPrefs()};
$('volume').onclick=()=>{player.muted=!player.muted;$('volume').innerHTML=icon(player.muted?'mute':'sound')};
$('watch').onclick=()=>{
 if(!watching&&!mkv.picture()&&(!proj.en.length&&!proj.zh.length&&!window.localAssistant?.hasTranscript()||!proj.showEn&&!proj.showZh)){library(false);return}
 watching=!watching;hideAnswer();render();snap();
 toast(watching?'影片字幕已开启':'影片字幕已隐藏');
};
for(const el of [sample,movie]){
 el.onplay=()=>{if(el===player){updatePlay();cancelAnimationFrame(frame);frame=requestAnimationFrame(tick)}};
 el.onpause=()=>{if(el===player)updatePlay()};
 el.ontimeupdate=()=>{if(el===player&&ready){if(el.paused)paint();else if(Date.now()-(el.last||0)>3000){snap();el.last=Date.now()}}};
 el.onended=()=>{if(el!==player)return;const rep=repeatEnd!=null;stop();if(!rep){proj.reachedEnd=true;idx=proj.points.length-1;render();snap()}};
}
$('split').onpointerdown=e=>{drawing=true;$('split').setPointerCapture(e.pointerId)};
$('split').onpointermove=e=>{if(drawing){const rect=$('workspace').getBoundingClientRect();prefs.width=clamp((e.clientX-rect.left-$('split').offsetWidth/2)*100/rect.width,43,63);document.documentElement.style.setProperty('--pos',prefs.width+'%')}};
$('split').onpointerup=$('split').onlostpointercapture=()=>{if(drawing){drawing=false;applyPrefs()}};
$('split').onkeydown=e=>{if(['ArrowRight','ArrowLeft'].includes(e.key)){prefs.width=clamp(prefs.width+(e.key==='ArrowRight'?1:-1),43,63);applyPrefs()}};
window.addEventListener('pagehide',snap);
window.addEventListener('blur',()=>{if(prefs.hold)hideAnswer();snap()});
