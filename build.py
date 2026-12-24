from pathlib import Path
import base64,subprocess,shutil,zipfile,os,sys
os.chdir(Path(__file__).parent)
def read(name):return Path(name).read_text(encoding='utf-8-sig')
def b64(name):return base64.b64encode(Path(name).read_bytes()).decode()
html=read('index.in')
for k,v in [('/*STYLE*/','style.css'),('/*DATA*/','data.js'),('/*FFLATE*/','vendor/fflate.js')]:
    html=html.replace(k,read(v)+(read('layout.css') if v=='style.css' else ''))
html=html.replace('/*APP*/','\n'.join(read(n+'.js') for n in ('rules','language','app','formats','workspace','actions'))).replace('EN_SAMPLE',b64('sample-en.csv')).replace('AUDIOHERE',b64('assets/ding.wav')).replace('SAMPLEHERE',b64('sample.csv'))
html=html.replace('<head>','<head><!-- fflate license\n'+read('vendor/fflate.LICENSE')+' -->')
Path('dist/RowCheck.html').write_text(html,encoding='utf-8')
if '--html' in sys.argv:sys.exit()
target=Path('dist/RowCheck-0.2')
target.mkdir(exist_ok=True)
for f in Path('vendor').glob('*'):
    if f.suffix!='.js':shutil.copy(f,target)
for f in ['sample.csv','sample-en.csv','README.md','CHANGELOG.md']:
    if Path(f).exists():shutil.copy(f,target)
subprocess.run(['C:/Windows/Microsoft.NET/Framework64/v4.0.30319/csc.exe','/nologo','/codepage:65001','/platform:x64','/win32icon:assets/rowcheck.ico','/target:winexe','/out:dist/RowCheck-0.2/RowCheck.exe','/resource:dist/RowCheck.html,app','/r:System.Windows.Forms.dll','/r:System.Drawing.dll','/r:System.Web.Extensions.dll','/r:vendor/Microsoft.Web.WebView2.Core.dll','/r:vendor/Microsoft.Web.WebView2.WinForms.dll','Host.cs'],check=True)
with zipfile.ZipFile('dist/RowCheck-0.2-Windows-x64.zip','w',zipfile.ZIP_DEFLATED) as z:
    for f in target.glob('*'):
        if f.name!='smoke-test.txt':z.write(f,'RowCheck/'+f.name)
