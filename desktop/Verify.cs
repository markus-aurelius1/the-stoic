using System;
using System.IO;
using System.Drawing;
using System.Threading.Tasks;
using System.Windows.Forms;
using Microsoft.Web.WebView2.WinForms;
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
    async Task CheckFullscreen(bool maximize){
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
        await main.CoreWebView2.CallDevToolsProtocolMethodAsync("Runtime.evaluate",
          "{\"expression\":\"document.querySelector('button[aria-label=\\\"Full screen focus\\\"]').click()\",\"userGesture\":true}");
        await Wait(main,"document.fullscreenElement");
        await Wait(main,"document.querySelector('.wall-base:last-of-type')?.naturalWidth === 5120 || [...document.querySelectorAll('.wall-base')].some(i=>i.naturalWidth===5120)");
        await Wait(main,"document.querySelector('.wall-friend')?.naturalWidth > 0");
        Log("5K wallpaper and vector character decoded");
        await Task.Delay(400);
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
    async Task Verify(){
        if(Array.IndexOf(Environment.GetCommandLineArgs(),"--mini")>=0){
            File.WriteAllText("tmp/native.log","");
            await VerifyMini();
            Log("PASS mini");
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
            await Button(main,".preferences .primary");
            await Wait(main,"document.querySelector('dialog[aria-label=\"Data & Storage\"] input[type=file]')");
            await Wait(main,"document.querySelectorAll('.resetGrid button').length===11");
            await Button(main,".summaryBox button");
            await Wait(main,"document.querySelector('dialog[aria-label=\"Trash\"]')");
            File.WriteAllText("tmp/management-smoke.log","PASS - Settings, Data & Storage and Trash opened inside WebView2. "+String.Join(" ",args,1,args.Length-1));
            Close();
            return;
        }
        File.WriteAllText("tmp/native.log","");
        Log("Main window launched");
        if(Array.IndexOf(Environment.GetCommandLineArgs(),"--fullscreen")>=0){
            await main.CoreWebView2.CallDevToolsProtocolMethodAsync("Emulation.setFocusEmulationEnabled","{\"enabled\":true}");
            await CheckFullscreen(false);
            await CheckFullscreen(true);
            Log("PASS");
            Close();
            return;
        }
        await Button(main,"button[aria-label=\"Sound Studio\"]");
        await Wait(main,"document.querySelector('.sound-tabs')");
        await main.ExecuteScriptAsync("document.querySelectorAll('.sound-tabs button')[2].click()");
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
