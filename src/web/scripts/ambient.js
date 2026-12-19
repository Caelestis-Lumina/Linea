// Low frequency sampling keeps the background quiet even when a film cuts quickly.
(()=>{
 const backdrop=$('ambient'),surfaces=[...backdrop.querySelectorAll('.wash canvas')];
 const contexts=surfaces.map(canvas=>canvas.getContext('2d',{alpha:false,willReadFrequently:true}));
 const reduce=matchMedia('(prefers-reduced-motion:reduce)');
 // Mix four soft pigments on a tiny color field. The sheet samples the blurred
 // result, so no outlines or high-resolution per-frame processing are needed.
 const flow=$('flow'),brush=flow.getContext('2d',{alpha:false});
 const {width:w,height:h}=flow,pixels=brush.createImageData(w,h);
 const base=[[255,232,190],[124,133,170],[239,158,130],[255,248,228]];
 let palette=base.flat(),target=palette,timer=0,phase=0,lastFrame=0;
 function samplePalette(data){
  const totals=base.map(()=>[0,0,0,0]);
  for(let i=0;i<data.length;i+=4){
   const r=data[i],g=data[i+1],b=data[i+2],light=(r+g+b)/3;
   if(light<24)continue;
   const bucket=totals[light>200?3:b>r?1:r-g>50?2:0];
   bucket[0]+=r;bucket[1]+=g;bucket[2]+=b;bucket[3]++;
  }
  target=base.flatMap((color,i)=>color.map((v,c)=>{
   const [,,,count]=totals[i];
   return count?v*.68+totals[i][c]/count*.32:v;
  }));
 }
 function paintFlow(){
  const t=phase,out=pixels.data;
  for(let j=0;j<h;j++)for(let i=0;i<w;i++){
   const x=i/w,y=j/h;
   const u=x+.12*Math.sin(y*6+t)+.05*Math.sin(x*7-y*4-t*.73);
   const v=y+.14*Math.cos(x*5-t*.8)+.07*Math.sin(y*5+x*3+t*.9);
   const a=.5+.5*Math.sin(5*u+2.2*v+t*.82);
   const b=.5+.5*Math.cos(4*v-3*u+t*.69);
   const k=4*(j*w+i);
   for(let c=0;c<3;c++){
    const top=palette[c]*(1-a)+palette[3+c]*a;
    const bottom=palette[6+c]*(1-a)+palette[9+c]*a;
    out[k+c]=top*(1-b)+bottom*b;
   }
   out[k+3]=255;
  }
  brush.putImageData(pixels,0,0);
 }
 function refreshFlow(){
  clearTimeout(timer);
  if(document.hidden||document.fullscreenElement||reduce.matches||prefs.motion===false){
   lastFrame=0;return;
  }
  const now=performance.now(),dt=lastFrame?Math.min(.25,(now-lastFrame)/1000):0;
  lastFrame=now;phase+=dt*.18;
  for(let c=0;c<palette.length;c++)palette[c]+=(target[c]-palette[c])*(1-Math.exp(-dt/2.5));
  paintFlow();timer=setTimeout(refreshFlow,80);
 }
 window.refreshFlow=refreshFlow;
 reduce.addEventListener('change',refreshFlow);
 document.addEventListener('fullscreenchange',refreshFlow);
 document.addEventListener('visibilitychange',refreshFlow);
 paintFlow();refreshFlow();
 let top=0,last=-Infinity,attached=-1;
 function tint(force=false){
  if(!ready||document.hidden||document.fullscreenElement)return;
  const art=$('art'),demo=player===sample;
  if(demo?(!art.complete||!art.naturalWidth):(movie.readyState<2||!movie.videoWidth||movie.seeking))return;
  const now=performance.now(),fresh=attached!==importID;
  if(!fresh&&((!force&&(demo||reduce.matches||prefs.motion===false||now-last<3200))||now-last<280))return;
  const el=demo?art:movie,ctx=contexts[1-top];
  try{
   ctx.drawImage(el,0,0,28,16);
   const data=ctx.getImageData(0,0,28,16).data;
   let max=0;
   for(let i=0;i<data.length;i+=4)max=Math.max(max,data[i]+data[i+1]+data[i+2]);
   if(max<75&&!fresh)return;
   samplePalette(data);
   if(fresh||reduce.matches||prefs.motion===false){palette=target.slice();paintFlow()}
  }catch{return}
  top=1-top;attached=importID;last=now;
  surfaces.forEach((canvas,i)=>canvas.classList.toggle('visible',i===top));
  backdrop.classList.add('ready');
 }
 $('art').addEventListener('load',()=>tint(true));
 for(const el of [movie,sample]){
  for(const event of ['loadeddata','seeked','pause'])el.addEventListener(event,()=>tint(true));
  el.addEventListener('timeupdate',()=>{if(el===player&&!player.paused)tint()});
 }
 document.addEventListener('fullscreenchange',()=>tint(true));
 document.addEventListener('visibilitychange',()=>tint(true));
 window.refreshAmbient=()=>requestAnimationFrame(()=>tint(true));
 window.refreshAmbient();
})();

// Bend only the backdrop near the curved edge, never the text or the caret.
// The two color channels encode an inward offset along the rounded rectangle's normal.
(()=>{
 const sheet=$('write'),map=$('rimMap'),canvas=document.createElement('canvas');
 if(!CSS.supports('backdrop-filter','blur(8px) url(#glassBend)'))return;
 let timer,previous='';
 function rebuild(){
  if(document.fullscreenElement)return;
  const w=sheet.offsetWidth,h=sheet.offsetHeight,key=w+'x'+h;
  if(!w||!h||previous===key)return;
  previous=key;
  const r=parseFloat(getComputedStyle(sheet).borderRadius);
  const W=canvas.width=Math.ceil(w/2),H=canvas.height=Math.ceil(h/2);
  const ctx=canvas.getContext('2d'),pixels=ctx.createImageData(W,H),data=pixels.data;
  for(let j=0;j<H;j++)for(let i=0;i<W;i++){
   const x=(i+.5)*w/W-w/2,y=(j+.5)*h/H-h/2,k=4*(j*W+i);
   const dx=Math.max(0,Math.abs(x)-w/2+r),dy=Math.max(0,Math.abs(y)-h/2+r);
   const d=Math.sqrt(dx*dx+dy*dy);
   const bend=d>0?122*Math.pow(Math.min(1,d/r),3)/d:0;
   data[k]=128-Math.sign(x)*dx*bend;
   data[k+1]=128-Math.sign(y)*dy*bend;
   data[k+3]=255;
  }
  ctx.putImageData(pixels,0,0);
  map.setAttribute('href',canvas.toDataURL());
  sheet.classList.add('refracting');
 }
 new ResizeObserver(()=>{clearTimeout(timer);timer=setTimeout(rebuild,110)}).observe(sheet);
 document.addEventListener('fullscreenchange',rebuild);
 rebuild();
})();
