"""Local browser checks. GAS is intercepted; no Internet requests."""
import json, subprocess, time
from urllib.parse import unquote
from pathlib import Path
from playwright.sync_api import sync_playwright
root=Path(__file__).resolve().parents[1]
srv=subprocess.Popen(['npm','run','preview','--','--host','127.0.0.1'],cwd=root,stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)
BASE='http://127.0.0.1:4173/keikamotsutake/'
try:
 time.sleep(2)
 with sync_playwright() as p:
  b=p.chromium.launch(args=['--no-sandbox'])
  sent=[]
  def route(r):
   if r.request.url.startswith('https://script.google.com/'):
    assert r.request.method=='POST'
    sent.append(r.request.post_data_json)
    r.fulfill(status=200,headers={'access-control-allow-origin':'*','content-type':'application/json'},body=json.dumps({'result':'OK','saved':True}))
   elif r.request.url.startswith(BASE): r.continue_()
   else: r.abort()
  for width,height in [(390,844),(1280,800)]:
   c=b.new_context(viewport={'width':width,'height':height},timezone_id='America/Los_Angeles')
   c.route('**/*',route)
   c.add_init_script("window.testNow=Date.parse('2026-12-28T00:00:00+09:00');Date.now=()=>window.testNow;")
   page=c.new_page()
   page.goto(BASE)
   page.get_by_role('heading',name='緊急配送の見積相談（メール返信）').wait_for()
   assert '緊急軽貨物配送' in page.title()
   assert page.locator('h1:visible').count()==1
   assert page.locator('input[type=tel]').count()==0
   assert page.locator('a[href^="tel:"]').count()==0
   assert page.evaluate('document.documentElement.scrollWidth<=window.innerWidth')
   if width>=1280:
    hero=page.locator('[aria-label="年末年始の緊急配送"]').bounding_box()
    estimator=page.locator('#campaign-estimator').bounding_box()
    contact=page.locator('#estimate-contact').bounding_box()
    assert hero['x']+hero['width']<=estimator['x'] and abs(hero['y']-estimator['y'])<5
    assert contact['y']+contact['height']<=height
    assert page.locator('h1:visible').evaluate("(el)=>parseFloat(getComputedStyle(el).fontSize)")>=42
   else:
    hero=page.locator('[aria-label="年末年始の緊急配送"]').bounding_box()
    estimator=page.locator('#campaign-estimator').bounding_box()
    assert estimator['y']>=hero['y']+hero['height']
   page.locator('input[type=number]').fill('350')
   assert '81,200' in page.locator('[aria-live=polite]').inner_text()
   assert page.locator('input[name=campaign-load]:checked').count()==0
   page.locator('input[name=campaign-load][value=small]').check()
   line=unquote(page.locator('#estimate-contact a').nth(1).get_attribute('href'))
   assert 'oaMessage/@822ashrr/' in line and '350km' in line and '81,200円' in line and '小口' in line
   if width==390:
    page.locator('input[name=email]').fill('test@example.invalid')
    page.get_by_text('荷物・配送の詳細（すべて任意）',exact=True).click()
    page.locator('input[name=origin]').fill('TEST A')
    page.locator('input[name=destination]').fill('TEST B')
    page.locator('textarea[name=cargoDetail]').fill('TEST BOX')
    page.locator('input[name=cargoCount]').fill('1')
    page.locator('input[name=cargoDimensions]').fill('30×40×20cm')
    page.locator('input[name=cargoWeight]').fill('5kg')
    page.locator('input[name=preferredDate]').fill('TEST DATE')
    page.locator('input[name=consent]').check()
    page.get_by_role('button',name='見積相談を送信する').click()
    page.get_by_role('status').wait_for()
    assert len(sent)==1 and sent[0]['email']=='test@example.invalid' and sent[0]['phone']=='' and sent[0]['estimatedFare']==81200 and sent[0]['receptionType']=='見積依頼'
   if width==1280:
    page.locator('input[name=campaign-load][value=full]').check()
    page.locator('#estimate-contact a').first.click()
    page.locator('input[name=email]').fill('minimal@example.invalid')
    page.locator('textarea[name=memo]').fill('OPTIONAL NOTE')
    page.locator('input[name=consent]').check()
    page.get_by_role('button',name='見積相談を送信する').click()
    page.get_by_role('status').wait_for()
    assert len(sent)==2 and sent[1]['email']=='minimal@example.invalid' and sent[1]['cargoSize']=='ほぼ満載' and sent[1]['estimatedFare']=='' and sent[1]['origin']=='' and 'OPTIONAL NOTE' in sent[1]['memo']
   for path in ['request/','request/?mode=order','simulator/','driver/','delivery/','driver-entry/','faq/','?page=vehicle','?page=pre-open']:
    page.goto(BASE+path)
    page.get_by_role('heading',name='緊急配送の見積相談（メール返信）').wait_for()
    assert page.locator('input[type=tel]').count()==0
   page.goto(BASE+'?page=privacy')
   page.get_by_role('heading',name='プライバシーポリシー').first.wait_for()
   assert page.locator('form').count()==0
   page.goto(BASE)
   page.get_by_role('heading',name='緊急配送の見積相談（メール返信）').wait_for()
   page.evaluate("window.testNow=Date.parse('2027-01-04T00:00:00+09:00')")
   page.get_by_text('ただいま新規のご依頼の',exact=False).first.wait_for()
   assert page.locator('input[name=email]').count()==0
   assert '緊急軽貨物配送' not in page.title()
   c.close()
  assert len(sent)==2
  print('Browser PASS: mobile + desktop, 9 deep links, legal, live expiry, two mocked GAS payloads.')
  b.close()
finally:
 srv.terminate();srv.wait(timeout=10)
