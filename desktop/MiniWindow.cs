using System;
using System.Drawing;
using System.Drawing.Drawing2D;
using System.IO;
using System.Runtime.InteropServices;
using System.Windows.Forms;
using Microsoft.Web.WebView2.WinForms;

sealed partial class Workspace {
    MiniWindow miniWindow;
    string miniSnapshot;
    FormWindowState beforeMinimize = FormWindowState.Normal;

    void HideMini(){
        var f = miniWindow;
        miniWindow = null;
        UpdatePin();
        if(f != null) f.Close();
    }

    void MiniMessage(string action){
        if(!exiting && main.CoreWebView2 != null)
            main.CoreWebView2.PostWebMessageAsString("mini:" + action);
    }

    // No owner: Windows hides owned forms when the owner is minimized.
    async void ShowMini(string state){
        if(exiting) return;
        miniSnapshot = "state " + state;
        if(miniWindow != null){
            miniWindow.Post(miniSnapshot);
            return;
        }
        var f = new MiniWindow(Screen.FromControl(this).WorkingArea, ScaleFactor());
        miniWindow = f;
        UpdatePin();
        f.FormClosed += (s,e) => {
            if(miniWindow != f) return;
            miniWindow = null;
            UpdatePin();
            MiniMessage("closed");
        };
        try {
            var handle = f.Handle;
            var view = f.View;
            await Init(view);
            if(miniWindow != f) return;
            var core = view.CoreWebView2;
            core.Settings.AreDefaultContextMenusEnabled = false;
            core.Settings.AreBrowserAcceleratorKeysEnabled = false;
            core.Settings.IsStatusBarEnabled = false;
            const string url = Origin + "mini.html";
            core.NavigationStarting += (s,e) => { if(e.Uri != url) e.Cancel = true; };
            core.WebMessageReceived += (s,e) => {
                if(miniWindow != f || e.Source != url) return;
                var command = e.TryGetWebMessageAsString();
                if(command == "ready"){
                    f.Ready = true;
                    if(!f.Visible) f.Show();
                    if(away) RaisePinned(f);
                } else if(command == "restore"){
                    delay.Stop();
                    away = false;
                    MiniMessage("restore");
                    HideMini();
                    if(WindowState == FormWindowState.Minimized) WindowState = beforeMinimize;
                    Activate();
                    main.Focus();
                } else if(command == "close") f.Close();
                else if(command == "wake" || command.StartsWith("audio ")) MiniMessage(command);
                else if(command=="minimize") f.MinimizeWidget();
                else if(command.StartsWith("toggle ") || command.StartsWith("reset ") || command.StartsWith("stop ")){
                    MiniMessage(command);
                    f.ReturnFocus();
                } else if(command == "move" || command == "size"){
                    BeginInvoke(new Action(() => {
                        if(miniWindow != f) return;
                        var p = Cursor.Position;
                        ReleaseCapture();
                        // WM_NCLBUTTONDOWN with HTCAPTION or HTRIGHT.
                        SendMessage(f.Handle,0xA1,(IntPtr)(command == "move" ? 2 : 11),
                            (IntPtr)((p.Y << 16) | (p.X & 65535)));
                    }));
                } else f.Configure(command);
            };
            core.NavigationCompleted += (s,e) => {
                if(miniWindow != f) return;
                if(!e.IsSuccess){ HideMini(); MiniMessage("failed"); return; }
                f.Loaded = true;
                f.SendPreferences();
                f.Post(miniSnapshot);
            };
            core.Navigate(url);
        } catch(Exception ex) {
            System.Diagnostics.Debug.WriteLine(ex);
            if(miniWindow == f){ HideMini(); MiniMessage("failed"); }
        }
    }

    protected override void OnResize(EventArgs e){
        base.OnResize(e);
        if(WindowState != FormWindowState.Minimized) beforeMinimize = WindowState;
    }

    protected override void WndProc(ref Message m){
        base.WndProc(ref m);
        // WM_POWERBROADCAST: resume automatic / suspend. Run the engine's
        // normal clock reconciliation even when its document is hidden.
        if(m.Msg == 0x218 && (m.WParam.ToInt32() == 18 || m.WParam.ToInt32() == 7)){
            MiniMessage("wake");
            RequestAgenda();
            if(miniWindow != null) miniWindow.Post("wake");
        }
    }
}

sealed class MiniWindow : Form {
    internal readonly WebView2 View = Workspace.View();
    internal bool Ready, Loaded;
    [DllImport("dwmapi.dll")] static extern int DwmSetWindowAttribute(IntPtr hwnd,int attribute,ref int value,int size);
    [DllImport("user32.dll")] static extern IntPtr GetForegroundWindow();
    [DllImport("user32.dll")] static extern bool SetForegroundWindow(IntPtr window);
    IntPtr previous;
    bool nativeCorners;

    internal void ReturnFocus(){
        if(!expanded && previous != IntPtr.Zero && GetForegroundWindow()==Handle)
            SetForegroundWindow(previous);
        previous = IntPtr.Zero;
    }
    double scale;
    bool sizing;
    const int DefaultWidth=404, MinWidth=328, MaxWidth=512, FaceHeight=108, DrawerHeight=140;
    bool onTaskbar;
    readonly string file = Path.Combine(Launcher.Root, "mini-window.txt");
    bool autoHide = true, expanded;
    int alpha = 100;
    Rectangle restingBounds;

    internal MiniWindow(Rectangle home, double dpi){
        scale = dpi;
        Text = "The Stoic · Mini timer";
        Icon = Icon.ExtractAssociatedIcon(Application.ExecutablePath);
        FormBorderStyle = FormBorderStyle.None;
        ShowInTaskbar = false;
        StartPosition = FormStartPosition.Manual;
        AutoScaleMode = AutoScaleMode.None;
        BackColor = View.DefaultBackgroundColor;
        TopMost = true;
        Controls.Add(View);
        restingBounds = new Rectangle(home.Right-Px(DefaultWidth+24),home.Bottom-Px(FaceHeight+24),Px(DefaultWidth),Px(FaceHeight));
        try {
            if(File.Exists(file)){
                var values = Array.ConvertAll(File.ReadAllText(file).Split(' '), Int32.Parse);
                if(values.Length == 6 || values.Length == 7 || values.Length == 9){
                    restingBounds.X = Clamp(values[0],-1000000,1000000);
                    restingBounds.Y = Clamp(values[1],-1000000,1000000);
                    // Older files store physical pixels or two logical widths.
                    int width=values.Length==7 ? values[6] : values.Length==9 ?
                        values[values[6]==1 ? 7 : 8] : (int)Math.Round(values[2]/scale);
                    if(values.Length!=7 && (width==264 || width==700)) width=DefaultWidth;
                    restingBounds.Width=Px(Clamp(width,MinWidth,MaxWidth));
                    TopMost = values[3] == 1;
                    alpha = Clamp(values[4],40,100);
                    autoHide = values[5] == 1;
                }
            }
        } catch(Exception ex){ System.Diagnostics.Debug.WriteLine(ex); }
        Opacity = alpha/100.0;
        ResizePanel(false);
        HandleCreated += (s,e) => ApplyCorners();
        Resize += (s,e) => { if(IsHandleCreated && !nativeCorners) RoundCorners(); };
        if(IsHandleCreated) ApplyCorners();
        ResizeEnd += (s,e) => Settle(true);
        FormClosing += (s,e) => Save();
    }

    protected override bool ShowWithoutActivation { get { return true; } }
    protected override CreateParams CreateParams {
        get { var p = base.CreateParams; p.ClassStyle |= 0x20000; return p; } // CS_DROPSHADOW
    }

    int Px(int n){ return (int)Math.Round(n * scale); }
    static int Clamp(int n,int min,int max){ return Math.Max(min,Math.Min(n,max)); }

    void ApplyCorners(){
        int preference = 2, border = ColorTranslator.ToWin32(SystemColors.WindowFrame);
        nativeCorners = DwmSetWindowAttribute(Handle,33,ref preference,4)==0 &&
            DwmSetWindowAttribute(Handle,34,ref border,4)==0;
        if(nativeCorners) Region = null;
        else {
            preference = 1;
            DwmSetWindowAttribute(Handle,33,ref preference,4);
            RoundCorners();
        }
    }

    void RoundCorners(){
        int d = Px(24);
        using(var path = new GraphicsPath()){
            path.AddArc(0,0,d,d,180,90);
            path.AddArc(Width-d,0,d,d,270,90);
            path.AddArc(Width-d,Height-d,d,d,0,90);
            path.AddArc(0,Height-d,d,d,90,90);
            path.CloseFigure();
            Region = new Region(path);
        }
    }

    internal static Rectangle Fit(Rectangle r, Rectangle area, int threshold){
        int maxX = area.Right-r.Width, maxY = area.Bottom-r.Height;
        r.X = Clamp(r.X,area.Left,maxX);
        r.Y = Clamp(r.Y,area.Top,maxY);
        if(r.X-area.Left <= threshold) r.X = area.Left;
        else if(maxX-r.X <= threshold) r.X = maxX;
        if(r.Y-area.Top <= threshold) r.Y = area.Top;
        else if(maxY-r.Y <= threshold) r.Y = maxY;
        return r;
    }

    static Rectangle WorkingArea(Rectangle bounds){
        var display = Screen.FromRectangle(bounds);
        return (display.Bounds.IntersectsWith(bounds) ? display : Screen.PrimaryScreen).WorkingArea;
    }

    internal void MinimizeWidget(){
        if(WindowState!=FormWindowState.Normal)return;
        Settle(false);
        onTaskbar=true;
        ShowInTaskbar=true;
        WindowState=FormWindowState.Minimized;
    }

    void ResizePanel(bool show){
        if(sizing)return;
        sizing=true;
        try {
            expanded=show;
            previous=IntPtr.Zero;
            int h=Px(FaceHeight+(show ? DrawerHeight : 0));
            var r=restingBounds;
            var area=WorkingArea(r);
            int max=Math.Min(area.Width,Px(MaxWidth));
            int min=Math.Min(max,Px(MinWidth));
            r.Width=Clamp(restingBounds.Width,min,max);
            r.Height=h;
            MinimumSize=Size.Empty;
            MaximumSize=new Size(max,h);
            MinimumSize=new Size(min,h);
            Bounds=Fit(r,area,0);
            if(!show)Remember();
        } finally {sizing=false;}
    }
    void Remember(){
        restingBounds.X=Left;
        restingBounds.Y=Top;
        restingBounds.Width=Width;
        restingBounds.Height=Px(FaceHeight);
    }
    internal void Settle(bool snap){
        if(sizing || WindowState!=FormWindowState.Normal)return;
        Bounds=Fit(Bounds,WorkingArea(Bounds),snap ? Px(16) : 0);
        Remember();
        Save();
    }

    protected override void WndProc(ref Message m){
        // WM_MOUSEACTIVATE precedes activation of the WebView child.
        if(m.Msg == 0x21 && !expanded) previous = GetForegroundWindow();
        if(m.Msg == 6 && (m.WParam.ToInt32() & 65535)!=0 && !expanded && m.LParam!=IntPtr.Zero)
            previous = m.LParam;
        base.WndProc(ref m);
        if(m.Msg==5 && onTaskbar && m.WParam.ToInt32()==0 && WindowState==FormWindowState.Normal){
            onTaskbar=false;
            BeginInvoke(new Action(()=>{if(!IsDisposed){ShowInTaskbar=false; ResizePanel(expanded);}}));
        }
        if(m.Msg==0x2E0 && scale>0 && !sizing){
            int logical=(int)Math.Round(restingBounds.Width/scale);
            double next=(m.WParam.ToInt32()&65535)/96.0;
            if(next>=.75 && next<=6){
                scale=next;
                restingBounds=new Rectangle(Left,Top,Px(logical),Px(FaceHeight));
                ResizePanel(expanded);
                Save();
            }
        }
        // Re-evaluate the working area after display or taskbar changes.
        if((m.Msg == 0x7E || m.Msg == 0x1A) && IsHandleCreated && !IsDisposed)
            BeginInvoke(new Action(() => { if(!IsDisposed) Settle(false); }));
    }

    void Save(){
        try {
            File.WriteAllText(file,String.Join(" ",restingBounds.X,restingBounds.Y,restingBounds.Width,
                TopMost ? 1 : 0,alpha,autoHide ? 1 : 0,(int)Math.Round(restingBounds.Width/scale)));
        } catch(IOException){} catch(UnauthorizedAccessException){}
    }

    internal void Post(string message){
        if(Loaded && View.CoreWebView2 != null) View.CoreWebView2.PostWebMessageAsString(message);
    }

    internal void SendPreferences(){
        Post("prefs " + (TopMost ? "1" : "0") + " " + alpha + " " + (autoHide ? "1" : "0"));
    }

    internal void Configure(string command){
        int value;
        if(command == "expand" || command == "collapse"){
            ResizePanel(command == "expand");
            return;
        }
        if(command == "pin" || command == "unpin") TopMost = command == "pin";
        else if(command == "auto" || command == "always") autoHide = command == "auto";
        else if(command.StartsWith("opacity ") && int.TryParse(command.Substring(8),out value)){
            alpha = Clamp(value,40,100);
            Opacity = alpha/100.0;
        } else return;
        Save();
    }
}
