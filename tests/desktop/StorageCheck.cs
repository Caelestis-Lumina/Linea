#if STORAGECHECK
using System;
using System.IO;
using System.Threading.Tasks;
using Microsoft.Web.WebView2.Core;

sealed partial class Studio {
    async Task OpenTestPage(CoreWebView2 core,string path) {
        var done=new TaskCompletionSource<bool>();
        EventHandler<CoreWebView2NavigationCompletedEventArgs> handler=(s,e)=>done.TrySetResult(e.IsSuccess);
        core.NavigationCompleted+=handler;
        try{
            core.Navigate(new Uri(path).AbsoluteUri);
            if(await Task.WhenAny(done.Task,Task.Delay(8000))!=done.Task||!done.Task.Result)
                throw new Exception("Test page load failed");
        }finally{core.NavigationCompleted-=handler;}
    }
    async Task CheckStorage(CoreWebView2 core) {
        // Never open the personal profile. Exercise two different file URLs with a synthetic draft.
        string project=Path.GetFullPath(Path.Combine(root,@"..\..\.."));
        string old=Path.Combine(project,@"Tingye\studio.html");
        if(!File.Exists(old))old=Path.Combine(root,"studio.html");
        string release=Path.Combine(project,@"dist\Linea\studio.html");
        if(!File.Exists(release)){
            release=Path.Combine(root,@"relocated\studio.html");
            Directory.CreateDirectory(Path.GetDirectoryName(release));
            File.Copy(Path.Combine(root,"studio.html"),release,true);
        }
        await OpenTestPage(core,old);
        await Task.Delay(400);
        await core.ExecuteScriptAsync("jump(0);$('en').value='profile test';$('zh').value='练习';edit();snap();");
        await OpenTestPage(core,release);
        await Task.Delay(500);
        string ok=await core.ExecuteScriptAsync("ready&&row().en==='profile test'&&row().zh==='练习'&&!$('en').value&&!$('zh').value&&$('historyList').hidden");
        File.WriteAllText(Path.Combine(root,"storage-result.txt"),ok=="true"?"PASS":"Storage not shared across paths");
    }
}
#endif
