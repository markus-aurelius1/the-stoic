using System;
using System.IO;
using System.Reflection;
using System.Windows.Forms;
using System.Threading;
using System.Diagnostics;
[assembly:AssemblyTitle("The Stoic Setup")]
[assembly:AssemblyProduct("The Stoic")]
[assembly:AssemblyVersion("2.11.0.0")]
static class Installer {
    [STAThread] static void Main(string[] args) {
        Application.EnableVisualStyles();
        bool quiet=args.Length==1 && args[0]=="--quiet";
        bool verify=args.Length==2 && args[0]=="--verify-install";
        string root=verify?Path.GetFullPath(args[1]):Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),"The Stoic");
        try {
            if(verify){
                string allowed=Path.GetFullPath(Path.Combine(Path.GetDirectoryName(Application.ExecutablePath),"..","tmp"))+Path.DirectorySeparatorChar;
                if(!root.StartsWith(allowed,StringComparison.OrdinalIgnoreCase))throw new IOException("Verification requires an isolated tmp directory.");
            }
            bool first;
            using(var mutex=new Mutex(true,"Local\\TheStoic-"+Path.GetFileName(root),out first)){
                if(!first)throw new IOException("Close The Stoic, then run this update again. Your running timer and saved data have not been changed.");
                Directory.CreateDirectory(root);
                string target=Path.Combine(root,"The Stoic.exe"), next=Path.Combine(root,"The Stoic.exe.next"), backup=Path.Combine(root,"The Stoic.exe.previous");
                // Recover interrupted replacement. No operation enumerates or modifies Profile.
                if(!File.Exists(target)&&File.Exists(backup))File.Move(backup,target);
                using(var payload=Assembly.GetExecutingAssembly().GetManifestResourceStream("application"))
                using(var output=File.Create(next))payload.CopyTo(output);
                var app=Assembly.ReflectionOnlyLoad(File.ReadAllBytes(next));
                if(app.GetName().Name!="The Stoic" || app.GetName().Version!=Assembly.GetExecutingAssembly().GetName().Version)throw new IOException("Application payload is invalid.");
                if(File.Exists(backup))File.Delete(backup);
                if(File.Exists(target))File.Replace(next,target,backup);else File.Move(next,target);
                {
                    dynamic shell=Activator.CreateInstance(Type.GetTypeFromProgID("WScript.Shell"));
                    foreach(string folder in verify?new[]{Path.Combine(root,"Desktop"),Path.Combine(root,"Programs")}:new[]{Environment.GetFolderPath(Environment.SpecialFolder.DesktopDirectory),Environment.GetFolderPath(Environment.SpecialFolder.Programs)}){
                        if(verify)Directory.CreateDirectory(folder);
                        dynamic shortcut=shell.CreateShortcut(Path.Combine(folder,"The Stoic.lnk"));
                        shortcut.TargetPath=target;shortcut.WorkingDirectory=root;shortcut.IconLocation=target+",0";shortcut.Description="Focus, time management and personal progress";shortcut.Save();
                    }
                }
                if(File.Exists(backup))File.Delete(backup);
                File.WriteAllText(Path.Combine(root,"installed-version.txt"),app.GetName().Version.ToString(3));
            }
            if(!verify && !quiet)Process.Start(new ProcessStartInfo(Path.Combine(root,"The Stoic.exe")){UseShellExecute=true,WorkingDirectory=root});
        } catch(Exception error){
            if(verify || quiet){Console.Error.WriteLine(error);Environment.ExitCode=1;}
            else MessageBox.Show(error.Message,"The Stoic update",MessageBoxButtons.OK,MessageBoxIcon.Information);
        }
    }
}
