using System;
using System.Collections.Generic;
using System.IO;
using System.Threading.Tasks;
using System.Windows.Forms;
using Microsoft.Web.WebView2.Core;

sealed partial class Studio {
    string projectRoot {
        get {
            // A side-by-side build under dist\Linea-* shares the same local resources.
            var project=Path.GetFullPath(Path.Combine(root,@"..\.."));
            var output=Path.Combine(project,@"dist\Linea");
            string current=root.TrimEnd(Path.DirectorySeparatorChar);
            if((String.Equals(output,current,StringComparison.OrdinalIgnoreCase)
                ||current.StartsWith(output+"-",StringComparison.OrdinalIgnoreCase))
                &&File.Exists(Path.Combine(project,@"scripts\build.ps1")))return project;
            return root;
        }
    }
    string folderConfig {
        get {
#if CHECK
            return Path.Combine(root,"test-media-folder.txt");
#else
            return Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),"Tingye","MediaFolder.txt");
#endif
        }
    }
    string mediaFolder {
        get {
            try{
                if(File.Exists(folderConfig)){
                    string saved=File.ReadAllText(folderConfig);
                    if(Path.IsPathRooted(saved))return saved;
                }
            }catch(IOException){}catch(UnauthorizedAccessException){}
#if CHECK
            return Path.GetFullPath(Path.Combine(root,@"..\Media"));
#else
            return Path.Combine(projectRoot,"Media");
#endif
        }
    }
    sealed class Catalog {
        static readonly HashSet<string> types=new HashSet<string>(StringComparer.OrdinalIgnoreCase){
            ".mp4",".mkv",".webm",".m4v",".mov",".srt",".vtt",".ass",".ssa",
            ".jpg",".jpeg",".png",".webp"
        };
        public readonly Dictionary<string,string> files=new Dictionary<string,string>();
        public readonly List<object> groups=new List<object>();
        public int skipped;
        void Add(DirectoryInfo dir,string label){
            var items=new List<object>();
            foreach(var file in dir.EnumerateFiles()){
                if(!types.Contains(file.Extension)||(file.Attributes&FileAttributes.ReparsePoint)!=0)continue;
                string token=Guid.NewGuid().ToString("N");
                files.Add(token,file.FullName);
                items.Add(new {token,name=file.Name,size=file.Length,
                    modified=new DateTimeOffset(file.LastWriteTimeUtc).ToUnixTimeMilliseconds()});
            }
            if(items.Count>0)groups.Add(new {label,items});
        }
        public Catalog(string path){
            var dir=new DirectoryInfo(path);
            Add(dir,"");
            foreach(var child in dir.EnumerateDirectories()){
                try{
                    if((child.Attributes&FileAttributes.ReparsePoint)==0)Add(child,child.Name);
                }catch(UnauthorizedAccessException){skipped++;}catch(IOException){skipped++;}
            }
        }
    }
    Catalog catalog;
    int scanVersion;
    string playingToken,playingPath;
    string LibraryFile(string token,bool playback){
        // A refresh must not invalidate the current film's next seek or export.
        string path=token==playingToken?playingPath:catalog.files[token];
        if((File.GetAttributes(path)&FileAttributes.ReparsePoint)!=0||
           (File.GetAttributes(Path.GetDirectoryName(path))&FileAttributes.ReparsePoint)!=0)throw new IOException();
        if(playback){playingToken=token;playingPath=path;}
        return path;
    }
    async Task MediaRequest(CoreWebView2 core,string id,string op,Dictionary<string,object> input){
        try{
            if(op=="libraryFolder"){
                await Task.Yield();
                using(var dlg=new FolderBrowserDialog()){
                    dlg.Description="选择影片资源目录（扫描本层和一级子目录）";
                    dlg.SelectedPath=mediaFolder;
                    if(dlg.ShowDialog(this)!=DialogResult.OK){Reply(id,new {@event="cancelled"});return;}
                    Directory.CreateDirectory(Path.GetDirectoryName(folderConfig));
                    File.WriteAllText(folderConfig,dlg.SelectedPath);
                    scanVersion++;catalog=null;
                    Reply(id,new {@event="folder",path=dlg.SelectedPath});
                }
            }else if(op=="libraryScan"){
                int version=++scanVersion;
                string path=mediaFolder;
                var result=await Task.Run(()=>new Catalog(path));
                if(version!=scanVersion){Reply(id,new {@event="cancelled"});return;}
                catalog=result;
                Reply(id,new {@event="catalog",path,groups=result.groups,skipped=result.skipped});
            }else if(op=="libraryFiles"){
                // Only expose read-only files from this scan. No renderer-provided paths.
                var handles=new List<object>();
                foreach(string token in (System.Collections.IEnumerable)input["tokens"]){
                    var path=LibraryFile(token,false);
                    handles.Add(core.Environment.CreateWebFileSystemFileHandle(path,CoreWebView2FileSystemHandlePermission.ReadOnly));
                }
                core.PostWebMessageAsJson(codec.Serialize(new {id,data=new {@event="files"}}),handles);
            }
        }catch(Exception){
            Reply(id,new {@event="error",message=op=="libraryFiles"?"无法读取文件，请刷新影片库后重试。":"无法访问资源目录，请重新选择。"});
        }
    }
}
