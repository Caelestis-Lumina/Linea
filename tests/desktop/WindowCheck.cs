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
    bool Above(IntPtr win) {
        for(IntPtr h=GetWindow(Handle,2);h!=IntPtr.Zero;h=GetWindow(h,2))if(h==win)return true;
        return false;
    }
    async Task CheckFullscreen(CoreWebView2 core) {
        string log=Path.Combine(root,"full-result.txt");
        File.WriteAllText(log,"");
        Action<string> report=s=>File.AppendAllText(log,s+"\n");
        try{
            await core.ExecuteScriptAsync("jump(0);prefs.theme='light';applyPrefs();player.currentTime=1.7;openWriting($('zh'));$('en').value='Is this the last train to the coast?';$('zh').value='这是去海边的末班车吗？';");
            foreach(var style in new[]{"day","night"}){
                if(style=="night")await core.ExecuteScriptAsync("prefs.theme='dark';applyPrefs()");
                await Task.Delay(style=="night"?430:920);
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
                await Task.Delay(800);
                Rectangle visible=player.RectangleToScreen(player.ClientRectangle);
                var task=FindWindow("Shell_TrayWnd",null);
                report("Fullscreen "+immersive+" "+Bounds+" content "+visible+" marked "+(taskbar!=null)+" active "+(GetForegroundWindow()==Handle)+" above tray "+Above(task));
                if(!immersive||taskbar==null||visible!=screen.Bounds||FormBorderStyle!=FormBorderStyle.None||TopMost||(screen.Primary&&GetForegroundWindow()==Handle&&task!=IntPtr.Zero&&!Above(task)))throw new Exception("Fullscreen placement failed");
                if(!MarkFullscreen(true))throw new Exception("Shell marking failed");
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
