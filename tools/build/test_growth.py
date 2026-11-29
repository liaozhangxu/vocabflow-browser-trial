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
  g.get_by_text('我的成长',exact=True).first.click();expect(g.locator('.vf-map span')).to_have_count(18)
  g.get_by_text('保存周报图片',exact=True).click();expect(g.locator('dialog[open] img')).to_be_visible();g.get_by_text('关闭',exact=True).last.click()
  g.get_by_text('模考',exact=True).first.click();g.get_by_text('开始限时模考',exact=True).click();answer.click();g.reload();expect(answer).to_be_visible()
  assert g.evaluate("validateBackup({format:'VocabFlow/1',license:entitlement,sessions:db.sessions}).sessions.at(-1).rows.length===1")
  g.evaluate("active().id-=1200001;examTick()");expect(g.get_by_role('heading',name='模考报告')).to_be_visible()
  g.evaluate("""()=>{
   const first=db.sessions[0];first.rows.forEach((r,i)=>{const q=byId.get(r.id);r.choice=i<3?(q.correct+1)%q.count:q.correct;r.ok=i>=3;});
   db.sessions=[first];save();tab='错题本';render();
  }""")
  expect(g.get_by_text('重练本题',exact=True)).to_have_count(3)
  for j in range(3):
   g.get_by_text('只重做错题',exact=True).click()
   for k in range(3):
    expect(answer).to_be_visible();idx=g.evaluate('byId.get(document.querySelector("[data-cmd=answer]").dataset.value.split(":")[0]).correct');g.locator('[data-cmd=answer]').nth(idx).click()
    # Individual practice answers use the existing feedback alert.
   expect(g.get_by_role('heading',name='错题本',exact=True)).to_be_visible()
  assert g.evaluate('unresolved().length')==0
  g.evaluate("tab='测评中心';render()");start.click()
  for k in range(12):answer.click()
  expect(g.get_by_role('heading',name='复测对比')).to_be_visible()
  g.get_by_text('保存成绩海报',exact=True).click();expect(g.locator('dialog[open] img')).to_be_visible()
  payload=g.evaluate("JSON.stringify({format:'VocabFlow/1',license:entitlement,sessions:db.sessions})")
  new=b.new_context(**{k:v for k,v in p.devices[device].items() if k!='default_browser_type'});h2=new.new_page();h2.goto(g.url)
  h2.evaluate("async s=>{await restore(new File([s],'backup.json'));tab='我的成长';render()}",payload)
  expect(h2.locator('.vf-map .lit').first).to_be_visible();assert h2.evaluate('[unresolved().length,reports().length]')==g.evaluate('[unresolved().length,reports().length]')
  print(device,'PASS growth, images, 3 errors and mastery removal, comparison, mock resume, deadline, restore in clean context',flush=True);b.close()
