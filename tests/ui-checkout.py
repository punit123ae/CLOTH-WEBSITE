# Browser check of checkout, history and admin. Needs Python Playwright. Run: python3 tests/ui-checkout.py
import subprocess,time,sys
from playwright.sync_api import sync_playwright
SERVER="""import {createServer} from 'node:http';import worker from './src/worker.mjs';import {environment} from './tests/adapter.mjs';
const e=environment();createServer(async(q,s)=>{const b=[];for await(const c of q)b.push(c);const r=await worker.fetch(new Request('http://127.0.0.1:8791'+q.url,{method:q.method,headers:q.headers,body:b.length?Buffer.concat(b):undefined}),e);s.writeHead(r.status,Object.fromEntries(r.headers));s.end(Buffer.from(await r.arrayBuffer()))}).listen(8791)"""
server=subprocess.Popen(['node','--input-type=module','-e',SERVER]);time.sleep(1.5)
try:
  with sync_playwright() as p:
    br=p.chromium.launch()
    for width,n in ((1440,1),(390,2)):
      errors=[]
      def page(path):
        c=br.new_context(viewport={'width':width,'height':900});g=c.new_page();g.on('pageerror',lambda e:errors.append(str(e)));g.goto('http://127.0.0.1:8791'+path);g.wait_for_load_state('networkidle');return g
      a=page('/admin')
      if n==1:
        a.evaluate("""async()=>{await api('session');const x=await api('setup',{email:'owner@example.test',password:'synthetic-fixture-password',token:'test-only-secret-not-for-deployment'});}""")
        a.reload();a.wait_for_load_state('networkidle')
        a.evaluate("""async()=>{await api('admin/settings',{checkout:'cod'});await api('admin/product',{name:'Synthetic shirt',collection:'rail',price:10000,color:'#123456',kind:'shirt',stock:{M:8},active:true,description:'Fixture',image:''});await api('admin/shipping',{fee:700,cod_fee:300})}""")
      else:
        a.evaluate("async()=>{await api('session');await api('login',{email:'owner@example.test',password:'synthetic-fixture-password'})}")
      g=page('/')
      g.evaluate(f"""async()=>{{session=await api('register',{{email:'buyer{n}@example.test',password:'synthetic-fixture-password'}});await loadStore();bag=[{{id:products[0].id,size:'M',qty:1}}];persist();checkout()}}""")
      g.get_by_label('State / union territory').select_option('Maharashtra')
      g.get_by_label('Postal code').fill('411001')
      for label,value in (('Full name','Fixture'),('Street address','Synthetic'),('City','Pune'),('Phone','0000000000')): g.get_by_label(label).fill(value)
      g.get_by_text('Cash on delivery charge').wait_for(timeout=8000)
      g.get_by_role('button',name='Place order — cash on delivery').click()
      g.get_by_text('Order placed').first.wait_for(timeout=8000)
      g.get_by_role('button',name='View orders').click()
      g.get_by_text('Order progress').first.wait_for(timeout=8000)
      wide=g.evaluate("document.documentElement.scrollWidth>innerWidth")
      a.goto('http://127.0.0.1:8791/admin');a.wait_for_load_state('networkidle')
      a.locator('a:visible,button:visible').filter(has_text='Orders').last.click()
      a.locator('table button').first.click()
      a.get_by_role('button',name='Update tracking').wait_for(timeout=8000)
      a.get_by_label('Courier name').fill('Test courier');a.get_by_label('Tracking number').fill('T1')
      a.get_by_role('button',name='Update tracking').click();a.get_by_text('Saved').first.wait_for(timeout=8000)
      print(width,'errors:',errors,'page overflow:',wide)
      if errors or wide: sys.exit(1)
    br.close()
finally: server.kill()
