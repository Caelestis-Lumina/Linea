function modal(title){
 stop();hideAnswer();hideHints();showMenu(false);snap();rebind='';
 $('panel').querySelector('h2').textContent=title;
 $('content').replaceChildren();if(!$('panel').open)$('panel').showModal();
}
function closePanel(){$('panel').close();rebind=''}
$('panel').onclose=()=>rebind='';
$('close').onclick=closePanel;
$('panel').onclick=e=>{if(e.target===$('panel')&&(e.clientX<$('panel').getBoundingClientRect().left||e.clientX>$('panel').getBoundingClientRect().right||e.clientY<$('panel').getBoundingClientRect().top||e.clientY>$('panel').getBoundingClientRect().bottom))closePanel()};
function make(tag,text='',cls='',parent=$('content')){
 const e=document.createElement(tag);e.textContent=text;e.className=cls;parent.append(e);return e
}
function action(label,fn,cls='soft',parent){
 const el=make('button',label,cls,parent);el.onclick=fn;return el;
}
function setting(label){const row=make('div','','settingsRow');make('span',label,'',row);return row}
function choose(label,values,selected,fn){
 const s=make('select','','',setting(label));s.setAttribute('aria-label',label);
 for(const [k,t] of Object.entries(values))s.add(new Option(t,k,false,String(selected)===k));
 s.onchange=()=>fn(s.value);
}
function check(label,yes,fn){
 const c=make('input','','',setting(label));c.type='checkbox';c.checked=yes;c.setAttribute('aria-label',label);c.onchange=()=>fn(c.checked);
}
function settings(){
 modal('偏好设置');
 shelf.folderSetting();
 const step=make('input','','',setting('全屏方向键跳转（秒）'));
 step.type='number';step.min='.1';step.max='600';step.step='.1';step.value=prefs.seekStep;
 step.id='seekStep';step.setAttribute('aria-label','全屏方向键跳转（秒）');
 step.onchange=()=>{
  if(step.checkValidity()&&step.valueAsNumber>0){prefs.seekStep=step.valueAsNumber;applyPrefs()}
  else{step.value=prefs.seekStep;toast('请输入 0.1 至 600 秒，最多一位小数。')}
 };
 choose('外观',{light:'暖纸白',dark:'炭灰',system:'跟随 Windows'},prefs.theme,v=>{prefs.theme=v;applyPrefs()});
 check('窗口背景缓慢流动',prefs.motion!==false,v=>{prefs.motion=v;applyPrefs()});
 check('使用 Linea 指针',prefs.customCursor!==false,v=>{prefs.customCursor=v;applyPrefs()});
 choose('书写字号',{18:'小',21:'标准',24:'大',27:'特大'},prefs.size,v=>{prefs.size=+v;applyPrefs()});
 choose('查看字幕与原文',{click:'单击切换',hold:'按住预览'},prefs.hold?'hold':'click',v=>{prefs.hold=v==='hold';applyPrefs()});
 choose('观影时查看字幕',{pause:'暂停核对',play:'继续播放'},prefs.peekPause?'pause':'play',v=>{prefs.peekPause=v==='pause';applyPrefs()});
 make('hr');action('自定义快捷键',hotkeys);action('参考字幕与显示语言',()=>library(false));
 action('还原左右分栏比例',()=>{prefs.width=59;applyPrefs();closePanel()});
 make('p','进度保存在本机。重回同一段时，点稿纸上方的眼睛可查看最近三版自写字幕。请定期导出字幕。');
}
$('prefs').onclick=settings;
function hotkeys(){
 modal('快捷键');
 make('p','听写时，Tab 在播放器、英文框、中文框之间循环。Shift + Tab 反向切换。按住 Alt 查看提示。');
 make('p','全屏观影时，Enter 收起或显示菜单和播放条。在输入框里，Enter 仍按确认快捷键设置执行。');
 make('p','全屏观影时，短按 ← / → 跳转 '+prefs.seekStep+' 秒，长按以 3 倍速快退或快进，松开后恢复。跳转秒数可在偏好设置中修改。');
 make('p','空格在输入框中正常打字。在播放器中播放或暂停。只有手动打点会新增标记。');
 make('p',prefs.keys.reveal+' 在看影片时显示画面下方的字幕，写字幕时在草稿下方显示参考。');
 make('p','展开波形后，拖动标记或双击输入时间。选中后用 ← → 移动 0.1 秒，按住 Shift 微调 0.01 秒。Delete 删除所选标记，两段都有自写字幕时会先询问是否合并。');
 make('p','Ctrl + Z 撤销标记编辑，Ctrl + Shift + Z 重做。在输入框里只影响文字。');
 for(const [k,t] of Object.entries(keyNames)){
  const row=setting(t);
  const b=action(prefs.keys[k],()=>{
   if(rebind){hotkeys();return}
   rebind=k;b.textContent='按下新键…';b.classList.add('keyTarget')
  },'soft',row);
 }
 action('恢复默认键位',()=>{prefs.keys={...defaultKeys};applyPrefs();hotkeys()});
}
$('keys').onclick=hotkeys;
$('credits').onclick=()=>{
 modal('致谢');
 const groups=__CREDITS__;
 function repo(parent,url){
  const copy=action(url,async()=>{
   try{
    await navigator.clipboard.writeText(url);
    copy.dataset.copied='yes';
    setTimeout(()=>delete copy.dataset.copied,1500);
   }catch{
    const selection=window.getSelection();
    selection.selectAllChildren(copy);
    copy.title='按 Ctrl + C 复制所选地址';
   }
  },'repository',parent);
  copy.title='复制仓库地址';
  copy.setAttribute('aria-label','复制仓库地址 '+url);
 }
 make('strong','Linea 项目仓库');
 repo($('content'),'https://github.com/Caelestis-Lumina/Linea');
 make('p','感谢以下项目的作者、维护者和贡献者。点击地址即可复制。');
 const box=make('div','','credits'),search=make('input','','',box),list=make('div','','',box);
 search.type='search';search.placeholder='搜索项目或许可证';search.setAttribute('aria-label',search.placeholder);
 function render(){
  const q=search.value.trim().toLowerCase();
  list.replaceChildren();list.scrollTop=0;
  for(const [group,rows] of Object.entries(groups)){
   const found=rows.filter(row=>[group,...row].join(' ').toLowerCase().includes(q));
   if(!found.length)continue;
   const detail=make('details','','',list),heading=make('summary',group,'',detail);
   make('small',String(found.length),'',heading);
   detail.open=!!q||list.childElementCount===1;
   for(const [name,info,...urls] of found){
    const row=make('section','','',detail);
    make('span',name,'',row);make('small',info,'',row);
    for(const url of urls)repo(row,url);
   }
  }
  if(!list.childElementCount)make('p','没有匹配的项目。','',list);
 }
 search.oninput=render;render();
 make('p','安装版的许可证和第三方声明见安装目录中的 notices 及各组件目录。部分平台组件使用各自的商业许可。');
};
function keyLabel(e){
 let c=e.code.replace(/^Key|^Digit/,'');if(c.startsWith('Control')||c.startsWith('Shift')||c.startsWith('Alt')||c.startsWith('Meta'))return '';
 if(c==='BracketLeft')c='[';if(c==='BracketRight')c=']';
 return [e.ctrlKey?'Ctrl':'',e.altKey?'Alt':'',e.shiftKey?'Shift':'',c].filter(Boolean).join('+');
}
let hintTimer=0;
function hideHints(){
 clearTimeout(hintTimer);hintTimer=0;
 $('hintStrip').setAttribute('aria-hidden','true');
}
function queueHints(){
 if(hintTimer||!$('actions').hidden)return;
 $('revealHint').textContent=document.body.classList.contains('writing')?'原文':'字幕';
 hintTimer=setTimeout(()=>$('hintStrip').setAttribute('aria-hidden','false'),245);
}
document.addEventListener('visibilitychange',hideHints);
document.addEventListener('fullscreenchange',hideHints);
window.addEventListener('blur',hideHints);
const cmds={play:toggle,back:previousMark,forward:nextMark,
 reveal:()=>document.body.classList.contains('writing')?showAnswer():window.screenCaptions.toggle(),
 skip,confirm:confirmLine,mark:()=>$('mark').click(),fullscreen:()=>$('fullscreen').click()};
function cycleFocus(reverse){
 const targets=[$('play'),$('en'),$('zh')];
 const at=Math.max(0,targets.indexOf(document.activeElement));
 const target=targets[(at+(reverse?2:1))%3];
 if(target===$('play'))closeWriting();
 else openWriting(target);
 const rect=target.getBoundingClientRect();
 if(rect.top<0||rect.bottom>innerHeight)target.scrollIntoView({block:'nearest'});
}
window.addEventListener('keydown',e=>{
 if(e.isComposing||e.keyCode===229||e.metaKey)return;
 if(e.code==='Tab'){
  if(e.altKey||e.ctrlKey||$('panel').open||!ready||!$('actions').hidden)return;
  e.preventDefault();if(!e.repeat)cycleFocus(e.shiftKey);
  return;
 }
 const combo=keyLabel(e);
 if(rebind){
  if(!combo)return;
  e.preventDefault();
  if(e.code==='Escape'){hotkeys();return}
  if(combo!==defaultKeys[rebind]&&(['Shift+Enter','Alt+F4','Alt+Tab','Ctrl+W','Ctrl+T','Ctrl+R','Ctrl+N','Ctrl+L','Ctrl+S','Ctrl+V','Ctrl+C','Ctrl+X','Ctrl+Z','Ctrl+A','Ctrl+P','Ctrl+F','Ctrl+Shift+T','Ctrl+Tab','F5','F11','F12','Tab'].includes(combo)||(!e.ctrlKey&&!e.altKey&&!/^F\d+$/.test(combo)&&combo!=='Enter'))){toast('请使用功能键或带 Ctrl、Alt 的组合键，避开系统快捷键。');return}
  if(Object.entries(prefs.keys).some(([k,v])=>k!==rebind&&v===combo)){toast('该快捷键已被使用');return}
  prefs.keys[rebind]=combo;applyPrefs();hotkeys();return
 }
 if($('panel').open||!ready)return;
 if(e.key==='Alt'){e.preventDefault();if(!e.repeat)queueHints();return}
 if(e.altKey&&$('hintStrip').getAttribute('aria-hidden')==='true')hideHints();
 const editing=document.activeElement===$('en')||document.activeElement===$('zh');
 if(document.fullscreenElement&&!document.body.classList.contains('writing')&&!editing&&
    e.key==='Enter'&&!e.altKey&&!e.ctrlKey&&!e.shiftKey){
  e.preventDefault();
  if(!e.repeat)toggleFullscreenControls();
  return;
 }
 if(editing&&e.code==='Space'&&!e.ctrlKey&&!e.altKey)return;
 if(e.code==='Escape'){showMenu(false);hideAnswer();return}
 const k=Object.keys(prefs.keys).find(k=>prefs.keys[k]===combo);
 if(!k)return;
 if(combo==='Enter'&&document.activeElement?.tagName==='BUTTON')return;
 e.preventDefault();if(e.repeat)return;
 if(k==='reveal')hideHints();
 cmds[k]();if(k==='reveal'&&prefs.hold)holdKey={code:e.code,ctrl:e.ctrlKey,alt:e.altKey,shift:e.shiftKey};
});
window.addEventListener('keyup',e=>{
 if(e.key==='Alt')hideHints();
 if(holdKey&&(holdKey.code===e.code||holdKey.alt&&e.key==='Alt'||holdKey.ctrl&&e.key==='Control'||holdKey.shift&&e.key==='Shift'))hideAnswer();
});
function joinRows(a={},b={}){
 const join=(x={},y={})=>({en:[x.en,y.en].filter(Boolean).join(' '),zh:[x.zh,y.zh].filter(Boolean).join(' '),seq:Math.max(x.seq||0,y.seq||0)||undefined});
 const older=Array.from({length:Math.max(a.older?.length||0,b.older?.length||0)},(_,i)=>join(a.older?.[i],b.older?.[i]));
 return {...join(a,b),older,ok:false,seen:!!(a.seen||b.seen)};
}
function editMarker(index){
 if(index<1||!proj.points[index])return;modal('编辑标记 '+pad(index));
 const point=proj.points[index],min=proj.points[index-1].t+.09,max=(proj.points[index+1]?.t??duration)-.09;
 let pos=point.t;
 make('p','调整这两段的交界时间。所有轮次共用标记，草稿分别保留。');
 const r=make('div','','row');let box;
 const change=v=>{pos=+clamp(v,min,max).toFixed(3);box.value=pos.toFixed(3)};
 action('− 0.1 秒',()=>change(pos-.1),'soft',r);box=make('input','','',r);box.type='number';box.step='.1';box.value=pos.toFixed(3);box.setAttribute('aria-label','结束时间（秒）');box.onchange=()=>change(+box.value);
 action('+ 0.1 秒',()=>change(pos+.1),'soft',r);
 action('应用并重听',()=>{window.markerTools.adjust(index,pos);idx=index-1;closePanel();render();snap();run(start(),end())},'primary');
 action('删除标记，合并相邻两段',()=>window.markerTools.requestRemove(index));
}
function loadRound(i){
 snap();stop();round=i;proj.round=i;idx=clamp(current().idx,0,proj.points.length-1);
 window.markerTools.clearSelection();watching=false;hideAnswer();revisions.enter(true);player.currentTime=current().pos;render();snap();closePanel();
}
$('round').onclick=()=>{
 modal('练习轮次');
 make('p','新一轮从片头开始，沿用已有标记。每次回到某段都从空白开始，点稿纸上方的眼睛查看最近三版译文。');
 proj.rounds.forEach((r,i)=>{
  const n=Object.values(r.rows).filter(d=>d.ok).length;
  action('第 '+(i+1)+' 轮　·　已确认 '+n+' 段'+(i===round?'　当前':''),()=>loadRound(i),i===round?'picked':'soft');
 });
 action('＋　新一轮盲听',()=>{proj.rounds.push({rows:{},pos:0,idx:0});loadRound(proj.rounds.length-1)},'primary');
};
function library(video=true){
 modal(video?'影片与字幕':'字幕轨道');
 if(video){
  make('p','当前影片　'+name);
  action('选择本地视频…',()=>$('pickVideo').click(),'primary');
  make('p',mkv.available()?'支持 MP4、WebM 和 MKV。波形、听写和片段导出使用当前音轨。':'可打开 MP4、WebM 和浏览器能直接解码的 MKV。');
  if(player!==sample)action('返回《海岸列车》示例',()=>openMedia(null));
  make('hr');
 }
 if(!ready){make('p','正在打开影片，打开后即可选择字幕。');return}
 mkv.audioMenu();mkv.pictureMenu(video);
 if(mkv.picture()){action('完成',closePanel,'primary');return}
 shelf.subMenu();
 mkv.subtitles();
 for(const lang of ['En','Zh']){
  const label=(lang==='En'?'英文':'中文'),prop=lang.toLowerCase();
  action(label+'字幕　·　'+(proj[prop+'Name']||'选择 SRT / VTT / ASS 文件…'),()=>$('pick'+lang).click());
  check('观影时显示'+label,proj['show'+lang],v=>{proj['show'+lang]=v;render();snap()});
 }
 make('p','播放器中的 CC 控制影片字幕。开始输入时会自动隐藏字幕。点「查看原文」可对照当前段落。');
 action('完成',closePanel,'primary');
}
$('open').onclick=$('title').onclick=()=>library(true);$('tracks').onclick=()=>library(false);
function openMedia(f,sidecars=[],token=''){
 stop();snap();closePanel();hideAnswer();ready=false;importID++;
 movie.onerror=movie.onloadedmetadata=movie.onloadeddata=null;
 mkv.reset();
 shelf.attach(sidecars,token);
 if(movie.hasAttribute('src')){movie.removeAttribute('src');movie.load()}
 if(mediaURL){URL.revokeObjectURL(mediaURL);mediaURL=null}
 file=f;player=f?movie:sample;name=f?f.name.replace(/\.[^.]+$/,''):'海岸列车';key=f?['video',f.name,f.size,f.lastModified].join('-'):'sample';
 timeline.reset();player.muted=false;$('volume').innerHTML=icon('sound');
 if(!f){duration=sample.duration||14.051;resetProject();return}
 const session=importID;
 function failed(message){if(session!==importID)return;openMedia(null);toast(message)}
 function loaded(seconds){
  if(session!==importID)return;
  duration=seconds;resetProject();
  shelf.match();
  toast(mkv.hasSubs()?'点片名可选择 MKV 内封字幕':'可从影片名称旁的菜单加载字幕');
 }
 if(/\.mkv$/i.test(f.name)){
  $('filename').textContent='正在打开 '+name+'…';
  mkv.open(loaded,failed);return;
 }
 movie.onloadedmetadata=()=>{if(!Number.isFinite(movie.duration)||!movie.duration){movie.onerror();return}loaded(movie.duration)};
 movie.onerror=()=>failed('当前浏览器无法解码这部影片，已返回示例。请尝试 MP4 或 WebM。');
 mediaURL=URL.createObjectURL(f);movie.src=mediaURL;movie.load();
}
$('pickVideo').onchange=e=>{const f=e.target.files[0];e.target.value='';if(f)openMedia(f)};
function parseSubs(text,lang){
 const lines=text.replace(/^\uFEFF/,'').replace(/\r/g,'').split('\n'),out=[];
 const secs=x=>x.replace(',','.').split(':').reduce((a,v)=>60*a+Number(v),0);
 function cue(s,e,rows){
  let parts=rows.map(x=>x.replace(/<[^>]*>|\{\\[^}]*\}/g,'').trim()).filter(Boolean);
  const chinese=x=>/[\u3400-\u9fff]/.test(x);
  if(lang&&parts.some(chinese)&&parts.some(x=>!chinese(x)&&/[a-z]/i.test(x))){
   parts=parts.filter(x=>chinese(x)===(lang==='Zh'));
  }
  const t=parts.join(' ');
  if(t&&e>s)out.push({s,e,t});
 }
 let format=['layer','start','end','style','name','marginl','marginr','marginv','effect','text'];
 for(let i=0;i<lines.length;i++){
  if(/^Format:.*\bStart\b.*\bEnd\b.*\bText\s*$/i.test(lines[i]))format=lines[i].slice(7).toLowerCase().split(',').map(s=>s.trim());
  if(/^Dialogue:/i.test(lines[i])){
   const p=lines[i].slice(9).split(',');
   cue(secs(p[format.indexOf('start')]||''),secs(p[format.indexOf('end')]||''),p.slice(format.length-1).join(',').replace(/\\h/g,' ').split(/\\[Nn]/));
   continue;
  }
  const m=lines[i].match(/^\s*((?:\d+:)?\d{1,2}:\d\d[.,]\d+)\s*-->\s*((?:\d+:)?\d{1,2}:\d\d[.,]\d+)/);if(!m)continue;
  const s=secs(m[1]),e=secs(m[2]);let rows=[];
  while(i+1<lines.length&&lines[i+1].trim()&&!lines[i+1].includes('-->'))rows.push(lines[++i]);
  cue(s,e,rows);
 }
 return out.sort((a,b)=>a.s-b.s);
}
function applySubs(lang,list,label){
 const k=lang.toLowerCase();proj[k]=list;proj[k+'Name']=label;proj['show'+lang]=true;
 snap();render();if($('panel').open)library(false);toast('已导入 '+list.length+' 条参考字幕');
}
for(const lang of ['En','Zh'])$('pick'+lang).onchange=async e=>{
 const f=e.target.files[0];e.target.value='';if(!f)return;
 mkv.cancelSub();
 const session=importID;
 try{
  const list=parseSubs(await shelf.subText(f),lang);if(session!==importID)return;
  if(!list.length)throw Error();
  applySubs(lang,list,f.name);
 }catch{toast('无法读取这份字幕，请检查 SRT / VTT / ASS 格式。')}
};
function srtTime(t){const n=Math.round(t*1000);return pad(Math.floor(n/3600000))+':'+pad(Math.floor(n/60000)%60)+':'+pad(Math.floor(n/1000)%60)+','+String(n%1000).padStart(3,'0')}
function download(type,only){
 let list=[];
 proj.points.forEach((p,i)=>{
  let r=revisions.latest(p.id);if(!r||only&&!r.ok)return;
  const line=[type!=='中文'?r.en:'',type!=='英文'?r.zh:''].filter(t=>t&&t.trim()).map(s=>s.trim().replace(/\n+/g,'\n')).join('\n');
  if(line)list.push([list.length+1,srtTime(p.t)+' --> '+srtTime(proj.points[i+1]?.t??duration),line].join('\r\n'));
 });
 if(!list.length){toast('还没有符合条件的自写字幕。');return}
 const url=URL.createObjectURL(new Blob(['\uFEFF'+list.join('\r\n\r\n')+'\r\n'],{type:'text/plain;charset=utf-8'}));
 let a=document.createElement('a');a.href=url;a.download=name+'-最新-'+type+'.srt';a.click();setTimeout(()=>URL.revokeObjectURL(url),60000);closePanel();
}
$('export').onclick=()=>{
 modal('导出最新字幕');
 make('p','跨轮次取每段最后一次写下的内容。空白回访、旧版译文和参考答案都不会写入文件。');
 let only=false;check('只导出已确认的段落',false,v=>only=v);
 for(const type of ['双语','英文','中文'])action(type+'字幕　·　SRT',()=>download(type,only));
};
applyPrefs();
if(sample.readyState>=1){duration=sample.duration;resetProject()}
else sample.onloadedmetadata=()=>{if(player===sample){duration=sample.duration;resetProject()}};
