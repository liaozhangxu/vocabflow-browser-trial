import http.server,threading,tempfile,shutil,re
from pathlib import Path
from playwright.sync_api import sync_playwright,expect
with tempfile.TemporaryDirectory() as td,sync_playwright() as p:
 root=Path(td);shutil.copytree('.',root,dirs_exist_ok=True,ignore=shutil.ignore_patterns('.git'))
 # Isolated session fixture; exercise production chooser, UI, storage and worker.
 h=root/'index.html';h.write_text(h.read_text().replace('\nboot();',"""\nentitlement='shard-test';lastSaved=localStorage.getItem(key+'.'+entitlement);db=lastSaved?JSON.parse(lastSaved):{sessions:[]};render();"""))
 class Handler(http.server.SimpleHTTPRequestHandler):
  def log_message(self,*a):pass
 server=http.server.ThreadingHTTPServer(('127.0.0.1',0),lambda *a,**kw:Handler(*a,directory=td,**kw));threading.Thread(target=server.serve_forever,daemon=True).start()
 for engine,device in [(p.chromium,'Pixel 7'),(p.webkit,'iPhone 13 Mini')]:
  b=engine.launch(**({'executable_path':engine.executable_path} if engine.name=='webkit' else {}));c=b.new_context(**{k:v for k,v in p.devices[device].items() if k!='default_browser_type'});g=c.new_page();g.goto('http://127.0.0.1:'+str(server.server_port)+'/');g.wait_for_function('navigator.serviceWorker.controller !== null')

  g.get_by_text('我知道了',exact=True).click()
  g.get_by_role('button',name='设置',exact=True).click();g.select_option('#fontSize','large');g.check('#darkMode')
  assert g.evaluate("document.documentElement.dataset.theme==='dark'")
  g.evaluate("setPreference({lastBackup:Date.now()-8*86400000});tab='测评中心';render()")
  expect(g.get_by_text('关闭本次提醒',exact=True)).to_be_visible();g.get_by_text('关闭本次提醒',exact=True).click()
  g.locator('#featurePreview').click();expect(g.get_by_role('heading',name='英语研习室能做什么')).to_be_visible()
  g.get_by_text('关闭展示',exact=True).click()
  payload=g.evaluate("JSON.stringify({format:'VocabFlow/1',license:entitlement,sessions:db.sessions,preferences:preferences(),extras:{plan:{days:30}}})")
  g.evaluate("async s=>{await restore(new File([s],'backup.json'));}",payload)
  assert g.evaluate("preferences().dark && preferences().guide && vfExtraRead().plan.days===30")
  print(device,'PASS settings / reminder / guide / showcase / extended restore',flush=True);b.close()
