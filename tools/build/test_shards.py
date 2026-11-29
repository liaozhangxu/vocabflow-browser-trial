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
  start=g.get_by_text('开始快速测评',exact=True);expect(start).to_be_visible();assert g.evaluate("caches.open('vf-question-files-v1').then(c=>c.keys()).then(a=>a.length)") == 0
  # Force a first download failure on the server.
  directory=root/'question-bank';directory.rename(root/'suspended')
  try:start.click();expect(g.get_by_text('重试下载',exact=True)).to_be_visible()
  finally:(root/'suspended').rename(directory)
  g.get_by_text('重试下载',exact=True).click();answer=g.locator('[data-cmd=answer]').first;expect(answer).to_be_visible()
  if engine.name=='chromium':
   c.set_offline(True);g.reload();expect(answer).to_be_visible();answer.click();expect(g.get_by_text('重试下载',exact=True)).to_be_visible();c.set_offline(False);g.get_by_text('重试下载',exact=True).click();n=11
  else:n=12
  for i in range(n):answer.click()
  expect(g.get_by_role('heading',name='英语理解能力报告')).to_be_visible(timeout=20000)
  print(device,'PASS report/retry',flush=True);b.close()
