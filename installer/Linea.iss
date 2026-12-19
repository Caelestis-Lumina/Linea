; Build via scripts/installer.ps1. The staged tree contains only allowlisted files.
[Setup]
AppId=Caelestis-Lumina.Linea
AppName=Linea
AppVersion={#Version}
AppPublisher=Caelestis-Lumina
AppPublisherURL=https://github.com/Caelestis-Lumina/IELTS_tool
DefaultDirName={localappdata}\Programs\Linea
DefaultGroupName=Linea
PrivilegesRequired=lowest
ArchitecturesAllowed=x64compatible
ArchitecturesInstallIn64BitMode=x64compatible
MinVersion=10.0.19041
DisableProgramGroupPage=yes
DisableDirPage=no
AllowNoIcons=yes
WizardStyle=modern
SetupIconFile=..\assets\brand\app.ico
UninstallDisplayIcon={app}\Linea.exe
Compression=lzma2/fast
SolidCompression=no
OutputDir={#Output}
OutputBaseFilename=Linea-{#Version}-Setup-x64
CloseApplications=yes
RestartApplications=no
; Python, temporary packages and both models need additional space on the temp volume.
ExtraDiskSpaceRequired=6700000000
#ifdef TestBuild
CreateUninstallRegKey=no
UsePreviousAppDir=no
UsePreviousTasks=no
#endif

[Languages]
Name: "zhcn"; MessagesFile: "{#Downloads}\ChineseSimplified.isl"

[Tasks]
Name: desktopicon; Description: "创建桌面快捷方式"; Flags: unchecked
Name: cuda; Description: "启用 NVIDIA CUDA 12 语音加速（额外约 630 MB，需兼容驱动）"; Flags: unchecked

[Files]
Source: "{#Stage}\bundle\*"; DestDir: "{tmp}\bundle"; Flags: dontcopy recursesubdirs
Source: "{#Stage}\manifest.json"; Flags: dontcopy
Source: "{#Downloads}\webview2setup.exe"; Flags: dontcopy
Source: "provision.py"; Flags: dontcopy
Source: "{tmp}\bundle\*"; DestDir: "{app}"; Flags: external recursesubdirs ignoreversion

[Icons]
Name: "{group}\Linea"; Filename: "{app}\Linea.exe"
Name: "{autodesktop}\Linea"; Filename: "{app}\Linea.exe"; Tasks: desktopicon

[Run]
Filename: "{app}\Linea.exe"; Description: "打开 Linea"; Flags: postinstall nowait skipifsilent

[Code]
var
  Page: TOutputProgressWizardPage;
  Failure, LastItem: String;

procedure InitializeWizard();
begin
  Page := CreateOutputProgressPage('正在准备 Linea', '配置独立运行环境，校验英文识别与翻译模型。');
end;

function UpdateReadyMemo(Space, NewLine, UserInfo, DirInfo, TypeInfo, ComponentsInfo,
  GroupInfo, TasksInfo: String): String;
begin
  Result := DirInfo + NewLine + NewLine +
    '包含 Linea、Python 和本地翻译引擎。首次安装需要约 5.6 GB 模型和媒体、识别组件。' + NewLine +
    '优先使用安装器旁的模型分卷和 offline 文件夹。缺少文件时将从 GitHub、Hugging Face、PyPI 或 Microsoft 下载。' + NewLine +
    '建议系统盘和安装盘各留 10 GB 空间，同一磁盘请留 18 GB。' + NewLine + NewLine +
    '如缺少 WebView2 或 Visual C++ 运行库，将启动微软安装程序。可能需要联网或授权。' +
    NewLine + NewLine + TasksInfo;
end;

procedure Report(const S: String; const Error, FirstLine: Boolean);
var k: Integer; t: String;
begin
  if Pos('LINEA ', S) = 1 then begin
    t := Copy(S, 7, Length(S));
    k := Pos(' ', t);
    LastItem := Copy(t, k+1, Length(t));
    Page.SetText('正在准备组件', LastItem);
    Page.SetProgress(StrToIntDef(Copy(t, 1, k-1), 0), 100);
  end else begin
    Log(S);
    if Pos('ERROR ', S) = 1 then Failure := Copy(S, 7, Length(S));
  end;
end;

function PrepareToInstall(var NeedsRestart: Boolean): String;
var
  Params, Tmp: String;
  Code: Integer;
begin
  Result := '';
  Failure := '';
  LastItem := 'Python';
  Tmp := ExpandConstant('{tmp}');
  Page.Show();
  try
    Page.SetText('正在解压运行环境', '');
    ExtractTemporaryFiles('{tmp}\bundle\*');
    ExtractTemporaryFile('manifest.json');
    ExtractTemporaryFile('webview2setup.exe');
    ExtractTemporaryFile('provision.py');
    Params := '-I -B -X utf8 "' + Tmp + '\provision.py" "' + ExpandConstant('{src}\.') +
              '" "' + ExpandConstant('{app}\.') + '"';
    if WizardIsTaskSelected('cuda') then Params := Params + ' --cuda';
    if not ExecAndLogOutput(Tmp + '\bundle\local-ai\py\Scripts\python.exe', Params,
         Tmp, SW_HIDE, ewWaitUntilTerminated, Code, @Report) or (Code <> 0) then
      Result := '组件准备失败。请检查网络、磁盘空间和同目录文件后重试。' + #13#10 +
                LastItem + ' (' + IntToStr(Code) + ')' + #13#10 + Failure;
  finally
    Page.Hide();
  end;
end;
