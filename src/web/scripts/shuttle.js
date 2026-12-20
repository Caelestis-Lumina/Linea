// A press becomes a jump only on release. Holding an arrow never also jumps.
(()=>{
 const hint=$('seekFeedback');
 let press=null,hideTimer=0;
 function feedback(text){
  clearTimeout(hideTimer);hint.textContent=text;hint.hidden=false;
 }
 function move(t){
  player.currentTime=clamp(t,0,duration);
  const next=find(player.currentTime);
  if(idx!==next){idx=next;render()}else paint();
 }
 function hold(p){
  if(press!==p||!ready)return;
  p.held=true;p.from=player.currentTime;p.since=performance.now();
  hideAnswer();repeatEnd=null;
  if(p.dir>0){
   feedback('快进　3×');
   player.playbackRate=3;
   if(player.paused&&p.from<duration)player.play().catch(()=>finish(false));
  }else{
   stop();player.muted=true;
   feedback('快退　3×');
   // Advance by elapsed time even if decoding a distant keyframe takes longer.
   p.timer=setInterval(()=>{
    if(!player.seeking)move(p.from-(performance.now()-p.since)*.003);
   },145);
  }
 }
 function finish(released){
  const p=press;if(!p)return;
  press=null;clearTimeout(p.wait);clearInterval(p.timer);
  hint.hidden=true;
  if(!ready||p.session!==importID)return;
  if(!p.held){
   if(!released)return;
   hideAnswer();repeatEnd=null;
   move(player.currentTime+p.dir*prefs.seekStep);
   feedback((p.dir>0?'前进　':'后退　')+prefs.seekStep+' 秒');
   hideTimer=setTimeout(()=>hint.hidden=true,680);
  }else{
   if(p.dir<0)move(p.from-(performance.now()-p.since)*.003);
   player.playbackRate=p.rate;player.muted=p.muted;
   if(p.paused)stop();
   else if(player.paused&&player.currentTime<duration&&!player.ended)player.play().catch(()=>{});
  }
  snap();
 }
 window.addEventListener('keydown',e=>{
  if(e.key!=='ArrowRight'&&e.key!=='ArrowLeft')return;
  if(e.defaultPrevented||!ready||!document.fullscreenElement||$('panel').open||!$('actions').hidden||
     e.altKey||e.metaKey||e.ctrlKey||e.shiftKey||e.isComposing||body.classList.contains('writing')||
     document.activeElement?.matches('textarea,select,input:not([type=range]),[contenteditable=true]'))return;
  e.preventDefault();
  if(e.repeat||press)return;
  const p=press={session:importID,key:e.key,dir:e.key==='ArrowRight'?1:-1,
   paused:player.paused,rate:player.playbackRate,muted:player.muted};
  p.wait=setTimeout(()=>hold(p),350);
 });
 window.addEventListener('keyup',e=>{if(e.key===press?.key){e.preventDefault();finish(true)}});
 function cancel(){finish(false);hint.hidden=true}
 window.addEventListener('blur',cancel);
 window.addEventListener('pointerdown',cancel,true);
 window.addEventListener('keydown',e=>{if(press&&e.key!==press.key)cancel()},true);
 document.addEventListener('fullscreenchange',cancel);
 document.addEventListener('visibilitychange',cancel);
})();
