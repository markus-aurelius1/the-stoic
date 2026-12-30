using System;
using System.IO;
using System.Linq;
using System.Text.RegularExpressions;
using System.Security.Cryptography;
using System.Threading.Tasks;
using System.Windows.Forms;

// The renderer gets a capability ID and display label, never a writeable path.
// Only the native picker can issue a capability. No directory scans for rotation.
sealed partial class Workspace {
    readonly object backupGate=new object();
    FolderWrite pendingBackup;
    int backupEpoch;
    void CancelBackup(){
        backupEpoch++;
        lock(backupGate){
            if(pendingBackup!=null)pendingBackup.Dispose();
            pendingBackup=null;
        }
    }
    static string FolderRecord(string key){
        if(!Regex.IsMatch(key,@"\A[a-f0-9]{32}\z"))throw new IOException();
        return Path.Combine(Launcher.Root,"folder-"+key+".txt");
    }
    static string RegisterFolder(string folder){
        if(!Path.IsPathRooted(folder) || folder.StartsWith(@"\\") ||
           new DriveInfo(Path.GetPathRoot(folder)).DriveType==DriveType.Network)
            throw new IOException("Select a local folder.");
        string key=Guid.NewGuid().ToString("N");
        File.WriteAllText(FolderRecord(key),folder);
        return key+" "+new DirectoryInfo(folder).Name;
    }
    string Transfer(string[] args,int epoch){
        lock(backupGate){
            if(epoch!=backupEpoch)throw new OperationCanceledException();
            if(args[2]=="begin" && args.Length==6 && pendingBackup==null){
                int keep=Int32.Parse(args[4]);
                long size=Int64.Parse(args[5]);
                if(keep<2 || keep>90 || size<80)throw new IOException();
                pendingBackup=new FolderWrite(FolderRecord(args[3]),keep,size);
            }else if(args[2]=="part" && args.Length==4 && pendingBackup!=null){
                pendingBackup.Append(Convert.FromBase64String(args[3]));
            }else if(args[2]=="finish" && args.Length==3 && pendingBackup!=null){
                using(var copy=pendingBackup){
                    pendingBackup=null;
                    return copy.Publish();
                }
            }else throw new IOException();
            return "";
        }
    }
    async void FolderMessage(string msg){
        if(msg.Length>710000)return;
        string[] args=msg.Split(' ');
        if(args.Length<3 || !Regex.IsMatch(args[1],@"\A[a-f0-9-]{36}\z"))return;
        int epoch=backupEpoch;
        string result="ok ";
        try{
            if(args[2]=="choose" && args.Length==3){
                using(var picker=new FolderBrowserDialog{Description="Choose a local folder for unencrypted Stoic backups"}){
#if VERIFY
                    if(Array.IndexOf(Environment.GetCommandLineArgs(),"--agenda")>=0)
                        result+=RegisterFolder(Directory.CreateDirectory(Path.Combine(Launcher.Root,"exports")).FullName);
                    else
#endif
                    if(picker.ShowDialog(this)==DialogResult.OK)result+=RegisterFolder(picker.SelectedPath);
                }
            }else if(args[2]=="cancel"){CancelBackup();epoch=backupEpoch;}
            else result+=await Task.Run(()=>Transfer(args,epoch));
        }catch(Exception ex){
            if(epoch!=backupEpoch)return;
            CancelBackup();epoch=backupEpoch;
            result="error "+(ex is UnauthorizedAccessException?"Folder access denied. Choose a writable folder.":
                ex is DirectoryNotFoundException?"Folder unavailable. Reconnect the drive or choose another folder.":
                (ex.HResult & 65535)==112?"Disk full. Free space and retry.":
                "Could not verify or save the backup. Check local folder access and free space.");
        }
        if(!exiting && epoch==backupEpoch && main.CoreWebView2!=null)
            main.CoreWebView2.PostWebMessageAsString("backup "+args[1]+" "+result);
    }

    sealed class FolderWrite : IDisposable {
        readonly string folder,receipt,name,temp;
        readonly int keep;
        readonly long size;
        readonly FileStream stream;
        readonly SHA256 hash=SHA256.Create();
        bool published;
        internal FolderWrite(string record,int count,long length){
            folder=File.ReadAllText(record);
            receipt=record+".copies";
            keep=count;
            size=length;
            name="Stoic-"+DateTime.UtcNow.ToString("yyyyMMdd-HHmmss")+"-"+Guid.NewGuid().ToString("N")+".stoic";
            temp=Path.Combine(folder,name+".partial");
            stream=new FileStream(temp,FileMode.CreateNew,FileAccess.ReadWrite,FileShare.None);
        }
        internal void Append(byte[] part){
            if(part.Length==0 || part.Length>524288 || stream.Position+part.Length>size)throw new IOException();
            stream.Write(part,0,part.Length);
            hash.TransformBlock(part,0,part.Length,part,0);
        }
        static string Digest(Stream file){
            using(var sha=SHA256.Create())return BitConverter.ToString(sha.ComputeHash(file)).Replace("-","");
        }
        internal string Publish(){
            if(stream.Position!=size)throw new IOException();
            stream.Flush(true);
            hash.TransformFinalBlock(new byte[0],0,0);
            stream.Position=0;
            var digest=Digest(stream);
            if(digest!=BitConverter.ToString(hash.Hash).Replace("-",""))throw new IOException();
            stream.Close();
            var target=Path.Combine(folder,name);
            File.Move(temp,target);
            published=true;
            // Keep a read lock on the new copy until rotation completes.
            using(var check=File.OpenRead(target)){
                if(Digest(check)!=digest)throw new IOException();
                try{
                    var rows=File.Exists(receipt)?File.ReadAllLines(receipt).ToList():new System.Collections.Generic.List<string>();
                    rows.Insert(0,name+" "+digest);
                    for(int i=rows.Count-1;i>=keep;i--){
                        if(!Regex.IsMatch(rows[i],@"\AStoic-[0-9]{8}-[0-9]{6}-[0-9a-f]{32}\.stoic [0-9A-F]{64}\z"))continue;
                        var parts=rows[i].Split(' ');
                        var old=Path.Combine(folder,parts[0]);
                        if(File.Exists(old) && (File.GetAttributes(old)&FileAttributes.ReparsePoint)==0){
                            bool owned;
                            using(var file=File.OpenRead(old))owned=Digest(file)==parts[1];
                            if(owned)File.Delete(old);
                        }
                        rows.RemoveAt(i);
                    }
                    File.WriteAllLines(receipt,rows);
                }catch(IOException){return "rotation";}catch(UnauthorizedAccessException){return "rotation";}
            }
            return "";
        }
        public void Dispose(){
            stream.Dispose();hash.Dispose();
            if(!published)try{File.Delete(temp);}catch(IOException){}catch(UnauthorizedAccessException){}
        }
    }
}
