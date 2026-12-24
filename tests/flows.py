from pathlib import Path
from playwright.sync_api import sync_playwright
import csv,tempfile,openpyxl,io,sys
from openpyxl.styles import Font
with tempfile.TemporaryDirectory() as td, sync_playwright() as p:
 root=Path(td)
 b=p.chromium.launch()
 page=b.new_page(viewport={'width':1440,'height':930},offline=True,accept_downloads=True)
 errors=[]
 page.on('pageerror',lambda e:errors.append(str(e)))
 page.set_default_timeout(6000)
 page.goto(Path('dist/RowCheck.html').resolve().as_uri())
 page.locator('#settings').click();page.select_option('#language','zh');page.locator('[data-act=prefs]').click()
 page.locator('#settings').click();page.locator('[data-act=demo-zh]').click()
 def val(s):return page.evaluate(s)
 def click(s):page.locator('[data-act="'+s+'"]').first.click()
 def wait():
  for _ in range(200):
   if val('!busy'):return
   page.wait_for_timeout(50)
  raise RuntimeError('Timed out')
 def save(s,p):
  with page.expect_download() as dl:click(s)
  dl.value.save_as(p);wait()
 assert val('[db.rows.length,db.issues.length,changes().affected.size]')==[16,6,13]
 click('do-1')
 assert page.locator('.pill.busy').count()==1
 wait()
 assert val('changes().edited.size')==3
 click('undo')
 assert val('changes().edited.size')==0
 page.locator('[data-pick="1"]').check()
 page.locator('[data-pick="2"]').check()
 click('batch');wait()
 assert val('changes().edited.size')==5
 click('compare')
 assert page.locator('tbody').count()==2
 page.evaluate("document.querySelector('#toast').className=''")
 page.wait_for_timeout(300)
 page.screenshot(path='compare.png',full_page=True)
 click('auto')
 page.wait_for_selector('#modal[open]')
 assert val('active.kind')=='conflict'
 page.locator('input[name=standard]').first.check()
 click('approve')
 wait()
 assert val('active.kind')=='dup'
 click('approve');wait()
 assert val('[changes().logs.length,changes().deleted.size,changes().affected.size]')==[11,1,0]
 click('final');click('close')
 assert val('!finished')
 click('final');save('confirm',root/'clean.csv')
 assert val('finished')
 out=list(csv.reader((root/'clean.csv').read_text(encoding='utf-8-sig').splitlines()))
 assert len(out)==16 and out[4][3]==out[1][3] and out[2][1]=='2026-05-02' and out[3][4]=='1240.00' and out[5][-1]=='yichen@example.com'
 save('log',root/'log.csv')
 assert len(list(csv.reader((root/'log.csv').read_text(encoding='utf-8-sig').splitlines())))==12
 save('report',root/'report.html')
 assert '15' in (root/'report.html').read_text(encoding='utf-8')
 page.evaluate("document.querySelector('#toast').className=''")
 page.wait_for_timeout(300)
 page.screenshot(path='results.png')
 print('PASS single, undo, batch, compare, manual review, cancel, CSV, log, chart')
 w=openpyxl.Workbook();sh=w.active;sh.title='Example'
 sh.append(['customer_id','customer_name','Date','Account','Status','Formula'])
 sh.append([45,' Mark ','2024/2/29','a@EXAMPLE.com',' clean ','=A2+1'])
 sh['E2'].font=Font(bold=True)
 sh.append([46,'Mary','2025/2/29','b@example.com','x','=A3+1'])
 w.create_sheet('Keep')['A1']=' Other '
 src=root/'in.xlsx';w.save(src)
 with page.expect_download() as backup:
  page.locator('#upload').set_input_files(src)
 backup.value.save_as(root/'backup.xlsx')
 assert (root/'backup.xlsx').read_bytes()==src.read_bytes()
 wait()
 assert val('db.sheet')=='Example'
 click('auto');wait();click('final');save('confirm',root/'out.xlsx')
 w2=openpyxl.load_workbook(root/'out.xlsx')
 a=w2.active
 assert a['A2'].value==45 and a['B2'].value=='Mark' and a['C2'].value=='2024-02-29' and a['C3'].value=='2025/2/29'
 assert a['D2'].value=='a@example.com' and a['E2'].font.bold and a['E2'].value=='clean' and a['F2'].value=='=A2+1' and w2['Keep']['A1'].value==' Other '
 print('PASS XLSX backup, text, leap day, invalid date retained, numbers, formatting, formula, second worksheet')
 page.locator('#settings').click();page.locator('#backup').uncheck();page.locator('#ding').uncheck();click('prefs')
 src=root/'quoted.csv'
 orig=b'\xef\xbb\xbfID;Name;Date\r\n001;" A;\n""X"" ";2025/1/1\r\n002;=2+5;2025/3/1\r\n'
 src.write_bytes(orig);page.locator('#upload').set_input_files(src);wait()
 assert val("db.rows[0][1]")==' A;\n"X" '
 click('auto');wait();click('final');save('confirm',root/'quoted-out.csv')
 assert (root/'quoted-out.csv').read_bytes()==orig.replace(b' A;',b'A;').replace(b'""X"" ',b'""X""').replace(b'2025/1/1',b'2025-01-01').replace(b'2025/3/1',b'2025-03-01')
 assert src.read_bytes()==orig
 print('PASS BOM, semicolon, escaped quotes, multiline, leading zeroes, no automatic write')
 assert not errors,errors
 b.close()
