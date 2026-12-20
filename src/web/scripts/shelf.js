// The desktop host scans only the chosen folder and its immediate children.
// File handles retain the original names and dates used by saved projects.
const shelf=(()=>{
 const port=window.chrome?.webview,pending=new Map();
 let folder='',serial=0,sidecars=[],generation=0,libraryToken='';
 // Files obtained via FileSystemHandle.getFile() don't round-trip as native
 // WebView2 file objects. Refer to the read-only scan entry for engine jobs.
 function postMedia(msg){
  if(libraryToken)port.postMessage({...msg,libraryToken});
  else port.postMessageWithAdditionalObjects(msg,[file]);
 }
 function request(op,payload={}){
  const id='library-'+(++serial);
  return new Promise((resolve,reject)=>{
   pending.set(id,{resolve,reject});
   try{port.postMessage({id,op,...payload})}catch(e){pending.delete(id);reject(e)}
  });
 }
 port?.addEventListener('message',e=>{
  const {id,data}=e.data||{};
  if(id==='ready'&&data.folder){folder=data.folder;$('shelf').hidden=false;return}
  const job=pending.get(id);if(!job)return;
  pending.delete(id);
  if(data.event==='error')job.reject(Error(data.message));
  else job.resolve(data.event==='files'?e.additionalObjects:data);
 });
 async function files(items){
  const handles=await request('libraryFiles',{tokens:items.map(item=>item.token)});
  return Promise.all(Array.from(handles,h=>h.getFile()));
 }
 async function chooseFolder(refresh){
  try{
   const data=await request('libraryFolder');
   if(data.event==='cancelled')return;
   folder=data.path;
   if($('panel').open)refresh();
  }catch(e){toast(e.message)}
 }
 function folderSetting(){
  if(!folder)return;
  const row=setting('影片资源目录');
  action('选择目录…',()=>chooseFolder(settings),'soft',row).id='chooseFolder';
  make('small',folder,'folderName');
 }
 const stem=item=>item.name.replace(/\.[^.]+$/,'');
 const normalized=item=>stem(item).normalize('NFC').toLowerCase();
 function films(group){
  const videos=group.items.filter(f=>/\.(mkv|mp4|m4v|mov|webm)$/i.test(f.name));
  const images=group.items.filter(f=>/\.(jpg|jpeg|png|webp)$/i.test(f.name));
  const subs=group.items.filter(f=>/\.(srt|vtt|ass|ssa)$/i.test(f.name));
  // Prefer the longest matching name so "Film" cannot take "Film 2.en.srt".
  const priority=[...videos].sort((a,b)=>b.name.length-a.name.length);
  function owner(item){
   const name=normalized(item);
   return priority.find(v=>{
    const base=normalized(v);
    return name===base||(name.startsWith(base)&&/^[ ._([\-]/.test(name.slice(base.length)));
   });
  }
  return videos.map(video=>{
   const base=normalized(video);
   const candidates=[base,base+'-poster',base+'.poster',base+'-cover',base+'.cover'];
   if(videos.length===1)candidates.push('poster','cover','folder','front','封面','海报',group.label.toLowerCase());
   const cover=candidates.map(n=>images.find(img=>normalized(img)===n)).find(Boolean);
   const tracks=subs.filter(s=>videos.length===1||owner(s)===video)
     .sort((a,b)=>Number(normalized(b)===base)-Number(normalized(a)===base)||a.name.localeCompare(b.name));
   return {video,cover,tracks,dir:group.label};
  });
 }
 async function openFilm(entry,tile,token){
  tile.disabled=true;
  try{
   const [movieFile,...subs]=await files([entry.video,...entry.tracks]);
   if(token!==generation||!tile.isConnected||!$('panel').open)return;
   openMedia(movieFile,subs,entry.video.token);
  }catch{toast('读取影片失败，请刷新影片库后重试。')}
  finally{tile.disabled=false}
 }
 async function coverImage(item,poster){
  try{
   const [image]=await files([item]);
   if(!poster.isConnected)return;
   const img=make('img','','',poster),url=URL.createObjectURL(image);
   img.alt='';img.onload=()=>URL.revokeObjectURL(url);
   img.onerror=()=>{URL.revokeObjectURL(url);img.remove()};img.src=url;
  }catch{} // A missing cover should never prevent playback.
 }
 function card(grid,entry,i,token){
  const v=entry.video,title=stem(v);
  const tile=action('',()=>openFilm(entry,tile,token),'filmTile',grid);
  tile.title=(entry.dir?entry.dir+' / ':'')+v.name;
  const poster=make('div','','poster palette'+i%5,tile);
  make('i','','sky',poster);make('i','','mountains',poster);
  make('span',String(i+1).padStart(2,'0'),'edition',poster);
  make('span','Linea','signature',poster);
  if(entry.cover)coverImage(entry.cover,poster);
  const id=['video',v.name,v.size,v.modified].join('-');
  const saved=read(id),pos=saved?.rounds?.[saved.round]?.pos;
  if(id===key)make('span','正在观看','nowShowing',poster);
  make('strong',title,'filmName',tile);
  const details=[v.name.split('.').pop().toUpperCase()];
  if(pos>1)details.push('续看 '+time(pos));
  else if(entry.tracks.length)details.push(entry.tracks.length+' 份外挂字幕');
  make('small',details.join('  ·  '),'',tile);
 }
 async function show(){
  modal('影片库');
  const token=++generation;
  const tools=make('div','','shelfBar');
  const path=make('span',folder,'folderName',tools);path.title=folder;
  action('更换目录',()=>chooseFolder(show),'soft',tools);
  const refresh=action('刷新',show,'soft',tools);refresh.id='refreshShelf';
  refresh.insertAdjacentHTML('afterbegin',icon('refresh'));
  const state=make('small','正在查找影片…','shelfState');state.setAttribute('role','status');
  const grid=make('div','','filmGrid');grid.id='filmGrid';
  try{
   const result=await request('libraryScan');
   if(!grid.isConnected||token!==generation||result.event==='cancelled')return;
   folder=path.textContent=path.title=result.path;
   const entries=result.groups.flatMap(films).sort((a,b)=>a.video.name.localeCompare(b.video.name,'zh-CN',{numeric:true}));
   state.textContent=entries.length?entries.length+' 部影片':'没有找到影片。加入影片后点击刷新。';
   if(result.skipped)state.textContent+='　有 '+result.skipped+' 个目录无法读取';
   entries.forEach((entry,i)=>card(grid,entry,i,token));
  }catch(e){state.textContent=e.message}
 }
 $('shelf').onclick=show;

 async function subText(f){
  if(f.size>8e6)throw Error('字幕文件超过 8 MB。');
  const bytes=await f.arrayBuffer();
  let text=new TextDecoder().decode(bytes);
  if(text.includes('\uFFFD'))text=new TextDecoder('gb18030').decode(bytes);
  return text;
 }
 function subMenu(){
  if(!sidecars.length)return;
  const list=make('select','','',setting('同目录字幕'));
  list.id='sidecars';list.setAttribute('aria-label','同目录字幕');
  sidecars.forEach((f,i)=>list.add(new Option(f.name,i)));
  const row=make('div','','row');
  for(const [lang,label] of [['En','英文'],['Zh','中文']]){
   action('用作'+label,async()=>{
    const f=sidecars[+list.value],session=importID;
    mkv.cancelSub();
    try{
     const lines=parseSubs(await subText(f),lang);
     if(session!==importID||!list.isConnected)return;
     if(!lines.length)throw Error();
     applySubs(lang,lines,f.name);
    }catch{toast('无法读取这份字幕，请检查格式。')}
   },'soft',row);
  }
 }
 function languages(text){
  const zh=/[\u3400-\u9fff]/.test(text),en=/[a-z]{2}/i.test(text);
  return [zh?'Zh':'',en?'En':''].filter(Boolean);
 }
 async function match(){
  const session=importID,project=proj;
  if(!file||project.pictureTrack!=null)return;
  const embedded=mkv.textTracks().map(t=>({
   name:'#'+t.index+' '+[t.language,t.title,t.codec].filter(Boolean).join(' '),
   get:()=>mkv.readSubtitle(t.index),hint:t.language+' '+t.title,language:t.language
  }));
  const entries=sidecars.map(f=>({
   name:f.name,get:()=>subText(f),hint:normalized(f).startsWith(name.toLowerCase())?stem(f).slice(name.length):stem(f)
  }));
  // A single bilingual track can supply both languages with identical timing.
  const bilingual=t=>/双语|中英|英中|中上英下|英上中下|bilingual|\b(en[g]?[ ._-]+(zh|chs|cht)|(zh|chs|cht)[ ._-]+en[g]?)\b/i.test(t.hint);
  entries.push(...embedded.sort((a,b)=>Number(bilingual(b))-Number(bilingual(a))));
  for(const entry of entries){
   if(session!==importID||proj!==project||proj.en.length&&proj.zh.length)break;
   const known=bilingual(entry)?['En','Zh']:
    /英文|英语|\b(en|eng|english)\b/i.test(entry.hint)?['En']:
    /中[文语]|[简繁][体中]|国配|\b(zh|zho|chi|chs|cht|chinese)\b/i.test(entry.hint)?['Zh']:null;
   if(known&&known.every(k=>proj[k.toLowerCase()].length))continue;
   if(!known&&entry.language&&!/^(und|mul)$/i.test(entry.language))continue;
   try{
    const text=await entry.get();
    if(session!==importID||proj!==project||proj.pictureTrack!=null)return;
    const sample=parseSubs(text).slice(0,35).map(r=>r.t).join(' ');
    let added=false;
    for(const lang of known||languages(sample)){
     const k=lang.toLowerCase();
     if(proj[k].length)continue;
     const lines=parseSubs(text,lang);
     if(!lines.length)continue;
     proj[k]=lines;proj[k+'Name']=entry.name;added=true;
    }
    if(added){
     snap();paint();
     if(!$('panel').open&&!fail)toast('已匹配'+(proj.en.length&&proj.zh.length?'中英文':proj.en.length?'英文':'中文')+'字幕，可点片名更换');
    }
   }catch{} // Keep manual selection and playback available for unreadable tracks.
  }
 }
 return {folderSetting,subMenu,subText,match,postMedia,attach(subs,token){sidecars=subs;libraryToken=token}};
})();
