// All positions are absolute movie seconds. Only the projection onto the rail changes.
const timeline=(()=>{
 const track=$('track'),canvas=$('wave'),seek=$('seek'),button=$('wavebutton');
 const port=window.chrome?.webview,rate=50,block=10,cache=new Map();
 let native=false,expanded=false,left=0,origin=0,pending=null,serial=0,failed=false;
 let gesture=null,raf=0,browserJob=0,levels=null;
 const zoom=()=>expanded&&duration>60;
 const span=()=>zoom()?60:duration;
 const right=()=>Math.min(duration,left+span());
 const percent=t=>clamp(100*(t-left)/span(),0,100);
 const center=t=>clamp(t-30,0,Math.max(0,duration-60));
 function region(a,b){
  $('region').style.left=percent(a)+'%';
  $('region').style.width=Math.max(0,percent(b)-percent(a))+'%';
  $('region').hidden=unfinished()||a>=right()||b<=left;
 }
 function marks(){
  const ticks=$('ticks'),nodes=[];
  for(let i=zoom()?Math.max(1,find(left-.002)):1;i<proj.points.length;i++){
   const t=proj.points[i].t;
   if(t<left)continue;
   if(t>right())break;
   const el=document.createElement('b');
   el.style.left=percent(t)+'%';el.dataset.index=i;
   el.setAttribute('aria-label','标记 '+i+'　'+time(t,true));nodes.push(el);
  }
  ticks.replaceChildren(...nodes);
  window.markerTools?.paintSelection();
  region(start(),end());
 }
 function cancel(){
  if(pending)port.postMessage({op:'cancel',id:pending.id});
  pending=null;
 }
 function unavailable(message){
  failed=true;canvas.removeAttribute('aria-busy');
  toast(message||'此影片暂时无法提取波形，仍可调整进度和标记。');
 }
 // Blocks are relative to the first visible window. Decode only gaps, in batches
 // of at most 60 seconds. Keep a small working set for scrubbing back and forth.
 function request(){
  if(!expanded||!file||!native||failed)return;
  if(pending){
   if(pending.end>left&&pending.start<right())return;
   cancel();
  }
  const first=Math.floor((left-origin)/block+1e-7),last=Math.ceil((right()-origin)/block-1e-7);
  let a=first;
  while(a<last&&cache.has(a))a++;
  if(a>=last){canvas.removeAttribute('aria-busy');return}
  let b=a+1;
  while(b<last&&b<a+6&&!cache.has(b))b++;
  const start=Math.max(0,origin+a*block),end=Math.min(duration,origin+b*block);
  if(end<=start)return;
  const id='wave-'+(++serial);
  pending={id,a,b,start,end};
  canvas.setAttribute('aria-busy','true');
  try{shelf.postMedia({op:'wave',id,start,end,duration,sample:false,audioTrack:mkv.audioTrack()})}
  catch{pending=null;unavailable()}
 }
 port?.addEventListener('message',e=>{
  const {id,data}=e.data||{};
  if(id==='ready'){native=!!data?.wave;if(native&&expanded&&file){failed=false;request()}return}
  if(!pending||pending.id!==id)return;
  const job=pending;pending=null;
  if(!expanded||!ready)return;
  if(data?.event!=='wave'||!Array.isArray(data.peaks)){unavailable(data?.message);return}
  for(let i=job.a;i<job.b;i++){
   const offset=Math.round((origin+i*block-job.start)*rate),part=new Uint8Array(rate*block);
   for(let j=0;j<part.length;j++)part[j]=data.peaks[offset+j]||0;
   cache.set(i,part);
  }
  for(const i of cache.keys())if(Math.abs(origin+(i+.5)*block-(left+span()/2))>90)cache.delete(i);
  draw();request();
 });
 async function load(){
  if(!file){levels=__WAVE__;draw();return}
  if(native){request();return}
  if(levels){draw();return}
  if(file.size>48*1024*1024||duration>60){
   unavailable('长片波形请使用 Linea 桌面版。这里仍可拖动播放头和标记。');return;
  }
  const token=++browserJob;
  try{
   const ctx=new OfflineAudioContext(1,1,8000),buf=await ctx.decodeAudioData(await file.arrayBuffer());
   if(token!==browserJob||native)return;
   const channel=buf.getChannelData(0),step=Math.max(1,Math.floor(channel.length/1300));
   levels=[];
   for(let i=0;i<channel.length;i+=step){
    let mx=0;for(let j=i;j<Math.min(i+step,channel.length);j++)mx=Math.max(mx,Math.abs(channel[j]));
    levels.push(Math.sqrt(mx));
   }
   draw();
  }catch{if(token===browserJob&&expanded&&!native)unavailable()}
 }
 function draw(){
  if(!expanded||canvas.hidden)return;
  const ratio=window.devicePixelRatio||1,w=canvas.clientWidth,h=canvas.clientHeight;
  if(!w||!h)return;
  const width=Math.round(w*ratio),height=Math.round(h*ratio);
  if(canvas.width!==width||canvas.height!==height){canvas.width=width;canvas.height=height}
  const ctx=canvas.getContext('2d');
  ctx.setTransform(ratio,0,0,ratio,0,0);ctx.clearRect(0,0,w,h);ctx.fillStyle=getComputedStyle(canvas).color;
  for(let x=0;x<w;x+=3){
   let k=0;
   if(levels)k=levels[Math.floor(x/w*levels.length)]||0;
   else{
    const a=Math.floor((left-origin+x/w*span())*rate);
    const b=Math.ceil((left-origin+(x+3)/w*span())*rate);
    for(let j=a;j<b;j++){
     const i=Math.floor(j/(block*rate));
     k=Math.max(k,(cache.get(i)?.[j-i*block*rate]||0)/255);
    }
   }
   if(k>0){const v=Math.max(1,k*h);ctx.fillRect(x,(h-v)/2,1.6,v)}
  }
 }
 function bounds(){
  seek.min=left;seek.max=right();
  seek.setAttribute('aria-label',zoom()?'播放进度，局部波形 '+time(left)+' 至 '+time(right()):'播放进度');
  if(zoom())seek.title='波形范围　'+time(left,true)+' – '+time(right(),true)+'　·　拖至边缘连续移动';
  else seek.removeAttribute('title');
  marks();draw();request();
 }
 function follow(t){
  if(!zoom()||gesture||track.classList.contains('movingMark'))return;
  // Recenter when the playhead leaves the current minute. Keep precise edits stationary.
  if(t<left-.001||t>right()+.001||(!player.paused&&t>=right()-.5&&right()<duration)){
   left=center(t);bounds();
  }
 }
 function setExpanded(value){
  endDrag();cancel();expanded=value;failed=false;
  left=zoom()?center(player.currentTime):0;
  if(!cache.size)origin=left;
  $('dock').classList.toggle('showMarks',value);
  track.classList.toggle('expanded',value);
  button.classList.toggle('active',value);button.setAttribute('aria-expanded',String(value));
  canvas.hidden=!value;canvas.removeAttribute('aria-busy');
  window.markerTools?.clearSelection();
  bounds();paint();
  if(value)load();
 }
 button.onclick=()=>{if(ready)setExpanded(!expanded)};
 function changeAudio(){
  cancel();browserJob++;cache.clear();levels=null;failed=false;
  if(expanded){origin=left;draw();load()}
 }
 function reset(){
  endDrag();
  left=origin=0;expanded=false;failed=false;seek.min=0;
  changeAudio();
  seek.removeAttribute('title');seek.setAttribute('aria-label','播放进度');
  canvas.removeAttribute('aria-busy');
 }
 // A held pointer keeps scrolling even when the OS stops sending move events.
 function scrub(){
  const g=gesture;if(!g)return;
  const target=clamp(left+g.ratio*span(),0,duration);
  player.currentTime=target;
  const i=find(target);
  if(i!==idx){idx=i;render()}else paint();
  $('seekTip').style.left='clamp(40px,'+percent(target)+'%,calc(100% - 40px))';
  $('seekTip').textContent=time(target,true);$('seekTip').hidden=false;
 }
 function edge(now){
  raf=0;const g=gesture;if(!g||!g.speed)return;
  const dt=clamp((now-g.last)/1000,0,.06);g.last=now;
  const next=clamp(left+g.speed*dt,0,duration-60);
  if(next!==left){left=next;bounds();scrub()}
  if(g.speed<0?left>0:right()<duration)raf=requestAnimationFrame(edge);
 }
 function pointer(e){
  const g=gesture;if(!g||g.id!==e.pointerId)return;
  const rect=track.getBoundingClientRect(),x=e.clientX-rect.left;
  g.ratio=clamp(x/rect.width,0,1);
  const band=Math.min(32,rect.width*.08);
  const factor=clamp((band-Math.min(x,rect.width-x))/band,0,1);
  g.speed=(x<rect.width/2?-1:1)*24*factor*factor;
  scrub();
  if(g.speed&&!raf){g.last=performance.now();raf=requestAnimationFrame(edge)}
 }
 function endDrag(e){
  const g=gesture;if(!g||(e?.pointerId!=null&&e.pointerId!==g.id))return;
  gesture=null;cancelAnimationFrame(raf);raf=0;
  $('seekTip').hidden=true;track.classList.remove('scrubbing');
  if(seek.hasPointerCapture(g.id))seek.releasePointerCapture(g.id);
  if(ready){schedule();revealPlayer()}
 }
 seek.addEventListener('pointerdown',e=>{
  if(!ready||!zoom()||!e.isPrimary||e.button!==0||gesture)return;
  e.preventDefault();stop();hideAnswer();seek.focus({preventScroll:true});
  gesture={id:e.pointerId};track.classList.add('scrubbing');
  seek.setPointerCapture(e.pointerId);pointer(e);
 });
 seek.addEventListener('pointermove',pointer);
 for(const type of ['pointerup','pointercancel','lostpointercapture'])seek.addEventListener(type,endDrag);
 window.addEventListener('blur',endDrag);
 window.addEventListener('resize',endDrag);
 document.addEventListener('fullscreenchange',endDrag);
 new ResizeObserver(draw).observe(canvas);
 return {reset,changeAudio,draw,marks,region,follow,percent,span,right,left:()=>left,dragging:()=>!!gesture};
})();
