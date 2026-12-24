using System;
using System.IO;
using System.Drawing;
using System.Text;
using System.Linq;
using System.Windows.Forms;
using System.Runtime.InteropServices;
using System.Collections.Generic;
using System.Web.Script.Serialization;
using Microsoft.Web.WebView2.WinForms;
using Microsoft.Web.WebView2.Core;
using System.Reflection;
[assembly: AssemblyTitle("RowCheck")]
[assembly: AssemblyVersion("0.2.0.0")]

class Host : Form {
    [DllImport("user32.dll")] static extern bool SetProcessDPIAware();
    readonly WebView2 web = new WebView2();
    readonly JavaScriptSerializer json = new JavaScriptSerializer { MaxJsonLength = 64000000 };
    readonly string home = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),"RowCheck");
    string path,token,candidate,newToken;
    byte[] original,source;
    bool test;
    bool ready;
    bool chinese;
    string Tr(string en,string zh){return chinese?zh:en;}
    void Caption(){Text="RowCheck   |   "+Tr("Data cleaning workspace","数据清洗工作台");}
    string testPath;
    [STAThread] static void Main(string[] args){
        SetProcessDPIAware();
        Application.EnableVisualStyles();
        Application.Run(new Host(args.Length==1 && args[0]=="--smoke-test"));
    }
    Host(bool smoke){
        test=smoke;
        testPath=Path.Combine(AppDomain.CurrentDomain.BaseDirectory,"smoke-test.txt");
        Caption();
        Icon=Icon.ExtractAssociatedIcon(Application.ExecutablePath);
        StartPosition=FormStartPosition.CenterScreen;
        Size=new Size(Math.Min(1500,Screen.PrimaryScreen.WorkingArea.Width),Math.Min(1040,Screen.PrimaryScreen.WorkingArea.Height));
        if(test){Opacity=0;ShowInTaskbar=false;}
        Controls.Add(web);web.Dock=DockStyle.Fill;Shown+=Init;
    }
    async void Init(object sender,EventArgs e){
        try{
            Directory.CreateDirectory(home);
            var env=await CoreWebView2Environment.CreateAsync(null,Path.Combine(home,"View"));
            await web.EnsureCoreWebView2Async(env);
            var core=web.CoreWebView2;
            core.Settings.AreDevToolsEnabled=false;
            core.Settings.AreDefaultContextMenusEnabled=false;
            core.Settings.AreHostObjectsAllowed=false;
            core.Settings.IsStatusBarEnabled=false;
            core.Settings.IsSwipeNavigationEnabled=false;
            core.Settings.AreBrowserAcceleratorKeysEnabled=false;
            core.NavigationStarting+=(s,a)=>{if(ready||a.IsUserInitiated)a.Cancel=true;};
            core.NewWindowRequested+=(s,a)=>a.Handled=true;
            core.WebMessageReceived+=Receive;
            core.NavigationCompleted+=async (s,a)=>{
                ready=true;
                if(test){
                    try {
                        string result=await core.ExecuteScriptAsync("[document.querySelectorAll('.row').length,document.querySelectorAll('tbody tr').length,!!native,typeof fflate,document.title]");
                        if(!result.StartsWith("[6,16,true,\"object\""))throw new Exception("Invalid webview: "+result+" "+a.WebErrorStatus);
                        if(core.Source!="about:blank")throw new Exception("Unexpected origin "+core.Source.Substring(0,Math.Min(core.Source.Length,60)));
                        TestIO();
                        await core.ExecuteScriptAsync("rpc('probe').then(r=>document.body.dataset.probe=r.ok)");
                        await System.Threading.Tasks.Task.Delay(400);
                        if(await core.ExecuteScriptAsync("document.body.dataset.probe")!="\"true\"")throw new Exception("Native bridge failed");
                        File.WriteAllText(testPath,"PASS "+result);
                    }catch(Exception ex){File.WriteAllText(testPath,ex.ToString());}
                    Close();
                }
            };
            string html;
            using(var reader=new StreamReader(Assembly.GetExecutingAssembly().GetManifestResourceStream("app")))html=reader.ReadToEnd();
            string pref=Path.Combine(home,"preferences.txt");
            if(File.Exists(pref)){
                var flags=File.ReadAllText(pref);
                chinese=flags.Length>=3&&flags[2]=='1';
                Caption();
                if(chinese)html=html.Replace("let lang='en'","let lang='zh'");
                if(flags.Length>=2)html=html.Replace("let backup=true,sound=true","let backup="+(flags[0]=='1'?"true":"false")+",sound="+(flags[1]=='1'?"true":"false"));
            }
            core.NavigateToString(html);
        }catch(Exception ex){
            if(test) File.WriteAllText(testPath,ex.ToString());
            else MessageBox.Show("Please install WebView2 Runtime and extract the full application.\n无法启动，请确保已安装 Microsoft Edge WebView2 Runtime，且完整解压程序。\n"+ex.Message,"RowCheck");
            Close();
        }
    }
    static bool SamePath(string a,string b){return a!=null&&b!=null&&String.Equals(Path.GetFullPath(a),Path.GetFullPath(b),StringComparison.OrdinalIgnoreCase);}
    static void NewFile(string p,byte[] data){
        using(var f=new FileStream(p,FileMode.CreateNew,FileAccess.Write,FileShare.None)){f.Write(data,0,data.Length);f.Flush(true);}
    }
    static string Backup(string p,byte[] bytes){
        string folder=Path.Combine(Path.GetDirectoryName(p),"RowCheck Backups");
        Directory.CreateDirectory(folder);
        string bak=Path.Combine(folder,Path.GetFileNameWithoutExtension(p)+"_"+DateTime.Now.ToString("yyyyMMdd_HHmmss_fff")+Path.GetExtension(p));
        NewFile(bak,bytes);
        return bak;
    }
    static void Replace(string p,byte[] expected,byte[] data){
        if(!File.Exists(p)||(File.GetAttributes(p)&FileAttributes.ReparsePoint)!=0)throw new Exception("无法安全替换原件，请另存副本。");
        var tmp=Path.Combine(Path.GetDirectoryName(p),".rowcheck-"+Guid.NewGuid().ToString("N")+".tmp");
        try{
            NewFile(tmp,data);
            using(var f=new FileStream(p,FileMode.Open,FileAccess.Read,FileShare.Read|FileShare.Delete)){
                byte[] check=new byte[8192];int read,pos=0;
                if(f.Length!=expected.Length)throw new IOException("原文件已发生变化，请另存副本。");
                while((read=f.Read(check,0,check.Length))>0)
                    for(int i=0;i<read;i++)if(check[i]!=expected[pos++])throw new IOException("原文件已发生变化，请另存副本。");
                File.Replace(tmp,p,null);
            }
        }finally{if(File.Exists(tmp))File.Delete(tmp);}
    }
    void TestIO(){
        var folder=Path.Combine(Path.GetTempPath(),"RowCheck-test-"+Guid.NewGuid().ToString("N"));
        Directory.CreateDirectory(folder);
        string p=Path.Combine(folder,"fixture.csv");
        var a=new byte[]{1,2,3};var b=new byte[]{4,5,6};
        NewFile(p,a);string bak=Backup(p,a);
        bool blocked=false;try{Replace(p,b,a);}catch(IOException){blocked=true;}
        if(!blocked||!File.ReadAllBytes(p).SequenceEqual(a))throw new Exception("Conflict check failed");
        Replace(p,a,b);
        if(!File.ReadAllBytes(p).SequenceEqual(b)||!File.ReadAllBytes(bak).SequenceEqual(a))throw new Exception("File integrity failed");
        File.Delete(bak);File.Delete(p);Directory.Delete(Path.GetDirectoryName(bak));Directory.Delete(folder);
    }
    void Receive(object sender,CoreWebView2WebMessageReceivedEventArgs e){
        if(e.Source!="about:blank")return;
        try{
            var d=json.Deserialize<Dictionary<string,object>>(e.WebMessageAsJson);
            if((string)d["action"]=="drop"){
                if(e.AdditionalObjects==null||e.AdditionalObjects.Count!=1||!(e.AdditionalObjects[0] is CoreWebView2File))throw new Exception("无法读取拖入路径，请点击打开文件。");
                var file=(CoreWebView2File)e.AdditionalObjects[0];
                if(!(new[]{".csv",".xlsx",".tsv"}).Contains(Path.GetExtension(file.Path).ToLowerInvariant()))throw new Exception("只支持 CSV、TSV 和 XLSX。");
                if(new FileInfo(file.Path).Length>12582912)throw new Exception("单个文件最多 12 MB。");
                candidate=file.Path;source=File.ReadAllBytes(candidate);newToken=Guid.NewGuid().ToString();
                Reply(new {name=Path.GetFileName(candidate),bytes=Convert.ToBase64String(source),token=newToken});
                return;
            }
            Reply(Request(d));
        }catch(Exception ex){Reply(new {error=ex.Message});}
    }
    void Reply(object obj){web.CoreWebView2.PostWebMessageAsJson(json.Serialize(obj));}
    object Request(Dictionary<string,object> d){
        string action=(string)d["action"];
        if(action=="probe"&&test)return new {ok=true};
        if(action=="prefs"){
            chinese=(string)d["lang"]=="zh";Caption();
            File.WriteAllText(Path.Combine(home,"preferences.txt"),((bool)d["backup"]?"1":"0")+((bool)d["sound"]?"1":"0")+(chinese?"1":"0"));
            return new {ok=true};
        }
        if(action=="open"){
            using(var picker=new OpenFileDialog{Title=Tr("Open local file","打开本地数据文件"),Filter=Tr("Data files","数据文件")+" (*.csv;*.tsv;*.xlsx)|*.csv;*.tsv;*.xlsx"}){
                if(picker.ShowDialog(this)!=DialogResult.OK)return new {cancel=true};
                if(new FileInfo(picker.FileName).Length>12582912)throw new Exception("单个文件最多 12 MB。");
                candidate=picker.FileName;source=File.ReadAllBytes(candidate);newToken=Guid.NewGuid().ToString();
                return new {name=Path.GetFileName(candidate),bytes=Convert.ToBase64String(source),token=newToken};
            }
        }
        if(action=="accept"&&newToken!=null&&(string)d["token"]==newToken){
            string bak=(bool)d["backup"]?Backup(candidate,source):"";
            path=candidate;original=source;token=newToken;newToken=null;source=null;
            return new {backup=bak};
        }
        byte[] data=Convert.FromBase64String((string)d["bytes"]);
        if(action=="write"&&token!=null&&token==(string)d["token"]){
            if(MessageBox.Show(this,Tr("Replace the following file?","即将替换以下文件，确定继续吗？")+"\n\n"+path,Tr("Replace original","写回原文件"),MessageBoxButtons.YesNo,MessageBoxIcon.Warning,MessageBoxDefaultButton.Button2)!=DialogResult.Yes)return new {cancel=true};
            Replace(path,original,data);token=null;return new {path=path};
        }
        if(action!="issues"&&action!="backup"&&action!="copy"&&action!="log"&&action!="report")throw new Exception("无效请求。");
        string name=Path.GetFileName((string)d["name"]),ext=Path.GetExtension(name).ToLowerInvariant();
        if(!(new[]{".xlsx",".csv",".tsv",".html"}).Contains(ext))throw new Exception("不支持此文件格式。");
        using(var picker=new SaveFileDialog{Title=action=="backup"?Tr("Save original backup","先保存原始备份"):Tr("Save as new file","另存为新文件"),Filter=ext+" |*"+ext,FileName=name,OverwritePrompt=false}){
            if(picker.ShowDialog(this)!=DialogResult.OK)return new {cancel=true};
            string p=picker.FileName;
            if(SamePath(p,path)||File.Exists(p)||Path.GetExtension(p).ToLowerInvariant()!=ext)throw new Exception("请保留文件类型，并选用一个未被占用的新文件名。");
            NewFile(p,data);return new {path=p};
        }
    }
}
