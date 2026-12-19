using System;
using System.Drawing;
using System.IO;
using System.Linq;
using System.Windows.Forms;
using System.Runtime.InteropServices;
using System.Threading.Tasks;
using Microsoft.Web.WebView2.Core;
using Microsoft.Web.WebView2.WinForms;

[assembly: System.Reflection.AssemblyTitle("Linea")]
[assembly: System.Reflection.AssemblyProduct("Linea")]
[assembly: System.Reflection.AssemblyDescription("Linea · 双语电影字幕")]

sealed partial class Studio : Form
{
    [DllImport("user32.dll")]
    static extern bool SetProcessDpiAwarenessContext(IntPtr context);
    readonly WebView2 player = new WebView2();
    readonly string root = AppDomain.CurrentDomain.BaseDirectory;
    // The shell manages the taskbar while our window is active. Never hide
    // Explorer globally or leave the player above other apps on Alt+Tab.
    [ComImport, Guid("602D4995-B13A-429B-A66E-1935E44F4317"),
     InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
    interface ITaskbarList2 {
        void HrInit();
        void AddTab(IntPtr hwnd);
        void DeleteTab(IntPtr hwnd);
        void ActivateTab(IntPtr hwnd);
        void SetActiveAlt(IntPtr hwnd);
        void MarkFullscreenWindow(IntPtr hwnd,[MarshalAs(UnmanagedType.Bool)]bool fullscreen);
    }
    [ComImport, Guid("56FDF344-FD6D-11D0-958A-006097C9A090")]
    class ShellTaskbar {}
    ITaskbarList2 taskbar;
    bool immersive;
    FormWindowState original;
    Rectangle savedBounds;
    FormBorderStyle savedBorder;
    bool MarkFullscreen(bool active)
    {
        if(!IsHandleCreated || IsDisposed)return false;
        try{
            if(taskbar==null){
                var list=(ITaskbarList2)new ShellTaskbar();
                list.HrInit();
                taskbar=list;
            }
            taskbar.MarkFullscreenWindow(Handle,active);
            return true;
        }catch(COMException){taskbar=null;return false;}
         catch(InvalidCastException){taskbar=null;return false;}
    }
    void SetFullscreen(bool active)
    {
        if(immersive==active||IsDisposed||Disposing)return;
        var monitor=Screen.FromHandle(Handle);
        immersive=active;
        SuspendLayout();
        try{
            if(active){
                original=WindowState;
                savedBorder=FormBorderStyle;
                savedBounds=original==FormWindowState.Normal ? Bounds : RestoreBounds;
                WindowState=FormWindowState.Normal;
                FormBorderStyle=FormBorderStyle.None;
                Bounds=monitor.Bounds;
            }else{
                WindowState=FormWindowState.Normal;
                FormBorderStyle=savedBorder;
                if(!savedBounds.IsEmpty){
                    if(!Screen.AllScreens.Any(s=>s.WorkingArea.IntersectsWith(savedBounds)))
                        savedBounds.Location=monitor.WorkingArea.Location;
                    Bounds=savedBounds;
                }
                WindowState=original;
            }
        }finally{UpdateWindowFrame();ResumeLayout(true);}
        MarkFullscreen(active);
    }
    protected override void OnActivated(EventArgs e){
        base.OnActivated(e);
        if(immersive)MarkFullscreen(true);
    }
    protected override void WndProc(ref Message m){
        if(HandleFrameMessage(ref m))return;
        base.WndProc(ref m);
        if(immersive && (m.Msg==0x007E || m.Msg==0x02E0) && IsHandleCreated){
            // After WM_DISPLAYCHANGE or WM_DPICHANGED, fill the new screen.
            BeginInvoke((Action)(()=>{
                if(immersive && !IsDisposed && WindowState==FormWindowState.Normal){
                    Bounds=Screen.FromHandle(Handle).Bounds;
                    MarkFullscreen(true);
                }
            }));
        }
    }
    protected override void OnFormClosed(FormClosedEventArgs e){
        if(immersive)MarkFullscreen(false);
        if(taskbar!=null){Marshal.ReleaseComObject(taskbar);taskbar=null;}
        base.OnFormClosed(e);
    }
    public Studio()
    {
        Text = "Linea";
        Icon = Icon.ExtractAssociatedIcon(Application.ExecutablePath);
        StartPosition = FormStartPosition.CenterScreen;
        BackColor = Color.FromArgb(247,245,239);
        var workspace = Screen.PrimaryScreen.WorkingArea.Size;
        ClientSize = new Size(Math.Min(1380, (int)(workspace.Width * .92)), Math.Min(870, (int)(workspace.Height * .89)));
        MinimumSize = new Size(670,530);
        if (workspace.Height < 810 || workspace.Width < 1230) WindowState = FormWindowState.Maximized;
        player.Dock = DockStyle.Fill;
        player.DefaultBackgroundColor = BackColor;
        Controls.Add(player);
        Shown += async (sender,args) => await Initialize();
#if CHECK
        ShowInTaskbar=false;Opacity=0;
#endif
    }
    async Task Initialize()
    {
        try
        {
            var data = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), "Tingye","WebView");
#if CHECK
            data = Path.Combine(root,"check-profile");
#endif
            var env = await CoreWebView2Environment.CreateAsync(null,data);
            await player.EnsureCoreWebView2Async(env);
            var core = player.CoreWebView2;
            core.Settings.AreBrowserAcceleratorKeysEnabled=false;
            core.Settings.AreDefaultContextMenusEnabled=false;
            core.Settings.IsStatusBarEnabled=false;
            core.Settings.IsZoomControlEnabled=true;
            core.Settings.IsPasswordAutosaveEnabled=false;
            core.Settings.IsGeneralAutofillEnabled=false;
            var page = new Uri(Path.Combine(root,"studio.html"));
#if STORAGECHECK
            await CheckStorage(core);
            Close();
            return;
#else
            SetupAI(core,page);
            SetupWindowFrame(core,page);
            core.NavigationStarting += (sender,e) => { if(!page.Equals(new Uri(e.Uri)))e.Cancel=true; };
            core.NewWindowRequested += (sender,e) => e.Handled=true;
            core.ContainsFullScreenElementChanged += (sender,e) => SetFullscreen(core.ContainsFullScreenElement);
            core.DownloadStarting += (sender,e) => {
                using (var save = new SaveFileDialog()) {
                    save.FileName = Path.GetFileName(e.ResultFilePath);
                    save.Filter = "SRT 字幕|*.srt";
                    save.OverwritePrompt = true;
                    if(save.ShowDialog(this)==DialogResult.OK) e.ResultFilePath=save.FileName;
                    else e.Cancel=true;
                    e.Handled=true;
                }
            };
#if CHECK
            core.NavigationCompleted += async (sender,e) => {
                await Task.Delay(800);
#if AICHECK
                await CheckAI(core);
#endif
#if FULLCHECK
                await CheckFullscreen(core);
#endif
                string result=await core.ExecuteScriptAsync("[document.title,ready,player.duration,document.getElementById('segment').innerText,document.getElementById('sample').error===null]");
                File.WriteAllText(Path.Combine(root,"check.txt"),result);
                Close();
            };
#endif
            player.Source=page;
#endif
        }
        catch(Exception ex)
        {
#if CHECK
            File.WriteAllText(Path.Combine(root,"check.txt"), ex.ToString());
#else
            MessageBox.Show("无法启动桌面窗口，请尝试用 Edge 打开 studio.html。\n"+ex.Message, "Linea");
#endif
            Close();
        }
    }
    [STAThread]
    static void Main()
    {
        try {SetProcessDpiAwarenessContext(new IntPtr(-4));}catch(EntryPointNotFoundException){}
        Application.EnableVisualStyles();
        Application.SetCompatibleTextRenderingDefault(false);
        Application.Run(new Studio());
    }
}
