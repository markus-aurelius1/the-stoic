using System;
using System.Drawing;
using System.IO;
using System.Windows.Forms;
using Microsoft.Web.WebView2.WinForms;

sealed partial class Workspace {
    AgendaWindow agenda;
    bool agendaConnected;
    void UpdatePin(){
        if(!exiting && agenda!=null && !agenda.IsDisposed)
            agenda.TopMost=agenda.Pin && miniWindow==null && !fullscreen && !(player!=null && pinned);
    }
    void DisconnectAgenda(){
        agendaConnected=false;
        if(agenda!=null)agenda.Post("offline");
    }
    void RequestAgenda(){
        if(exiting || !agendaConnected || agenda==null || !agenda.Ready)return;
        main.CoreWebView2.PostWebMessageAsString("agenda:"+(!agenda.Visible?"off":agenda.Private?"private":"names"));
    }
    void AgendaMessage(string msg){
        if(msg=="agenda-show")ShowAgenda();
        else if(msg=="agenda-connect"){agendaConnected=true;RequestAgenda();}
        else if(agenda!=null && agenda.Visible && agendaConnected && msg.Length<2048 &&
            msg.StartsWith("agenda-state ",StringComparison.Ordinal))agenda.Post(msg.Substring(13));
    }
    async void ShowAgenda(){
        if(exiting)return;
        if(agenda!=null){
            if(agenda.Ready){agenda.Settle();agenda.Show();agenda.Activate();RequestAgenda();}
            return;
        }
        var f=new AgendaWindow(Screen.FromControl(this).WorkingArea,ScaleFactor());
        agenda=f;
        f.FormClosed+=(s,e)=>{
            if(agenda!=f)return;
            agenda=null;
            if(!exiting && agendaConnected)main.CoreWebView2.PostWebMessageAsString("agenda:off");
        };
        try{
            var handle=f.Handle;
            await Init(f.View);
            if(agenda!=f)return;
            var core=f.View.CoreWebView2;
            const string url=Origin+"agenda.html";
            core.Settings.AreDefaultContextMenusEnabled=false;
            core.Settings.AreBrowserAcceleratorKeysEnabled=false;
            core.Settings.IsStatusBarEnabled=false;
            core.NavigationStarting+=(s,e)=>{if(e.Uri!=url)e.Cancel=true;};
            core.WebMessageReceived+=(s,e)=>{
                if(agenda!=f || e.Source!=url)return;
                string command;
                try{command=e.TryGetWebMessageAsString();}catch(ArgumentException){return;}
                if(command=="ready"){
                    f.Ready=true;
                    UpdatePin();
                    f.Settle();
                    f.Show();
                    f.SendPin();
                    RequestAgenda();
                }else if(!f.Visible || command==null)return;
                else if(command=="hide"){f.Hide();f.Post("offline");RequestAgenda();}
                else if(command=="close")f.Close();
                else if(command=="pin" || command=="unpin"){
                    f.Pin=command=="pin";UpdatePin();f.SendPin();f.Save();
                }else if(command=="private" || command=="names"){
                    f.Private=command=="private";f.Post("offline");f.Save();RequestAgenda();
                }else if(command=="move" || command=="size"){
                    BeginInvoke(new Action(()=>{
                        if(agenda!=f)return;
                        var p=Cursor.Position;
                        ReleaseCapture();
                        SendMessage(f.Handle,0xA1,(IntPtr)(command=="move"?2:17),(IntPtr)((p.Y<<16)|(p.X&65535)));
                        if(agenda==f)f.Settle();
                    }));
                }else if(command=="today" || command=="task" || command=="reviews" || command=="session"){
                    if(!agendaConnected)return;
                    if(WindowState==FormWindowState.Minimized)WindowState=beforeMinimize;
                    Activate();
                    main.Focus();
                    main.CoreWebView2.PostWebMessageAsString("agenda:"+command);
                }else f.Adjust(command);
            };
            core.NavigationCompleted+=(s,e)=>{if(!e.IsSuccess && agenda==f)f.Close();};
            core.Navigate(url);
        }catch(Exception ex){
            System.Diagnostics.Debug.WriteLine(ex);
            if(agenda==f)f.Close();
        }
    }
}

sealed class AgendaWindow : Form {
    internal readonly WebView2 View=Workspace.View();
    internal bool Pin,Ready;
    internal bool Private=true;
    readonly string file=Path.Combine(Launcher.Root,"agenda-window.txt");
    double scale;
    int Px(int value){return (int)Math.Round(scale*value);}
    internal AgendaWindow(Rectangle home,double dpi){
        scale=dpi;
        Text="The Stoic · Daily agenda";
        Icon=Icon.ExtractAssociatedIcon(Application.ExecutablePath);
        ShowInTaskbar=false;
        FormBorderStyle=FormBorderStyle.None;
        AutoScaleMode=AutoScaleMode.None;
        StartPosition=FormStartPosition.Manual;
        Controls.Add(View);
        Bounds=new Rectangle(home.Right-Px(380),home.Top+Px(24),Px(356),Px(312));
        try{
            if(File.Exists(file)){
                var v=Array.ConvertAll(File.ReadAllText(file).Split(' '),Int32.Parse);
                if(v.Length==6 && v[2]>=280 && v[2]<=10000 && v[3]>=180 && v[3]<=10000){
                    Bounds=new Rectangle(v[0],v[1],Px(v[2]),Px(v[3]));
                    Pin=v[4]==1;
                    Private=v[5]!=0;
                }
            }
        }catch(Exception ex){System.Diagnostics.Debug.WriteLine(ex);}
        ResizeEnd+=(s,e)=>Settle();
        FormClosing+=(s,e)=>Save();
    }
    internal void Save(){
        try{
            File.WriteAllText(file,String.Join(" ",Left,Top,(int)Math.Round(Width/scale),
                (int)Math.Round(Height/scale),Pin?1:0,Private?1:0));
        }catch(IOException){}catch(UnauthorizedAccessException){}
    }
    internal void Settle(){
        var area=Screen.FromRectangle(Bounds).WorkingArea;
        MinimumSize=Size.Empty;
        MaximumSize=area.Size;
        MinimumSize=new Size(Math.Min(Px(300),area.Width),Math.Min(Px(236),area.Height));
        Bounds=MiniWindow.Fit(Bounds,area,0);
        Save();
    }
    internal void Adjust(string command){
        var parts=command.Split(' ');
        if(parts.Length!=2)return;
        int dx=parts[1]=="ArrowLeft"?-Px(12):parts[1]=="ArrowRight"?Px(12):0;
        int dy=parts[1]=="ArrowUp"?-Px(12):parts[1]=="ArrowDown"?Px(12):0;
        if(dx==0 && dy==0)return;
        if(parts[0]=="move")Location=new Point(Left+dx,Top+dy);
        else if(parts[0]=="size")Size=new Size(Width+dx,Height+dy);
        else return;
        Settle();
    }
    protected override void WndProc(ref Message m){
        var size=Size;
        base.WndProc(ref m);
        if(!IsHandleCreated || IsDisposed || scale<=0)return;
        if(m.Msg==0x2E0){
            double next=(m.WParam.ToInt32()&65535)/96.0;
            if(next>=.75 && next<=6){
                var ratio=next/scale;
                scale=next;
                MinimumSize=MaximumSize=Size.Empty;
                Size=new Size((int)(size.Width*ratio),(int)(size.Height*ratio));
            }
        }
        if(m.Msg==0x2E0 || m.Msg==0x7E || m.Msg==0x1A || m.Msg==0x218)
            BeginInvoke(new Action(()=>{if(!IsDisposed)Settle();}));
    }
    internal void Post(string msg){
        if(Ready && View.CoreWebView2!=null)View.CoreWebView2.PostWebMessageAsString(msg);
    }
    internal void SendPin(){Post(Pin?"pinned":"unpinned");}
}
