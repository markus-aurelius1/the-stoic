using System;
using System.IO;
using System.Net;
using System.Net.Sockets;
using System.Text;
using System.Diagnostics;
using System.Threading.Tasks;
using System.Windows.Forms;

sealed partial class Workspace {
    bool offeringBackup;
    // Serve a single read-only export page on the former browser origin.
    // The browser writes the JSON directly to a file. No data comes back.
    async void BrowserBackup(){
        if(offeringBackup)return;
        offeringBackup=true;
        var listener=new TcpListener(IPAddress.Loopback,4180);
        try{
            listener.Start();
            var path="/backup-"+Guid.NewGuid().ToString("N")+".html";
            Process.Start(new ProcessStartInfo("http://127.0.0.1:4180"+path){UseShellExecute=true});
            var timeout=Task.Delay(45000);
            while(!timeout.IsCompleted){
                var accept=listener.AcceptTcpClientAsync();
                if(await Task.WhenAny(accept,timeout)==timeout)break;
                using(var client=await accept)
                using(var stream=client.GetStream())
                using(var reader=new StreamReader(stream,Encoding.ASCII,false,1024,true)){
                    var line=reader.ReadLineAsync();
                    if(await Task.WhenAny(line,timeout)==timeout)break;
                    if(await line!="GET "+path+" HTTP/1.1")continue;
                    var html=File.ReadAllBytes(Path.Combine(Launcher.Files,"browser-backup.html"));
                    var header=Encoding.ASCII.GetBytes("HTTP/1.1 200 OK\r\nContent-Type: text/html; charset=utf-8\r\nCache-Control: no-store\r\nContent-Security-Policy: default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; frame-ancestors 'none'\r\nContent-Length: "+html.Length+"\r\nConnection: close\r\n\r\n");
                    await stream.WriteAsync(header,0,header.Length);
                    await stream.WriteAsync(html,0,html.Length);
                    break;
                }
            }
        }catch(SocketException){
            MessageBox.Show("The old app address is in use. Open the old workspace in your browser and choose Settings → Data & Storage → Download full backup.","Browser backup");
        }catch(Exception ex){MessageBox.Show(ex.Message,"Browser backup");}
        finally{listener.Stop();offeringBackup=false;}
    }
}
