using System;
using System.IO;
using System.Drawing;
using System.Runtime.InteropServices;
using System.Threading.Tasks;
using System.Windows.Forms;
using Microsoft.Web.WebView2.WinForms;
using Microsoft.Web.WebView2.Core;

sealed partial class Workspace {
    [DllImport("user32.dll")] static extern IntPtr WindowFromPoint(Point point);
    [DllImport("user32.dll")] static extern IntPtr GetAncestor(IntPtr h, uint flag);
    static void Require(bool pass,string reason){
        if(!pass) throw new Exception(reason);
    }
    bool IsAbove(MiniWindow f){
        var pt = new Point(f.Left+f.Width/2,f.Top+f.Height/2);
        return f.Visible && GetAncestor(WindowFromPoint(pt),2)==f.Handle;
    }
    async Task CaptureMini(string name){
        using(var file = File.Create("tmp/mini-"+name+".png"))
            await miniWindow.View.CoreWebView2.CapturePreviewAsync(CoreWebView2CapturePreviewImageFormat.Png,file);
    }
    async Task<MiniWindow> OpenMini(){
        await Button(main,"[aria-label=\"Mini timer\"]");
        for(int i=0;i<100 && (miniWindow==null || !miniWindow.Ready);i++) await Task.Delay(100);
        Require(miniWindow!=null && miniWindow.Ready,"Widget failed to open");
        await Wait(miniWindow.View,"document.querySelector('.subject')");
        return miniWindow;
    }
    [DllImport("user32.dll")] static extern bool IsZoomed(IntPtr window);
    [DllImport("dwmapi.dll")] static extern int DwmGetWindowAttribute(IntPtr window,int attribute,out Rectangle rect,int size);
    [DllImport("user32.dll",CharSet=CharSet.Unicode)] static extern int GetWindowText(IntPtr window,System.Text.StringBuilder title,int count);

    async Task<IntPtr> CheckAway(string name,string title){
        for(int i=0;i<150;i++){
            var text=new System.Text.StringBuilder(512);
            GetWindowText(GetForegroundWindow(),text,text.Capacity);
            if(text.ToString().Contains(title))break;
            await Task.Delay(100);
        }
        var front=GetForegroundWindow();
        var caption=new System.Text.StringBuilder(512);
        GetWindowText(front,caption,caption.Capacity);
        Require(caption.ToString().Contains(title),"Could not foreground "+name);
        for(int i=0;i<100 && (miniWindow==null || !miniWindow.Visible);i++){
            Require(GetForegroundWindow()==front,"Lost focus during launch");
            await Task.Delay(50);
        }
        await Task.Delay(500);
        Require(GetForegroundWindow()==front && miniWindow!=null && miniWindow.TopMost && IsAbove(miniWindow),name+" focus or stacking");
        if(name=="Edge")Require(IsZoomed(front),"Browser not maximized");
        if(name=="Video"){
            Rectangle rect;
            var screen=Screen.FromHandle(front).Bounds;
            // DWMWA_EXTENDED_FRAME_BOUNDS excludes invisible resize borders.
            Require(DwmGetWindowAttribute(front,9,out rect,16)==0 &&
                Rectangle.FromLTRB(rect.X,rect.Y,rect.Width,rect.Height)==screen,
                "Video not borderless fullscreen "+rect+" monitor "+screen);
            Require(GetForegroundWindow()==front && IsAbove(miniWindow),"Video covered timer");
        }
        Log(name+" retained focus with automatic mini on top");
        return front;
    }
    async Task CheckBack(){
        for(int i=0;i<50 && (GetForegroundWindow()!=Handle || miniWindow!=null);i++){
            if(GetForegroundWindow()!=Handle)Activate();
            await Task.Delay(100);
        }
        Require(GetForegroundWindow()==Handle && miniWindow==null,"Automatic timer did not close on return, foreground="+(GetForegroundWindow()==Handle)+" away="+away);
    }
    async Task CheckSwitches(){
        Activate();
        main.Focus();
        Log("Active="+(GetForegroundWindow()==Handle)+" visible="+Visible+" focused="+main.Focused);
        await Button(main,"[aria-label=\"Start focus\"]");
        await Wait(main,"document.querySelector('.studio .controls .primary').textContent==='Pause'");
        if(Array.IndexOf(Environment.GetCommandLineArgs(),"--notepad")>=0){
            var path=Path.GetFullPath("tmp/stoic-follow-fixture.txt");
            File.WriteAllText(path,"Focus verification");
            using(var note=System.Diagnostics.Process.Start("notepad.exe","\""+path+"\"")){
                var fixture=await CheckAway("Notepad",Path.GetFileNameWithoutExtension(path));
                SendMessage(fixture,0x10,IntPtr.Zero,IntPtr.Zero);
                await CheckBack();
            }
        }
        var info=new System.Diagnostics.ProcessStartInfo("node","tests/foreground.mjs"){
            UseShellExecute=false,CreateNoWindow=true,RedirectStandardInput=true
        };
        using(var browser=System.Diagnostics.Process.Start(info)){
            try {
                await CheckAway("Edge","Stoic foreground fixture");
                browser.StandardInput.WriteLine("video");
                await CheckAway("Video","Stoic video fixture");
            } finally { browser.StandardInput.Close(); }
            for(int i=0;i<100 && !browser.HasExited;i++)await Task.Delay(100);
            Require(browser.HasExited && browser.ExitCode==0,"Video fixture failed");
            await CheckBack();
        }
        await Button(main,".studio .controls .primary");
        await Wait(main,"document.querySelector('.studio .controls .primary').textContent==='Resume'");
        WindowState=FormWindowState.Minimized;
        await Task.Delay(70);
        WindowState=FormWindowState.Normal;
        Activate();
        await Task.Delay(400);
        Require(!away && miniWindow==null,"Brief minimize opened mini");
        WindowState=FormWindowState.Minimized;
        for(int i=0;i<100 && (miniWindow==null || !miniWindow.Visible);i++)await Task.Delay(100);
        Require(miniWindow!=null && miniWindow.Visible,"Paused minimized timer missing");
        await Button(miniWindow.View,"[aria-label=\"Open The Stoic\"]");
        await Task.Delay(600);
        Require(WindowState!=FormWindowState.Minimized && miniWindow==null && !away,"Automatic restore");
        Log("Automatic return and minimized paused restore passed");
    }
    uint verifiedTaskbarState=uint.MaxValue;
    async Task VerifyMini(){
        Log("Mini verification, monitors="+Screen.AllScreens.Length);
        var left = new Rectangle(-1920,-110,1920,1040);
        var r = MiniWindow.Fit(new Rectangle(-359,860,350,76),left,16);
        Require(r.Right==0 && r.Bottom==left.Bottom,"Negative display coordinates");
        Require(Screen.PrimaryScreen.WorkingArea.Contains(MiniWindow.Fit(r,Screen.PrimaryScreen.WorkingArea,0)),"Detached monitor");
        await Wait(main,"document.querySelector('.studio')");
        // Reset only the dedicated --mini fixture on subsequent runs.
        File.WriteAllText(Path.Combine(Launcher.Root,"mini-window.txt"),"");
        await main.CoreWebView2.Profile.ClearBrowsingDataAsync(CoreWebView2BrowsingDataKinds.IndexedDb);
        await main.ExecuteScriptAsync("window.oldDocument=true");
        main.CoreWebView2.Reload();
        await Ready();
        await CheckSwitches();
        await main.CoreWebView2.Profile.ClearBrowsingDataAsync(CoreWebView2BrowsingDataKinds.IndexedDb);
        await main.ExecuteScriptAsync("window.oldDocument=true");
        main.CoreWebView2.Reload();
        await Ready();
        await Button(main,".about button");
        await Wait(main,"document.querySelector('dialog[open] button')");
        await main.ExecuteScriptAsync("[...document.querySelectorAll('dialog button')].find(b=>b.textContent.includes('Mathematics')).click()");
        await Wait(main,"!document.querySelector('dialog[open]') && document.querySelector('.about').textContent.includes('Mathematics')");
        var file = Path.Combine(Launcher.Root,"mini-window.txt");
        File.WriteAllText(file,"0 0 9999 1 72 0");
        using(var legacy = new MiniWindow(left,1.5)){
            Require(legacy.Width==630 && legacy.Height==108 && legacy.MinimumSize.Width==360,"Scaled legacy width");
        }
        File.WriteAllText(file,"");
        var f = await OpenMini();
        var v = f.View;
        double scale = ScaleFactor();
        Require(f.Width==(int)Math.Round(700*scale) && f.Height==(int)Math.Round(140*scale),"Default size");
        Require(f.Visible && f.BackColor.ToArgb()==Color.Black.ToArgb() && v.DefaultBackgroundColor.ToArgb()==Color.Black.ToArgb(),"Ready or startup colours");
        await v.ExecuteScriptAsync("window.chrome.webview.postMessage('toggle -1')");
        await Task.Delay(250);
        Require(await v.ExecuteScriptAsync("!!document.querySelector('[aria-label=Start]')")=="true","Stale revision");
        await Wait(v,"document.querySelector('.subject').textContent==='Mathematics'");
        Require(f.Owner==null && f.TopMost,"Ownership or pin");
        // Measure the app's actual output bus without creating a second audio context.
        await main.ExecuteScriptAsync("window.audioCount=0;window.AudioContext=class extends AudioContext{constructor(opts){super(opts);window.audioCount++}createWaveShaper(){const s=super.createWaveShaper(),a=this.createAnalyser();a.fftSize=16384;s.connect(a);window.readPeak=()=>{const d=new Float32Array(a.fftSize);a.getFloatTimeDomainData(d);return d.reduce((p,x)=>Math.max(p,Math.abs(x)),0)};return s}}");
        await Button(v,"[aria-label=\"Start\"]");
        await Wait(main,"document.querySelector('.studio .controls .primary').textContent==='Pause'");
        await Wait(v,"document.querySelector('[aria-label=\"Pause\"]')");
        await v.ExecuteScriptAsync("window.chrome.webview.postMessage('stop -1')");
        await Task.Delay(500);
        Require(await v.ExecuteScriptAsync("!!document.querySelector('[aria-label=Pause]')")=="true","Stale stop revision");
        Require(verifiedTaskbarState==2,"Running taskbar progress");
        await CaptureMini("playing");
        Log("Initial bounds "+f.Bounds);
        await Button(v,"[aria-label=\"Sound controls\"]");
        await Button(v,"[aria-label=\"Play audio\"]");
        await Wait(main,"window.readPeak && readPeak()>.001 && audioCount===1");
        await Wait(v,"document.querySelector('.mini-sound b').textContent.includes('Still Hours')");
        await Button(v,"[aria-label=\"Mute\"]");
        await Wait(v,"document.querySelector('[aria-label=Unmute]')");
        await Wait(main,"readPeak()<.00001");
        await Button(v,"[aria-label=\"Unmute\"]");
        await Wait(v,"document.querySelector('[aria-label=Mute]')");
        await Button(v,"[aria-label=\"Close sound controls\"]");
        await Wait(main,"readPeak()>.001");
        await Button(v,"[aria-label=Minimise]");
        await Task.Delay(500);
        Require(f.WindowState==FormWindowState.Minimized,"Widget did not minimise");
        f.WindowState=FormWindowState.Normal;
        await Task.Delay(500);
        await Wait(v,"document.querySelector('[aria-label=Pause]')");
        await Button(v,"[aria-label=\"Ultra-compact mode\"]");
        await Task.Delay(250);
        Require(f.Height==(int)Math.Round(72*scale),"Compact height");
        await Button(v,"[aria-label=Options]");
        await Button(v,"section button:nth-child(4)");
        await Task.Delay(250);
        Require(f.Height==(int)Math.Round(140*scale),"Expanded height");
        Log("Audio volume round trip and mode switches passed");
        var area = Screen.FromControl(f).WorkingArea;
        SendMessage(f.Handle,0x231,IntPtr.Zero,IntPtr.Zero); // WM_ENTERSIZEMOVE
        f.Width += 30;
        f.Location = new Point(area.Left+8,area.Top+10);
        SendMessage(f.Handle,0x232,IntPtr.Zero,IntPtr.Zero); // WM_EXITSIZEMOVE
        Require(f.Location==area.Location,"Edge snap");
        var saved=f.Bounds;
        await Button(v,"[aria-label=\"Options\"]");
        await Wait(v,"document.querySelector('input')");
        await Task.Delay(350);
        Require(f.Height==(int)Math.Round(280*scale),"Expanded size");
        await CaptureMini("settings");
        await Button(v,"section button");
        await Button(v,"section button:nth-child(2)");
        await v.ExecuteScriptAsync("const slider=document.querySelector('input');Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(slider,'72');slider.dispatchEvent(new Event('input',{bubbles:true}))");
        await Task.Delay(350);
        Require(!f.TopMost && Math.Abs(f.Opacity-.72)<.01,"Opacity and pin");
        await Button(v,"section button");
        f.Close();
        await Wait(main,"document.querySelector('[aria-label=\"Mini timer\"]').ariaPressed==='false'");
        await Wait(main,"readPeak()>.001 && audioCount===1");
        f=await OpenMini();
        v=f.View;
        Require(f.Bounds==saved && f.TopMost && Math.Abs(f.Opacity-.72)<.01,"Restored preferences and bounds");
        await Wait(v,"document.querySelector('main').dataset.quiet==='false'");
        // The red channel of the theme's own background, seen at 72% over white.
        var ground=Int32.Parse(await v.ExecuteScriptAsync("[...document.querySelectorAll('html,body,main')].map(el=>getComputedStyle(el).backgroundColor).filter(c=>c!=='rgba(0, 0, 0, 0)').map(c=>+c.match(/\\d+/)[0]).pop()"));
        var blended=ground*.72+255*.28;
        Log("Subject, snap, resize, pin, opacity, auto-hide setting and reopening passed");
        WindowState=FormWindowState.Minimized;
        using(var cover = new Form {BackColor=Color.White,FormBorderStyle=FormBorderStyle.None,StartPosition=FormStartPosition.Manual,Bounds=Screen.FromControl(f).Bounds}){
            cover.Show();
            cover.Activate();
            await Task.Delay(1300);
            Require(IsAbove(f) && WindowState==FormWindowState.Minimized,"Not above a borderless fullscreen window");
            using(var shot=new Bitmap(f.Width,f.Height)){
                using(var g=Graphics.FromImage(shot))g.CopyFromScreen(f.Location,Point.Empty,f.Size);
                shot.Save("tmp/mini-composited.png");
                var color=shot.GetPixel((int)(f.Width*.56),5);
                Require(Math.Abs(color.R-blended)<6 && shot.GetPixel(0,0).R>240,"Composited opacity or corners");
            }
            var read="document.querySelector('[role=timer]').textContent";
            var earlier=await v.ExecuteScriptAsync(read);
            await Task.Delay(1600);
            Require(earlier!=await v.ExecuteScriptAsync(read),"Timer froze");
            cover.Activate();
            await Task.Delay(150);
            f.Activate();
            await Task.Delay(150);
            Require(GetForegroundWindow()==f.Handle,"Could not activate mini timer");
            await Button(v,"[aria-label=\"Pause\"]");
            await Wait(main,"document.querySelector('.studio .controls .primary').textContent==='Resume'");
            await Wait(v,"document.querySelector('[aria-label=\"Resume\"]')");
            Require(GetForegroundWindow()==cover.Handle,"Pause did not return focus");
            var paused=await v.ExecuteScriptAsync(read);
            await Task.Delay(1200);
            Require(paused==await v.ExecuteScriptAsync(read),"Paused time drift");
            await Wait(main,"readPeak()>.001 && audioCount===1");
            Log("Background audio survived closing and minimising the widget, minimising the app, and pausing the session");
            Require(verifiedTaskbarState==8,"Paused taskbar progress");
            await Button(main,".studio .controls .primary");
            await Wait(v,"document.querySelector('[aria-label=\"Pause\"]')");
            await Task.Delay(600);
            await Button(v,"[aria-label=\"Finish\"]");
            await Wait(v,"document.querySelector('.prompt')?.textContent==='Start break'");
            await Button(main,".recap .controls .plain");
            await Wait(v,"document.querySelector('[aria-label=\"Start\"]')");
            Require(verifiedTaskbarState==0,"Taskbar cleared");
            Require(WindowState==FormWindowState.Minimized,"Transport stole focus");
            Log("Minimize, foreground switch, borderless fullscreen, pause/resume and stop passed");
        }
        await main.ExecuteScriptAsync("window.inspectLog=()=>{const req=indexedDB.open('the-stoic');req.onsuccess=()=>{const db=req.result;const read=db.transaction('state').objectStore('state').get('main');read.onsuccess=()=>{window.rows=read.result.entries;db.close()}}};inspectLog()");
        await Wait(main,"window.rows?.length===2 && rows[0].group===rows[1].group && rows[1].start>rows[0].end");
        Log("Single session across paused segments");
        await Button(v,"[aria-label=\"Open The Stoic\"]");
        await Task.Delay(500);
        Require(WindowState!=FormWindowState.Minimized && miniWindow==null,"Restore failed");
        await main.CoreWebView2.CallDevToolsProtocolMethodAsync("Runtime.evaluate",
          "{\"expression\":\"document.querySelector('button[aria-label=\\\"Full screen focus\\\"]').click()\",\"userGesture\":true}");
        await Wait(main,"document.fullscreenElement");
        f=await OpenMini();
        v=f.View;
        await Task.Delay(400);
        Require(fullscreen && IsAbove(f),"App fullscreen failed");
        await Button(main,"[aria-label=\"Start focus\"]");
        await Wait(v,"document.querySelector('[aria-label=\"Pause\"]')");
        WindowState=FormWindowState.Minimized;
        await main.ExecuteScriptAsync("const realNow=Date.now; Date.now=()=>realNow()+31*60000");
        SendMessage(Handle,0x218,(IntPtr)18,IntPtr.Zero);
        await Wait(v,"document.querySelector('.prompt')?.textContent==='Start break' && document.querySelector('time').textContent==='00:00'");
        await main.ExecuteScriptAsync("inspectLog()");
        await Wait(main,"window.rows?.length===3 && rows[2].end-rows[2].start===25*60000");
        Log("App fullscreen and simulated resume after 31 minutes: one capped 25-minute entry");
        await Button(v,".prompt");
        await Wait(main,"document.querySelector('.about').textContent.includes('Break')");
        await Wait(v,"document.querySelector('[aria-label=Pause]')");
        await Button(v,"[aria-label=\"Open The Stoic\"]");
        await Task.Delay(400);
        Require(fullscreen && WindowState!=FormWindowState.Minimized && miniWindow==null,"Fullscreen restore failed");
        await main.ExecuteScriptAsync("Date.now=realNow;document.exitFullscreen()");
        await Wait(main,"!document.fullscreenElement");
        // Start a new fixture to avoid the prior test's future entry.
        await main.CoreWebView2.Profile.ClearBrowsingDataAsync(CoreWebView2BrowsingDataKinds.IndexedDb);
        await main.ExecuteScriptAsync("window.oldDocument=true");
        main.CoreWebView2.Reload();
        await Ready();
        await Button(main,".modes button:nth-child(3)");
        await Wait(main,"document.querySelector('.modes [aria-pressed=true]').textContent==='Stopwatch'");
        f=await OpenMini();
        v=f.View;
        await Button(v,"[aria-label=\"Start\"]");
        await Wait(v,"document.querySelector('[aria-label=\"Pause\"]')");
        await Task.Delay(1300);
        WindowState=FormWindowState.Minimized;
        await main.ExecuteScriptAsync("const original=Date.now;Date.now=()=>original()+7*60000");
        SendMessage(Handle,0x218,(IntPtr)18,IntPtr.Zero);
        await Wait(v,"document.querySelector('.prompt')?.textContent==='Open The Stoic'");
        await Button(v,".prompt");
        await Wait(main,"document.querySelector('dialog[open]')");
        await main.ExecuteScriptAsync("[...document.querySelectorAll('dialog button')].find(b=>b.textContent==='Pause at last check').click()");
        await Wait(main,"document.querySelector('.studio .controls .primary').textContent==='Resume'");
        Require(await main.ExecuteScriptAsync("document.querySelector('[role=timer]').ariaLabel.startsWith('00:')")=="true","Sleep gap was included");
        Log("Simulated stopwatch resume, review and pause before sleep passed");
    }
}
