using System;
using System.IO;
using System.Drawing;
using System.Threading.Tasks;
using System.Windows.Forms;
using Microsoft.Web.WebView2.WinForms;
using Microsoft.Web.WebView2.Core;
sealed partial class Workspace {
    void Log(string s){File.AppendAllText("tmp/native.log",DateTime.Now.ToString("HH:mm:ss")+" "+s+Environment.NewLine);}
    async Task Wait(WebView2 v,string expr,int limit=80){
        for(int i=0;i<limit;i++){
            if(v!=null&&v.CoreWebView2!=null&&await v.ExecuteScriptAsync("!!("+expr+")")=="true")return;
            await Task.Delay(250);
        }
        if(v!=null){Log(await v.ExecuteScriptAsync("location.href+' ' +document.body.innerText.slice(0,350)"));}
        throw new Exception("Timed out "+expr);
    }
    async Task Button(WebView2 v,string query){
        await Wait(v,"document.querySelector('"+query+"')");
        await v.ExecuteScriptAsync("document.querySelector('"+query+"').click()");
    }
    // Exercise the actual hit target with trusted WebView input.
    async Task EnterFocusFullscreen(){
        // Wake the idle dock before measuring it. Wait for a real hit target.
        await main.CoreWebView2.CallDevToolsProtocolMethodAsync("Input.dispatchMouseEvent",
            "{\"type\":\"mouseMoved\",\"x\":84,\"y\":130}");
        await Wait(main,@"(()=>{const b=document.querySelector('.dock [data-key=f]');
            if(!b)return false;
            const r=b.getBoundingClientRect();
            return b.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)) &&
                   getComputedStyle(b.parentElement).opacity==='1'})()");
        var point=await main.ExecuteScriptAsync("(()=>{const b=document.querySelector('[aria-label=\"Full screen focus\"]');b.scrollIntoView({block:'nearest'});const r=b.getBoundingClientRect();return [Math.round(r.x+r.width/2),Math.round(r.y+r.height/2)]})()");
        Log("Fullscreen button "+point);
        var xy=point.Trim('[',']').Split(',');
        foreach(var kind in new[]{"mouseMoved","mousePressed","mouseReleased"})
            await main.CoreWebView2.CallDevToolsProtocolMethodAsync("Input.dispatchMouseEvent",
                "{\"type\":\""+kind+"\",\"x\":"+xy[0]+",\"y\":"+xy[1]+",\"button\":\"left\",\"clickCount\":1}");
        await Wait(main,"document.fullscreenElement");
    }
    async Task CheckClientFit(string mode){
        var report=await main.ExecuteScriptAsync(@"(()=>{
            const root=document.documentElement;
            const outside=[...document.querySelectorAll('.studio .digits,.studio:not(.finished) .modes,.studio .controls button,.studio .dock,.studio .focustoday,.studio .focus-quote,.studio .recap')].filter(el=>{
                const b=el.getBoundingClientRect();
                return !b.width || b.left<-.5 || b.top<-.5 || b.right>innerWidth+.5 || b.bottom>innerHeight+.5;
            });
            if(outside.length)window.outsideLabels=outside.map(el=>el.className);
            return [innerWidth,innerHeight,devicePixelRatio,root.scrollWidth-innerWidth,root.scrollHeight-innerHeight,outside.length];
        })()");
        Log(mode+" [cssWidth,cssHeight,dpr,overflowX,overflowY,outside]="+report);
        if(!report.EndsWith(",0,0,0]"))Log(await main.ExecuteScriptAsync("window.outsideLabels"));
        Require(report.EndsWith(",0,0,0]"),"Focus exceeded client rectangle: "+report);
    }
    async Task CheckFullscreen(bool maximize){
        Activate();
        main.Focus();
        WindowState=FormWindowState.Normal;
        var area=Screen.FromControl(this).WorkingArea;
        Bounds=new Rectangle(area.X+30,area.Y+30,Math.Min(1050,area.Width-60),Math.Min(720,area.Height-60));
        var windowed=Bounds;
        if(maximize)WindowState=FormWindowState.Maximized;
        await Task.Delay(400);
        var before=WindowState;
        var border=FormBorderStyle;
        var display=Screen.FromControl(this).Bounds;
        await Wait(main,"document.querySelector('button[aria-label=\"Full screen focus\"]')");
        Log("Active="+(GetForegroundWindow()==Handle)+" visible="+Visible+" focused="+main.Focused+" "+await main.ExecuteScriptAsync("[document.visibilityState,document.hasFocus(),document.fullscreenEnabled]"));
        await CheckClientFit(before.ToString());
        await EnterFocusFullscreen();
        // The dock stays visible while it has keyboard focus.
        await main.ExecuteScriptAsync("document.querySelector('.studio .controls .primary').focus()");
        await Wait(main,"document.querySelector('.backdrop canvas')?.clientWidth > 0");
        Log("Focus backdrop mounted in fullscreen");
        await Task.Delay(400);
        await CheckClientFit("Fullscreen");
        var visible=main.RectangleToScreen(main.ClientRectangle);
        Log("From "+before+" border="+FormBorderStyle+" viewport="+visible+" monitor="+display);
        if(FormBorderStyle!=FormBorderStyle.None || visible!=display || !fullscreen)
            throw new Exception("Native frame still visible");
        const string hidden="getComputedStyle(document.querySelector('.studiofoot')).opacity==='0' && getComputedStyle(document.querySelector('.studio .controls button')).cursor==='none'";
        const string shown="getComputedStyle(document.querySelector('.studiofoot')).opacity==='1' && getComputedStyle(document.querySelector('.studio .controls button')).cursor!=='none'";
        await Wait(main,shown);
        await Wait(main,hidden,48);
        await main.CoreWebView2.CallDevToolsProtocolMethodAsync("Input.dispatchMouseEvent",
          maximize?"{\"type\":\"mouseMoved\",\"x\":250,\"y\":210}":"{\"type\":\"mouseMoved\",\"x\":120,\"y\":160}");
        await Wait(main,shown,6);
        Log("Cursor and dock hidden on idle and restored on mouse movement");
        if(maximize){
            await Wait(main,hidden,48);
            foreach(var type in new[]{"keyDown","keyUp"})
                await main.CoreWebView2.CallDevToolsProtocolMethodAsync("Input.dispatchKeyEvent",
                  "{\"type\":\""+type+"\",\"key\":\"Escape\",\"code\":\"Escape\",\"windowsVirtualKeyCode\":27}");
        }else await Button(main,"button[aria-label=\"Exit fullscreen\"]");
        await Wait(main,"!document.fullscreenElement",20);
        await Wait(main,shown,6);
        await Task.Delay(350);
        var restored=WindowState==FormWindowState.Normal?Bounds:RestoreBounds;
        Log("Returned to "+WindowState+" border="+FormBorderStyle+" bounds="+restored);
        if(WindowState!=before || FormBorderStyle!=border || restored!=windowed || fullscreen)
            throw new Exception("Did not restore "+windowed);
    }
    async Task CheckAgenda(){
        Require(agenda==null,"Agenda must be opt-in");
        WindowState=FormWindowState.Maximized;
        await Task.Delay(450);
        Log("Display "+Screen.FromControl(this).Bounds+" work "+Screen.FromControl(this).WorkingArea+" client "+main.ClientSize);
        await CheckClientFit("Idle");
        await Button(main,".edit-clock");
        await Wait(main,"document.querySelector('.digits.editor')");
        await CheckClientFit("Editing");
        await main.ExecuteScriptAsync("document.querySelector('.editor input').dispatchEvent(new KeyboardEvent('keydown',{key:'Escape',bubbles:true}))");
        await Button(main,"button[aria-label=\"Settings\"]");
        await ClickText(".settings-menu button","Timer");
        await ClickText(".settings-results button","Show agenda");
        for(int i=0;i<80 && (agenda==null || !agenda.Visible);i++)await Task.Delay(100);
        Require(agenda!=null && agenda.Visible && agenda.Private,"No private agenda");
        var v=agenda.View;
        await Wait(v,"document.querySelector('.study')");
        Log("Agenda "+agenda.Bounds+" "+await v.ExecuteScriptAsync("document.body.innerText"));
        int width=agenda.Width;
        await v.ExecuteScriptAsync("document.querySelector('.size').dispatchEvent(new KeyboardEvent('keydown',{key:'ArrowRight',bubbles:true}))");
        await Task.Delay(400);
        Require(agenda.Width>width && Screen.FromControl(agenda).WorkingArea.Contains(agenda.Bounds),"Keyboard resize");
        await Button(v,"[aria-label=\"Pin agenda\"]");
        await Task.Delay(300);
        Require(agenda.TopMost,"Pin");
        await Button(v,"[aria-label=\"Hide task names\"]");
        await Wait(v,"document.querySelector('[aria-label=\"Hide task names\"][aria-pressed=false]')");
        await Button(v,"[aria-label=\"Hide task names\"]");
        await Wait(v,"document.querySelector('[aria-label=\"Hide task names\"][aria-pressed=true]')");
        await Button(v,".reviews");
        await Wait(main,"document.querySelector('.rev-tabs')");
        await Button(v,".study");
        await Wait(main,"document.querySelector('.daily-plan')");
        await Button(v,".next");
        await Wait(main,"document.querySelector('dialog[open]')");
        await Button(main,"dialog button[aria-label=\"Close\"]");
        await ClickText("nav button","Focus");
        await Button(main,"button[data-key=r]");
        await Wait(main,"document.querySelector('input[placeholder=\"Morning reading\"]')");
        await main.ExecuteScriptAsync("(()=>{const el=document.querySelector('input[placeholder=\"Morning reading\"]');Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(el,'Daily reading');el.dispatchEvent(new Event('input',{bubbles:true}))})()");
        await ClickText("dialog button","Save current");
        await Button(main,".ritual-name");
        await Wait(main,"!document.querySelector('dialog[open]')");
        await Button(v,".study");
        await ClickText(".daily-plan button","Start");
        await Wait(main,"document.querySelector('.studio[data-state=running]')");
        await Button(main,"button[data-key=c]");
        await Wait(main,"document.querySelector('.capture input')");
        await main.ExecuteScriptAsync("document.querySelector('.capture input').value='Private synthetic thought';document.querySelector('.capture').requestSubmit()");
        await Wait(main,"!document.querySelector('.capture')");
        await main.ExecuteScriptAsync("window.actual=Date.now;window.delta=120000;Date.now=()=>actual()+delta");
        await Wait(v,"document.querySelector('.resume')");
        await CheckClientFit("Running");
        WindowState=FormWindowState.Minimized;
        await Task.Delay(650);
        await Button(v,".resume");
        await Task.Delay(700);
        Require(WindowState==FormWindowState.Maximized,"Return from minimized");
        await ClickText(".studio .controls button","Pause");
        await Wait(main,"document.querySelector('.studio[data-state=paused]')");
        await CheckClientFit("Paused");
        await main.ExecuteScriptAsync("window.delta+=60000");
        await ClickText(".studio .controls button","Resume");
        await Wait(main,"document.querySelector('.studio[data-state=running]')");
        await main.ExecuteScriptAsync("window.delta+=120000");
        await Task.Delay(800);
        await Button(main,"[aria-label=\"Finish session\"]");
        await Wait(main,"document.querySelector('.recap')");
        await Task.Delay(900);
        await CheckClientFit("Finished");
        await ClickText(".recap button","Done");
        await Wait(v,"!document.querySelector('.resume') && document.querySelector('.study b')?.innerText==='4m'");
        Require(await v.ExecuteScriptAsync("!document.body.innerText.includes('synthetic')")=="true","Journal exposed");
        await main.ExecuteScriptAsync("window.delta+=86400000");
        await Wait(v,"document.querySelector('.reviews')?.innerText.includes('1 review due')");
        await Button(v,".reviews");
        await Button(main,".rev-info");
        await ClickText("dialog button","Mark reviewed");
        await Wait(v,"document.querySelector('.reviews')?.innerText.includes('0 reviews due')");
        await Button(main,"dialog button[aria-label=\"Close\"]");
        Log("PASS task route, ritual, private note, 4 active minutes, due queue after a day, manual review");
        await Button(v,"[aria-label=\"Hide agenda\"]");
        await Task.Delay(300);
        Require(!agenda.Visible,"Hide");
        ShowAgenda();
        await Wait(v,"document.querySelector('.study')");
        await Button(v,"[aria-label=\"Close agenda\"]");
        await Task.Delay(300);
        Require(agenda==null,"Close");
        await Button(main,"button[aria-label=\"Settings\"]");
        await ClickText(".settings-menu button","Your data");
        await ClickText(".settings-results button","Data and storage");
        await main.ExecuteScriptAsync("Array.from(document.querySelectorAll('summary')).find(x=>x.textContent.includes('Scheduled backups')).click()");
        await ClickText("dialog button","Choose folder and enable");
        await Wait(main,"document.body.innerText.includes('Last successful backup') && !document.body.innerText.match(/Last successful backup[^\\n]*None/) && !document.querySelector('dialog [role=alert]')");
        var dir=Path.Combine(Launcher.Root,"exports");
        var marker=Path.Combine(dir,"Stoic-unrelated.stoic");
        File.WriteAllText(marker,"preserve");
        await main.ExecuteScriptAsync("const keepChoice=Array.from(document.querySelectorAll('dialog select')).find(s=>s.innerText.includes('copies'));keepChoice.value='2';keepChoice.dispatchEvent(new Event('change',{bubbles:true}))");
        for(int i=0;i<2;i++){
            await Task.Delay(600);
            await ClickText("dialog button","Back up now");
            await Task.Delay(600);
            await Wait(main,"!document.querySelector('dialog [role=alert]') && !document.querySelector('dialog fieldset:disabled')");
        }
        Require(File.ReadAllText(marker)=="preserve" && Directory.GetFiles(dir,"*.stoic").Length==3 && Directory.GetFiles(dir,"*.partial").Length==0,"Retention");
        Log("PASS agenda, daily navigation, pin, keyboard resize, session, hide, close, scheduled native archives and retention "+dir);
    }
    async Task Ready(){
        await Wait(main,"!window.oldDocument && document.querySelector('.first-run button.primary,.studio')");
        await main.ExecuteScriptAsync("document.querySelector('.first-run button.primary')?.click()");
        await Wait(main,"document.querySelector('.studio')");
    }
    async Task ClickText(string selector,string label){
        var button="Array.from(document.querySelectorAll('"+selector+"')).find(b=>b.textContent.trim()==='"+label+"')";
        await Wait(main,button);
        await main.ExecuteScriptAsync(button+".click()");
    }
    // A background runner may launch without permission to take foreground.
    readonly bool interactive=Array.IndexOf(Environment.GetCommandLineArgs(),"--interactive")>=0;
    async Task Verify(){
        File.WriteAllText("tmp/native.log","");
        if(interactive){
            Text="The Stoic - Verification";
            Log("Waiting for activation");
            for(int i=0;i<600 && GetForegroundWindow()!=Handle;i++)await Task.Delay(100);
            Require(GetForegroundWindow()==Handle,"Activate the verification window first");
            main.Focus();
        }
        await Ready();
        var switches=Environment.GetCommandLineArgs();
        if(Array.IndexOf(switches,"--writing")>=0){
            await ClickText("nav button","Progress");
            await ClickText(".sections button","Analytics");
            await ClickText(".report .pagehead button","Answer writing");
            await Wait(main,"document.querySelectorAll('.aw-plus').length===7");
            await Button(main,"[aria-label=\"Add one GS-1\"]");
            await Wait(main,"document.querySelector('.aw-dial strong').textContent==='0.2%'");
            await Button(main,"[aria-label=\"Add one Essay\"]");
            await Wait(main,"document.querySelector('.aw-row:last-child b').textContent==='1'");
            await main.ExecuteScriptAsync("window.oldDocument=true");
            main.CoreWebView2.Reload();
            await Ready();
            await ClickText("nav button","Progress");
            await ClickText(".sections button","Analytics");
            await Wait(main,"document.querySelector('.aw-dial strong')?.textContent==='0.2%' && document.querySelector('.aw-row:last-child b').textContent==='1'");
            await ClickText(".aw-charts button","Essays");
            await Wait(main,"document.querySelector('.aw-essays')");
            await ClickText(".aw button","Study time");
            await Wait(main,"document.querySelector('.report select')");
            Log("PASS writing, independent essays, persisted counters and return to study reports");
            Close();return;
        }
        if(Array.IndexOf(switches,"--seed-280")>=0 || Array.IndexOf(switches,"--check-upgrade")>=0){
            bool seed=Array.IndexOf(switches,"--seed-280")>=0;
            string file=Path.Combine(Launcher.Root,"previous-timer.txt");
            if(seed){
                await Wait(main,"document.querySelector('.intention')");
                await main.ExecuteScriptAsync("(()=>{let el=document.querySelector('.intention');el.value='Sample upgrade';el.dispatchEvent(new FocusEvent('focusout',{bubbles:true}))})()");
                await Task.Delay(600);
                await ClickText(".studio .controls button","Start");
            }
            await Wait(main,"document.querySelector('.studio[data-state=running]')");
            await main.ExecuteScriptAsync(@"(()=>{const r=indexedDB.open('the-stoic');r.onsuccess=()=>{
                const x=r.result.transaction('state').objectStore('state').get('main');
                x.onsuccess=()=>{const d=x.result;window.fixture=[d.timer.id,d.timer.from,d.timer.title,d.tasks.map(t=>t.id),d.subjects.map(s=>s.id),d.settings.theme];r.result.close()}
            }})()");
            await Wait(main,"window.fixture?.[0]");
            Require(await main.ExecuteScriptAsync("window.fixture[2]==='Sample upgrade'")=="true","Missing title "+await main.ExecuteScriptAsync("window.fixture"));
            string sample=await main.ExecuteScriptAsync("window.fixture");
            if(seed)File.WriteAllText(file,sample);
            else Require(File.ReadAllText(file)==sample,"Workspace changed across update");
            Log("PASS "+(seed?"2.8 web profile seeded":"2.9 upgrade preserved running timer, title, task and subject IDs and theme"));
            Close();return;
        }
        if(Array.IndexOf(Environment.GetCommandLineArgs(),"--agenda")>=0){
            await CheckAgenda();
            Close();return;
        }
        if(Array.IndexOf(Environment.GetCommandLineArgs(),"--progress")>=0){
            await ClickText("nav button","Progress");
            await Wait(main,"document.querySelectorAll('.curve .hit').length===97");
            await ClickText(".sections button","Sessions");
            await Wait(main,"document.querySelector('.ledgerTools select')");
            await ClickText(".sections button","Analytics");
            await Wait(main,"document.querySelector('.report .overview .plot') && document.querySelectorAll('.duets button').length===14");
            await ClickText(".report .pagehead button","Views");
            await Wait(main,"document.querySelector('.viewEditor form')");
            await ClickText(".sections button","Goals");
            await Wait(main,"document.querySelectorAll('.gauges .gauge').length===4");
            await ClickText(".sections button","Achievements");
            await Wait(main,"document.querySelector('.ranktrack')");
            await ClickText("nav button","Focus");
            var widget=await OpenMini();
            await Button(widget.View,"[aria-label=Start]");
            await Wait(main,"document.querySelector('.studio .controls .primary').textContent==='Pause'");
            await Button(widget.View,"[aria-label=Pause]");
            await Wait(main,"document.querySelector('.studio .controls .primary').textContent==='Resume'");
            Log("PASS Progress, history, reports, layout, targets, achievements and manual mini timer");
            Close();
            return;
        }
        if(Array.IndexOf(Environment.GetCommandLineArgs(),"--seasons")>=0){
            await main.CoreWebView2.Profile.ClearBrowsingDataAsync(CoreWebView2BrowsingDataKinds.IndexedDb);
            await main.ExecuteScriptAsync("window.oldDocument=true");
            main.CoreWebView2.Reload();
            await Ready();
            // Open before starting, so automatic follow cannot race the toggle.
            var mini=await OpenMini();
            await Button(main,"[aria-label=\"Start focus\"]");
            await Button(main,"button[data-key=b]");
            await ClickText(".season-strip button","Monsoon");
            await ClickText(".scene-choice","Rain on Plitvice");
            await Wait(main,"document.querySelector('.environment .vista[data-id=mirror] img')?.naturalWidth===3840 && document.querySelector('.environment .vista canvas:not([hidden])')?.width>300");
            await Wait(mini.View,"document.querySelector('[aria-label=Pause]')");
            await main.ExecuteScriptAsync("window.paints=0;const proto=WebGL2RenderingContext.prototype,draw=proto.drawArrays;proto.drawArrays=function(...a){window.paints++;return draw.apply(this,a)}");
            await Wait(main,"window.paints>2");
            WindowState=FormWindowState.Minimized;
            await Task.Delay(900);
            await Wait(main,"document.documentElement.hasAttribute('data-minimized')");
            var before=await main.ExecuteScriptAsync("window.paints");
            await Task.Delay(900);
            Require(before==await main.ExecuteScriptAsync("window.paints"),"Weather still running while minimized");
            WindowState=FormWindowState.Normal;
            await Wait(main,"window.paints>"+before);
            await Wait(main,"document.querySelector('.studio .controls .primary').textContent==='Pause'");
            Log("PASS 4K photo, WebGL2, running timer, mini window, paused and resumed graphics");
            Close();
            return;
        }
        if(Array.IndexOf(Environment.GetCommandLineArgs(),"--mini")>=0){
            await VerifyMini();
            Log(manualOnly?"PASS manual mini":"PASS mini");
            Close();
            return;
        }
        if(Array.IndexOf(Environment.GetCommandLineArgs(),"--management")>=0){
            await Wait(main,"document.querySelector('.app[data-theme]')");
            var args=Environment.GetCommandLineArgs();
            var theme="document.querySelector('.app').dataset.theme";
            var file="tmp/verification-theme.txt";
            if(Array.IndexOf(args,"--edit")>=0){
                var before=(await main.ExecuteScriptAsync(theme)).Trim('"');
                var after=before=="Dark"?"Light":"Dark";
                File.WriteAllLines(file,new[]{before,after});
                await Button(main,"button[aria-label=\"Settings\"]");
                await Button(main,".swatches button[data-theme=\""+after+"\"]");
                await Wait(main,theme+"==='"+after+"'");
                await Button(main,"dialog button[aria-label=\"Close\"]");
            }
            if(Array.IndexOf(args,"--undo")>=0||Array.IndexOf(args,"--redo")>=0){
                var redo=Array.IndexOf(args,"--redo")>=0;
                var values=File.ReadAllLines(file);
                await Wait(main,theme+"==='"+values[redo?0:1]+"'");
                await main.ExecuteScriptAsync("document.body.dispatchEvent(new KeyboardEvent('keydown',{key:'z',bubbles:true,ctrlKey:true,shiftKey:"+(redo?"true":"false")+"}))");
                await Wait(main,theme+"==='"+values[redo?1:0]+"'");
            }
            await Button(main,"button[aria-label=\"Settings\"]");
            await ClickText(".settings-menu button","Your data");
            await ClickText(".settings-results button","Data and storage");
            await Wait(main,"document.querySelector('dialog[aria-label=\"Data and storage\"] input[type=file]')");
            await Wait(main,"document.querySelectorAll('.resetGrid button').length===11");
            await Button(main,".summaryBox button");
            await Wait(main,"document.querySelector('dialog[aria-label=\"Trash\"]')");
            File.WriteAllText("tmp/management-smoke.log","PASS - Settings, Data and storage and Trash opened inside WebView2. "+String.Join(" ",args,1,args.Length-1));
            Close();
            return;
        }
        Log("Main window launched");
        if(Array.IndexOf(Environment.GetCommandLineArgs(),"--fullscreen")>=0){
            await main.CoreWebView2.CallDevToolsProtocolMethodAsync("Emulation.setFocusEmulationEnabled","{\"enabled\":true}");
            await main.CoreWebView2.Profile.ClearBrowsingDataAsync(CoreWebView2BrowsingDataKinds.IndexedDb);
            await main.ExecuteScriptAsync("window.oldDocument=true");
            main.CoreWebView2.Reload();
            await Ready();
            await ClickText(".studio .controls button","Start");
            await Wait(main,"document.querySelector('.studio .controls .primary').textContent==='Pause'");
            await CheckFullscreen(false);
            await CheckFullscreen(true);
            await ClickText(".studio .controls button","Pause");
            await Button(main,"[aria-label=\"Finish session\"]");
            Log("PASS");
            Close();
            return;
        }
        await Button(main,"button[data-key=s]");

        await ClickText(".sound-tabs button","Radio");
        foreach(var station in new[]{"Lofi Girl","Chillhop Music"}){
            Log(station);
            await Button(main,"[aria-label=\"Listen to "+station+"\"]");
            await Task.Delay(2600);
            Log("Player "+(player==null?"missing":player.Bounds.ToString())+" "+await main.ExecuteScriptAsync("document.body.innerText.slice(-120)"));
            var v=radio;
            await Wait(v,"document.querySelector('.yt-screen iframe')");
            Log(await v.ExecuteScriptAsync("document.querySelector('iframe').outerHTML.slice(0,600)"));
            await Wait(v,"window.YT && YT.get(document.querySelector('iframe').id)?.getPlayerState");
            await v.ExecuteScriptAsync("window.playerTest=YT.get(document.querySelector('iframe').id);window.frameTest=document.querySelector('iframe');window.states=[];playerTest.addEventListener('onStateChange',e=>states.push(e.data))");
            var coord=await v.ExecuteScriptAsync("(()=>{const r=frameTest.getBoundingClientRect();return [Math.round(r.x+r.width/2),Math.round(r.y+r.height/2)]})()");
            var xy=coord.Trim('[',']').Split(',');
            Log("Play at "+coord+" "+await v.ExecuteScriptAsync("frameTest.title"));
            foreach(string evt in new[]{"mousePressed","mouseReleased"})
                await v.CoreWebView2.CallDevToolsProtocolMethodAsync("Input.dispatchMouseEvent","{\"type\":\""+evt+"\",\"x\":"+xy[0]+",\"y\":"+xy[1]+",\"button\":\"left\",\"clickCount\":1}");
            await Wait(v,"playerTest.getPlayerState()===1 && playerTest.getCurrentTime()>0",200);
            await Task.Delay(2000);
            await Record(v,"Playing");
            await Button(v,".yt-pop");
            await Task.Delay(1600);
            if(!pinned||!player.TopMost)throw new Exception("Not pinned");
            WindowState=FormWindowState.Minimized;
            await Task.Delay(3000);
            await Record(v,"Minimized");
            await Button(v,".yt-pop");
            await Task.Delay(3000);
            if(pinned || player.TopMost || WindowState==FormWindowState.Minimized)throw new Exception("Not docked");
            await Record(v,"Docked");
            if(await v.ExecuteScriptAsync("states.slice(states.indexOf(1)).every(s=>s===1)")!="true")
                throw new Exception("YouTube reported a change after playback began");
            await Button(v,".yt-stations");
            await Button(v,"[aria-label=\"Close radio player\"]");
            await Task.Delay(1200);
        }
        Log("PASS");
        Close();
    }
    async Task Record(WebView2 v,string stage){
        var state=await v.ExecuteScriptAsync("[document.visibilityState,frameTest===document.querySelector('iframe'),playerTest.getPlayerState(),playerTest.getCurrentTime(),states]");
        Log(stage+" "+state);
        if(await v.ExecuteScriptAsync("!document.hidden && frameTest===document.querySelector('iframe') && playerTest.getPlayerState()===1")!="true")throw new Exception("Playback interrupted");
    }
}
