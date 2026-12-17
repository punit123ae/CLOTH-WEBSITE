// Seeded walkthrough for the local audit. Run: NODE_PATH=$(npm root -g) node tests/ui-audit-walk.mjs [outDir]
import {server,BASE,out,CONTRAST,chromium} from './ui-audit.mjs';
const T='test-only-secret-not-for-deployment',findings=[],errors=[];
const br=await chromium.launch();
const mk=async(w,h=900,extra={})=>{const c=await br.newContext({viewport:{width:w,height:h},...extra}),p=await c.newPage();p.on('pageerror',e=>errors.push(w+' '+e.message));p.on('console',m=>{if(m.type()==='error'&&!/Failed to load resource/.test(m.text()))errors.push(w+' console '+m.text())});p.on('response',r=>{if(r.status()>=400&&!/pexels/.test(r.url()))errors.push(w+' '+r.status()+' '+r.url())});return p};
const audit=async(p,name)=>{await p.waitForTimeout(1300);const bad=await p.evaluate(CONTRAST),wide=await p.evaluate('document.documentElement.scrollWidth>innerWidth+1');findings.push({name,wide,bad:bad,n:bad.length});await p.screenshot({path:`${out}/${name}.png`})};
// seed
const a=await mk(1440);await a.goto(BASE+'/admin');await a.waitForLoadState('networkidle');
await a.evaluate(async t=>{await api('session');await api('setup',{email:'owner@example.test',password:'synthetic-fixture-password',token:t})},T);await a.reload();await a.waitForLoadState('networkidle');
await a.evaluate(async()=>{await api('admin/settings',{checkout:'cod'});for(const [n,k,c] of [['Synthetic linen shirt','shirt','#7a5a3a'],['Synthetic wide trouser','trouser','#2b3a4a']])await api('admin/product',{name:n,collection:'rail',price:249900,color:c,kind:k,stock:{M:8,L:4},active:true,description:'Fixture',image:''})});
const WIDTHS=[[1440,900],[820,1100],[390,844],[844,390]];
for(const [w,h] of WIDTHS){
 const g=await mk(w,h);await g.goto(BASE+'/');await g.waitForLoadState('networkidle');
 await g.evaluate(async n=>{session=await api('register',{email:'buyer'+n+'@example.test',password:'synthetic-fixture-password'});await loadStore();bag=[{id:products[0].id,size:'M',qty:2}];persist();showBag()},w);
 await audit(g,`bag-${w}`);
 await g.evaluate('checkout()');await g.getByLabel('State / union territory').selectOption('Maharashtra');await g.getByLabel('Postal code').fill('411001');
 for(const [l,v] of [['Full name','Fixture'],['Street address','Synthetic'],['City','Pune'],['Phone','0000000000']])await g.getByLabel(l).fill(v);
 await g.getByText('Cash on delivery charge').waitFor({timeout:8000});await audit(g,`checkout-${w}`);
 await g.getByLabel('Postal code').fill('110001');await g.waitForTimeout(900);await audit(g,`checkout-unavail-${w}`);
 await g.getByLabel('State / union territory').selectOption('Maharashtra');await g.getByLabel('Postal code').fill('411001');await g.getByText('Cash on delivery charge').waitFor({timeout:8000});
 await g.getByRole('button',{name:'Place order — cash on delivery'}).click();await g.getByText('Order placed').first().waitFor({timeout:8000});await audit(g,`placed-${w}`);
 await g.getByRole('button',{name:'View orders'}).click();await g.getByText('Order progress').first().waitFor({timeout:8000});await audit(g,`orders-placed-${w}`);
 // admin drives order to delivered
 const id=await g.evaluate(async()=>(await api('orders'))[0].id);
 await a.evaluate(async id=>{for(const s of ['confirmed','packed','shipped','out_for_delivery','delivered'])await api('admin/tracking',{order:id,leg:'order',ref:'',stage:s,courier:s==='shipped'?'Test courier':'',number:s==='shipped'?'TC123':'',url:s==='shipped'?'https://example.com/track/TC123':''})},id);
 await g.evaluate('orders()');await g.getByText('Order progress').first().waitFor();await audit(g,`orders-delivered-${w}`);
 await g.getByRole('button',{name:'Request return / exchange'}).first().click();await audit(g,`return-form-${w}`);
 await g.getByRole('button',{name:'Submit request'}).click();await g.waitForTimeout(800);await g.evaluate('orders()');await g.getByText('Order progress').first().waitFor();await audit(g,`orders-return-${w}`);
 const ids=await g.evaluate(async()=>{const h=await api('returns');return h.rows.map(r=>r.id)});
 await a.evaluate(async([ids])=>{for(const id of ids)await api('admin/return-status',{id,status:'approved'})},[ids]);
 await g.evaluate('orders()');await g.getByText('Order progress').first().waitFor();await audit(g,`orders-approved-${w}`);
 await g.evaluate('notifications()');await g.getByText('Mark all as read').waitFor();await audit(g,`notifications-${w}`);
 // guest
 {const q=await mk(w,h);await q.goto(BASE+'/');await q.waitForLoadState('networkidle');await q.evaluate(async()=>{await loadStore();bag=[{id:products[0].id,size:'M',qty:1}];persist();showBag()});await q.getByRole('button',{name:'Checkout'}).click();await audit(q,`guest-choice-${w}`);await q.getByRole('button',{name:'Continue as guest'}).click();await q.getByLabel('Full name').waitFor();await audit(q,`guest-checkout-${w}`)}
 // admin
 const m=await mk(w,h);await m.goto(BASE+'/admin');await m.waitForLoadState('networkidle');
 await m.evaluate(async()=>{await api('login',{email:'owner@example.test',password:'synthetic-fixture-password'})});await m.reload();await m.waitForLoadState('networkidle');await audit(m,`admin-home-${w}`);
 if(await m.locator('a:visible,button:visible').filter({hasText:/^\s*Orders\s*$/}).first().count()){await m.locator('a:visible,button:visible').filter({hasText:/^\s*Orders\s*$/}).first().evaluate(n=>n.click());await m.waitForTimeout(400);const row=m.locator('tbody tr').first();if(await row.count()){await row.click();await m.waitForTimeout(700);await audit(m,`admin-order-drawer-${w}`);await m.keyboard.press('Escape')}}
 for(const label of ['Orders','Returns','Payments','Delivery','Shipping','Products','AI Studio']){const l=m.locator('a:visible,button:visible').filter({hasText:new RegExp('^\\s*'+label+'\\s*$')}).first();if(await l.count()){await l.evaluate(n=>n.click());await m.waitForTimeout(500);await audit(m,`admin-${label.replace(' ','')}-${w}`)}}
}
import {writeFileSync} from 'node:fs';writeFileSync(out+'/findings.json',JSON.stringify({findings,errors},null,1));
const seen=new Set();for(const f of findings){console.log(f.name,'wide:',f.wide,'low:',f.n);for(const b of f.bad){const k=b.text+b.sel;if(seen.has(k))continue;seen.add(k);console.log('   ',f.name,'|',b.text,'|',b.ratio+'/'+b.need,'|',b.size+'px','|',b.sel)}}
console.log('errors',errors);await br.close();server.close();
