using System;
using System.Drawing;
using System.IO;
using System.Windows.Forms;
using System.Diagnostics;
using System.Threading.Tasks;
using System.Runtime.InteropServices;
using Microsoft.Web.WebView2.Core;
using Microsoft.Web.WebView2.WinForms;

sealed partial class Workspace : Form {
    const string Host="app.thestoic.local";
    const string Origin="https://"+Host+"/";
    readonly WebView2 main=View();
    CoreWebView2Environment env;
    WebView2 radio;
    Form player;
    bool pinned;
    Rectangle slot;
    Rectangle floating;
    bool exiting;
    bool fullscreen;
    Rectangle savedBounds;
    FormWindowState savedState;
    FormBorderStyle savedBorder;

    delegate void ForegroundCallback(IntPtr hook,uint evt,IntPtr window,int obj,int child,uint thread,uint time);
    [DllImport("user32.dll")] static extern IntPtr SetWinEventHook(uint first,uint last,IntPtr module,ForegroundCallback callback,uint process,uint thread,uint flags);
    [DllImport("user32.dll")] static extern bool UnhookWinEvent(IntPtr hook);
    [DllImport("user32.dll")] static extern IntPtr GetForegroundWindow();
    [DllImport("user32.dll")] static extern uint GetWindowThreadProcessId(IntPtr window,out uint process);
    [DllImport("user32.dll")] static extern bool SetWindowPos(IntPtr window,IntPtr after,int x,int y,int width,int height,uint flags);
    readonly Timer delay = new Timer { Interval = 250 };
    readonly uint processId = (uint)Process.GetCurrentProcess().Id;
    ForegroundCallback foregroundCallback;
    IntPtr foregroundHook;
    bool away;

    static void RaisePinned(Form window){
        if(window!=null && !window.IsDisposed && window.Visible && window.TopMost)
            SetWindowPos(window.Handle,new IntPtr(-1),0,0,0,0,0x13); // TOPMOST, NOSIZE | NOMOVE | NOACTIVATE
    }
    void CheckForeground(bool elapsed){
        if(exiting || foregroundHook==IntPtr.Zero)return;
        var front=GetForegroundWindow();
        uint process;
        bool minimized=WindowState==FormWindowState.Minimized;
        bool outside=minimized || (front!=IntPtr.Zero && GetWindowThreadProcessId(front,out process)!=0 && process!=processId);
        if(!outside || elapsed)delay.Stop();
        if(!minimized && front==Handle){
            if(away)main.CoreWebView2.PostWebMessageAsString("app:back");
            away=false;
            return;
        }
        if(!away && outside){
            if(!elapsed){delay.Start();return;}
            away=true;
            main.CoreWebView2.PostWebMessageAsString("app:away");
        }
        if(away){
            RaisePinned(miniWindow);
            if(pinned)RaisePinned(player);
        }
    }
    void WatchForeground(){
        if(foregroundHook==IntPtr.Zero){
            delay.Tick+=(s,e)=>CheckForeground(true);
            foregroundCallback=(hook,evt,window,obj,child,thread,time)=>CheckForeground(false);
            const uint EVENT_SYSTEM_FOREGROUND=3, WINEVENT_OUTOFCONTEXT=0;
            foregroundHook=SetWinEventHook(EVENT_SYSTEM_FOREGROUND,EVENT_SYSTEM_FOREGROUND,IntPtr.Zero,
                foregroundCallback,0,0,WINEVENT_OUTOFCONTEXT);
        }
        away=false;
        CheckForeground(false);
    }

    internal static WebView2 View(){
        return new WebView2{Dock=DockStyle.Fill,DefaultBackgroundColor=Color.Black};
    }
    public Workspace(){
        Text="The Stoic";
#if VERIFY
        if(Array.IndexOf(Environment.GetCommandLineArgs(),"--management")>=0){Opacity=0;ShowInTaskbar=false;}
#endif
        Icon=Icon.ExtractAssociatedIcon(Application.ExecutablePath);
        BackColor=Color.Black;
        StartPosition=FormStartPosition.CenterScreen;
        var screen=Screen.PrimaryScreen.WorkingArea;
        Size=new Size(Math.Min(1440,screen.Width),Math.Min(930,screen.Height));
        MinimumSize=new Size(560,430);
        Controls.Add(main);
        Move+=(s,e)=>AlignRadio();
        Resize+=(s,e)=>{AlignRadio();CheckForeground(false);};
        FormClosing+=(s,e)=>{exiting=true;delay.Dispose();if(foregroundHook!=IntPtr.Zero)UnhookWinEvent(foregroundHook);HideMini();if(player!=null)player.Close();};
    }
    protected override async void OnShown(EventArgs args){
        base.OnShown(args);
        try {
            CoreWebView2Environment.SetLoaderDllFolderPath(Launcher.Files);
            env=await CoreWebView2Environment.CreateAsync(null,Path.Combine(Launcher.Root,"Profile"));
            await Init(main);
            var core=main.CoreWebView2;
            core.ContainsFullScreenElementChanged+=(s,e)=>SetFullscreen(core.ContainsFullScreenElement);
            core.WebMessageReceived+=(s,e)=>{
                if(e.Source.StartsWith(Origin,StringComparison.Ordinal))Message(e.TryGetWebMessageAsString());
            };
            core.NavigationStarting+=(s,e)=>{
                if(e.Cancel)return;
                SetFullscreen(false);
                HideMini();
                if(player!=null)player.Close();
            };
            core.Navigate(Origin+"index.html");
#if VERIFY
            await Verify();
#endif
        }catch(Exception ex){Launcher.Error(ex);Close();}
    }
    // The page owns fullscreen entry and exit. Mirror it in the native
    // window without losing the user's restored position or maximized state.
    void SetFullscreen(bool enabled){
        if(exiting || enabled==fullscreen)return;
        fullscreen=enabled;
        SuspendLayout();
        try {
            if(enabled){
                var display=Screen.FromControl(this).Bounds;
                savedState=WindowState;
                savedBounds=WindowState==FormWindowState.Normal?Bounds:RestoreBounds;
                savedBorder=FormBorderStyle;
                WindowState=FormWindowState.Normal;
                FormBorderStyle=FormBorderStyle.None;
                Bounds=display;
            }else{
                WindowState=FormWindowState.Normal;
                FormBorderStyle=savedBorder;
                Bounds=savedBounds;
                WindowState=savedState;
            }
        }finally{
            ResumeLayout(true);
            AlignRadio();
        }
    }
    async Task Init(WebView2 view){
        await view.EnsureCoreWebView2Async(env);
        var core=view.CoreWebView2;
        core.SetVirtualHostNameToFolderMapping(Host,Path.Combine(Launcher.Files,"dist"),CoreWebView2HostResourceAccessKind.DenyCors);
        core.Settings.IsZoomControlEnabled=false;
#if !VERIFY
        core.Settings.AreDevToolsEnabled=false;
#endif
        core.NavigationStarting+=(s,e)=>{
            if(!e.Uri.StartsWith(Origin,StringComparison.Ordinal)&&e.Uri!="about:blank"){
                e.Cancel=true;
                if(e.IsUserInitiated)External(e.Uri);
            }
        };
        core.NewWindowRequested+=async(s,e)=>{
            e.Handled=true;
            if(view==main && e.Uri==Origin+"radio-window.html"){
                using(var deferral=e.GetDeferral()){
                    try{
                        if(player!=null)player.Close();
                        var f=new Form{Text="The Stoic · Radio",ShowInTaskbar=false,FormBorderStyle=FormBorderStyle.None,StartPosition=FormStartPosition.Manual,BackColor=BackColor,Size=new Size(480,348)};
                        player=f;
                        pinned=false;
                        var v=View();
                        radio=v;
                        f.Controls.Add(v);
                        f.FormClosed+=(a,b)=>{if(player==f){player=null;radio=null;}};
                        f.FormClosing+=(a,b)=>{
                            if(!exiting && b.CloseReason==CloseReason.UserClosing && v.CoreWebView2!=null)
                                v.CoreWebView2.ExecuteScriptAsync("window.dispatchEvent(new Event('pagehide'))");
                        };
                        // Create the child WebView in the same environment as its opener.
                        var handle=f.Handle;
                        await Init(v);
                        v.CoreWebView2.WindowCloseRequested+=(a,b)=>{if(!f.IsDisposed)f.Close();};
                        e.NewWindow=v.CoreWebView2;
                    }catch(Exception ex){Launcher.Error(ex);}
                }
            }else if(e.IsUserInitiated) External(e.Uri);
        };
    }
    static void External(string target){
        Uri u;
        if(Uri.TryCreate(target,UriKind.Absolute,out u)&&u.Scheme=="https")
            Process.Start(new ProcessStartInfo(u.AbsoluteUri){UseShellExecute=true});
    }
    [DllImport("user32.dll")] static extern bool ReleaseCapture();
    [DllImport("user32.dll")] static extern IntPtr SendMessage(IntPtr w,int msg,IntPtr a,IntPtr b);
    [ComImport, Guid("EA1AFB91-9E28-4B86-90E9-9E9F8A5EEFAF"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
    interface ITaskbarList3 {
        void HrInit();
        void AddTab(IntPtr window);
        void DeleteTab(IntPtr window);
        void ActivateTab(IntPtr window);
        void SetActiveAlt(IntPtr window);
        void MarkFullscreenWindow(IntPtr window, int fullscreen);
        void SetProgressValue(IntPtr window, ulong completed, ulong total);
        void SetProgressState(IntPtr window, uint state);
    }
    ITaskbarList3 taskbar;
    void Progress(string message){
        var fields=message.Split(' ');
        uint amount;
        if(fields.Length!=3 || !uint.TryParse(fields[2],out amount) || amount>10000)return;
        uint state;
        switch(fields[1]){
            case "clear": state=0; break;
            case "indeterminate": state=1; break;
            case "running": state=2; break;
            case "paused": state=8; break;
            default:return;
        }
        try{
            if(taskbar==null){
                taskbar=(ITaskbarList3)Activator.CreateInstance(Type.GetTypeFromCLSID(new Guid("56FDF344-FD6D-11D0-958A-006097C9A090")));
                taskbar.HrInit();
            }
            taskbar.SetProgressState(Handle,state);
            if(state==2 || state==8)taskbar.SetProgressValue(Handle,Math.Max(1u,amount),10000);
#if VERIFY
            if(verifiedTaskbarState!=state)Log("Taskbar "+fields[1]);
            verifiedTaskbarState=state;
#endif
        }catch{taskbar=null;}
    }
    void Message(string msg){
        if(msg.StartsWith("progress ",StringComparison.Ordinal)){Progress(msg);return;}
        if(msg=="app:ready"){WatchForeground();return;}
        if(msg.StartsWith("mini-show ",StringComparison.Ordinal)){ShowMini(msg.Substring(10));return;}
        if(msg=="mini-hide"){HideMini();return;}
        if(msg=="browser-backup"){BrowserBackup();return;}
        if(player==null || player.IsDisposed)return;
        string[] pieces=msg.Split(' ');
        if(pieces[0]=="dock" && pieces.Length==5){
            int x,y,w,h;
            if(!Int32.TryParse(pieces[1],out x)||!Int32.TryParse(pieces[2],out y)||!Int32.TryParse(pieces[3],out w)||!Int32.TryParse(pieces[4],out h))return;
            slot=new Rectangle(x,y,w,h);
            if(pinned){
                floating=player.Bounds;
                if(WindowState==FormWindowState.Minimized)WindowState=FormWindowState.Normal;
                player.TopMost=false;
                player.Owner=this;
                pinned=false;
                Activate();
            }
            AlignRadio();
            if(!player.Visible)player.Show(this);
        }else if(pieces[0]=="pin"){
            if(!pinned){
                var area=Screen.FromControl(this).WorkingArea;
                var scale=ScaleFactor();
                var w=(int)(480*scale);
                var h=(int)(348*scale);
                player.Owner=null;
                player.Bounds=floating.IsEmpty || !area.IntersectsWith(floating)?new Rectangle(area.Right-w-24,area.Bottom-h-24,w,h):floating;
                player.TopMost=true;
                player.MinimumSize=new Size((int)(280*scale),(int)Math.Ceiling(278*scale));
                pinned=true;
                player.Activate();
            }
        }else if(pinned && pieces.Length==3 && (pieces[0]=="move" || pieces[0]=="size")){
            int step=(int)Math.Round((pieces[2]=="48"?48:12)*ScaleFactor());
            int dx=pieces[1]=="ArrowLeft"?-step:pieces[1]=="ArrowRight"?step:0;
            int dy=pieces[1]=="ArrowUp"?-step:pieces[1]=="ArrowDown"?step:0;
            var area=Screen.FromControl(player).WorkingArea;
            var bounds=player.Bounds;
            if(pieces[0]=="move")bounds.Offset(dx,dy);
            else{
                bounds.Width=Math.Max(player.MinimumSize.Width,Math.Min(area.Width,bounds.Width+dx));
                bounds.Height=Math.Max(player.MinimumSize.Height,Math.Min(area.Height,bounds.Height+dy));
            }
            bounds.X=Math.Max(area.Left,Math.Min(bounds.X,area.Right-bounds.Width));
            bounds.Y=Math.Max(area.Top,Math.Min(bounds.Y,area.Bottom-bounds.Height));
            player.Bounds=bounds;
        }else if(pinned && (msg=="move" || msg=="size")){
            BeginInvoke(new Action(()=>{
                if(!pinned || player==null)return;
                var p=Cursor.Position;
                ReleaseCapture();
                SendMessage(player.Handle,0xA1,(IntPtr)(msg=="move"?2:17),(IntPtr)((p.Y<<16)|(p.X&65535)));
            }));
        }
    }
    double ScaleFactor(){using(var graphics=main.CreateGraphics())return graphics.DpiX/96.0;}
    void AlignRadio(){
        if(player==null||player.IsDisposed||pinned||slot.IsEmpty||WindowState==FormWindowState.Minimized)return;
        player.MinimumSize=Size.Empty;
        var rect=new Rectangle(main.PointToScreen(slot.Location),slot.Size);
        if(player.Bounds!=rect)player.Bounds=rect;
    }
}
