#if AICHECK
using System;
using System.Threading.Tasks;
using System.IO;
using System.Collections.Generic;
using Microsoft.Web.WebView2.Core;
sealed partial class Studio {
 async Task CheckAI(CoreWebView2 core){
  string report=Path.Combine(root,"ai-result.txt");
  File.WriteAllText(report,"");
  try{
   Func<string,Task<string>> js=core.ExecuteScriptAsync;
   Func<string,Task> log=async expression=>{File.AppendAllText(report,(await js(expression))+"\n");};
   await log("[ready,!!window.localAssistant,$('aiMenu').hidden,typeof chrome.webview.postMessageWithAdditionalObjects]");
   await js("window.testErrors=[];window.addEventListener('error',e=>window.testErrors.push(e.message));");
   var doc=codec.Deserialize<Dictionary<string,object>>(await core.CallDevToolsProtocolMethodAsync("DOM.getDocument","{}"));
   var node=(Dictionary<string,object>)doc["root"];
   var query=codec.Serialize(new {nodeId=node["nodeId"],selector="#pickVideo"});
   var input=codec.Deserialize<Dictionary<string,object>>(await core.CallDevToolsProtocolMethodAsync("DOM.querySelector",query));
#if LIBRARYCHECK
   await CheckLibrary(core,log);
#elif MKVCHECK
   await CheckMatroska(core,input["nodeId"],log);
#else
   string testFile=Path.GetFullPath(Path.Combine(root,@"..\coast.mp4"));
#if WAVECHECK
   testFile=Path.GetFullPath(Path.Combine(root,@"..\long-wave.mp4"));
#endif
   var set=codec.Serialize(new {nodeId=input["nodeId"],files=new string[]{testFile}});
   await core.CallDevToolsProtocolMethodAsync("DOM.setFileInputFiles",set);
   await Task.Delay(1250);
   await log("[ready,player===movie,proj.points.length,duration,name, $('aiMenu').textContent,window.testErrors]");
#if WAVECHECK
   await js("stop();proj.points=[{id:0,t:0},{id:1,t:23},{id:2,t:67},{id:3,t:93},{id:4,t:146}];idx=2;player.currentTime=80;render();$('wavebutton').click()");
   await Task.Delay(1500);
   string hasPeaks="!$('wave').hasAttribute('aria-busy')&&$('wave').getContext('2d').getImageData(0,0,$('wave').width,$('wave').height).data.some((v,i)=>i%4===3&&v>0)";
   await log("[file.size,timeline.left(),timeline.right(),$('ticks').childElementCount,$('toast').textContent,window.testErrors,"+hasPeaks+"]");
   if((await js("file.size>48*1024*1024&&timeline.left()===50&&timeline.right()===110&&$('ticks').childElementCount===2&&"+hasPeaks))!="true")throw new Exception("Window wave failure");
   await js("revealPlayer()");
   using(var shot=File.Create(Path.Combine(root,@"..\window-wave.png"))){
     await core.CapturePreviewAsync(CoreWebView2CapturePreviewImageFormat.Png,shot);
   }
   var rect=codec.Deserialize<double[]>(await js("(()=>{const r=$('track').getBoundingClientRect();return [r.left,r.right,r.bottom-6]})()"));
   Func<string,double,Task> drag=async (kind,x)=>{
     await core.CallDevToolsProtocolMethodAsync("Input.dispatchMouseEvent",codec.Serialize(new {type=kind,x=x,y=rect[2],button="left",buttons=kind=="mouseReleased"?0:1,clickCount=1}));
   };
   await drag("mousePressed",(rect[0]+rect[1])/2);
   await drag("mouseMoved",rect[1]+4);
   await Task.Delay(1300);
   await log("[timeline.left(),timeline.right(),player.currentTime,timeline.dragging(),window.testErrors]");
   if((await js("timeline.left()>60&&timeline.dragging()&&player.currentTime>120"))!="true")throw new Exception("Forward drag failed");
   await js("window.beforeBack=timeline.left()");
   await drag("mouseMoved",rect[0]-4);
   await Task.Delay(920);
   await drag("mouseReleased",rect[0]-4);
   await js("window.stoppedAt=timeline.left()");
   await Task.Delay(800);
   await log("[timeline.left(),timeline.right(),player.currentTime,timeline.dragging(),window.testErrors,"+hasPeaks+"]");
   if((await js("timeline.left()===window.stoppedAt&&timeline.left()<window.beforeBack-5&&!timeline.dragging()&&Math.abs(player.currentTime-timeline.left())<.02&&proj.points[2].t===67&&"+hasPeaks))!="true")throw new Exception("Reverse drag failed");
   await js("jump(0);jump(4);");
   await Task.Delay(1000);
   await log("[timeline.left(),timeline.right(),window.testErrors,"+hasPeaks+"]");
   if((await js("timeline.left()===116&&timeline.right()===176&&!window.testErrors.length&&"+hasPeaks))!="true")throw new Exception("Second wave failure");
   await js("$('wavebutton').click();jump(1);$('wavebutton').click();openMedia(null)");
   await Task.Delay(650);
   if((await js("player===sample&&$('wave').hidden&&!window.testErrors.length"))!="true")throw new Exception("Stale wave failure");
#elif CLIPCHECK
   await js("stop();window.beforeTest=structuredClone(proj);proj.points=[{id:0,t:0}];proj.reachedEnd=false;idx=0;current().rows={};markAt(3.2);markAt(6.6);markAt(10.3);jump(1);$('en').value='draft';$('zh').value='草稿';edit();snap();window.proof=JSON.stringify([proj.points,current().rows]);$('more').click();$('clipMenu').click()");
   await Task.Delay(200);
   await log("[$('clipFrom').value,$('clipTo').value,$('clipDuration').innerText,window.testErrors]");
   if((await js("!$('clipMenu').hidden && $('clipFrom').value==='1'&&$('clipTo').value==='2'&&!$('clipSave').disabled"))!="true")throw new Exception("Default range failure");
   await js("$('clipTo').value='3';$('clipTo').onchange()");
   await Task.Delay(250);
   using(var shot=File.Create(Path.Combine(root,@"..\clip-preview.png"))){
     await core.CapturePreviewAsync(CoreWebView2CapturePreviewImageFormat.Png,shot);
   }
   for(int n=0;n<5;n++){
     if(n==1)await js("closePanel();$('clipMenu').click();$('clipKind').value='m4a';");
     if(n==2){
       await js("closePanel();$('clipMenu').click();window.fillCut=(id,t)=>{$(id).value=t;$(id).dispatchEvent(new Event('input'))};fillCut('clipToTime','3.199')");
       if((await js("$('clipSave').disabled && $('clipPreview').disabled"))!="true")throw new Exception("Reverse range not rejected");
       await js("fillCut('clipToTime','01:70')");
       if((await js("$('clipSave').disabled"))!="true")throw new Exception("Invalid time not rejected");
       await js("fillCut('clipToTime','14.5')");
       if((await js("$('clipSave').disabled"))!="true")throw new Exception("Out of range end not rejected");
       await js("$('clipFromNow').click();fillCut('clipToTime','00:06.350');$('clipViewer').muted=true;$('clipPreview').click();$('panel').dispatchEvent(new Event('close'))");
       await Task.Delay(520);
       await log("[$('clipViewer').currentTime,$('clipViewer').paused,player.currentTime,$('clipDuration').innerText]");
       if((await js("!$('clipViewer').paused&&$('clipViewer').currentTime>=3.2&&$('clipViewer').currentTime<6.35&&player.currentTime===3.2&&!$('clipSave').disabled&&$('clipFrom').value==='1'"))!="true")throw new Exception("Preview error");
       await js("$('clipPreview').click();$('clipToTime').blur()");
       await Task.Delay(200);
       using(var shot=File.Create(Path.Combine(root,@"..\clip-times.png"))){
         await core.CapturePreviewAsync(CoreWebView2CapturePreviewImageFormat.Png,shot);
       }
     }
     if(n==3){
       await js("closePanel();$('clipMenu').click();fillCut('clipFromTime','4.317');fillCut('clipToTime','00：00：06，721');");
       if((await js("!$('clipSave').disabled && $('clipDuration').innerText.includes('2.404')"))!="true")throw new Exception("Manual time parsing error");
     }
     if(n==4){
       if((await js("window.proof===JSON.stringify([proj.points,current().rows]) && $('zh').value==='草稿' && player.currentTime===3.2"))!="true")throw new Exception("Project changed");
       await js("closePanel();jump(3);$('clipMenu').click()");
       if((await js("$('clipSave').disabled && !$('clipTo').value"))!="true")throw new Exception("Unfinished range failure");
       await js("closePanel();proj=window.beforeTest;idx=0;snap();openMedia(null);");
       await Task.Delay(450);
       await js("jump(0);$('clipMenu').click()");
     }
     await js("$('clipSave').click()");
     for(int i=0;i<60;i++){
       await Task.Delay(250);if((await js("!!$('clipResult') || !$('clipProgress')"))=="true")break;
     }
     await log("[$('content').innerText,window.testErrors]");
     if((await js("!!$('clipResult')&&!window.testErrors.length"))!="true")throw new Exception("Export failure");
   }
#else
   // The media fixture is shared with clip tests. Seed it even after an interrupted run.
   await js("stop();proj.points=[{id:0,t:0}];proj.reachedEnd=false;idx=0;current().rows={};jump(0);$('aiMenu').click();$('aiBegin').click();");
   await Task.Delay(1100);
   await log("(()=>{const stop=[...$('content').querySelectorAll('button')].find(b=>b.innerText==='停止识别');if(stop)stop.click();return [!!stop,!!$('aiBegin'),window.testErrors]})()");
   await Task.Delay(300);
   await log("(()=>{$('aiMenu').click();const t=$('content').innerText;$('aiBegin').click();return t})()");
   for(int i=0;i<120;i++){
    await Task.Delay(500);
    if((await js("!$('aiStage')"))=="true")break;
   }
   await log("[$('content').innerText,window.localAssistant.hasTranscript(),window.testErrors]");
   await js("closePanel();player.currentTime=3.2;");
   await Task.Delay(180);
   await js("if(proj.points.length===1)$('mark').click();$('en').value='my own draft';$('zh').value='中文草稿';edit();window.caretTop=$('zh').getBoundingClientRect().top;$('aiRef').click();");
   for(int i=0;i<100;i++){
    await Task.Delay(400);if((await js("!!$('ansZh').innerText"))=="true")break;
   }
   await log("[$('answers').innerText,$('en').value,$('zh').value,proj.points.length,window.testErrors]");
   if((await js("!!$('ansZh').textContent&&$('ansEn').textContent==='Is this the last train to the coast?'&&$('en').value==='my own draft'&&$('zh').value==='中文草稿'&&proj.points.length===2"))!="true")throw new Exception("Translation or selection failure");
   if((await js("$('answers').getBoundingClientRect().bottom<=document.querySelector('.confirmBar').getBoundingClientRect().top && window.caretTop===$('zh').getBoundingClientRect().top"))!="true")throw new Exception("Reference layout failure");
   using(var shot=File.Create(Path.Combine(root,@"..\ai-preview.png"))){
     await core.CapturePreviewAsync(CoreWebView2CapturePreviewImageFormat.Png,shot);
   }
   await js("hideAnswer();player.currentTime=1;window.screenCaptions.toggle();");
   for(int i=0;i<70;i++){
    await Task.Delay(250);if((await js("!!$('peekZh').textContent"))=="true")break;
   }
   await log("[$('peek').innerText,$('answers').hidden,!document.body.classList.contains('writing'),window.testErrors]");
   if((await js("!!$('peekZh').textContent&&$('peekNote').textContent==='AI 参考'&&$('answers').hidden&&!document.body.classList.contains('writing')"))!="true")throw new Exception("Subtitle translation failed");
   await js("run(0);");await Task.Delay(350);
   if((await js("$('peek').hidden&&$('peekZh').textContent===''"))!="true")throw new Exception("Subtitle not dismissed");
   await log("[$('answers').hidden, $('en').value, $('zh').value, window.testErrors]");
   await js("stop();openMedia(null);");await Task.Delay(1200);
   await log("[player===sample, window.localAssistant.hasTranscript(),$('answers').hidden,window.testErrors]");
   if((await js("player===sample && window.localAssistant.hasTranscript() && $('answers').hidden && !window.testErrors.length"))!="true")throw new Exception("Cache or visibility failure");
   await js("jump(0);player.currentTime=1.23;openWriting($('zh'));$('en').value='Is this the last train to the coast?';$('zh').value='这是去海边的末班车吗？';prefs.theme='light';applyPrefs();revealPlayer();");
   await Task.Delay(1350);
   foreach(var style in new [] {"day","night","peek"}){
     if(style=="night")await js("prefs.theme='dark';applyPrefs()");
     if(style=="peek")await js("closeWriting();cmds.reveal()");
     await Task.Delay(400);
     using(var shot=File.Create(Path.Combine(root,@"..\studio-"+style+".png"))){
       await core.CapturePreviewAsync(CoreWebView2CapturePreviewImageFormat.Png,shot);
     }
   }
   await log("[window.testErrors,document.activeElement.id,!!$('ambient').querySelector('.visible'),$('peek').innerText]");
   await js("hideAnswer();prefs.theme='light';applyPrefs()");
#endif
#endif
   File.AppendAllText(report,"PASS\n");
  } catch(Exception ex){File.AppendAllText(report,ex.ToString());}
 }
}
#endif
