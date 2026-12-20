// Keep the selected File for progress, waveforms, recognition and export.
// Only the video element needs a different source for incompatible codecs.
const mkv=(()=>{
 const port=window.chrome?.webview,requests=new Map();
 let enabled=false,serial=0,info=null,main=null,preview=null,subJob='';
 let audioTrack=0,switchAudio=null;
 function send(op,options,receive){
  const id='mkv-'+(++serial);
  shelf.postMedia({op,id,...options});
  requests.set(id,receive);
  return id;
 }
 function cancel(id){
  if(requests.delete(id))port.postMessage({op:'cancel',id});
 }
 port?.addEventListener('message',e=>{
  const {id,data}=e.data||{};
  if(id==='ready'){enabled=!!data.mkv;return}
  const receive=requests.get(id);
  if(receive){requests.delete(id);receive(data)}
 });
 port?.addEventListener('sharedbufferreceived',e=>{
  const buffer=e.getBuffer();
  try{requests.get(e.additionalData.id)?.({buffer})}
  finally{port.releaseBuffer(buffer)}
 });

 function stopPreview(){preview?.dispose();preview=null}
 function cancelSub(){cancel(subJob);subJob=''}
 $('panel').addEventListener('close',()=>{if(!$('panel').open)cancelSub()});
 function reset(){
  stopPreview();main?.dispose();main=null;
  audioTrack=0;switchAudio=null;
  clearPictures();
  for(const id of requests.keys())cancel(id);
  info=null;subJob='';
 }
 const mime=codec=>'video/mp4; codecs="'+codec+(info.audioTracks.length?',mp4a.40.2':'')+'"';
 function stream(video,copy,at,fail){
  const source=new MediaSource(),url=URL.createObjectURL(source);
  let buffer,job='',pulling=false,ended=false,disposed=false,clear=false;
  let from=Math.max(0,Math.floor(at)-1),seekTimer=0;
  function dispose(){
   disposed=true;cancel(job);clearTimeout(seekTimer);
   video.removeEventListener('seeking',seek);
   video.removeEventListener('timeupdate',pump);
   video.removeEventListener('error',error);
   URL.revokeObjectURL(url);
  }
  function error(){if(!disposed)fail()}
  function receive(data){
   pulling=false;
   if(data.buffer){
    try{buffer.appendBuffer(data.buffer)}catch{error()}
   }else if(data.event==='end'&&buffer.buffered.length){
    ended=true;pump();
   }else error();
  }
  function pump(){
   if(disposed||!buffer||buffer.updating||pulling||seekTimer)return;
   try{
    if(clear){
     clear=false;
     if(source.readyState==='open')buffer.abort();
     buffer.remove(0,Infinity);
     return;
    }
    if(ended){
     if(source.readyState==='open')source.endOfStream();
     return;
    }
    const ranges=buffer.buffered,t=video.currentTime;
    if(ranges.length){
     // Retain recent dialogue for replay, and limit both memory and read-ahead.
     if(t-ranges.start(0)>30&&ranges.end(ranges.length-1)>t){
      buffer.remove(0,t-15);return;
     }
     if(ranges.end(ranges.length-1)>t+9)return;
    }
    pulling=true;
    if(job)port.postMessage({op:'mkvRead',id:job});
    else job=send('mkvStream',{start:from,copy,hevc:info.codec.startsWith('hvc1'),audioTrack},receive);
   }catch{error()}
  }
  function seek(){
   if(!buffer)return;
   const t=video.currentTime,ranges=buffer.buffered;
   for(let i=0;!clear&&i<ranges.length;i++){
    if(t>=ranges.start(i)-.05&&t<=ranges.end(i)){pump();return}
   }
   if(!clear&&!ended&&!ranges.length&&t>=from&&t<=from+2){pump();return}
   // Drop the old reader before clearing its timeline. Late chunks carry
   // the old id and can never be appended to the next seek or another film.
   cancel(job);job='';pulling=false;ended=false;clear=true;
   from=Math.max(0,Math.floor(t)-1);
   // While the user is dragging, wait for a stable position before spawning FFmpeg.
   clearTimeout(seekTimer);seekTimer=setTimeout(()=>{seekTimer=0;pump()},100);
  }
  source.addEventListener('sourceopen',()=>{
   if(disposed)return;
   try{
    source.duration=info.duration;
    buffer=source.addSourceBuffer(mime(copy?info.codec:'avc1.42E01E'));
    buffer.addEventListener('updateend',pump);
    buffer.addEventListener('error',error);
    pump();
   }catch{error()}
  },{once:true});
  video.addEventListener('seeking',seek);
  video.addEventListener('timeupdate',pump);
  video.addEventListener('error',error);
  video.src=url;
  if(at)video.currentTime=at;
  return {copy,dispose};
 }

 function open(loaded,failed){
  const selected=file;
  let change=null;
  const invalid=()=>failed(enabled?'无法播放这部 MKV，请检查文件和本机媒体组件。':'此 MKV 需要兼容播放，请使用已配置媒体组件的 Linea 桌面版。');
  function streamReady(){
   if(!change){
    loaded(info.duration);
    if((proj.audioTrack||0)!==audioTrack){proj.audioTrack=audioTrack;snap();toast('上次的音轨不可用，已切回第一条')}
    return;
   }
   // Keep the same project and editor visit, including the current draft and undo stack.
   const {at,rollback}=change;change=null;
   movie.currentTime=at;movie.playbackRate=prefs.rate;
   proj.audioTrack=audioTrack;ready=true;
   $('filename').textContent=name;
   window.localAssistant?.attach(true);
   timeline.changeAudio();render();updatePlay();snap();
   toast(rollback?'所选音轨无法播放，已恢复原音轨':'已切换到音轨 '+(audioTrack+1));
  }
  function streamFailed(copy){
   if(copy){compatible(false);return}
   if(change&&!change.rollback){
    change.rollback=true;audioTrack=change.previous;compatible(change.copy);
   }else if(!change&&audioTrack){
    audioTrack=0;compatible(false);
   }else invalid();
  }
  function compatible(copy){
   if(!(info?.duration>0)||!window.MediaSource){invalid();return}
   if(ready){stop();snap();ready=false}
   movie.onerror=null;
   main?.dispose();
   const saved=change?null:read(key);
   const at=change?.at??clamp(saved?.rounds?.[saved.round]?.pos||0,0,info.duration);
   movie.onloadeddata=streamReady;
   main=stream(movie,copy,at,()=>streamFailed(copy));
  }
  switchAudio=next=>{
   if(!ready||!main||audioTrack===next||!info.audioTracks[next])return;
   change={at:movie.currentTime,previous:audioTrack,copy:main.copy};
   closePanel();hideAnswer();clearPictures();
   $('filename').textContent='正在切换音轨…';
   audioTrack=next;compatible(change.copy);
  };
  function start(data){
   if(file!==selected)return;
   if(data?.event==='tracks')info=data;
   if(info&&!info.direct&&info.duration>0&&window.MediaSource){
    const last=read(key)?.audioTrack;
    if(Number.isInteger(last)&&info.audioTracks[last])audioTrack=last;
    compatible(!!info.codec&&MediaSource.isTypeSupported(mime(info.codec)));
    return;
   }
   // Some WebView2 decoders report success for audio alone.
   movie.onerror=()=>compatible(false);
   movie.onloadeddata=()=>{
    if(!movie.videoWidth||!Number.isFinite(movie.duration)||!movie.duration){compatible(false);return}
    loaded(movie.duration);
   };
   mediaURL=URL.createObjectURL(selected);movie.src=mediaURL;movie.load();
  }
  if(enabled){
   try{send('mkvInfo',{},start);return}catch{}
  }
  start();
 }
 function startPreview(video,at,fail){
  if(!main)return false;
  stopPreview();
  preview=stream(video,main.copy,at,fail);
  return true;
 }
 function trackLabel({language,title,codec}){
  try{language=new Intl.DisplayNames('zh-CN',{type:'language',fallback:'none'}).of(language)||language}catch{}
  return [language==='und'?'':language,title,codec].filter(Boolean).join(' · ');
 }
 function audioMenu(){
  if(!main||info.audioTracks.length<2)return;
  const list=make('select','','',setting('MKV 音轨'));
  list.id='mkvAudio';list.setAttribute('aria-label','MKV 音轨');
  info.audioTracks.forEach((track,i)=>list.add(new Option((i+1)+' · '+trackLabel(track),i,false,i===audioTrack)));
  list.onchange=()=>switchAudio(+list.value);
  if(window.localAssistant?.recognizing())make('p','切换音轨会停止当前的英文识别。');
 }
 const image=$('pictureSub'),windows=new Map();
 let pending=null,shown=null;
 const picture=()=>!!info?.pictures.some(track=>track.index===proj?.pictureTrack);
 function clearPictures(){
  if(pending)cancel(pending.id);
  pending=null;windows.clear();shown=null;
  image.hidden=true;image.removeAttribute('src');
 }
 function loadPictures(start){
  if(pending||windows.has(start)||start>=duration)return;
  const index=proj.pictureTrack;
  function receive(data){
   pending=null;
   if(data.event!=='pictures'){
    windows.set(start,[]);
    toast(data.message||'这一段图片字幕无法显示，可切换字幕轨。');
   }else windows.set(start,data.frames);
   for(const key of windows.keys())if(Math.abs(key-start)>20)windows.delete(key);
   drawPictures();
  }
  try{pending={start,id:send('mkvPicture',{start,index},receive)}}
  catch{receive({event:'error'})}
 }
 function drawPictures(){
  if(!ready||!picture()||(!watching&&$('peek').hidden)){
   if(!image.hidden)image.hidden=true;
   return;
  }
  const t=movie.currentTime,start=Math.floor(t/20)*20;
  if(pending&&pending.start!==start&&pending.start!==start+20){cancel(pending.id);pending=null}
  const frames=windows.get(start);
  if(!frames){
   image.hidden=true;
   if(!movie.seeking)loadPictures(start);
   return;
  }
  const frame=frames.findLast(f=>f.t<=t);
  if(image.hidden===!!frame)image.hidden=!frame;
  if(frame&&shown!==frame){
   image.src='data:image/png;base64,'+frame.png;shown=frame;
  }
  if(!movie.paused&&t-start>15)loadPictures(start+20);
 }
 movie.addEventListener('seeked',drawPictures);
 function pictureMenu(video){
  if(!info?.pictures.length)return;
  const list=make('select','','',setting('观影字幕'));
  list.id='mkvPicture';list.setAttribute('aria-label','观影字幕');
  list.add(new Option('文字字幕',''));
  for(const track of info.pictures){
   list.add(new Option('#'+track.index+' '+trackLabel(track),track.index,false,track.index===proj.pictureTrack));
  }
  list.onchange=()=>{
   clearPictures();proj.pictureTrack=list.value===''?null:+list.value;
   render();snap();library(video);
  };
  if(picture())make('p','按 CC 显示或隐藏图片字幕。观影时可用 Alt + U 临时查看。书写核对和 AI 参考仍使用文字字幕或听写结果。');
 }
 function subtitles(){
  if(!info?.subtitles.length)return;
  const row=setting('MKV 内封字幕');
  const list=make('select','','',row);list.id='mkvSubs';list.setAttribute('aria-label','MKV 内封字幕');
  for(const track of info.subtitles){
   const label=trackLabel(track);
   list.add(new Option('#'+track.index+' '+label,track.index));
  }
  const buttons=make('div','','row');
  for(const [lang,label] of [['En','英文'],['Zh','中文']]){
   action('用作'+label,()=>{
    const name=list.selectedOptions[0].text;
    cancelSub();
    toast('正在从影片读取字幕…');
    function receive(data){
     subJob='';
     if(!list.isConnected||!$('panel').open)return;
     const lines=data.text&&parseSubs(data.text,lang);
     if(!lines?.length){toast(data.message||'未能读取这条字幕，请尝试其他轨道。');return}
     applySubs(lang,lines,name);
    }
    try{subJob=send('mkvSub',{index:+list.value},receive)}
    catch{toast('无法读取内封字幕，请重新打开影片。')}
   },'soft',buttons);
  }
 }
 function readSubtitle(index){
  return new Promise((resolve,reject)=>{
   send('mkvSub',{index},data=>data.event==='subtitle'?resolve(data.text):reject(Error(data.message)));
  });
 }
 window.addEventListener('pagehide',reset);
 return {open,reset,startPreview,stopPreview,subtitles,cancelSub,audioMenu,audioTrack:()=>audioTrack,available:()=>enabled,
         textTracks:()=>info?.subtitles||[],readSubtitle,
         picture,pictureMenu,drawPictures,hasSubs:()=>!!(info?.subtitles.length||info?.pictures.length)};
})();
