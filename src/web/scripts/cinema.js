const body=document.body;
// Only an opted-in Windows host replaces its caption. Browsers keep their own.
(()=>{
 const port=window.chrome?.webview;
 if(!port)return;
 const group=$('windowControls'),size=$('winSize');
 port.addEventListener('message',e=>{
  if(e.data!=='frame:normal'&&e.data!=='frame:maximized')return;
  const max=e.data==='frame:maximized';
  size.title=max?'还原':'最大化';
  size.setAttribute('aria-label',size.title);
  size.classList.toggle('restore',max);
  group.hidden=false;
  body.classList.add('framed');
 });
 group.addEventListener('mousedown',e=>e.preventDefault());
 $('winMin').onclick=()=>port.postMessage('frame:minimize');
 size.onclick=()=>port.postMessage('frame:toggle');
 $('winClose').onclick=()=>{snap();port.postMessage('frame:close')};
 const root=document.documentElement;
 const sync=()=>port.postMessage('frame:'+root.dataset.theme);
 new MutationObserver(sync).observe(root,{attributes:true,attributeFilter:['data-theme']});
 sync();
})();
let hideTimer,controlsHidden=false;
function showMenu(visible){
 $('actions').hidden=!visible;
 $('more').setAttribute('aria-expanded',String(visible));
}
$('more').onclick=()=>showMenu($('actions').hidden);
document.addEventListener('pointerdown',e=>{
 if(!e.target.closest('#more,#actions'))showMenu(false);
});
function toggleFullscreenControls(){
 const show=body.classList.contains('quietView')&&$('actions').hidden;
 showMenu(false);hideHints();clearTimeout(hideTimer);
 controlsHidden=!show;
 if(show){revealPlayer();return}
 // Remove focus from the last button so Enter cannot click it a second time.
 $('play').focus({preventScroll:true});
 body.classList.add('quietView');
}
function revealPlayer(e){
 if(controlsHidden){
  if(e?.type!=='pointerdown')return;
  controlsHidden=false;
 }
 if(e?.type==='pause'&&!$('peek').hidden)return;
 clearTimeout(hideTimer);
 body.classList.remove('quietView');
 hideTimer=setTimeout(function fade(){
  if(player.paused&&$('peek').hidden)return;
  if($('panel').open||!$('actions').hidden||$('seek').matches(':active')||timeline.dragging()||$('track').classList.contains('movingMark')){
   hideTimer=setTimeout(fade,400);return;
  }
  body.classList.add('quietView');
 },1500);
}
for(const el of [movie,sample]){
 el.addEventListener('play',revealPlayer);
 el.addEventListener('pause',revealPlayer);
}
window.addEventListener('pointermove',revealPlayer,{passive:true});
window.addEventListener('pointerdown',revealPlayer,{passive:true});
let lastField=$('en'),savedField=null;
const isField=el=>el===$('en')||el===$('zh');
function enterSheet(){
 if(controlsHidden){controlsHidden=false;revealPlayer()}
 if(!$('peek').hidden)hideAnswer();
 body.classList.add('writing');
 $('write').inert=false;
 if(watching){watching=false;render();snap()}
}
function openWriting(target=$('en')){
 if(!ready)return;
 savedField=null;
 enterSheet();
 if(!player.paused&&repeatEnd===null&&document.activeElement!==$('en')&&document.activeElement!==$('zh')){
  const next=find(player.currentTime);if(next!==idx){idx=next;render()}
 }
 target.focus({preventScroll:true});
}
function closeWriting(){
 savedField=null;
 hideAnswer();
 body.classList.remove('writing');
 $('play').focus({preventScroll:true});
 $('write').inert=!!document.fullscreenElement;
 revealPlayer();
}
$('write').addEventListener('focusin',e=>{
 if(isField(e.target))lastField=e.target;
 if(ready)enterSheet();
});
$('write').addEventListener('pointerdown',e=>{
 if(ready&&!body.classList.contains('writing')&&e.target.closest('button'))enterSheet();
});
$('view').addEventListener('focusin',e=>{
 if(e.target===$('fullscreen')||e.target===$('study')||(document.fullscreenElement&&e.target!==$('play')))return;
 if(body.classList.contains('writing')){
  hideAnswer();body.classList.remove('writing');$('write').inert=!!document.fullscreenElement;
 }
});
$('study').onclick=()=>openWriting();
$('collapse').onclick=closeWriting;
// A fullscreenchange event can arrive after the next Tab, click or keystroke.
// An explicit edit or focus change supersedes the pre-transition selection.
$('write').addEventListener('input',()=>{savedField=null});
document.addEventListener('pointerdown',()=>{savedField=null},true);
function fieldSelection(){
 if(!body.classList.contains('writing'))return null;
 const field=isField(document.activeElement)?document.activeElement:lastField;
 return {field,start:field.selectionStart,end:field.selectionEnd,direction:field.selectionDirection,scroll:field.scrollTop};
}
$('fullscreen').addEventListener('mousedown',e=>{if(isField(document.activeElement))e.preventDefault()});
$('fullscreen').onclick=async()=>{
 savedField=fieldSelection();
 try{
  if(document.fullscreenElement)await document.exitFullscreen();
  else await document.documentElement.requestFullscreen();
 }catch{savedField=null;toast('当前窗口暂时不能进入全屏')}
};
document.addEventListener('fullscreenchange',()=>{
 const full=!!document.fullscreenElement;
 controlsHidden=false;
 const selection=savedField||fieldSelection();
 savedField=null;
 body.classList.toggle('cinema',full);
 body.classList.toggle('writing',!!selection);
 $('write').inert=full&&!selection;
 showMenu(false);
 $('fullscreen').innerHTML=icon(full?'shrink':'expand');
 $('fullscreen').title=(full?'退出全屏':'全屏')+'  '+prefs.keys.fullscreen;
 $('fullscreen').setAttribute('aria-label',$('fullscreen').title);
 if(selection){
  const {field,start,end,direction,scroll}=selection;
  field.focus({preventScroll:true});field.setSelectionRange(start,end,direction);field.scrollTop=scroll;
 }else $('play').focus({preventScroll:true});
 revealPlayer();
});
$('media').addEventListener('click',()=>{
 if(body.classList.contains('writing'))closeWriting();
});
$('play').addEventListener('click',()=>{
 if(body.classList.contains('writing'))closeWriting();
});
window.addEventListener('keydown',e=>{
 if((e.key==='Tab'&&!e.altKey)||e.code==='Space')revealPlayer();
});

// Watching and writing have the same keyboard behavior at either window size.
window.screenCaptions=(()=>{
 const overlay=$('peek'),en=$('peekEn'),zh=$('peekZh'),note=$('peekNote');
 let previous='',lastTime=-1,session=0;
 function hide(){
  if(overlay.hidden)return;
  overlay.hidden=true;session++;previous='';lastTime=-1;
  en.textContent=zh.textContent=note.textContent='';
  mkv.drawPictures();
 }
 function lineAt(lines,t,paused){
  if(!lines.length)return null;
  let lo=0,hi=lines.length;
  while(lo<hi){
   const m=(lo+hi)>>1;
   if(lines[m].s<=t)lo=m+1;else hi=m;
  }
  let i=lo-1;
  // A short pause after the last syllable still belongs to the line just heard.
  if(i<0||t>lines[i].e+(paused?1.6:.12)){
   if((paused||t<.5)&&lines[lo]?.s<=t+.5)i=lo;else return null;
  }
  const c=lines[i];
  let first=i;
  while(first>0&&lines[first-1].s<=t&&lines[first-1].e>t&&lines[first-1].e>c.s)first--;
  const join=(a,b)=>lines.slice(a,b).map(x=>x.t).join(' ');
  return {s:c.s,e:c.e,target:join(first,i+1),before:join(Math.max(0,first-2),first).slice(-700),after:join(i+1,i+3).slice(0,700)};
 }
 function refresh(t){
  if(overlay.hidden||t===lastTime)return;
  lastTime=t;
  if(mkv.picture()){mkv.drawPictures();return}
  const local=window.localAssistant;
  const english=proj.en.length?proj.en:local?.dialogue()||[];
  const bothOff=!proj.showEn&&!proj.showZh;
  const paused=player.paused;
  const line=lineAt(english,t,paused);
  let chinese=lineAt(proj.zh,t,paused);
  if(line&&chinese&&(line.s>=chinese.e||chinese.s>=line.e))chinese=null;
  if(!chinese&&line&&paused)chinese=lineAt(proj.zh,(line.s+line.e)/2,false);
  const key=[line?.s,chinese?.s,paused,english.length,proj.zh.length].join('|');
  if(previous===key)return;
  previous=key;
  const showZh=proj.showZh||bothOff;
  en.textContent=(proj.showEn||bothOff)?line?.target||'':'';
  zh.textContent=showZh?chinese?.target||'':'';
  note.textContent='';
  if(showZh&&!chinese&&line&&paused){
   const token=session;
   if(local?.translateOnScreen(line,(value,message)=>{
    if(session!==token||overlay.hidden||previous!==key)return;
    zh.textContent=value;
    note.textContent=value?'AI 参考':message||'未能翻译本句';
   })){note.textContent='本机翻译中…';return}
  }
  if(!english.length&&!proj.zh.length)note.textContent=local?'请先导入字幕或识别整片英文':'请先导入参考字幕';
  else if(paused&&!zh.textContent&&!en.textContent)note.textContent='当前位置没有对应的字幕';
 }
 function toggle(){
  if(!overlay.hidden){hideAnswer();return}
  hideHints();showMenu(false);
  if(prefs.peekPause&&!player.paused)pauseAt();
  hideAnswer();clearTimeout(hideTimer);
  body.classList.add('quietView');
  overlay.hidden=false;session++;
  refresh(player.currentTime);
 }
 return {hide,refresh,toggle};
})();
