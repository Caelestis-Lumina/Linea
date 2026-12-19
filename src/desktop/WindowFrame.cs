using System;
using System.Drawing;
using System.Runtime.InteropServices;
using System.Windows.Forms;
using Microsoft.Web.WebView2.Core;

sealed partial class Studio
{
    const int WM_NCCALCSIZE=0x83, WM_NCHITTEST=0x84, WM_WINDOWPOSCHANGED=0x47;
    const int HTTOP=12, HTTOPLEFT=13, HTTOPRIGHT=14;
    const uint SWP_REFRESHFRAME=0x0020 | 0x0010 | 0x0004 | 0x0002 | 0x0001;
    [DllImport("user32.dll")] static extern bool SetWindowPos(IntPtr hwnd,IntPtr after,int x,int y,int w,int h,uint flags);
    [DllImport("user32.dll")] static extern bool IsZoomed(IntPtr hwnd);
    [DllImport("user32.dll")] static extern uint GetDpiForWindow(IntPtr hwnd);
    CoreWebView2 frameCore;
    bool? sentMaximized;
    bool updatingPosition;

    // Keep WS_THICKFRAME, WS_SYSMENU and native maximize/restore behavior.
    // Both forms of WM_NCCALCSIZE start with the same RECT in screen pixels.
    bool HandleFrameMessage(ref Message m)
    {
        if(frameCore==null||immersive||FormBorderStyle==FormBorderStyle.None)return false;
        if(m.Msg==WM_WINDOWPOSCHANGED&&!updatingPosition){
            updatingPosition=true;
            try{base.WndProc(ref m);}finally{updatingPosition=false;}
            return true;
        }
        if(m.Msg==WM_NCCALCSIZE && m.LParam!=IntPtr.Zero){
            int left=Marshal.ReadInt32(m.LParam,0),top=Marshal.ReadInt32(m.LParam,4);
            base.WndProc(ref m);
            // A maximized window extends beyond the work area by its resize border.
            int inset=IsZoomed(m.HWnd)?Math.Max(0,Marshal.ReadInt32(m.LParam,0)-left):0;
            Marshal.WriteInt32(m.LParam,4,top+inset);
            m.Result=IntPtr.Zero;
            return true;
        }
        if(m.Msg==WM_NCHITTEST && Padding.Top>0){
            long xy=m.LParam.ToInt64();
            Point p=PointToClient(new Point((short)xy,(short)(xy>>16)));
            if(p.Y<Padding.Top){
                int corner=Padding.Top*2;
                m.Result=(IntPtr)(p.X<corner?HTTOPLEFT:p.X>=ClientSize.Width-corner?HTTOPRIGHT:HTTOP);
                return true;
            }
        }
        return false;
    }

    protected override void SetBoundsCore(int x,int y,int width,int height,BoundsSpecified specified){
        // On restore .NET Framework converts the saved client size back to an
        // outer size using the *system* caption. The OS already restored our
        // original bounds, so suppress only this second caption-sized growth.
        if(updatingPosition&&WindowState==FormWindowState.Normal&&x==Left&&y==Top&&width==Width
            &&height>Height&&height==SizeFromClientSize(ClientSize).Height)height=Height;
        base.SetBoundsCore(x,y,width,height,specified);
    }

    protected override void OnResize(EventArgs e){
        base.OnResize(e);
        UpdateWindowFrame();
    }
    void UpdateWindowFrame(){
        if(frameCore==null||!IsHandleCreated||IsDisposed||Disposing||WindowState==FormWindowState.Minimized)return;
        bool maximized=IsZoomed(Handle);
        // Leave a narrow native hit target above the child WebView for top-edge resizing.
        int top=immersive||maximized?0:(int)Math.Ceiling(5*GetDpiForWindow(Handle)/96.0);
        if(Padding.Top!=top)Padding=new Padding(0,top,0,0);
        if(immersive||sentMaximized==maximized)return;
        frameCore.PostWebMessageAsString(maximized?"frame:maximized":"frame:normal");
        sentMaximized=maximized;
    }
    void SetupWindowFrame(CoreWebView2 core,Uri page)
    {
        // Older WebView2 versions retain the system caption and all native controls.
        try{core.Settings.IsNonClientRegionSupportEnabled=true;}
        catch(NotImplementedException){return;}
        catch(COMException){return;}
        core.WebMessageReceived+=(sender,e)=>{
            if(!page.Equals(new Uri(e.Source))||IsDisposed||Disposing)return;
            switch(e.WebMessageAsJson){
            case "\"frame:light\"":
            case "\"frame:dark\"":
                BackColor=e.WebMessageAsJson=="\"frame:dark\""?Color.FromArgb(23,22,22):Color.FromArgb(248,245,237);
                if(frameCore==null){
                    frameCore=core;
                    SetWindowPos(Handle,IntPtr.Zero,0,0,0,0,SWP_REFRESHFRAME);
                }
                sentMaximized=null;
                UpdateWindowFrame();
                return;
            case "\"frame:minimize\"":
                if(frameCore!=null&&!immersive)WindowState=FormWindowState.Minimized;
                return;
            case "\"frame:toggle\"":
                if(frameCore!=null&&!immersive)
                    WindowState=IsZoomed(Handle)?FormWindowState.Normal:FormWindowState.Maximized;
                return;
            case "\"frame:close\"":
                if(frameCore!=null&&!immersive)BeginInvoke((Action)Close);
                return;
            }
        };
    }
}
