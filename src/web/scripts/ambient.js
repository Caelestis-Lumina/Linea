// Low frequency sampling keeps the background quiet even when a film cuts quickly.
(()=>{
 const backdrop=$('ambient'),surfaces=[...backdrop.querySelectorAll('canvas')];
 const contexts=surfaces.map(canvas=>canvas.getContext('2d',{alpha:false,willReadFrequently:true}));
 const reduce=matchMedia('(prefers-reduced-motion:reduce)');
 let top=0,last=-Infinity,attached=-1;
 function tint(force=false){
  if(!ready||document.hidden||document.fullscreenElement)return;
  const art=$('art'),demo=player===sample;
  if(demo?(!art.complete||!art.naturalWidth):(movie.readyState<2||!movie.videoWidth||movie.seeking))return;
  const now=performance.now(),fresh=attached!==importID;
  if(!fresh&&((!force&&(demo||reduce.matches||now-last<3200))||now-last<280))return;
  const el=demo?art:movie,ctx=contexts[1-top];
  try{
   ctx.drawImage(el,0,0,28,16);
   const data=ctx.getImageData(0,0,28,16).data;
   let max=0;
   for(let i=0;i<data.length;i+=4)max=Math.max(max,data[i]+data[i+1]+data[i+2]);
   if(max<75&&!fresh)return;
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
