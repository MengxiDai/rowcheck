from pathlib import Path
from playwright.sync_api import sync_playwright
import csv,tempfile
with tempfile.TemporaryDirectory() as td,sync_playwright() as p:
 root=Path(td)
 b=p.chromium.launch()
 page=b.new_page(viewport={'width':1440,'height':930},offline=True,accept_downloads=True)
 errors=[]
 page.on('pageerror',lambda e:errors.append(str(e)))
 page.set_default_timeout(4500)
 page.goto(Path('dist/RowCheck.html').resolve().as_uri())
 val=page.evaluate
 def click(s):page.locator('[data-act="'+s+'"]').first.click()
 def wait():
  for _ in range(200):
   if val('!busy'):return
   page.wait_for_timeout(50)
  raise RuntimeError('Timed out')
 def save(s,p):
  with page.expect_download() as dl:click(s)
  dl.value.save_as(p);wait()
 assert val('lang')=='en' and val('db.issues.length')==6
 for w,h in [(2560,1440),(1920,1080),(1366,768),(1024,700),(900,600),(810,750),(380,800),(1440,900)]:
  page.set_viewport_size({'width':w,'height':h})
  page.wait_for_timeout(150)
  metrics=val("[document.documentElement.scrollWidth,document.documentElement.scrollHeight,Math.round($('.scroll').getBoundingClientRect().width),Math.round($('.scroll').getBoundingClientRect().height)]")
  print(w,h,metrics)
  if w in (2560,1366,1440):page.screenshot(path={2560:'private/large.png',1366:'private/laptop.png',1440:'preview.png'}[w])
  assert metrics[0]<=w and (w<=880 or metrics[1]<=h+1) and metrics[3]>120
 page.locator('#help').click()
 assert page.locator('.rule').count()==15
 click('close')
 click('do-2');wait()
 page.locator('.row .arrowpick').first.click()
 page.select_option('#targetFormat','us')
 click('stageFormat');wait()
 assert val("changes().edited.get('0,1')")=='05/01/2026' and val('changes().edited.size')==18
 click('format-amount');page.select_option('#targetFormat','eu')
 page.wait_for_timeout(250);page.screenshot(path='formats.png')
 click('stageFormat');wait()
 assert val("changes().edited.get('2,4')")=='1.240,00'
 page.locator('#settings').click();page.select_option('#language','zh');page.locator('#backup').uncheck();click('prefs')
 assert val("lang==='zh'&&db.name==='Payments_May.csv'&&changes().edited.size===34")
 click('undo')
 assert val("changes().edited.size===18")
 click('format-amount');page.select_option('#targetFormat','fixedGroup');assert page.locator('[data-act=stageFormat]').is_disabled();click('useFormat');wait()
 assert val("changes().edited.size===18")
 click('final');save('confirm',root/'clean.csv')
 r=list(csv.reader((root/'clean.csv').read_text(encoding='utf-8-sig').splitlines()))
 assert r[1][1]=='05/01/2026' and r[3][4]=='1,240.00'
 page.reload()
 assert val("lang==='zh'")
 page.locator('#settings').click();page.select_option('#language','en');click('prefs')
 src=root/'mixed.csv'
 data=[['客户编号','Customer Name','交易日期','Amount','Email','是否启用','Note'],['001','Wang','03/04/2026','1,234','hello','是','ＡＢ１２'],['002','N/A','2025/02/29','1,2,3','JOE@EXAMPLE.COM','no','x'],['003','May','May 23, 2026','1.234,56','','TRUE',''],['004','John','23/05/2026','12 345.49','john@example.com','否',''],['005','Amy','2026年3月1日','($4,567.89)','amy@example.com','1',''],['','','','','','','']]
 with src.open('w',encoding='utf-8',newline='') as f:csv.writer(f).writerows(data)
 page.locator('#upload').set_input_files(src);wait()
 kinds=set(val('db.issues.map(g=>g.kind)'))
 assert {'missing','badDate','badMoney','badEmail','ambiguous','width','bool','blank','nulls','date','email','amount'}<=kinds,kinds
 click('format-date');page.select_option('#sourceFormat','uk');page.select_option('#targetFormat','iso');click('stageFormat');wait()
 assert val("changes().edited.get('0,2')")=='2026-04-03'
 click('format-amount');page.select_option('#sourceFormat','us');page.select_option('#targetFormat','fixedGroup');click('stageFormat');wait()
 assert val("changes().edited.get('0,3')")=='1,234.00'
 click('auto')
 page.wait_for_selector('#modal[open]')
 assert val("active.kind==='blank'")
 click('approve');wait();click('approve');wait()
 assert val("changes().edited.get('0,6')==='AB12'&&changes().edited.get('1,5')==='FALSE'&&changes().edited.get('1,1')===''")
 assert val("changes().affected.size===3")
 save('issues',root/'issues.csv')
 assert len(list(csv.reader((root/'issues.csv').read_text(encoding='utf-8-sig').splitlines())))==5
 click('final');save('confirm',root/'mixed-out.csv')
 r=list(csv.reader((root/'mixed-out.csv').read_text(encoding='utf-8-sig').splitlines()))
 assert len(r)==6 and r[2][2]=='2025/02/29' and r[3][3]=='1,234.56' and r[4][3]=='12,345.49' and r[5][3]=='($4,567.89)'
 assert val("moneyOut('12345678901234567890.9999','auto','fixedGroup')")== '12,345,678,901,234,567,890.9999'
 assert val("Object.keys(dateFormats).every(k=>readDate(dateOut(['2026','05','23'],k),'auto').join('-')==='2026-05-23')")
 assert val("Object.keys(amountFormats).every(k=>moneyOut(moneyOut('12345.60','auto',k),'auto','plain')==='12345.60')")
 assert not errors,errors
 print('PASS formats, language persistence, preview, review-only flags, mixed-language CSV, issue export, precision')
 b.close()
