using System;
using System.IO;
using System.Text;
using System.Diagnostics;
using System.Runtime.InteropServices;
using System.Threading.Tasks;
using System.Collections.Generic;
using System.Web.Script.Serialization;
using System.Windows.Forms;
using Microsoft.Web.WebView2.Core;

sealed partial class Studio
{
    readonly JavaScriptSerializer codec=new JavaScriptSerializer {MaxJsonLength=32*1024*1024};
    readonly Dictionary<string,Process> tasks=new Dictionary<string,Process>();
    // The Python launcher and translation engine can each spawn a child process.
    [DllImport("kernel32.dll",CharSet=CharSet.Unicode)]
    static extern IntPtr CreateJobObject(IntPtr attributes,string name);
    [DllImport("kernel32.dll")]
    static extern bool AssignProcessToJobObject(IntPtr job,IntPtr process);
    [DllImport("kernel32.dll")]
    static extern bool TerminateJobObject(IntPtr job,uint code);
    [DllImport("kernel32.dll")]
    static extern bool CloseHandle(IntPtr handle);
    readonly Dictionary<string,IntPtr> groups=new Dictionary<string,IntPtr>();
    sealed class ClipTarget {
        public string temp,output;
        public bool replace;
    }
    readonly Dictionary<string,ClipTarget> clips=new Dictionary<string,ClipTarget>();
    string savedClip;
    string Stamp(double t){
        var n=TimeSpan.FromMilliseconds(Math.Round(t*1000));
        return ((int)n.TotalHours).ToString("00")+"-"+n.ToString(@"mm\-ss\.fff");
    }
    bool PrepareClip(string id,string media,Dictionary<string,object> input,Dictionary<string,object> job){
        if(clips.Count!=0)throw new InvalidOperationException();
        double a=Convert.ToDouble(input["start"]),b=Convert.ToDouble(input["end"]);
        if(!(0<=a && a<b && b<=Convert.ToDouble(job["duration"])+.001))throw new ArgumentException();
        bool audio=(bool)input["audio"];
        string ext=audio?".m4a":".mp4";
        string output;
#if CLIPCHECK
        output=Path.GetFullPath(Path.Combine(root,@"..\已截取-"+Stamp(a)+"_"+Stamp(b)+ext));
#else
        using(var dlg=new SaveFileDialog()){
            dlg.Title="导出片段";
            dlg.Filter=audio?"M4A 音频|*.m4a":"MP4 视频（含声音）|*.mp4";
            dlg.FileName="片段_"+Stamp(a)+"_"+Stamp(b)+ext;
            dlg.DefaultExt=ext.TrimStart('.');
            dlg.AddExtension=true;
            dlg.OverwritePrompt=true;
            dlg.RestoreDirectory=true;
            if(dlg.ShowDialog(this)!=DialogResult.OK){
                Reply(id,new {@event="cancelled"});return false;
            }
            output=Path.GetFullPath(dlg.FileName);
        }
#endif
        if(!String.Equals(ext,Path.GetExtension(output),StringComparison.OrdinalIgnoreCase)||
            String.Equals(output,Path.GetFullPath(media),StringComparison.OrdinalIgnoreCase)){
            Reply(id,new {@event="error",message="请另存为新的 "+ext+" 文件，保留原片。"});return false;
        }
        var t=new ClipTarget{output=output,replace=File.Exists(output),
            temp=Path.Combine(Path.GetDirectoryName(output),".tingye-"+Guid.NewGuid().ToString("N")+".partial")};
        clips[id]=t;
        job["temp"]=t.temp;job["start"]=a;job["end"]=b;job["audio"]=audio;job["sample"]=input["sample"];
        return true;
    }
    void DiscardClip(string id){
        ClipTarget t;
        if(!clips.TryGetValue(id,out t))return;
        clips.Remove(id);
        Task.Run(async ()=>{
            for(int i=0;i<8;i++){
                try{File.Delete(t.temp);return;}
                catch(IOException){}
                catch(UnauthorizedAccessException){return;}
                await Task.Delay(150);
            }
        });
    }
    // Prefer a runtime supplied with a release. The development runtime stays
    // outside dist so builds never copy a private cache or an absolute-path venv.
    string runtimeRoot {
        get {
            var bundled=Path.Combine(root,"local-ai");
            if(Directory.Exists(bundled))return bundled;
#if CHECK
            return Path.GetFullPath(Path.Combine(root,@"..\..\..\local-ai"));
#else
            var project=Path.GetFullPath(Path.Combine(root,@"..\.."));
            if(String.Equals(Path.Combine(project,@"dist\Linea"),root.TrimEnd(Path.DirectorySeparatorChar),StringComparison.OrdinalIgnoreCase)
               && File.Exists(Path.Combine(project,@"scripts\build.ps1")))
                return Path.Combine(project,"local-ai");
            return bundled;
#endif
        }
    }
    void Reply(string id, object detail){
        if(!IsDisposed && player.CoreWebView2!=null)
            player.CoreWebView2.PostWebMessageAsJson(codec.Serialize(new {id=id,data=detail}));
    }
    void ReceiveLine(string id, string line){
        if(!tasks.ContainsKey(id))return;
        try{
            var data=codec.Deserialize<Dictionary<string,object>>(line);
            if((string)data["event"]=="clip"){
                ClipTarget target=clips[id];
                try{
                    if(target.replace&&File.Exists(target.output))File.Replace(target.temp,target.output,null);
                    else File.Move(target.temp,target.output);
                    clips.Remove(id);
                    savedClip=target.output;
                    data["name"]=Path.GetFileName(savedClip);
                }catch(Exception){
                    FinishTask(id);
                    Reply(id,new {@event="error",message="无法保存片段，请换一个文件名或保存位置。"});return;
                }
            }
            if((string)data["event"]!="progress")FinishTask(id);
            Reply(id,data);
        }catch(Exception){FinishTask(id);Reply(id,new { @event="error",message="本地结果格式异常，请重试。" });}
    }
    void FinishTask(string id){
        DiscardClip(id);
        Process p;
        if(!tasks.TryGetValue(id,out p))return;
        tasks.Remove(id);
        IntPtr group;
        if(groups.TryGetValue(id,out group)){groups.Remove(id);CloseHandle(group);}
        p.Dispose();
    }
    void CancelTask(string id){
        Process p;
        if(!tasks.TryGetValue(id,out p)){DiscardClip(id);return;}
        IntPtr group;
        try{
            if(!(groups.TryGetValue(id,out group)&&TerminateJobObject(group,1))&&!p.HasExited)p.Kill();
        }catch(InvalidOperationException){}catch(System.ComponentModel.Win32Exception){}
        FinishTask(id);
    }
    void SetupAI(CoreWebView2 core,Uri page){
        var aiRoot=Path.Combine(root,"engine");
        var runtime=runtimeRoot;
        var py=Path.Combine(runtime,@"py\Scripts\python.exe");
        var worker=Path.Combine(aiRoot,"worker.py");
        core.Settings.IsWebMessageEnabled=true;
        bool exists=File.Exists(py)&&File.Exists(worker);
        core.NavigationCompleted+=(sender,e)=>{
            if(e.IsSuccess&&page.Equals(new Uri(core.Source)))Reply("ready",new {enabled=exists,clip=exists&&File.Exists(Path.Combine(aiRoot,"clip.py")),wave=exists&&File.Exists(Path.Combine(aiRoot,"waveform.py"))});
        };
        FormClosing+=(sender,e)=>{foreach(string id in new List<string>(tasks.Keys))CancelTask(id);};
        core.WebMessageReceived+=async (sender,e)=>{
            string id="";
            try{
                    if(!exists||!page.Equals(new Uri(e.Source))||e.WebMessageAsJson.Length>20000||
                       !e.WebMessageAsJson.StartsWith("{",StringComparison.Ordinal))return;
                var raw=codec.Deserialize<Dictionary<string,object>>(e.WebMessageAsJson);
                id=(string)raw["id"];
                if(String.IsNullOrEmpty(id)||id.Length>80)return;
                var op=(string)raw["op"];
                if(op=="locateClip"){
                    if(!String.IsNullOrEmpty(savedClip)&&File.Exists(savedClip))
                        Process.Start(new ProcessStartInfo("explorer.exe","/select,\""+savedClip+"\""){UseShellExecute=true});
                    else Reply(id,new {@event="error",message="未找到已保存的片段。"});
                    return;
                }
                if(op=="cancel"){CancelTask(id);return;}
                if(tasks.ContainsKey(id))return;
                if(tasks.Count>=3)throw new Exception();
                var job=new Dictionary<string,object>();
                job["op"]=op;
                if(op=="transcribe"||op=="probe"||op=="clip"||op=="wave"){
                    string media;
                    if((bool)raw["sample"])media=Path.Combine(aiRoot,"coast.wav");
                    else{
                        if(e.AdditionalObjects==null||e.AdditionalObjects.Count!=1)throw new Exception();
                        var chosen=e.AdditionalObjects[0] as CoreWebView2File;
                        if(chosen==null)throw new Exception();
                        media=chosen.Path;
                        string ext=Path.GetExtension(media).ToLowerInvariant();
                        if(!new HashSet<string>{".mp4",".webm",".mov",".m4v",".mkv",".avi",".mpeg",".mpg",".wav",".m4a",".mp3",".ogg",".ogv",".aac",".flac",".ts",".m2ts",".wmv"}.Contains(ext))throw new Exception();
                    }
                    if(!File.Exists(media))throw new Exception();
                    job["path"]=media;
                    job["duration"]=Convert.ToDouble(raw["duration"]);
                    job["force"]=raw.ContainsKey("force")&&(bool)raw["force"];
                    if(op=="wave"){
                        double a=Convert.ToDouble(raw["start"]),b=Convert.ToDouble(raw["end"]);
                        if(!(a>=0 && b>a && b-a<=60.001 && b<=Convert.ToDouble(job["duration"])+.001))throw new Exception();
                        job["start"]=a;job["end"]=b;
                    }
                    if(op=="clip"){
                        // Return from the WebView callback before opening the modal Windows picker.
                        await Task.Yield();
                        if(IsDisposed||Disposing||!PrepareClip(id,media,raw,job))return;
                    }
                } else if(op=="translate"){
                    foreach(var k in new []{"before","target","after"}) job[k]=(string)raw[k];
                } else return;
                var pi=new ProcessStartInfo(py,"-I -B -X utf8 "+(op=="clip"?"clip.py":op=="wave"?"waveform.py":"worker.py")){
                    WorkingDirectory=aiRoot,UseShellExecute=false,CreateNoWindow=true,
                    RedirectStandardInput=true,RedirectStandardOutput=true,RedirectStandardError=true,
                    StandardOutputEncoding=new UTF8Encoding(false),StandardErrorEncoding=new UTF8Encoding(false)
                };
                pi.EnvironmentVariables["LINEA_RUNTIME"]=runtime;
#if CHECK
                pi.EnvironmentVariables["LINEA_CACHE"]=Path.Combine(root,"test-cache");
#else
                pi.EnvironmentVariables["LINEA_CACHE"]=runtime==Path.Combine(root,"local-ai")
                    ?Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),"Tingye","Cache")
                    :Path.Combine(runtime,"cache");
#endif
                var proc=new Process{StartInfo=pi};
                tasks[id]=proc;
                proc.OutputDataReceived+=(s,ev)=>{
                    try {
                        if(IsDisposed||!IsHandleCreated)return;
                        BeginInvoke((Action)(()=>{
                            if(!tasks.ContainsKey(id))return;
                            if(ev.Data==null){FinishTask(id);Reply(id,new {@event="error",message="本地引擎意外退出，请检查模型文件或可用显存。"});}
                            else ReceiveLine(id,ev.Data);
                        }));
                    }catch(InvalidOperationException){}
                };
                proc.ErrorDataReceived+=(s,ev)=>{};
                IntPtr group=CreateJobObject(IntPtr.Zero,null);
                if(group!=IntPtr.Zero)groups[id]=group;
                proc.Start();
                if(group!=IntPtr.Zero&&!AssignProcessToJobObject(group,proc.Handle)){
                    groups.Remove(id);CloseHandle(group);
                }
                proc.BeginErrorReadLine();proc.BeginOutputReadLine();
                var bytes=Encoding.UTF8.GetBytes(codec.Serialize(job)+"\n");
                proc.StandardInput.BaseStream.Write(bytes,0,bytes.Length);
                proc.StandardInput.Close();
            }catch(Exception){
                CancelTask(id);Reply(id,new {@event="error",message="无法打开本地模型或音轨，请重新选择影片后再试。"});
            }
        };
    }
}
