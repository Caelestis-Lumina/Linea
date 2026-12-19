// A visit lasts until the user leaves the segment. Rendering, seeking within it,
// changing focus or toggling fullscreen must never read old text into the inputs.
const revisions=(()=>{
 const eye=$('history'),list=$('historyList');
 let visit=null;
 const hasText=d=>!!(d?.en?.trim()||d?.zh?.trim());
 function records(id){
  const result=[];
  proj.rounds.forEach((r,i)=>{
   const d=r.rows[id];
   if(!d)return;
   for(const v of [d,...(d.older||[])]){
    // Legacy projects have a single text per round and no edit sequence.
    if(hasText(v))result.push({en:v.en,zh:v.zh,ok:v.ok,seq:v.seq??i+1,round:i,source:v});
   }
  });
  return result.sort((a,b)=>b.seq-a.seq);
 }
 function limit(id){
  const all=records(id);
  if(all.length<=3)return;
  const keep=new Set(all.slice(0,3).map(v=>v.source));
  proj.rounds.forEach(r=>{
   const d=r.rows[id];if(!d)return;
   // Retain the round's progress and confirmation counts when a version expires.
   if(!keep.has(d)){delete d.en;delete d.zh;delete d.seq}
   if(d.older)d.older=d.older.filter(v=>keep.has(v));
  });
 }
 function hide(){
  if(list.hidden)return;
  list.hidden=true;list.replaceChildren();
  eye.innerHTML=icon('eyeOff');eye.setAttribute('aria-expanded','false');
  eye.setAttribute('aria-label',eye.title='查看我的历史译文');
 }
 function enter(force=false){
  const id=active();
  if(!force&&visit?.project===proj&&visit.id===id&&visit.round===round)return;
  hide();
  visit={project:proj,id,round};
  for(const lang of ['en','zh']){
   const field=$(lang);field.value='';field.scrollTop=0;field.setSelectionRange(0,0);
  }
 }
 function edit(){
  hide();
  const id=active(),draft={en:$('en').value,zh:$('zh').value};
  if(!hasText(draft)){
   // Empty input is not a revision, even after typing and erasing a trial.
   if(visit.before){
    for(const [r,d] of visit.before){if(d)r.rows[id]=d;else delete r.rows[id]}
    visit.before=null;
   }
   return;
  }
  if(!visit.before){
   const all=records(id),prev=row();
   visit.before=proj.rounds.filter(r=>r===current()||hasText(r.rows[id])).map(r=>[r,structuredClone(r.rows[id])]);
   const older=all.filter(v=>v.round===round).slice(0,2).map(({en,zh,seq})=>({en,zh,seq}));
   const seq=proj.editSeq=Math.max(proj.editSeq||0,proj.rounds.length,all[0]?.seq||0)+1;
   current().rows[id]={seen:prev.seen,seq,older,...draft,ok:false,skip:false};
   limit(id);
  }else Object.assign(row(),draft,{ok:false,skip:false});
 }
 eye.onclick=()=>{
  if(!ready)return;
  if(!list.hidden){hide();return}
  if(!player.paused)pauseAt();
  hideAnswer();
  const items=records(active()).filter(v=>!visit.before||v.source!==row()).slice(0,3);
  list.hidden=false;eye.innerHTML=icon('eye');eye.setAttribute('aria-expanded','true');
  eye.setAttribute('aria-label',eye.title='收起历史译文');
  if(!items.length)make('p','本段还没有历史译文','',list);
  items.forEach((v,n)=>{
   const item=make('article','','',list);
   make('small',(n?'':'最近一次　·　')+'第 '+(v.round+1)+' 轮','',item);
   if(v.en)make('div',v.en,'',item).lang='en';
   if(v.zh)make('div',v.zh,'',item).lang='zh-CN';
  });
  list.scrollTop=0;
 };
 document.addEventListener('pointerdown',e=>{if(!e.target.closest('#historyList,#history'))hide()},true);
 window.addEventListener('keydown',e=>{
  if(!list.hidden&&!e.isComposing&&!e.ctrlKey&&!e.metaKey&&!['Alt','Shift','Control'].includes(e.key))hide();
 },true);
 return {enter,edit,hide,latest:id=>records(id)[0],dirty:()=>!!visit?.before,
  visible:()=>visit?.before?row():{},limit};
})();
