// Handle dragging is scoped to the expanded track. The range below stays a normal seek control.
(()=>{
 const track=$('track'),ticks=$('ticks'),tip=$('markTip');
 let drag=null,hot=null,selected=null,timer=0;
 const past=[],future=[];
 const tick=i=>ticks.querySelector('[data-index="'+i+'"]');
 function limits(i){
  return [Math.ceil((proj.points[i-1].t+.09)*1000-1e-7)/1000,
          Math.floor(((proj.points[i+1]?.t??duration)-.09)*1000+1e-7)/1000];
 }
 function paintSelection(){
  const i=selected===null?-1:proj.points.findIndex(p=>p.id===selected);
  const old=ticks.querySelector('.picked');
  if(old)old.classList.remove('picked');
  if(i>0&&track.classList.contains('expanded')&&tick(i)){
   tick(i).classList.add('picked');
   track.setAttribute('aria-label','标记 '+i+'，'+stamp(proj.points[i].t)+'。左右键微调，Delete 删除并合并相邻两段。');
  }else track.setAttribute('aria-label','波形与标记');
 }
 function clearSelection(){
  selected=null;clearTip();paintSelection();
 }
 function reset(){
  drag=null;selected=null;clearTip();past.length=future.length=0;
  track.classList.remove('movingMark');$('wavebutton').setAttribute('aria-expanded','false');
 }
 function remember(op){
  past.push(op);future.length=0;
  if(past.length>150)past.shift();
 }
 // Keep just the two rows affected by a split or merge. Later text edits elsewhere are untouched.
 function topology(cmd,split){
  const {i,point}=cmd,points=proj.points,left=points[i-1].id,right=point.id;
  const read=r=>structuredClone([r.rows[left],r.rows[right]]);
  const dest=split?'apart':'joined',source=split?'joined':'apart';
  const before=proj.rounds.map(read);
  for(const [j,r] of proj.rounds.entries()){
   const pair=before[j];
   if(cmd[dest]?.[j]&&JSON.stringify(pair)===JSON.stringify(cmd[source]?.[j])){
    const saved=structuredClone(cmd[dest][j]);
    for(const [k,id] of [left,right].entries()){
     if(saved[k]===undefined)delete r.rows[id];else r.rows[id]=saved[k];
    }
   }else if(split){
    if(r.rows[left])r.rows[left].ok=false;
   }else{
    if(r.rows[right])r.rows[left]=joinRows(r.rows[left],r.rows[right]);
    delete r.rows[right];
   }
  }
  revisions.limit(left);
  cmd[source]=before;cmd[dest]=proj.rounds.map(read);
  if(split)points.splice(i,0,point);else points.splice(i,1);
  preservePosition();
  idx=i-1;selected=split?point.id:null;
  if(['en','zh','seq'].some(k=>before[round][0]?.[k]!==row()[k]))revisions.enter(true);
 }
 function insert(i,point){
  const cmd={kind:'insert',i,point,oldIdx:idx};
  topology(cmd,true);remember(cmd);
 }
 function remove(i){
  clearTip();hideAnswer();
  if(repeatEnd!==null&&Math.abs(repeatEnd-proj.points[i].t)<.001)repeatEnd=null;
  const cmd={kind:'remove',i,point:proj.points[i],oldIdx:idx};
  topology(cmd,false);remember(cmd);
  render();snap();revealPlayer();
  toast('已合并相邻两段　Ctrl + Z 撤销');
 }
 function requestRemove(i){
  const point=proj.points[i],left=proj.points[i-1],panel=$('panel');
  if(i<1||!point||!left)return;
  const commit=()=>{
   if(panel.open)closePanel();
   if(proj.points[i]===point&&proj.points[i-1]===left)remove(i);
  };
  // The writing fields can be blank even if both sides have saved revisions.
  if(!revisions.latest(left.id)||!revisions.latest(point.id)){commit();return}
  const fromTrack=document.activeElement===track;
  modal('合并这两段吗？');
  make('p','第 '+pad(i)+' 段和第 '+pad(i+1)+' 段都有自写字幕。删除标记后，各轮的相邻内容会按先后合并，合并后保留最近三版。');
  const buttons=make('div','','row mergeActions');
  const cancel=action('取消',closePanel,'soft',buttons);
  action('删除标记并合并',commit,'primary',buttons);
  cancel.focus({preventScroll:true});
  if(fromTrack)panel.addEventListener('close',()=>{
   if(!panel.open&&proj.points[i]===point&&track.classList.contains('expanded')){
    track.focus({preventScroll:true});selected=point.id;paintSelection();
   }
  },{once:true});
 }
 function shift(point,t){
  if(repeatEnd!==null&&Math.abs(repeatEnd-point.t)<.001)repeatEnd=t;
  point.t=t;selected=point.id;
 }
 function adjust(i,t){
  const point=proj.points[i];if(!point||i<1||!Number.isFinite(t))return;
  const [lo,hi]=limits(i);if(lo>hi)return;
  const value=+clamp(t,lo,hi).toFixed(3);
  if(Math.abs(value-point.t)<.0005)return;
  remember({kind:'move',point,from:point.t,to:value});
  hideAnswer();shift(point,value);
 }
 function history(redo){
  const stack=redo?future:past,cmd=stack.pop();
  if(!cmd){toast(redo?'没有可重做的标记操作':'没有可撤销的标记操作');return}
  hideAnswer();
  if(cmd.kind==='move')shift(cmd.point,redo?cmd.to:cmd.from);
  else{
   topology(cmd,(cmd.kind==='insert')===redo);
   if(!redo)idx=clamp(cmd.oldIdx,0,proj.points.length-1);
  }
  (redo?past:future).push(cmd);
  render();snap();revealPlayer();
  if(track.classList.contains('expanded')&&selected!==null)flash();
  else toast(redo?'已重做标记操作':'已撤销标记操作');
 }
 const stamp=t=>srtTime(t).replace(',','.').replace(/^00:/,'');
 function clearTip(){
  clearTimeout(timer);
  if(hot)hot.classList.remove('hot');
  hot=null;tip.hidden=true;
 }
 function flash(){
  const i=proj.points.findIndex(pt=>pt.id===selected);
  if(i<1||!tick(i))return;
  clearTimeout(timer);highlight(tick(i),i,proj.points[i].t);
  timer=setTimeout(clearTip,1250);
 }
 function highlight(el,index,t,fine=false){
  if(hot!==el){clearTip();hot=el;hot.classList.add('hot')}
  tip.textContent=pad(index)+'  ·  '+stamp(t)+(fine?'　精调':'');
  tip.style.left='clamp(44px,'+timeline.percent(t)+'%,calc(100% - 44px))';
  tip.hidden=false;
 }
 function nearest(e){
  const el=e.target.closest('#ticks b');
  if(!el||!track.classList.contains('expanded'))return null;
  const rect=track.getBoundingClientRect();
  const pos=timeline.left()+(e.clientX-rect.left)/rect.width*timeline.span();
  let i=+el.dataset.index;
  // Wider hit areas may overlap when several marks are close together.
  const pts=proj.points;
  while(i>1&&pts[i-1].t>=timeline.left()&&pos<(pts[i].t+pts[i-1].t)/2)i--;
  while(i<pts.length-1&&pts[i+1].t<=timeline.right()&&pos>(pts[i].t+pts[i+1].t)/2)i++;
  return {el:tick(i),index:i,t:pts[i].t};
 }
 function move(e){
  const d=drag;
  if(e.pointerId!==d.pointer)return;
  const dx=e.clientX-d.x;
  if(!d.started&&Math.abs(dx)<2)return;
  d.started=true;
  const scale=e.shiftKey?Math.min(d.scale/5,.01):d.scale;
  d.pos=clamp(d.pos+dx*scale,d.lo,d.hi);
  d.x=e.clientX;
  const pos=d.value=+d.pos.toFixed(3);
  d.el.style.left=timeline.percent(pos)+'%';
  highlight(d.el,d.index,pos,e.shiftKey);
  if(d.index===idx||d.index===idx+1){
   const a=d.index===idx?pos:start(),b=d.index===idx+1?pos:end();
   timeline.region(a,b);
   $('span').textContent=time(a,true)+' – '+(unfinished()?'待打点':time(b,true));
  }
 }
 function finish(commit){
  const d=drag;if(!d)return;
  drag=null;
  if(d.el.hasPointerCapture(d.pointer))d.el.releasePointerCapture(d.pointer);
  track.classList.remove('movingMark');
  clearTip();
  if(importID!==d.source||!ready||proj.points[d.index]!==d.point)return;
  if(commit&&d.started&&Math.abs(d.value-d.t)>.0005){
   adjust(d.index,d.value);
   render();snap();
  }else if(d.started)render();
  else paintSelection();
  if(commit)flash();
  revealPlayer();
 }
 track.addEventListener('pointerdown',e=>{
  if(!ready||drag||!e.isPrimary||e.button!==0)return;
  const hit=nearest(e);if(!hit)return;
  e.preventDefault();e.stopPropagation();
  const pts=proj.points,i=hit.index;
  const [lo,hi]=limits(i);
  if(lo>hi)return;
  clearTimeout(timer);
  track.focus({preventScroll:true});selected=pts[i].id;paintSelection();
  if(e.detail===2){editMarker(i);return}
  drag={...hit,point:pts[i],pos:hit.t,value:hit.t,source:importID,
   scale:timeline.span()/track.getBoundingClientRect().width,x:e.clientX,lo:Math.max(lo,timeline.left()),hi:Math.min(hi,timeline.right()),pointer:e.pointerId};
  hit.el.setPointerCapture(e.pointerId);
  track.classList.add('movingMark');
  highlight(hit.el,i,hit.t);
  revealPlayer();
 });
 track.addEventListener('dblclick',e=>{
  const hit=nearest(e);if(!hit||$('panel').open)return;
  e.preventDefault();editMarker(hit.index);
 });
 track.addEventListener('contextmenu',e=>{
  const hit=nearest(e);if(!hit)return;
  e.preventDefault();editMarker(hit.index);
 });
 track.addEventListener('blur',()=>{if(!drag)clearSelection()});
 $('seek').addEventListener('pointerdown',clearSelection);
 document.addEventListener('pointerdown',e=>{
  if(!drag&&selected!==null&&!track.contains(e.target))clearSelection();
 },true);
 track.addEventListener('pointermove',e=>{
  if(drag){move(e);return}
  if(e.buttons||!ready){clearTip();return}
  const hit=nearest(e);
  if(hit)highlight(hit.el,hit.index,hit.t);else clearTip();
 });
 track.addEventListener('pointerleave',()=>{if(!drag)clearTip()});
 track.addEventListener('pointerup',e=>{
  if(!drag||e.pointerId!==drag.pointer)return;
  move(e);finish(true);
 });
 for(const type of ['lostpointercapture','pointercancel'])track.addEventListener(type,e=>{
  if(drag?.pointer===e.pointerId)finish(false);
 });
 window.addEventListener('keydown',e=>{
  if(drag){
   if(e.key==='Escape'){e.preventDefault();e.stopImmediatePropagation();finish(false)}
   else if(!['Shift','Control','Alt','Meta'].includes(e.key))finish(false);
   return;
  }
  if(!ready||e.isComposing||e.keyCode===229||e.altKey||e.metaKey||$('panel').open)return;
  if(document.activeElement?.matches('textarea,input:not([type=range]),select,[contenteditable=true]'))return;
  if(e.ctrlKey&&e.code==='KeyZ'){
   e.preventDefault();e.stopImmediatePropagation();if(!e.repeat)history(e.shiftKey);return;
  }
  if(e.ctrlKey||document.activeElement!==track||selected===null||!track.classList.contains('expanded'))return;
  const i=proj.points.findIndex(p=>p.id===selected);
  if(i<1||!tick(i)?.classList.contains('picked'))return;
  if(e.key==='Delete'&&!e.shiftKey){
   e.preventDefault();e.stopImmediatePropagation();
   if(!e.repeat)requestRemove(i);
   return;
  }
  if(e.key==='ArrowLeft'||e.key==='ArrowRight'){
   e.preventDefault();e.stopImmediatePropagation();
   adjust(i,proj.points[i].t+(e.key==='ArrowLeft'?-1:1)*(e.shiftKey?.01:.1));
   render();snap();flash();revealPlayer();
  }
 },true);
 window.addEventListener('blur',()=>{finish(false);clearTip()});
 document.addEventListener('fullscreenchange',()=>{finish(false);clearTip()});
 window.addEventListener('resize',()=>{finish(false);clearTip()});
 new MutationObserver(()=>{if(hot&&!hot.isConnected){finish(false);clearTip()}}).observe(ticks,{childList:true});
 window.markerTools={reset,insert,requestRemove,adjust,clearSelection,paintSelection};
})();
