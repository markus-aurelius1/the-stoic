using System;
using System.IO;
using System.IO.Compression;
using System.Reflection;
using System.Runtime.CompilerServices;
using System.Runtime.InteropServices;
using System.Windows.Forms;
using System.Threading;

[assembly:AssemblyTitle("The Stoic")]
[assembly:AssemblyProduct("The Stoic")]
[assembly:AssemblyDescription("Focus, time management and personal progress")]
[assembly:AssemblyVersion("2.10.0.0")]

static class Launcher {
    internal static string Root, Files;
    [DllImport("user32.dll")] static extern bool SetProcessDPIAware();
    [DllImport("user32.dll")] static extern bool SetProcessDpiAwarenessContext(IntPtr context);
    [STAThread] static void Main() {
        try { if(!SetProcessDpiAwarenessContext(new IntPtr(-4)))SetProcessDPIAware(); }
        catch(EntryPointNotFoundException){SetProcessDPIAware();}
        Application.EnableVisualStyles();
        Application.SetCompatibleTextRenderingDefault(false);
        Root = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),"The Stoic");
#if VERIFY
        Root = Path.GetFullPath(Array.IndexOf(Environment.GetCommandLineArgs(),"--agenda")>=0?"tmp/native-agenda":
            Array.IndexOf(Environment.GetCommandLineArgs(),"--mini")>=0?"tmp/native-mini":
            Array.IndexOf(Environment.GetCommandLineArgs(),"--seasons")>=0?"tmp/native-seasons":
            Array.IndexOf(Environment.GetCommandLineArgs(),"--fullscreen")>=0?"tmp/native-fullscreen":
            Array.IndexOf(Environment.GetCommandLineArgs(),"--management")>=0?"tmp/native-management":"tmp/native-test");
        Guid testRun;
        if(Guid.TryParse(Environment.GetEnvironmentVariable("STOIC_VERIFY_RUN"),out testRun))Root+="-"+testRun.ToString("N");
#endif
        Files = Path.Combine(Root,"app");
        bool first;
        using(var mutex = new Mutex(true,"Local\\TheStoic-"+Path.GetFileName(Root),out first)){
            if(!first){MessageBox.Show("The Stoic is already open.");return;}
            try {
                var self=Assembly.GetExecutingAssembly();
                string version=self.ManifestModule.ModuleVersionId.ToString();
                if(!Directory.Exists(Files)&&Directory.Exists(Path.Combine(Root,"app.previous")))Directory.Move(Path.Combine(Root,"app.previous"),Files);
                string stamp=Path.Combine(Files,"version.txt");
                if(!File.Exists(stamp)||File.ReadAllText(stamp)!=version) {
                    // Extract into a fresh app-only directory; Profile and backups are siblings.
                    string staging=Path.Combine(Root,"app.next"), previous=Path.Combine(Root,"app.previous");
                    if(Directory.Exists(staging))Directory.Delete(staging,true);
                    Directory.CreateDirectory(staging);
                    try {
                        using(var zip=new ZipArchive(self.GetManifestResourceStream("package"),ZipArchiveMode.Read)){
                            foreach(var item in zip.Entries){
                                var path=Path.GetFullPath(Path.Combine(staging,item.FullName));
                                if(!path.StartsWith(staging+Path.DirectorySeparatorChar,StringComparison.OrdinalIgnoreCase))throw new IOException("Invalid package");
                                Directory.CreateDirectory(Path.GetDirectoryName(path));
                                item.ExtractToFile(path,true);
                            }
                        }
                        File.WriteAllText(Path.Combine(staging,"version.txt"),version);
                        if(Directory.Exists(previous))Directory.Delete(previous,true);
                        if(Directory.Exists(Files))Directory.Move(Files,previous);
                        try {Directory.Move(staging,Files);} catch {if(Directory.Exists(previous)&&!Directory.Exists(Files))Directory.Move(previous,Files);throw;}
                        if(Directory.Exists(previous))Directory.Delete(previous,true);
                    } finally {if(Directory.Exists(staging))Directory.Delete(staging,true);}

                }
                AppDomain.CurrentDomain.AssemblyResolve += (o,e)=>{
                    var name=new AssemblyName(e.Name).Name;
                    if(name!="Microsoft.Web.WebView2.WinForms" && name!="Microsoft.Web.WebView2.Core")return null;
                    return Assembly.LoadFrom(Path.Combine(Files,name+".dll"));
                };
                Run();
            } catch(Exception ex){Error(ex);}
        }
    }
    internal static void Error(Exception ex){
#if VERIFY
        File.AppendAllText("tmp/native.log",ex.ToString()+Environment.NewLine);
        Environment.Exit(1);
#else
        MessageBox.Show("The Stoic could not start. Check that Microsoft Edge WebView2 Runtime is installed.\r\n"+ex.Message,"The Stoic");
#endif
    }
    [MethodImpl(MethodImplOptions.NoInlining)]
    static void Run(){
        Application.SetUnhandledExceptionMode(UnhandledExceptionMode.CatchException);
        Application.ThreadException+=(o,e)=>Error(e.Exception);
        Application.Run(new Workspace());
    }
}
