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
[assembly:AssemblyDescription("Study timer and Sound Studio")]
[assembly:AssemblyVersion("2.0.0.0")]

static class Launcher {
    internal static string Root, Files;
    [DllImport("user32.dll")] static extern bool SetProcessDPIAware();
    [STAThread] static void Main() {
        SetProcessDPIAware();
        Application.EnableVisualStyles();
        Application.SetCompatibleTextRenderingDefault(false);
        Root = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),"The Stoic");
#if VERIFY
        Root = Path.GetFullPath(Array.IndexOf(Environment.GetCommandLineArgs(),"--mini")>=0?"tmp/native-mini":
            Array.IndexOf(Environment.GetCommandLineArgs(),"--fullscreen")>=0?"tmp/native-fullscreen":
            Array.IndexOf(Environment.GetCommandLineArgs(),"--management")>=0?"tmp/native-management":"tmp/native-test");
#endif
        Files = Path.Combine(Root,"app");
        bool first;
        using(var mutex = new Mutex(true,"Local\\TheStoic-"+Path.GetFileName(Root),out first)){
            if(!first){MessageBox.Show("The Stoic is already open.");return;}
            try {
                var self=Assembly.GetExecutingAssembly();
                string version=self.ManifestModule.ModuleVersionId.ToString();
                string stamp=Path.Combine(Files,"version.txt");
                if(!File.Exists(stamp)||File.ReadAllText(stamp)!=version) {
                    Directory.CreateDirectory(Files);
                    using(var zip=new ZipArchive(self.GetManifestResourceStream("package"),ZipArchiveMode.Read)){
                        foreach(var item in zip.Entries){
                            var path=Path.GetFullPath(Path.Combine(Files,item.FullName));
                            if(!path.StartsWith(Files+Path.DirectorySeparatorChar,StringComparison.OrdinalIgnoreCase))throw new IOException("Invalid package");
                            Directory.CreateDirectory(Path.GetDirectoryName(path));
                            item.ExtractToFile(path,true);
                        }
                    }
                    File.WriteAllText(stamp,version);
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
