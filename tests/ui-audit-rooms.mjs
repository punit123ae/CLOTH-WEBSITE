// Local audit of the hero, rooms and account/discount screens with synthetic images. Not part of npm test.
// Run: NODE_PATH=$(npm root -g) node tests/ui-audit-rooms.mjs [outDir]
import {server,env,BASE,out,CONTRAST,chromium} from './ui-audit.mjs';
import {seedSceneFixture} from './scene-fixture.mjs';
import {writeFileSync} from 'node:fs';
await seedSceneFixture(env);
const findings=[],errors=[],br=await chromium.launch();
for(const w of [1440,390]){
 const c=await br.newContext({viewport:{width:w,height:w>500?900:844},reducedMotion:'reduce'}),p=await c.newPage();
 await p.route(/pexels/,r=>r.abort());
 p.on('pageerror',e=>errors.push(w+' '+e.message));p.on('response',r=>{if(r.status()>=400&&!/pexels/.test(r.url()))errors.push(w+' '+r.status()+' '+r.url())});
 const audit=async name=>{try{await p.waitForTimeout(900);const bad=await p.evaluate(CONTRAST);const wide=await p.evaluate('document.documentElement.scrollWidth>innerWidth+1');const broken=await p.evaluate(()=>[...document.images].filter(i=>i.complete&&!i.naturalWidth&&i.getBoundingClientRect().width>2&&!/pexels/.test(i.src)).map(i=>i.src.slice(0,80)));findings.push({name:name+'-'+w,wide,broken,bad});await p.screenshot({path:`${out}/${name}-${w}.png`})}catch(e){errors.push(name+' '+e.message)}};
 const step=async(name,fn)=>{try{await fn();await audit(name)}catch(e){errors.push(w+' '+name+' '+e.message.split('\n')[0])}};
 await step('hero',async()=>{await p.goto(BASE+'/#home');await p.waitForLoadState('networkidle')});
 await step('hanging',async()=>{await p.evaluate(()=>document.querySelector('#rail').scrollIntoView())});
 await step('wardrobe',async()=>{await p.goto(BASE+'/wardrobe');await p.waitForLoadState('networkidle')});
 await step('fitting',async()=>{await p.goto(BASE+'/fitting-room');await p.waitForLoadState('networkidle')});
 await step('product',async()=>{await p.goto(BASE+'/');await p.waitForLoadState('networkidle');await p.evaluate(()=>detail({...products.find(x=>!x.id.startsWith('demo-')),fit:'Relaxed fit.',size_guide:'M: chest 100 cm',care:'Cold wash.'}))});
 await step('wishlist',async()=>{await p.evaluate(()=>{saved=products.slice(0,2).map(x=>x.id);persist();showWishlist()})});
 await step('signin',async()=>{await p.evaluate(()=>{modal.close();account()})});
 await step('forgot',async()=>{await p.evaluate(()=>forgotPassword())});
 await step('recover',async()=>{await p.evaluate(()=>recoverGuestOrder())});
 await step('profile',async()=>{await p.evaluate(async e=>{await api('session');session=await api('register',{email:e,password:'synthetic-fixture-password'});await loadStore();await profilePage()},'rooms'+w+'@example.test');await p.getByRole('heading',{name:'Saved addresses'}).waitFor()});
 await step('discount-checkout',async()=>{env.db.exec("UPDATE settings SET value='cod' WHERE key='checkout'; INSERT OR IGNORE INTO discounts(id,code,kind,value,created) VALUES('d1','TEST10','percent',10,1)");await p.evaluate(async()=>{await loadStore();const x=products.find(y=>!y.id.startsWith('demo-'));bag=[{id:x.id,size:'M',qty:1}];persist();await checkout()});await p.getByLabel('State / union territory').selectOption('Maharashtra');await p.getByLabel('Postal code').fill('411001');await p.getByLabel('Discount code (optional)').fill('TEST10');await p.getByRole('button',{name:'Apply code'}).click();await p.getByText('TEST10 applied.').waitFor({timeout:8000});await p.getByText('Total to pay on delivery').scrollIntoViewIfNeeded()});
 await step('guest-recovery',async()=>{await p.evaluate(async()=>{await api('logout',{});session=await api('session');session=await api('guest/start',{});const x=products.find(y=>!y.id.startsWith('demo-'));bag=[{id:x.id,size:'M',qty:1}];persist();await checkout()});await p.getByLabel('State / union territory').selectOption('Maharashtra');await p.getByLabel('Postal code').fill('411001');for(const [l,v] of [['Full name','Fixture'],['Street address','Synthetic'],['City','Pune'],['Phone','0000000000']])await p.getByLabel(l).fill(v);await p.getByText('Total to pay on delivery').waitFor();await p.getByRole('button',{name:'Place order — cash on delivery'}).click();await p.getByRole('button',{name:'Show my recovery code'}).click();await p.locator('.recovery output').filter({hasText:'-'}).waitFor()});
 await step('admin-discounts',async()=>{await p.goto(BASE+'/admin');await p.waitForLoadState('networkidle');await p.evaluate(async t=>{await api('session');const s=await api('setup-status');if(s.available)await api('setup',{email:'owner@example.test',password:'synthetic-fixture-password',token:t});else await api('login',{email:'owner@example.test',password:'synthetic-fixture-password'})},'test-only-secret-not-for-deployment');await p.goto(BASE+'/admin#discounts');await p.reload();await p.waitForLoadState('networkidle');await p.evaluate(()=>go('discounts'));await p.getByText('TEST10').waitFor()});
 await step('admin-inventory',async()=>{await p.evaluate(()=>go('inventory'))});
 await c.close();
}
writeFileSync(out+'/findings.json',JSON.stringify({findings,errors},null,1));
for(const f of findings)console.log(f.name,'wide',f.wide,'broken',f.broken.length,'low',f.bad.length,f.bad.slice(0,5).map(b=>b.text+' '+b.ratio+' '+b.sel).join(' | '));
console.log(errors);await br.close();server.close();
