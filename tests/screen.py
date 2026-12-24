from playwright.sync_api import sync_playwright
from pathlib import Path
with sync_playwright() as p:
 b=p.chromium.launch()
 page=b.new_page(viewport={'width':1440,'height':930},offline=True)
 page.on('pageerror',lambda e: print(e))
 page.on('console',lambda e: print(e.text[:150]) if e.type=='error' else None)
 page.goto(Path('dist/RowCheck.html').resolve().as_uri())
 page.screenshot(path='preview.png',full_page=True)
 print(page.title())
 b.close()
