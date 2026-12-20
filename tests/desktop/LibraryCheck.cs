#if LIBRARYCHECK
using System;
using System.IO;
using System.Threading.Tasks;
using Microsoft.Web.WebView2.Core;

sealed partial class Studio {
 async Task CheckLibrary(CoreWebView2 core,Func<string,Task> log){
  Func<string,Task<string>> js=core.ExecuteScriptAsync;
  Func<string,Task> check=async expression=>{
   for(int i=0;i<60;i++){
    await Task.Delay(100);
    if(await js(expression)=="true")return;
   }
   await log("[ready,name,proj.enName,proj.zhName,$('content').innerText,$('toast').textContent,testErrors]");
   throw new Exception("Library failed: "+expression);
  };
  var dir=Path.Combine(root,"shelf-"+Guid.NewGuid().ToString("N"));
  var sub=Path.Combine(dir,"电影");
  var deeper=Path.Combine(sub,"deeper");
  Directory.CreateDirectory(deeper);
  var old=File.Exists(folderConfig)?File.ReadAllText(folderConfig):null;
  try{
   File.WriteAllText(folderConfig,dir);
   File.WriteAllText(Path.Combine(dir,"Alpha.mkv"),"");
   File.WriteAllText(Path.Combine(dir,"music.mp3"),"");
   File.WriteAllText(Path.Combine(deeper,"Nested.mov"),"");
   File.Copy(Path.Combine(root,@"..\coast.mp4"),Path.Combine(sub,"Coast.mp4"));
   File.SetLastWriteTimeUtc(Path.Combine(sub,"Coast.mp4"),DateTime.UtcNow);
   File.Copy(Path.Combine(root,@"engine\coast.png"),Path.Combine(sub,"poster.png"));
   string cue="1\n00:00:00,010 --> 00:00:01,500\n";
   File.WriteAllText(Path.Combine(sub,"Coast.srt"),cue+"Line one.");
   File.WriteAllText(Path.Combine(sub,"Coast.zh.ass"),@"[Events]
Dialogue: 0,0:00:00.01,0:00:01.50,Default,,0,0,0,,第一句");
   File.WriteAllText(Path.Combine(sub,"Extra.en.vtt"),"WEBVTT\n\n"+cue+"Alternate.");
   await js("$('shelf').click()");
   await check("document.querySelectorAll('.filmTile').length===2&&document.querySelector('.poster img')?.naturalWidth>0&&$('filmGrid').innerText.includes('Coast')");
   File.WriteAllText(Path.Combine(dir,"New.webm"),"");
   await js("$('refreshShelf').click()");
   await check("document.querySelectorAll('.filmTile').length===3&&$('filmGrid').innerText.includes('New')&&!$('filmGrid').innerText.includes('Nested')");
   const string open="[...document.querySelectorAll('.filmTile')].find(b=>b.innerText.includes('Coast')).click()";
   await js(open);
   await check("ready&&player===movie&&proj.en[0]?.t==='Line one.'&&proj.zh[0]?.t==='第一句'");
   await js("movie.currentTime=2.5;library(false);$('sidecars').value=[...$('sidecars').options].find(o=>o.text==='Extra.en.vtt').value;$('sidecars').closest('#content').querySelector('.row button').click()");
   await check("proj.en[0]?.t==='Alternate.'");
   await js("closePanel();openMedia(null);$('shelf').click()");
   await check("document.querySelectorAll('.filmTile').length===3");
   await js(open);
   await check("ready&&movie.currentTime===2.5&&proj.en[0]?.t==='Alternate.'&&proj.zh[0]?.t==='第一句'");
   await js("$('shelf').click()");
   await check("document.querySelectorAll('.filmTile').length===3");
   await js("closePanel();$('wavebutton').click()");
   await check("!$('wave').hasAttribute('aria-busy')&&$('wave').getContext('2d').getImageData(0,0,$('wave').width,$('wave').height).data.some((v,i)=>i%4===3&&v>0)&&!testErrors.length");
   await js("{const savedKey=key;openMedia(null);localStorage.removeItem('tingye.1.'+savedKey)}");
  }finally{
   if(old==null)File.Delete(folderConfig);else File.WriteAllText(folderConfig,old);
   foreach(var folder in new[]{deeper,sub,dir}){
    foreach(var path in Directory.GetFiles(folder))File.Delete(path);
    Directory.Delete(folder);
   }
  }
 }
}
#endif
