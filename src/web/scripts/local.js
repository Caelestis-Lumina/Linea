// All native requests go to the installed Windows host. Standalone HTML stays offline and independent.
window.localAssistant=(()=>{
 const port=window.chrome?.webview;
 if(!port)return null;
 let enabled=false, attached=-1, sequence=0, transcript=[], probe='', job='', request='', source='自动', stage='',progress=0, answerSource=false;
 let device='',lastError='',showingTranslation=false,screenReply=null;
 function send(op,payload={},withMedia=false){
  const msg={id:String(++sequence),op,...payload};
  if(withMedia){msg.sample=!file;msg.duration=duration;msg.audioTrack=mkv.audioTrack()}
  if(withMedia&&file)shelf.postMedia(msg);else port.postMessage(msg);
  return msg.id;
 }
 function cancel(id){if(id)port.postMessage({op:'cancel',id})}
 function dismiss(){
  screenReply=null;
  if(request){cancel(request);request=''}
  answerSource=false;showingTranslation=false;
  $('aiRef').textContent=job?'识别 '+progress+'%':'AI 参考';
  $('ansSource').hidden=true;
 }
 function update(){
  $('aiRef').hidden=$('aiMenu').hidden=!enabled;
  child('aiMenu').textContent=job?'整片识别 · '+progress+'%':transcript.length?'本地识别 · 就绪':'整片英文识别';
  if(!answerSource)$('aiRef').textContent=job?'识别 '+progress+'%':'AI 参考';
  for(const id of ['aiRef','aiMenu'])$(id).classList.toggle('busy',!!job);
  if($('aiStage')){
   $('aiStage').textContent=(stage||'正在准备')+'　'+progress+'%';
   $('aiProgress').value=progress;
  }
 }
 function attach(force=false){
  if(!enabled||!ready||(!force&&attached===importID))return;
  cancel(probe);cancel(job);dismiss();
  attached=importID;probe='';job='';progress=0;transcript=[];device='';lastError='';
  source=read('source.'+key)||'自动';
  try{probe=send('probe',{},true)}catch{lastError='当前桌面运行环境无法读取所选影片，请更新 WebView2。'}
  update();
 }
 function manage(){
  if(!enabled||!ready)return;
  modal('本地英文识别');
  const marker=make('div');marker.id='aiDialog';
  make('p',name+'　·　'+time(duration));
  if(job){
   make('p','').id='aiStage';
   const bar=make('progress');bar.id='aiProgress';bar.max=100;
   make('p','可以关闭面板继续看。切换影片或退出程序将停止本次识别。');
   action('停止识别',()=>{cancel(job);job='';stage='';update();manage()});
   action('继续观看',closePanel,'primary');update();return;
  }
  if(lastError)make('p',lastError);
  if(transcript.length){
   make('p','已识别 '+transcript.length+' 段英文，保存在本机。'+(device==='cuda'?'使用显卡处理。':'使用处理器处理。'));
   if(proj.en.length)choose('AI 参考的英文来源',{'自动':'优先已识别的音轨','字幕':'优先导入的字幕'},source,v=>{source=v;write('source.'+key,v)});
   action('导出机器英文 SRT',saveMachine);
  }
  make('p','识别当前音轨的英文对白。不同音轨的结果分开保存，所有轮次共用，不会改动你的打点和草稿。点「AI 参考」才翻译当前一句。');
  if(!transcript.length&&proj.en.length)make('p','已有英文字幕时，可直接点「AI 参考」翻译，无需重新识别。');
  action(transcript.length?'重新识别整片':'开始识别整片',startRecognition,'primary').id='aiBegin';
  if(transcript.length)action('完成',closePanel);
 }
 function startRecognition(){
  cancel(probe);probe='';progress=0;lastError='';stage='准备本地识别';
  try{job=send('transcribe',{force:!!transcript.length},true)}catch{lastError='无法读取影片，请重新打开本地文件';job=''}
  manage();update()
 }
 function saveMachine(){
  const data=transcript.map((c,i)=>[i+1,srtTime(c.s)+' --> '+srtTime(c.e),c.t].join('\r\n')).join('\r\n\r\n');
  const url=URL.createObjectURL(new Blob(['\uFEFF'+data+'\r\n'],{type:'text/plain;charset=utf-8'}));
  const a=document.createElement('a');a.href=url;a.download=name+'-机器英文.srt';a.click();setTimeout(()=>URL.revokeObjectURL(url),60000);
 }
 function near(lines,t){
  let lo=0,hi=lines.length;
  while(lo<hi){const m=(lo+hi)>>1;if(lines[m].s<=t)lo=m+1;else hi=m}
  return Math.max(0,lo-1)
 }
 function caption(t){
  if(attached!==importID||!transcript.length)return '';
  const c=transcript[near(transcript,t)];
  return c.s<=t&&c.e>t?c.t:'';
 }
 function translateOnScreen(line,reply){
  if(!enabled||!line?.target||line.target.length>1400||request)return false;
  screenReply=reply;
  request=send('translate',line);
  return true;
 }
 function slice(useMachine){
  const lines=useMachine?transcript:proj.en;
  if(!lines.length)return null;
  let a=start(),b=end(),first=-1,last=-1,target='';
  const t=player.currentTime;
  // An unfinished segment must never expand to all remaining dialogue.
  if(unfinished()||(proj.points.length===1&&b-a>60)){
   let i=near(lines,t),c=lines[i];
   if(t>c.e+1&&lines[i+1]?.s<t+.35)c=lines[++i];
   if(t<c.s-.45||t>c.e+1.7)return null;
   first=last=i;target=c.t;
  }else{
   for(let i=Math.max(0,near(lines,a)-1);i<lines.length&&lines[i].s<b;i++){
    const c=lines[i];if(c.e<=a)continue;
    let phrase=c.w?.length?c.w.filter(w=>(w[0]+w[1])/2>=a&&(w[0]+w[1])/2<b).map(w=>w[2]).join('').trim():c.t;
    if(!phrase)continue;
    if(first<0)first=i;
    last=i;target+=(target?' ':'')+phrase;
   }
  }
  if(first<0||!target.trim())return null;
  const text=(i,j)=>lines.slice(i,j).map(c=>c.t).join(' ');
  return {before:text(Math.max(0,first-2),first).slice(-700),target,after:text(last+1,last+3).slice(0,700)};
 }
 function display(phrase,label){
  hideAnswer();answerSource=true;vis=true;
  $('answers').hidden=false;$('answers').scrollTop=0;
  $('ansSource').hidden=false;$('ansSource').textContent=label;
  $('ansEn').textContent=phrase;$('ansZh').replaceChildren();
  child('reveal').textContent='收起原文';
  current().rows[active()]={...row(),seen:true};snap();
 }
 function english(){
  const picked=slice(true);
  if(!picked){toast('当前位置没有识别到英文台词');return}
  display(picked.target,'机器听写 · 仅供核对');
  if(proj.zh.length&&!unfinished()&&end()-start()<=60)$('ansZh').textContent=ref('zh');
 }
 function ask(){
  if(!ready)return;
  if(job){manage();return}
  if(request||(vis&&showingTranslation)){hideAnswer();return}
  if(!player.paused)pauseAt();
  const useMachine=transcript.length>0&&(source!=='字幕'||!proj.en.length);
  const line=slice(useMachine);
  if(!line){
   if(!transcript.length&&!proj.en.length)manage();else toast('这段没有匹配到英文台词，请检查起止点');
   return
  }
  if(line.target.length>1400){toast('这段台词太长，请手动打点后分段翻译');return}
  display(line.target,(useMachine?'机器听写':'原英文字幕')+' · 正在本机翻译…');
  showingTranslation=true;
  child('reveal').textContent='查看原文';
  $('aiRef').textContent='收起参考';
  request=send('translate',line);
 }
 $('aiMenu').onclick=manage;$('aiRef').onclick=ask;
 $('aiRef').onmousedown=e=>e.preventDefault();
 port.addEventListener('message',e=>{
  const {id,data}=e.data||{};
  if(!data)return;
  if(id==='ready'){enabled=!!data.enabled;attach();return}
  if(attached!==importID)return;
  if(id===request&&request){
   if(data.event==='progress')return;
   request='';
   if(screenReply){
    const reply=screenReply;screenReply=null;
    reply(data.choices?.[0]||'',data.message||'');return;
   }
   if(!vis||!answerSource||!player.paused)return;
   if(data.event==='error'){$('ansSource').textContent=data.message;return}
   $('ansSource').textContent=$('ansSource').textContent.split(' · ')[0]+' · AI 参考';
   (data.choices||[]).forEach((s,i)=>make('div',(i?'备选　':'')+s,'',$('ansZh')));
   return;
  }
  if(!id||(id!==probe&&id!==job))return;
  const manual=id===job;
  if(data.event==='progress'){stage=data.stage;progress=data.percent;update();return}
  if(manual)job='';else probe='';
  if(data.event==='transcript'){
   transcript=data.segments;device=data.device;lastError='';paint();
   if(manual&&!$('panel').open)toast('英文识别完成，点击 AI 参考即可翻译');
  }else if(data.event==='error'){lastError=data.message;if(manual)toast(lastError)}
  update();
  if($('aiDialog')&&$('panel').open)manage();
 });
 return {attach,dismiss,caption,english,translateOnScreen,recognizing:()=>!!job,
  dialogue:()=>attached===importID?transcript:[],
  hasTranscript:()=>!!transcript.length,isTranslation:()=>showingTranslation};
})();
