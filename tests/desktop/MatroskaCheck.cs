#if MKVCHECK
using System;
using System.IO;
using System.Threading.Tasks;
using Microsoft.Web.WebView2.Core;

sealed partial class Studio {
 async Task CheckMatroska(CoreWebView2 core,object input,Func<string,Task> log){
  Func<string,Task<string>> js=core.ExecuteScriptAsync;
  Func<string,Task> select=async name=>{
   var path=Path.GetFullPath(Path.Combine(root,"..",name));
   var set=codec.Serialize(new {nodeId=input,files=new[]{path}});
   await core.CallDevToolsProtocolMethodAsync("DOM.setFileInputFiles",set);
  };
  Func<string,Task> check=async condition=>{
   for(int i=0;i<80;i++){
    await Task.Delay(100);
    if(await js(condition)=="true")return;
   }
   await log("[ready,name,duration,player.currentTime,movie.readyState,movie.videoWidth,movie.error?.message,movie.webkitAudioDecodedByteCount,$('toast').textContent,$('content').innerText,window.testErrors]");
   throw new Exception("MKV failed: "+condition);
  };
  await check("mkv.available()");
  foreach(string film in new[]{"直放.MKV","声音 兼容.mkv","高清.mkv","画面.mkv"}){
   await select(film);
   await check("ready&&file?.name==="+codec.Serialize(film)+"&&movie.videoWidth===320");
   await js("movie.muted=true;run(0)");
   await check("movie.currentTime>.25&&movie.webkitAudioDecodedByteCount>0&&movie.webkitVideoDecodedByteCount>0");
   await js("stop()");
   await log("[name,duration,movie.currentTime,movie.webkitAudioDecodedByteCount,movie.webkitVideoDecodedByteCount]");
   if(film=="声音 兼容.mkv"){
    await check("movie.buffered.length>0&&movie.buffered.end(0)>8");
    if(await js("movie.buffered.end(0)<25")!="true")throw new Exception("Unbounded MKV read-ahead");
    await js("movie.currentTime=25");
    await Task.Delay(40);
    await js("movie.currentTime=60");
    await Task.Delay(40);
    await js("run(46.25,47)");
    await check("movie.paused&&movie.currentTime===47&&!movie.seeking");
    await js("run(64.25)");
    await check("movie.ended");
    await js("run(3.2,3.7)");
    await check("movie.paused&&movie.currentTime===3.7&&!movie.seeking");
    await js("$('wavebutton').click()");
    await check("!$('wave').hidden&&!$('wave').hasAttribute('aria-busy')&&$('wave').getContext('2d').getImageData(0,0,$('wave').width,$('wave').height).data.some((v,i)=>i%4===3&&v>0)");
    await js("$('wavebutton').click()");
    await js("library(false)");
    await check("$('mkvSubs')?.length===2");
    await js("$('mkvSubs').value='2';[...$('content').querySelectorAll('button')].find(b=>b.textContent==='用作英文').click()");
    await check("proj.en[0]?.t==='The coast.'");
    await js("$('mkvSubs').value='3';[...$('content').querySelectorAll('button')].find(b=>b.textContent==='用作中文').click()");
    await check("proj.zh[0]?.t==='海岸。'");
    await js("closePanel();movie.currentTime=39.5;$('mark').click();snap();openMedia(null)");
    await select(film);
    await check("ready&&player===movie&&!movie.seeking&&Math.abs(movie.currentTime-39.5)<.01&&proj.points.length===2&&proj.zh[0]?.t==='海岸。'");
    await js("$('clipMenu').click();$('clipViewer').muted=true;$('clipPreview').click()");
    await check("!$('clipViewer').paused&&$('clipViewer').currentTime>.2&&movie.paused&&movie.currentTime===39.5");
    await js("closePanel();movie.currentTime=58");
    await Task.Delay(165);
    await js("openMedia(null)");
    await check("ready&&player===sample&&!window.testErrors.length");
   }
   if(film=="画面.mkv"){
    await js("run(19,19.5)");
    await check("movie.paused&&movie.currentTime===19.5&&!movie.seeking");
   }
  }
  await select("多轨.mkv");
  await check("ready&&name==='多轨'&&mkv.audioTrack()===0");
  await js(@"movie.muted=true;movie.currentTime=2;$('mark').click();$('en').value='keep me';edit();
    window.waveSize=()=>{let w=$('wave');return w.getContext('2d').getImageData(0,0,w.width,w.height).data.filter((v,i)=>i%4===3&&v>0).length};
    $('wavebutton').click()");
  await check("!$('wave').hasAttribute('aria-busy')&&waveSize()>0");
  await js("window.firstWave=waveSize();library(true)");
  await check("$('mkvAudio').length===2&&$('mkvAudio').options[1].text.includes('英语')&&$('mkvPicture').options[1].text.includes('PGS')");
  await js("$('mkvAudio').value='1';$('mkvAudio').onchange()");
  await check("ready&&mkv.audioTrack()===1&&movie.currentTime===2&&!movie.seeking&&movie.muted&&$('en').value==='keep me'&&proj.points.length===2");
  await check("!$('wave').hasAttribute('aria-busy')&&waveSize()>0&&waveSize()<firstWave*.6");
  await js("$('wavebutton').click();$('clipMenu').click();$('clipKind').value='m4a';$('clipSave').click()");
  await check("!!$('clipResult')");
  await js(@"closePanel();library(true);$('mkvPicture').value='5';$('mkvPicture').onchange();closePanel();
    window.alpha=()=>{
     const img=$('pictureSub');
     if(img.hidden||!img.complete||!img.naturalWidth)return -1;
     const canvas=document.createElement('canvas');canvas.width=320;canvas.height=180;
     const ctx=canvas.getContext('2d');ctx.drawImage(img,0,0);
     return ctx.getImageData(129,140,1,1).data[3];
    };$('watch').click()");
  await check("watching&&alpha()===255");
  await core.CallDevToolsProtocolMethodAsync("Runtime.evaluate","{\"expression\":\"$('fullscreen').click()\",\"userGesture\":true}");
  await check("!!document.fullscreenElement&&alpha()===255&&$('pictureSub').clientWidth===movie.clientWidth&&$('pictureSub').clientHeight===movie.clientHeight");
  await js("document.exitFullscreen()");
  await check("!document.fullscreenElement&&alpha()===255");
  await js("movie.currentTime=4");
  await check("!movie.seeking&&alpha()===0");
  await js("movie.currentTime=20.5");
  await check("!movie.seeking&&alpha()===255");
  await js("$('watch').click()");
  await check("!watching&&$('pictureSub').hidden");
  await js("window.screenCaptions.toggle()");
  await check("alpha()===255&&!$('peek').hidden");
  await Task.Delay(360);
  using(var shot=File.Create(Path.Combine(root,@"..\mkv-picture.png"))){
   await core.CapturePreviewAsync(CoreWebView2CapturePreviewImageFormat.Png,shot);
  }
  await js("hideAnswer();movie.currentTime=48.4;openMedia(null)");
  await select("多轨.mkv");
  await check("ready&&name==='多轨'&&mkv.audioTrack()===1&&mkv.picture()&&!movie.seeking&&Math.abs(movie.currentTime-48.4)<.01");
  await js("$('watch').click()");
  await check("alpha()===255");
  await js("library(true);$('mkvPicture').value='';$('mkvPicture').onchange()");
  await check("!mkv.picture()&&$('pictureSub').hidden&&!!$('mkvSubs')&&!window.testErrors.length");
  await js("$('mkvAudio').value='0';$('mkvAudio').onchange()");
  await check("ready&&mkv.audioTrack()===0&&proj.audioTrack===0");
  await select("broken.mkv");
  await check("ready&&player===sample&&$('toast').textContent.includes('MKV')&&!window.testErrors.length");
  if(streams.Count!=0)throw new Exception("Leftover MKV stream");
 }
}
#endif
