#if FULLCHECK
using System;
using System.Windows.Forms;
using System.Threading.Tasks;
using System.Runtime.InteropServices;
using System.IO;
using System.Drawing;
using Microsoft.Web.WebView2.Core;
sealed partial class Studio {
    [DllImport("user32.dll")] static extern IntPtr GetForegroundWindow();
    [DllImport("user32.dll",CharSet=CharSet.Unicode)] static extern IntPtr FindWindow(string cls,string title);
    [DllImport("user32.dll")] static extern IntPtr GetWindow(IntPtr hwnd,uint cmd);
    [DllImport("user32.dll")] static extern IntPtr SendMessage(IntPtr hwnd,int msg,IntPtr wp,IntPtr lp);
    async Task CheckWindowBar(CoreWebView2 core,Action<string> report) {
        var bar=await core.ExecuteScriptAsync(@"(()=>{
          const drag=q=>getComputedStyle(document.querySelector(q)).getPropertyValue('app-region');
          return [!$('windowControls').hidden,drag('header'),drag('#more'),drag('#winClose')];
        })()");
        report("Window bar "+bar);
        if(frameCore==null||!bar.Contains("true,\"drag\",\"no-drag\",\"no-drag\""))throw new Exception("Missing drag region");
        WindowState=FormWindowState.Normal;
        await Task.Delay(250);
        Rectangle before=Bounds;
        Point top=PointToScreen(new Point(ClientSize.Width/2,1));
        IntPtr packed=(IntPtr)((top.Y<<16)|(top.X&65535));
        if(player.Top!=Padding.Top||Padding.Top==0||SendMessage(Handle,WM_NCHITTEST,IntPtr.Zero,packed).ToInt32()!=HTTOP)
            throw new Exception("Missing resize target");
        await core.ExecuteScriptAsync("$('winSize').click()");
        await Task.Delay(480);
        var work=Screen.FromHandle(Handle).WorkingArea;
        var content=player.RectangleToScreen(player.ClientRectangle);
        report("Maximized "+content+" work "+work);
        if(WindowState!=FormWindowState.Maximized||content!=work||
           await core.ExecuteScriptAsync("$('winSize').classList.contains('restore')")!="true")
            throw new Exception("Maximize control failed");
        await core.ExecuteScriptAsync("$('winSize').click()");
        await Task.Delay(380);
        report("Restore "+WindowState+" "+Bounds+" expected "+before+" current restore "+RestoreBounds);
        if(Bounds!=before||WindowState!=FormWindowState.Normal)throw new Exception("Restore control failed");
        await core.ExecuteScriptAsync("$('winMin').click()");
        await Task.Delay(330);
        if(WindowState!=FormWindowState.Minimized)throw new Exception("Minimize control failed");
        WindowState=FormWindowState.Normal;
        await Task.Delay(300);
        if(Bounds!=before)throw new Exception("Incorrect restored bounds");
    }
    bool Above(IntPtr win) {
        for(IntPtr h=GetWindow(Handle,2);h!=IntPtr.Zero;h=GetWindow(h,2))if(h==win)return true;
        return false;
    }
    async Task CheckCinemaEnter(CoreWebView2 core) {
        await core.ExecuteScriptAsync("closeWriting()");
        foreach(bool hide in new[]{true,false}){
            foreach(string kind in new[]{"keyDown","keyUp"}){
                await core.CallDevToolsProtocolMethodAsync("Input.dispatchKeyEvent",
                    "{\"type\":\""+kind+"\",\"key\":\"Enter\",\"code\":\"Enter\",\"windowsVirtualKeyCode\":13}");
            }
            await Task.Delay(480);
            string state=await core.ExecuteScriptAsync(
                "[getComputedStyle(document.querySelector('header')).opacity,getComputedStyle($('dock')).opacity,player.paused,player.currentTime]");
            if(state!=(hide?"[\"0\",\"0\",true,1.7]":"[\"1\",\"1\",true,1.7]"))
                throw new Exception("Enter changed playback or missed the controls: "+state);
        }
        await core.ExecuteScriptAsync("openWriting($('zh'))");
    }
    async Task CheckFullscreen(CoreWebView2 core) {
        string log=Path.Combine(root,"full-result.txt");
        File.WriteAllText(log,"");
        Action<string> report=s=>File.AppendAllText(log,s+"\n");
        try{
            await CheckWindowBar(core,report);
            await core.ExecuteScriptAsync("jump(0);prefs.theme='light';applyPrefs();player.currentTime=1.7;openWriting($('zh'));$('en').value='Is this the last train to the coast?';$('zh').value='这是去海边的末班车吗？';");
            foreach(var style in new[]{"day","night"}){
                if(style=="night")await core.ExecuteScriptAsync("prefs.theme='dark';applyPrefs()");
                await Task.Delay(style=="night"?430:920);
                string cursor=await core.ExecuteScriptAsync(@"(()=>{
                  const custom=matchMedia('(forced-colors:none) and (any-pointer:fine)').matches&&prefs.customCursor!==false;
                  const shape=id=>getComputedStyle($(id)).cursor;
                  if((custom?!shape('en').endsWith('3 26, text'):shape('en')!=='text')||shape('split')!=='col-resize')return 'editing';
                  if(!custom)return shape('art')==='default'?'system':'override';
                  return shape('art').includes('data:image/svg+xml')&&shape('play').endsWith('12 3, pointer')?'custom':'missing';
                })()");
                report(style+" cursor "+cursor);
                if(cursor!="\"custom\""&&cursor!="\"system\"")throw new Exception("Incorrect cursor");
                using(var shot=File.Create(Path.Combine(root,@"..\linea-"+style+".png")))
                    await core.CapturePreviewAsync(CoreWebView2CapturePreviewImageFormat.Png,shot);
            }
            await core.ExecuteScriptAsync("prefs.theme='light';applyPrefs()");
            await core.ExecuteScriptAsync("jump(0);player.currentTime=1.7;openWriting($('zh'));$('zh').value='沿岸列车';$('zh').setSelectionRange(1,3);");
            foreach(bool maximize in new[]{false,true}){
                WindowState=maximize?FormWindowState.Maximized:FormWindowState.Normal;
                await Task.Delay(300);
                var mode=WindowState;
                var was=Bounds;
                var restore=RestoreBounds;
                var screen=Screen.FromHandle(Handle);
                report("Original "+mode+" "+was+" restore "+restore+" work "+screen.WorkingArea+" display "+screen.Bounds);
                await core.CallDevToolsProtocolMethodAsync("Runtime.evaluate","{\"expression\":\"$('fullscreen').click()\",\"userGesture\":true}");
                // Native resizing and the document's fullscreenchange event are asynchronous.
                for(int n=0;n<40;n++){
                    await Task.Delay(75);
                    if(immersive&&player.RectangleToScreen(player.ClientRectangle)==screen.Bounds&&
                       await core.ExecuteScriptAsync("!!document.fullscreenElement&&!$('windowControls').getClientRects().length")=="true")break;
                }
                if(await core.ExecuteScriptAsync("!!document.fullscreenElement&&!$('windowControls').getClientRects().length")!="true")
                    throw new Exception("Fullscreen transition did not finish with the window controls hidden");
                Rectangle visible=player.RectangleToScreen(player.ClientRectangle);
                var task=FindWindow("Shell_TrayWnd",null);
                report("Fullscreen "+immersive+" "+Bounds+" content "+visible+" marked "+(taskbar!=null)+" active "+(GetForegroundWindow()==Handle)+" above tray "+Above(task));
                if(!immersive||taskbar==null||visible!=screen.Bounds||FormBorderStyle!=FormBorderStyle.None||TopMost||(screen.Primary&&GetForegroundWindow()==Handle&&task!=IntPtr.Zero&&!Above(task)))throw new Exception("Fullscreen placement failed");
                if(!MarkFullscreen(true))throw new Exception("Shell marking failed");
                if(!maximize)await CheckCinemaEnter(core);
                if(maximize)await core.ExecuteScriptAsync("document.exitFullscreen()");
                else await core.ExecuteScriptAsync("$('fullscreen').click()");
                await Task.Delay(650);
                var selection=await core.ExecuteScriptAsync("[document.title,document.activeElement.id,$('zh').selectionStart,$('zh').selectionEnd,player.currentTime]");
                report("Returned "+WindowState+" "+Bounds+" restore "+RestoreBounds+" "+selection);
                if(immersive||mode!=WindowState||Bounds!=was||(maximize&&restore!=RestoreBounds)||!selection.Contains("\"zh\",1,3,1.7")||!MarkFullscreen(false))throw new Exception("Window restoration failed");
            }
            report("PASS");
        }catch(Exception ex){report(ex.ToString());}
    }
}
#endif
