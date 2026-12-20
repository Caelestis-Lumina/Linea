(()=>{
 const port=window.chrome?.webview;
 if(!port)return;
 let serial=0,activeClip=null,lastSaved=null;
 const showTime=t=>srtTime(t).replace(',','.');
 function parseTime(raw){
  const text=raw.trim().replace(/：/g,':').replace(/[，,。]/g,'.');
  if(!/^(?:\d+:){0,2}\d+(?:\.\d{1,3})?$/.test(text))return NaN;
  const parts=text.split(':').map(Number);
  if(parts.slice(1).some(n=>n>=60))return NaN;
  const seconds=parts.reduce((total,n)=>total*60+n,0);
  const ms=Math.round(seconds*1000);
  return ms===Math.round(duration*1000)?duration:ms/1000;
 }
 const visible=()=>$('panel').open&&!!$('clipPanel');
 function header(title){
  modal(title);
  const marker=make('span');marker.id='clipPanel';marker.hidden=true;
 }
 function drawProgress(){
  if(!activeClip)return;
  const n=activeClip.progress;
  child('clipMenu').textContent=n<0?'选择保存位置':'正在导出 · '+n+'%';
  if(visible()&&$('clipProgress')){
   $('clipStage').textContent=n<0?'请选择保存位置':'正在导出片段　'+n+'%';
   $('clipProgress').value=Math.max(n,0);
  }
 }
 function status(){
  header('导出片段');
  make('p',activeClip.label,'clipSummary');
  make('p').id='clipStage';
  const bar=make('progress');bar.max=100;bar.id='clipProgress';
  make('p','可以关闭面板继续看，退出 Linea 会中止本次导出。');
  action('停止导出',()=>{
   if(!activeClip)return;
   port.postMessage({op:'cancel',id:activeClip.id});
   activeClip=null;child('clipMenu').textContent='导出片段';
   closePanel();toast('已停止导出');
  });
  action('继续观看',closePanel,'primary');
  drawProgress();
 }
 function locate(){port.postMessage({id:'locate',op:'locateClip'})}
 function editor(previous=null,error=''){
  if(activeClip){status();return}
  if(!ready)return;
  const pos=player.paused?idx:find(Math.max(0,player.currentTime-.025));
  header('导出片段');
  if(error)make('p',error);
  const marks=proj.points.map(p=>p.t).concat(duration);
  const last=marks.length-1;
  const short=i=>i===0?'片头':i===last?'片尾':'标记 '+pad(i);
  const label=i=>short(i)+'　'+showTime(marks[i]);
  const at=player.currentTime;
  function edge(title,id,first){
   const row=make('div','','clipTimeRow');
   const caption=make('label',title,'',row);
   const timeField=make('input','','clipTime',row);
   timeField.id=id+'Time';caption.htmlFor=timeField.id;
   timeField.type='text';timeField.spellcheck=false;timeField.autocomplete='off';
   timeField.placeholder='输入时间';timeField.onfocus=()=>timeField.select();
   const sel=make('select','','',row);sel.id=id;sel.setAttribute('aria-label',title+'标记');
   sel.add(new Option('选标记',''));
   for(let i=first?0:1;i<=(first?last-1:last);i++)sel.add(new Option(label(i),String(i)));
   const now=action('当前位置',()=>{set(showTime(at));update()},'soft',row);
   now.title='取播放位置 '+showTime(at);now.id=id+'Now';
   let former=null;
   function match(){
    const ms=Math.round(parseTime(timeField.value)*1000);
    const i=marks.findIndex(t=>Math.round(t*1000)===ms);
    if(former)former.text=label(+former.value);
    sel.value=i>=0&&(first?i<last:i>0)?String(i):'';
    former=sel.value?sel.selectedOptions[0]:null;
    if(former)former.text=short(i);
   }
   function set(text){timeField.value=text;match()}
   function read(){return sel.value!==''?marks[+sel.value]:parseTime(timeField.value)}
   timeField.oninput=()=>{match();update()};
   timeField.onblur=()=>{const t=read();if(Number.isFinite(t)&&t<=duration)timeField.value=showTime(t)};
   sel.onchange=()=>{
    if(sel.value===''){timeField.focus();match();return}
    set(showTime(marks[+sel.value]));update();
   };
   return {set,read,timeField,sel};
  }
  make('p',name,'clipSummary');
  const from=edge('起点','clipFrom',true),to=edge('终点','clipTo',false);
  make('p','可直接输入秒数或时间码，如 83.5 或 01:23.500。');
  const kind=make('select','','',setting('格式'));kind.id='clipKind';kind.setAttribute('aria-label','格式');
  kind.add(new Option('MP4　画面与原声','mp4'));
  kind.add(new Option('M4A　仅音频','m4a'));
  const info=make('div','','settingsRow');
  const summary=make('p','','clipSummary',info);summary.id='clipDuration';summary.setAttribute('aria-live','polite');
  const previewBtn=action('预览片段',preview,'soft',info);previewBtn.id='clipPreview';
  const viewer=make('video');viewer.id='clipViewer';viewer.hidden=true;viewer.playsInline=true;
  let frame=0;
  function halt(){
   cancelAnimationFrame(frame);viewer.pause();viewer.hidden=true;previewBtn.textContent='预览片段';
   mkv.stopPreview();
  }
  // A queued close from the previous dialog can arrive after preview reopens.
  function closePreview(){
   if($('panel').open&&viewer.isConnected)return;
   $('panel').removeEventListener('close',closePreview);
   halt();
  }
  $('panel').addEventListener('close',closePreview);
  function preview(){
   if(!viewer.hidden){halt();return}
   const a=from.read(),b=to.read();
   function failed(){if(viewer.isConnected&&!viewer.hidden){halt();toast('暂时无法预览此片段。')}}
   if(!mkv.startPreview(viewer,a,failed)&&!viewer.getAttribute('src'))viewer.src=player.currentSrc||player.src;
   if(!file)viewer.poster=$('art').src;
   viewer.hidden=false;viewer.currentTime=a;previewBtn.textContent='停止预览';
   function check(){
    if(!viewer.isConnected||!visible()||viewer.currentTime>=b-.008||viewer.ended){halt();return}
    frame=requestAnimationFrame(check);
   }
   viewer.play().then(()=>{if(!viewer.hidden)check()}).catch(e=>{
    if(e.name!=='AbortError')failed();
   });
  }
  viewer.onclick=halt;viewer.onended=halt;
  make('hr');
  make('p','只导出所选范围的原片内容，声音取自当前音轨。字幕轨和草稿不会写入文件。');
  const save=action('选择保存位置…',()=>{
   const a=from.read(),b=to.read();
   if(save.disabled||!(a>=0&&b>a&&b<=duration))return;
   halt();
   const id='clip-'+(++serial);
   const msg={op:'clip',id,sample:!file,audio:kind.value==='m4a',audioTrack:mkv.audioTrack(),start:a,end:b,duration};
   activeClip={id,session:importID,from:showTime(a),to:showTime(b),kind:kind.value,progress:-1,
     label:name+'　·　'+showTime(a)+' — '+showTime(b)};
   try{
    if(file)shelf.postMedia(msg);else port.postMessage(msg);
    status();
   }catch{
    activeClip=null;toast('无法读取原片，请重新打开影片。');
   }
  },'primary');save.id='clipSave';
  if(lastSaved)action('在文件夹中查看上次导出',locate);
  const update=()=>{
   halt();
   const a=from.read(),b=to.read();
   let problem='';
   if(!from.timeField.value.trim()||!to.timeField.value.trim())problem='请填写起点和终点。';
   else if(!Number.isFinite(a)||!Number.isFinite(b))problem='请检查时间格式，最多三位小数。';
   else if(a>=duration||b>duration)problem='超出片长 '+showTime(duration);
   else if(b<=a)problem='终点要晚于起点。';
   save.disabled=previewBtn.disabled=!!problem;
   const inside=marks.filter(t=>t>a&&t<b).length;
   summary.textContent=problem||'时长　'+(b-a).toFixed(3).replace(/\.?0+$/,'')+' 秒'+
    (a===0&&b===duration?'　·　已选整部影片':inside?'　·　跨 '+(inside+1)+' 段':'');
  };
  from.set(showTime(marks[pos]));to.set(pos+1<last||proj.reachedEnd?showTime(marks[pos+1]):'');
  if(previous&&previous.session===importID){
   from.set(previous.from);to.set(previous.to);kind.value=previous.kind;
  }
  update();
 }
 $('clipMenu').onclick=()=>editor();
 port.addEventListener('message',e=>{
  const {id,data}=e.data||{};
  if(!data)return;
  if(id==='ready'){$('clipMenu').hidden=!data.clip;return}
  if(id==='locate'&&data.message){toast(data.message);return}
  if(!activeClip||activeClip.id!==id)return;
  if(data.event==='progress'){activeClip.progress=data.percent;drawProgress();return}
  const old=activeClip;activeClip=null;child('clipMenu').textContent='导出片段';
  if(data.event==='clip'){
   lastSaved=data.name;
   if(!visible()){toast('片段已保存　'+data.name);return}
   header('片段已保存');
   make('p',data.name,'clipSummary').id='clipResult';
   const size=data.bytes<1048576?Math.ceil(data.bytes/1024)+' KB':(data.bytes/1048576).toFixed(1)+' MB';
   make('p',data.seconds+' 秒　·　'+size);
   action('在文件夹中显示',locate,'primary');
   action('完成',closePanel);
  }else if(visible())editor(old,data.message||'');
  else if(data.message)toast(data.message);
 });
})();
