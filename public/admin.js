'use strict';
let state={products:[],orders:[],customers:[],sales:[],extras:false},page='dashboard',range=30,metric='value',view='grid';
const root=$('#adminContent'),ed=$('#editor'),eb=$('#editorBody'),COLLECTIONS=['seasonal','lookbook','studio','rail'],LOW=3;
const FLOW={placed:['processing','cancelled'],processing:['shipped','cancelled'],shipped:['delivered'],delivered:[],cancelled:[]};
try{view=localStorage.getItem('ff-admin-view')||'grid';document.body.classList.toggle('mini',localStorage.getItem('ff-admin-mini')==='1')}catch{}
const remember=(k,v)=>{try{localStorage.setItem(k,v)}catch{}};

/* ---------- helpers ---------- */
const ICONS={discounts:'M3 12l9-9h9v9l-9 9zM16 8h.01',dashboard:'M3 3h8v8H3zM13 3h8v5h-8zM13 10h8v11h-8zM3 13h8v8H3z',analytics:'M4 20V10M10 20V4M16 20v-7M22 20H2',orders:'M6 7h12l1 14H5zM9 10V6a3 3 0 0 1 6 0v4',customers:'M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM2 21a7 7 0 0 1 14 0M16 3.5a4 4 0 0 1 0 7M18 14a7 7 0 0 1 4 7',payments:'M2 5h20v14H2zM2 10h20M6 15h4',products:'M8 3 2 7l3 4 2-1v11h10V10l2 1 3-4-6-4a4 4 0 0 1-8 0z',collections:'M12 3 2 8l10 5 10-5zM2 13l10 5 10-5',inventory:'M3 8l9-5 9 5v8l-9 5-9-5zM3 8l9 5 9-5M12 13v8',samples:'M9 3h6M10 3v6l-6 10a1 1 0 0 0 1 2h14a1 1 0 0 0 1-2l-6-10V3M7 15h10',branding:'M12 3a9 9 0 1 0 0 18c2 0 2-1.500 1.500-3s0-3 2.500-3h2c2 0 3-1 3-3 0-5-4-9-9-9zM7 12h.01M9 8h.01M15 8h.01',support:'M12 3 4 6v6c0 5 3.500 8 8 9 4.500-1 8-4 8-9V6zM9 12l2 2 4-4'};
ICONS.campaign='M3 4h18v16H3zM7 15l3-4 3 2 3-5 3 7M7 8h.01';
ICONS.delivery='M3 7h11v10H3zM14 11h4l3 3v3h-7zM6 19h1m11 0h1';ICONS.returns='M4 10h11a5 5 0 0 1 0 10h-3M4 10l5-5M4 10l5 5';
ICONS.aiStudio='M4 4h16v16H4zM7 15l3-4 3 3 2-2 2 3M15 8h.01';
const NAV=[['Overview',{dashboard:'Dashboard',analytics:'Analytics'}],['Sales',{orders:'Orders',returns:'Returns & exchanges',customers:'Customers',payments:'Payments',discounts:'Discounts'}],['Catalog',{products:'Products',collections:'Collections',inventory:'Inventory',samples:'Sample pieces',aiStudio:'AI Studio'}],['Store',{campaign:'Campaign Studio',delivery:'Delivery coverage',branding:'Branding',support:'Legal & support'}]];
const TITLES=Object.assign({},...NAV.map(g=>g[1]));
function icon(k){const ns='http://www.w3.org/2000/svg',s=document.createElementNS(ns,'svg'),p=document.createElementNS(ns,'path');s.setAttribute('viewBox','0 0 24 24');s.setAttribute('aria-hidden','true');p.setAttribute('d',ICONS[k]);s.append(p);return s}
const sample=p=>p.id.startsWith('demo-'),units=p=>Object.values(p.stock).reduce((a,b)=>a+b,0),isLow=p=>Object.values(p.stock).some(n=>n<=LOW),name=k=>settings[k]||k;
const day=t=>new Date(t*1000).toLocaleDateString('en-IN',{day:'numeric',month:'short',year:'numeric'}),live=o=>o.status!=='cancelled',sum=(a,f)=>a.reduce((n,x)=>n+f(x),0),count=o=>sum(o.items,i=>i.qty);
const box=(cls,...kids)=>{const x=el('div',undefined,cls);x.append(...kids.filter(k=>k!=null));return x};
const badge=(text,tone=text)=>el('span',text,'badge '+tone);
function card(title,...kids){const s=el('section',undefined,'card');if(title)s.append(el('h2',title));s.append(...kids.filter(Boolean));return s}
const empty=text=>el('p',text,'empty');
function table(head,rows,none='Nothing to show yet.'){if(!rows.length)return empty(none);const t=el('table'),h=el('tr'),body=el('tbody');head.forEach(x=>h.append(el('th',x)));const th=el('thead');th.append(h);rows.forEach(r=>{const tr=el('tr');r.forEach((v,i)=>{const td=el('td');td.dataset.label=typeof head[i]==='string'?head[i]:'';td.append(v instanceof Node?v:String(v));tr.append(td)});body.append(tr)});t.append(th,body);return box('table-wrap',t)}
const tick=(label,checked,fn)=>{const i=el('input');i.type='checkbox';i.checked=checked;i.setAttribute('aria-label',label);i.onchange=()=>fn(i.checked);return i};
const pick=(label,options,value,fn)=>{const [l,s]=select(label,options,value);s.onchange=()=>fn(s.value);return l};
const search=(label,value,fn)=>{const [l,i]=field(label,'search',value);i.oninput=()=>fn(i.value);return l};
function area(label,value,rows=4){const l=el('label',label),t=el('textarea');t.value=value;t.rows=rows;t.maxLength=5000;l.append(t);return [l,t]}
function exportCSV(filename,rows){const esc=v=>'"'+String(v??'').replace(/^[\s\u0000-\u001f]*[=+@-]/,m=>"'"+m).replaceAll('"','""')+'"',url=URL.createObjectURL(new Blob(['﻿'+rows.map(r=>r.map(esc).join(',')).join('\r\n')],{type:'text/csv;charset=utf-8'})),a=el('a');a.href=url;a.download=filename;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000)}

function ask({title,text,ok='Confirm',phrase,danger}){return new Promise(done=>{
  const d=$('#confirm'),row=box('row end'),go=btn(ok,()=>{d.returnValue='yes';d.close('yes')},'btn solid'+(danger?' red':''));let input;
  d.replaceChildren(el('h2',title),el('p',text,'muted'));
  if(phrase){const [l,i]=field('Type '+phrase+' to continue');input=i;go.disabled=true;i.oninput=()=>go.disabled=i.value!==phrase;d.append(l)}
  row.append(btn('Cancel',()=>d.close('no'),'btn'),go);d.append(row);d.returnValue='no';d.onclose=()=>done(d.returnValue==='yes');d.showModal();input?.focus();
})}
async function act(button,fn,message){if(button){button.disabled=true;button.classList.add('busy')}try{const r=await fn();await refresh();if(message)toast(typeof message==='function'?message(r):message);return true}catch(e){toast(e.message);return false}finally{if(button){button.disabled=false;button.classList.remove('busy')}}}

/* ---------- data, routing, auth ---------- */
async function load(){const [a,sales]=await Promise.all([api('admin'),api('admin/analytics')]);state={...a,sales};settings=a.settings;brand()}
async function refresh(){const y=scrollY;await load();render();scrollTo(0,y)}
function skeleton(){root.replaceChildren(box('kpis',...Array.from({length:4},()=>box('card skeleton'))),box('card skeleton tall'))}
async function enter(){document.body.classList.remove('signed-out');skeleton();await load();const h=location.hash.slice(1);if(TITLES[h])page=h;render()}
function go(k){page=k;history.replaceState(null,'','#'+k);document.body.classList.remove('menu-open');render();scrollTo(0,0)}
function nav(){const n=$('#adminNav');n.replaceChildren();for(const [group,items] of NAV){n.append(el('p',group));for(const [k,v] of Object.entries(items)){const b=btn('',()=>go(k),k===page?'active':'');b.title=v;b.append(icon(k),el('span',v));if(k===page)b.setAttribute('aria-current','page');const open=k==='orders'?state.orders.filter(o=>o.status==='placed').length:0;if(open)b.append(el('em',open));n.append(b)}}$('#logout').hidden=$('#reload').hidden=false}
// Refresh idle activity only from real user interaction, never the queue poll.
let lastAdminActivity=0;
async function recordAdminActivity(event){
 if(!event.isTrusted||session.role!=='admin'||Date.now()-lastAdminActivity<60000)return;
 lastAdminActivity=Date.now();const csrf=session.csrf;
 try{const current=await api('admin/activity',{});if(current.role==='admin'&&session.csrf===csrf)session=current}
 catch(err){if(session.csrf===csrf&&/session expired|sign in first|administrator access required/i.test(err.message)){
   // Reload fetches a fresh anonymous session for sign-in and clears the old data.
   location.reload();
 }}
}
for(const event of ['pointerdown','keydown','input'])document.addEventListener(event,recordAdminActivity,{passive:true});
function signedOut(title){document.body.classList.add('signed-out');root.replaceChildren();$('#adminTitle').textContent=title;$('#adminNav').replaceChildren();$('#logout').hidden=$('#reload').hidden=true;if(ed.open)ed.close()}
function signIn(){signedOut('Admin sign in');const x=card('Store access',el('p','Sign in with the store owner account.','muted'),loginForm(false,async()=>{if(session.role!=='admin'){session=await api('logout',{});throw Error('This account is not an administrator.')}await enter()}));x.classList.add('login');root.append(x);api('setup-status').then(r=>{if(r.available)x.append(btn('Create first administrator',setupForm,'btn'))}).catch(e=>toast(e.message))}
function setupForm(){signedOut('Create store owner');const f=el('form',undefined,'form'),[a,t]=field('Deployment setup token','password'),[b,e]=field('Owner email','email'),[c,p]=field('New password (12+ characters)','password'),submit=el('button','Create owner account','btn solid');submit.type='submit';for(const i of [t,e,p])i.required=true;p.minLength=12;f.append(a,b,c,submit);f.onsubmit=async ev=>{ev.preventDefault();submit.disabled=true;try{session=await api('setup',{token:t.value,email:e.value,password:p.value});await enter()}catch(err){toast(err.message)}finally{submit.disabled=false}};const x=card('One-time setup',el('p','Use the secret configured in Cloudflare. This screen is disabled after the first owner is created.','muted'),f,btn('Back to sign in',signIn,'link'));x.classList.add('login');root.append(x)}
function render(){nav();$('#adminTitle').textContent=TITLES[page];root.replaceChildren();if(state.upgrade){const b=btn('Apply database update',()=>act(b,()=>api('admin/upgrade',{}),'Database updated'),'btn solid');root.append(box('notice row end',el('span','A database update is waiting. It only adds tables and settings; no data is changed.'),b))}if(!state.extras)root.append(el('p','Database migration 0004 is not applied yet. Gallery images, hotspots, product ordering and the extra branding fields stay off until you run “npm run db:remote”.','notice'));PAGES[page]()}

/* ---------- analytics ---------- */
function buckets(days){
  const unit=days>180?'month':days>45?'week':'day',now=new Date(),start=new Date(now.getFullYear(),now.getMonth(),now.getDate()-days+1),list=[];
  for(let d=new Date(start);d<=now;){
    const next=unit==='month'?new Date(d.getFullYear(),d.getMonth()+1,1):new Date(d.getFullYear(),d.getMonth(),d.getDate()+(unit==='week'?7:1));
    list.push({from:d/1000,to:next/1000,label:d.toLocaleDateString('en-IN',unit==='month'?{month:'short',year:'2-digit'}:{day:'numeric',month:'short'})});d=next;
  }
  return {start:start/1000,list};
}
const firstOrders=()=>{const m=new Map();for(const o of state.sales)if(live(o))m.set(o.user_id,Math.min(o.created,m.get(o.user_id)??Infinity));return m};
const METRICS={value:['Order value',o=>sum(o,x=>x.total),v=>money(v)],orders:['Orders',o=>o.length,String],units:['Units sold',o=>sum(o,count),String],buyers:['First-time buyers',null,String]};
function barChart(points,format){
  const max=Math.max(...points.map(p=>p.value),0);if(!max)return empty('No activity in this period.');
  const wrap=box('chart'),plot=box('plot'),axis=box('axis'),tip=box('tip'),labels=box('x'),step=Math.ceil(points.length/7);tip.hidden=true;
  for(const f of [1,.5,0])axis.append(el('span',format(Math.round(max*f))));
  points.forEach((p,i)=>{const b=btn('',()=>show(),'bar'),fill=el('i');fill.style.height=(p.value/max*100)+'%';b.append(fill);b.setAttribute('aria-label',p.label+': '+format(p.value));
    const show=()=>{tip.hidden=false;tip.replaceChildren(el('small',p.label),el('strong',format(p.value)));tip.style.left=Math.max(8,Math.min(92,(i+.5)/points.length*100))+'%'};
    b.onpointerenter=b.onfocus=show;b.onpointerleave=b.onblur=()=>tip.hidden=true;plot.append(b);labels.append(el('span',i%step?'':p.label))});
  wrap.append(axis,box('plot-wrap',plot,tip,labels));return wrap;
}
function bars(rows,format=String){const max=Math.max(...rows.map(r=>r[1]),0);if(!max)return empty('No data yet.');return box('hbars',...rows.map(([label,v])=>{const track=el('div'),fill=el('i');fill.style.width=(v/max*100)+'%';track.append(fill);return box('hbar',el('span',label),track,el('strong',format(v)))}))}
function trend(){
  const {list}=buckets(range),first=[...firstOrders().values()],[title,measure,format]=METRICS[metric];
  const points=list.map(b=>({label:b.label,value:measure?measure(state.sales.filter(o=>live(o)&&o.created>=b.from&&o.created<b.to)):first.filter(t=>t>=b.from&&t<b.to).length}));
  const tools=box('row',pick('Measure',Object.entries(METRICS).map(([k,v])=>[k,v[0]]),metric,v=>{metric=v;render()}),pick('Period',[['7','Last 7 days'],['30','Last 30 days'],['90','Last 90 days'],['365','Last 12 months']],String(range),v=>{range=Number(v);render()}));
  return card(title,tools,barChart(points,format));
}
function kpis(){
  const {start}=buckets(range),now=state.sales.filter(o=>live(o)&&o.created>=start),before=state.sales.filter(o=>live(o)&&o.created<start&&o.created>=start-range*86400);
  const make=(label,v,prev,format=String)=>{const change=prev?Math.round((v-prev)/prev*100):null;return box('card kpi',el('small',label),el('strong',format(v)),el('span',change===null?'No earlier data to compare':(change>=0?'▲ ':'▼ ')+Math.abs(change)+'% vs previous period',change===null?'muted':change>=0?'up':'down'))};
  const aov=o=>o.length?Math.round(sum(o,x=>x.total)/o.length):0;
  return box('kpis',make('Order value',sum(now,o=>o.total),sum(before,o=>o.total),money),make('Orders',now.length,before.length),make('Units sold',sum(now,count),sum(before,count)),make('Average order',aov(now),aov(before),money));
}
function sold(since=0){const m=new Map();for(const o of state.sales)if(live(o)&&o.created>=since)for(const i of o.items){const r=m.get(i.id)||{id:i.id,name:i.name,units:0,value:0};r.units+=i.qty;r.value+=i.qty*i.price;m.set(i.id,r)}return [...m.values()].sort((a,b)=>b.units-a.units)}
const orderRows=list=>list.map(o=>[btn('#'+o.id.slice(0,8),()=>orderDrawer(o),'link'),o.email,day(o.created),money(o.total,o.currency),badge(o.status),badge(o.payment_status)]);
const ORDER_HEAD=['Order','Customer','Placed','Value','Status','Payment'];

/* ---------- pages ---------- */
function dashboard(){
  const low=state.products.filter(p=>p.active&&!sample(p)&&isLow(p)),best=sold(buckets(range).start).slice(0,5);
  const real=state.products.filter(p=>p.active&&!sample(p)),missing=real.filter(p=>!p.image).length,policies=['shipping','returns','privacy','terms'].filter(k=>!String(settings[k]||'').trim()).length;
  const readiness=(label,value,action,target)=>box('readiness-tile',el('small',label),el('strong',value),btn(action,()=>go(target)));
  root.append(box('admin-readiness',el('p','FORM / FOUR · STUDIO OPERATIONS','kicker'),el('h2','Your store at a glance.'),box('readiness-grid',readiness('Live merchandise',real.length,'Manage products','products'),readiness('Missing product photos',missing,'Review catalogue','products'),readiness('Missing policies',policies,'Review policies','support'),readiness('Ordering',settings.checkout==='cod'?'Open':'Closed','Review payments','payments')),el('small','Readiness indicators are based on current catalogue and settings, not a security certification.')),kpis(),trend(),
    box('split',card('Bestsellers',table(['Product','Units','Value'],best.map(r=>[r.name,r.units,money(r.value)]),'No sales in this period.')),
      card('Low stock',table(['Product','Sizes at 3 or fewer',''],low.slice(0,8).map(p=>[p.name,Object.entries(p.stock).filter(([,n])=>n<=LOW).map(([k,n])=>k+': '+n).join(', '),btn('Restock',()=>productDrawer(p),'link')]),'No live product is running low.'),low.length>8?btn('See all '+low.length,()=>{stockFilter='low';go('inventory')},'link'):null)),
    card('Recent orders',table(ORDER_HEAD,orderRows(state.orders.slice(0,6)),'No orders yet.'),btn('All orders',()=>go('orders'),'link')),
    el('p','Ordering is '+(settings.checkout==='cod'?'open (cash on delivery).':'closed. Open it under Payments.'),'muted'));
}
function analytics(){
  const real=state.products.filter(p=>!sample(p)),first=firstOrders(),perBuyer=new Map();for(const o of state.sales)if(live(o))perBuyer.set(o.user_id,(perBuyer.get(o.user_id)||0)+1);
  const byId=new Map(state.products.map(p=>[p.id,p])),byCollection=new Map(COLLECTIONS.map(k=>[k,0]));for(const r of sold(buckets(range).start)){const p=byId.get(r.id);if(p)byCollection.set(p.collection,byCollection.get(p.collection)+r.value)}
  const stat=(l,v)=>box('card kpi',el('small',l),el('strong',v));
  root.append(trend(),
    box('kpis',stat('Registered customers',state.customers.length),stat('Customers who ordered',first.size),stat('Repeat buyers',[...perBuyer.values()].filter(n=>n>1).length),stat('Stock at retail price',money(sum(real,p=>p.price*units(p))))),
    box('split',card('Orders by status (all time)',bars(Object.keys(FLOW).map(k=>[k,state.sales.filter(o=>o.status===k).length]))),
      card('Order value by current collection',bars(COLLECTIONS.map(k=>[name(k),byCollection.get(k)]),v=>money(v)),el('small','Selected period. Deleted products are not included.','muted'))),
    box('split',card('Units in stock by collection',bars(COLLECTIONS.map(k=>[name(k),sum(real.filter(p=>p.collection===k),units)]))),
      card('Top products by order value (all time)',bars(sold().sort((a,b)=>b.value-a.value).slice(0,8).map(r=>[r.name,r.value]),v=>money(v)))),
    el('p','Order value counts every order that is not cancelled. Cash actually received is under Payments. Sample pieces are left out of stock figures.','muted'));
}

let orderFilter={q:'',status:'all',payment:'all'};
function orders(){
  const body=el('div'),rows=()=>state.orders.filter(o=>(o.id+' '+o.email+' '+o.address.name).toLowerCase().includes(orderFilter.q.toLowerCase())&&(orderFilter.status==='all'||o.status===orderFilter.status)&&(orderFilter.payment==='all'||o.payment_status===orderFilter.payment));
  const draw=()=>body.replaceChildren(el('p',rows().length+' orders (latest 500 loaded)','muted'),table(ORDER_HEAD,orderRows(rows()),'No matching orders.'));
  const set=k=>v=>{orderFilter[k]=v;draw()};
  root.append(card(null,box('toolbar',search('Search order, email or name',orderFilter.q,set('q')),pick('Status',[['all','All'],...Object.keys(FLOW).map(k=>[k,k])],orderFilter.status,set('status')),pick('Payment',[['all','All'],['unpaid','Unpaid'],['collected','Collected']],orderFilter.payment,set('payment')),
    btn('Export CSV',()=>exportCSV('orders.csv',[['Reference','Customer','Status','Payment','Total','Currency','Created UTC'],...rows().map(o=>[o.id,o.email,o.status,o.payment_status,o.total/100,o.currency,new Date(o.created*1000).toISOString()])]),'btn')),body));draw();
}
function orderDrawer(o){
  const actions=box('row');
  if(o.status==='delivered'&&o.payment_status==='unpaid')actions.append(collectButton(o,()=>ed.close()));
  drawer('Order #'+o.id.slice(0,8),
    box('row',badge(o.status),badge(o.payment_status)),el('p',o.email+' · '+day(o.created),'muted'),
    table(['Item','Size','Qty','Amount'],o.items.map(i=>[i.name,i.size,i.qty,money(i.price*i.qty,o.currency)])),
    el('p','Shipping '+money(o.shipping,o.currency)+' · Total '+money(o.total,o.currency),'total'),
    el('h3','Deliver to'),el('p',[o.address.name,o.address.line,o.address.city,o.address.state,o.address.postal,o.address.country,o.address.phone].join('\n'),'address'),
    el('small','Reference '+o.id,'muted'),actions,FormTracking(o),trackingForm(o));
}
const collectButton=(o,after)=>{const b=btn('Confirm cash collected',async()=>{if(!await ask({title:'Record payment?',text:'Confirm that '+money(o.total,o.currency)+' was actually received.'}))return;if(await act(b,()=>api('admin/payment',{id:o.id,collected:true}),'Payment recorded'))after?.()},'btn solid');return b};

let customerQuery='';
function customers(){
  const stats=new Map();for(const o of state.sales){if(!live(o))continue;const s=stats.get(o.user_id)||{n:0,value:0,last:0};s.n++;s.value+=o.total;s.last=Math.max(s.last,o.created);stats.set(o.user_id,s)}
  const body=el('div'),rows=()=>state.customers.map(c=>({...c,...(stats.get(c.id)||{n:0,value:0,last:0})})).filter(c=>c.email.toLowerCase().includes(customerQuery.toLowerCase())).sort((a,b)=>b.value-a.value);
  const history=c=>drawer(c.email,table(['Order','Placed','Value','Status'],state.orders.filter(o=>o.user_id===c.id).map(o=>[btn('#'+o.id.slice(0,8),()=>orderDrawer(o),'link'),day(o.created),money(o.total,o.currency),badge(o.status)]),'No orders from this customer in the latest 500.'));
  const draw=()=>body.replaceChildren(el('p',rows().length+' customers','muted'),table(['Email','Orders','Order value','Last order',''],rows().map(c=>[c.email,c.n,money(c.value),c.last?day(c.last):'—',btn('History',()=>history(c),'link')]),'No customers yet.'));
  root.append(card(null,box('toolbar',search('Search email',customerQuery,v=>{customerQuery=v;draw()}),btn('Export CSV',()=>exportCSV('customers.csv',[['Email','Orders','Order value','Currency'],...rows().map(c=>[c.email,c.n,c.value/100,settings.currency])]),'btn')),body));draw();
}

function settingsForm(title,fields,note){
  const f=el('form',undefined,'form'),inputs={};
  for(const [k,label,type,options] of fields){
    if(!Object.hasOwn(settings,k))continue;
    let l,i;
    if(type==='select')[l,i]=select(label,options,settings[k]);else if(type==='area')[l,i]=area(label,settings[k]);else if(type==='money'){[l,i]=field(label,'number',Number(settings[k])/100);i.min=0;i.step='.01';i.required=true}else{[l,i]=field(label,type||'text',settings[k]);i.maxLength=5000}
    inputs[k]=[i,type];f.append(l);
  }
  const save=el('button','Save changes','btn solid');save.type='submit';f.append(save);
  f.onsubmit=e=>{e.preventDefault();act(save,()=>api('admin/settings',Object.fromEntries(Object.entries(inputs).map(([k,[i,type]])=>[k,type==='money'?String(Math.round(Number(i.value)*100)):i.value]))),'Saved')};
  return card(title,note?el('p',note,'muted'):null,f);
}
function payments(){
  const done=state.sales.filter(o=>o.payment_status==='collected'),due=state.orders.filter(o=>o.status==='delivered'&&o.payment_status==='unpaid'),open=state.sales.filter(o=>['placed','processing','shipped'].includes(o.status));
  const stat=(l,v,s)=>box('card kpi',el('small',l),el('strong',v),el('span',s,'muted'));
  root.append(box('kpis',stat('Cash collected',money(sum(done,o=>o.total)),done.length+' orders'),stat('Delivered, awaiting cash',money(sum(due,o=>o.total)),due.length+' orders'),stat('Still in fulfilment',money(sum(open,o=>o.total)),open.length+' orders')),
    card('Awaiting collection',table(['Order','Customer','Value',''],due.map(o=>[btn('#'+o.id.slice(0,8),()=>orderDrawer(o),'link'),o.email,money(o.total,o.currency),collectButton(o)]),'Nothing outstanding.')),
    settingsForm('Checkout',[['checkout','Ordering','select',[['disabled','Closed — browsing only'],['cod','Open — cash on delivery']]],['shipping_fee','Flat shipping fee ('+settings.currency+')','money'],['payment','Payment note shown to shoppers','area']],'Cash on delivery is the only payment method this store supports. No online payment gateway is connected.'),shippingCard(),merchantCard());
}

function simpleForm(names,label,submit){
  const f=el('form',undefined,'form'),inputs={};
  for(const [k,text,choices] of names){const l=el('label',text),i=el(choices?'select':'input');for(const [v,t] of choices||[]){const o=el('option',t);o.value=v;i.append(o)}l.append(i);f.append(l);inputs[k]=i}
  const save=el('button',label,'btn solid');save.type='submit';f.append(save);
  f.onsubmit=e=>{e.preventDefault();act(save,()=>submit(Object.fromEntries(Object.entries(inputs).map(([k,i])=>[k,i.value.trim()]))),'Saved')};
  return {f,inputs};
}
function trackingForm(o){
  const wrap=el('div',undefined,'trk-admin');wrap.append(el('h3','Tracking'),el('p','Loading tracking…','muted'));
  const names={order:'Order',pickup:'Return pickup',replacement:'Replacement shipment'},words=s=>s.replace(/_/g,' ');
  api('tracking?order='+o.id).then(t=>{
    wrap.replaceChildren(el('h3','Tracking'));
    if(!t.legs?.length)return wrap.append(el('p','No tracking actions apply to this order.','muted'));
    for(const L of t.legs){
      const s=t.shipments.find(x=>x.leg===L.leg&&x.ref===L.ref)||{},sec=el('section',undefined,'trk-leg-admin'),f=el('form',undefined,'form'),inputs={};
      sec.append(el('h4',names[L.leg]+(L.ref?' · '+L.ref.slice(0,6):'')),el('p',L.stage?'Now: '+words(L.stage):'Not started','muted'));
      const acts=box('row');
      if(!L.next.length)acts.append(el('p','No further steps. This leg is complete.','muted'));
      for(const next of L.next){const danger=next==='cancelled',b=btn((danger?'Cancel order':'Mark '+words(next)),async()=>{if(!await ask({title:(danger?'Cancel this order':'Move to '+words(next))+'?',text:danger?'Stock returns to inventory. This cannot be undone.':'Steps only move forward and the customer is told in their notifications.',danger}))return;if(await act(b,()=>api('admin/tracking',{order:o.id,leg:L.leg,ref:L.ref,stage:next,courier:s.courier||'',number:s.number||'',url:s.url||''}),'Tracking updated'))ed.close()},'btn'+(danger?' red':' solid'));b.type='button';acts.append(b)}
      sec.append(acts);
      if(!['delivered','cancelled','returned'].includes(L.stage)){
        for(const [k,text,ph] of [['courier','Courier name',''],['number','Tracking number',''],['url','Tracking link (https)','https://']]){const l=el('label',text),i=el('input');i.value=s[k]||'';i.placeholder=ph;i.maxLength=k==='url'?500:80;if(k==='url')i.type='url';l.append(i);f.append(l);inputs[k]=i}
        const save=el('button','Update tracking','btn');save.type='submit';f.append(save);
        f.onsubmit=e=>{e.preventDefault();act(save,async()=>{await api('admin/tracking',{order:o.id,leg:L.leg,ref:L.ref,stage:'',courier:inputs.courier.value.trim(),number:inputs.number.value.trim(),url:inputs.url.value.trim()})},'Saved')};
        sec.append(f);
      }
      wrap.append(sec);
    }
  }).catch(err=>{wrap.replaceChildren(el('h3','Tracking'),el('p',err.message,'muted'))});
  return wrap;
}
function merchantCard(){
  const {f,inputs}=simpleForm([['name','Business name'],['address','Address'],['email','Email'],['phone','Phone']],'Save merchant details',v=>api('admin/merchant',v));
  api('admin/merchant').then(m=>{for(const k in inputs)inputs[k].value=m[k]||''}).catch(()=>{});
  return card('Invoice details',el('p','Shown on order summaries. Leave blank anything you do not have.','muted'),f);
}
function shippingCard(){
  const f=el('form',undefined,'form'),list=el('div'),inputs={};
  const add=(key,label,type='number')=>{const l=el('label',label),i=el('input');i.type=type;i.name=key;if(type==='number'){i.min='0';i.step=key.startsWith('eta')?'1':'0.01'}l.append(i);f.append(l);inputs[key]=i};
  add('state','State or union territory (blank for nationwide)','text');add('pin','PIN code (blank for whole state)','text');
  add('fee','Delivery charge');add('cod_fee','Cash on delivery charge');add('free_over','Free delivery from order value (nationwide only)');add('eta_min','Fastest delivery, days');add('eta_max','Slowest delivery, days');
  const save=el('button','Save shipping rule','btn solid');save.type='submit';f.append(save);
  const num=(k,x)=>inputs[k].value===''?null:Math.round(Number(inputs[k].value)*x);
  const load=async()=>{const rows=await api('admin/shipping');list.replaceChildren(...rows.map(r=>{const name=r.pin?r.state+' '+r.pin:r.state||'Nationwide';const line=box('row tight',el('span',name+': delivery '+(r.fee==null?'inherited':money(r.fee))+', COD '+(r.cod_fee==null?'inherited':money(r.cod_fee))+(r.free_over?', free from '+money(r.free_over):'')+(r.eta_max==null?'':', '+(r.eta_min??r.eta_max)+'–'+r.eta_max+' days')),
    btn('Edit',()=>{for(const k in inputs)inputs[k].value=r[k]==null?'':['fee','cod_fee','free_over'].includes(k)?r[k]/100:r[k];inputs.state.focus()},'link'),btn('Delete',async()=>{await act(null,()=>api('admin/shipping',{state:r.state,pin:r.pin,remove:true}),'Rule deleted');load()},'link danger'));return line}))};
  f.onsubmit=async e=>{e.preventDefault();await act(save,()=>api('admin/shipping',{state:inputs.state.value.trim(),pin:inputs.pin.value.trim(),fee:num('fee',100),cod_fee:num('cod_fee',100),free_over:num('free_over',100),eta_min:num('eta_min',1),eta_max:num('eta_max',1)}),'Saved');load()};
  load().catch(err=>list.replaceChildren(el('p',err.message)));
  return card('Shipping charges',el('p','A PIN rule overrides its state, which overrides the nationwide rule. Blank fields inherit. Coverage is still set under delivery settings.','muted'),f,list);
}

/* ---------- catalog ---------- */
let cat={q:'',show:'all',collection:'all',sort:'order'},selected=new Set();
const catalogRows=()=>{const r=state.products.filter(p=>(p.name+' '+p.description).toLowerCase().includes(cat.q.toLowerCase())&&(cat.collection==='all'||p.collection===cat.collection)&&({all:true,live:!!p.active,hidden:!p.active,samples:sample(p),real:!sample(p),low:isLow(p),sold:!units(p)}[cat.show]));
  if(cat.sort==='name')r.sort((a,b)=>a.name.localeCompare(b.name));if(cat.sort==='price')r.sort((a,b)=>a.price-b.price);if(cat.sort==='stock')r.sort((a,b)=>units(a)-units(b));return r};
const bulk=(action,ids,extra={})=>api('admin/bulk-products',{action,ids,...extra});
const toggle=(p,b)=>act(b,()=>bulk(p.active?'archive-selected':'restore-selected',[p.id]),p.active?'Product hidden':'Product restored');
async function remove(p){if(!await ask({title:'Delete '+p.name+'?',text:'This is permanent. A product that appears in an order is hidden instead, to keep the history.',ok:'Delete',phrase:'DELETE',danger:true}))return false;return act(null,()=>bulk('remove-selected',[p.id],{confirmation:'DELETE'}),r=>r.removed?'Product deleted':'Kept as hidden because it has orders')}
const duplicate=p=>productDrawer(null,{...p,name:('Copy of '+p.name).slice(0,100),active:0,stock:Object.fromEntries(Object.keys(p.stock).map(k=>[k,0]))});
const rowActions=p=>{const hide=btn(p.active?'Hide':'Restore',()=>toggle(p,hide),'link');return box('row tight',btn('Edit',()=>productDrawer(p),'link'),btn('Duplicate',()=>duplicate(p),'link'),hide,btn('Delete',()=>remove(p),'link danger'))};
function products(){
  for(const id of selected)if(!state.products.some(p=>p.id===id))selected.delete(id);
  const body=el('div'),bar=box('bulk');
  const select90=(id,on)=>{if(!on)selected.delete(id);else if(selected.size<90)selected.add(id);else toast('Up to 90 products at once.');draw()};
  async function many(button,action){
    const ids=[...selected];
    if(action==='remove-selected'){if(!await ask({title:'Delete '+ids.length+' products?',text:'Ordered products are hidden instead.',ok:'Delete',phrase:'DELETE',danger:true}))return}
    else if(!await ask({title:(action==='archive-selected'?'Hide ':'Restore ')+ids.length+' products?',text:'This changes what shoppers see.'}))return;
    if(await act(button,()=>bulk(action,ids,action==='remove-selected'?{confirmation:'DELETE'}:{}),'Catalog updated')){selected.clear();render()}
  }
  function bulkbar(rows){
    const all=tick('Select all shown',rows.length>0&&rows.every(p=>selected.has(p.id)),on=>{for(const p of rows){if(!on)selected.delete(p.id);else if(selected.size<90)selected.add(p.id)}draw()});
    const label=el('label',undefined,'check');label.append(all,selected.size?selected.size+' selected':rows.length+' products');bar.replaceChildren(label);
    if(!selected.size)return;
    const button=(text,action,cls='btn')=>{const b=btn(text,()=>many(b,action),cls);return b};
    const move=pick('Move to',[['','Choose…'],...COLLECTIONS.map(k=>[k,name(k)])],'',async v=>{if(!v||!await ask({title:'Move '+selected.size+' products?',text:'Move them to '+name(v)+'.'}))return draw();if(await act(null,()=>api('admin/move',{ids:[...selected],collection:v}),'Moved')){selected.clear();render()}});
    bar.append(button('Hide','archive-selected'),button('Restore','restore-selected'),move,button('Delete','remove-selected','btn red'),btn('Clear',()=>{selected.clear();draw()},'link'));
  }
  function draw(){
    const rows=catalogRows();bulkbar(rows);
    if(!rows.length)return body.replaceChildren(empty('No products match these filters.'));
    const mark=p=>tick('Select '+p.name,selected.has(p.id),on=>select90(p.id,on));
    const status=p=>box('row tight',badge(p.active?'live':'hidden'),sample(p)?badge('sample'):null,!units(p)?badge('sold out','cancelled'):isLow(p)?badge('low','unpaid'):null);
    if(view==='table')body.replaceChildren(table(['','Product','Collection','Price','Stock','Status','Actions'],rows.map(p=>[mark(p),box('cell',garment(p),el('strong',p.name)),name(p.collection),money(p.price),units(p),status(p),rowActions(p)])));
    else body.replaceChildren(box('grid',...rows.map(p=>{const art=btn('',()=>productDrawer(p),'art');art.style.setProperty('--c',p.color);art.append(garment(p));art.setAttribute('aria-label','Edit '+p.name);const c=box('product'+(p.active?'':' off'),art,mark(p),el('strong',p.name),el('small',name(p.collection)+' · '+money(p.price)+' · '+units(p)+' units'),status(p),rowActions(p));return c})));
  }
  const set=k=>v=>{cat[k]=v;draw()};
  const views=box('seg',...['grid','table'].map(v=>{const b=btn(v==='grid'?'Grid':'Table',()=>{view=v;remember('ff-admin-view',v);[...views.children].forEach(c=>c.setAttribute('aria-pressed',String(c===b)));draw()});b.setAttribute('aria-pressed',String(view===v));return b}));
  const every=async(action,title,phrase)=>{if(!await ask({title,text:'Applies to all '+state.products.length+' products. Ordered items are always retained.',phrase,danger:!!phrase}))return;act(null,()=>bulk(action,undefined,{confirmation:phrase,count:state.products.length}),'Catalog updated')};
  const whole=el('details');whole.append(el('summary','Whole-catalog actions'),box('row',btn('Restore all',()=>every('restore-all','Make every hidden product visible?'),'btn'),btn('Hide all',()=>every('archive-all','Hide the entire catalog?','ARCHIVE ALL'),'btn'),btn('Delete all',()=>every('remove-all','Delete the entire catalog?','DELETE ALL'),'btn red')));
  root.append(box('row end',btn('Export CSV',()=>exportCSV('catalog.csv',[['ID','Name','Collection','Price','Currency','Stock','Visibility'],...catalogRows().map(p=>[p.id,p.name,p.collection,p.price/100,settings.currency,JSON.stringify(p.stock),p.active?'Visible':'Hidden'])]),'btn'),btn('+ Add product',()=>productDrawer(),'btn solid')),
    card(null,box('toolbar',search('Search products',cat.q,set('q')),pick('Show',[['all','Everything'],['live','Visible'],['hidden','Hidden'],['real','Without samples'],['samples','Samples only'],['low','Low stock'],['sold','Sold out']],cat.show,set('show')),pick('Collection',[['all','All'],...COLLECTIONS.map(k=>[k,name(k)])],cat.collection,set('collection')),pick('Sort',[['order','Store order'],['name','Name'],['price','Price'],['stock','Lowest stock']],cat.sort,set('sort')),views),bar,body),whole);
  draw();
}

function drawer(title,...kids){const close=btn('×',()=>ed.requestClose?ed.requestClose():ed.close(),'close');close.setAttribute('aria-label','Close');ed.guard=null;eb.replaceChildren(box('drawer-head',el('h2',title),close),...kids.filter(Boolean));if(!ed.open)ed.showModal();ed.scrollTop=0;return close}
ed.addEventListener('cancel',e=>{if(ed.guard){e.preventDefault();ed.guard()}});
ed.addEventListener('close',()=>{ed.guard=null;eb.replaceChildren()});

function productDrawer(p,copy){
  const o=p||copy||{name:'',collection:'seasonal',description:'',price:0,color:'#89908a',kind:'hood',stock:{S:0,M:0,L:0,XL:0},image:'',pair_image:'',images:[],hotspots:[],active:1};
  const draft={image:o.image,pair:o.pair_image||'',images:[...(o.images||[])],spots:(o.hotspots||[]).map(h=>({...h}))};let dirty=!!copy;
  const changed=()=>dirty=true;
  const f=el('form',undefined,'form'),[ln,n]=field('Name','text',o.name),[lc,c]=select('Collection',COLLECTIONS.map(k=>[k,name(k)]),o.collection),[lp,price]=field('Price ('+settings.currency+')','number',o.price/100),[lco,colour]=field('Colour','color',o.color),[lk,kind]=select('Garment type',[['hood','Hoodie'],['coat','Coat'],['shirt','Shirt'],['dress','Dress'],['trouser','Trouser'],['footwear','Footwear']],o.kind),[ld,desc]=area('Description',o.description),[la,visible]=select('Visibility',[['yes','Visible in store'],['no','Hidden']],o.active?'yes':'no');
  const [fl,fit]=area('Fit',o.fit||''),[gl,guide]=area('Size guide',o.size_guide||''),[cl2,care]=area('Garment care',o.care||'');
  const studioMeta=state.studio?.find(row=>row.product_id===o.id);
  const useStudio=Array.isArray(state.studio)&&!(p&&sample(p));
  const [modelLabel,model]=select('AI Studio model',[['','None'],['male','Male · adult'],['female','Female · adult']],studioMeta?.gender||'');
  const [categoryLabel,category]=select('AI Studio garment category',[['','None'],['upper','Upper body'],['lower','Lower body'],['full','Full body'],['footwear','Footwear']],studioMeta?.category||'');
  n.required=true;n.maxLength=100;price.min=0;price.step='.01';price.required=true;desc.maxLength=2000;
  const sizes=box('sizes'),sizeRow=(k='',v=0)=>{const [a,key]=field('Size','text',k),[b,qty]=field('Stock','number',v);key.maxLength=12;key.required=true;qty.min=0;qty.max=100000;qty.step=1;qty.required=true;const row=box('size-row',a,b,btn('Remove',()=>{if(sizes.children.length>1){row.remove();changed()}},'link danger'));return row};
  sizes.append(...Object.entries(o.stock).map(([k,v])=>sizeRow(k,v)));
  const spotSource=()=>({name:n.value||'Product',image:draft.image,color:colour.value,kind:kind.value});
  const spots=hotspotEditor(draft.spots,spotSource,changed);
  const main=box('shots'),gallery=box('shots');
  const shot=(src,...actions)=>{const img=el('img');img.src=src;img.alt='';return box('shot',img,box('row tight',...actions))};
  const rackCutout=box('shots');
  const rackPicker=el('label','Upload transparent rack cutout (PNG or WebP)','drop'),rackFile=el('input');rackFile.type='file';rackFile.accept='image/png,image/webp';rackPicker.append(rackFile);
  const renderRack=()=>{const kids=[];if(draft.pair)kids.push(shot(draft.pair,btn('Remove cutout',()=>{draft.pair='';changed();renderRack()},'link danger')));kids.push(rackPicker);if(draft.image)kids.push(btn('Make cutout from main photo',async()=>{const x=await reedit(draft.image,{title:'Rack cutout',remove:true,fit:true,requireAlpha:true});if(x){draft.pair=x;changed();renderRack()}},'link'));rackCutout.replaceChildren(...kids)};
  rackFile.onchange=async()=>{const file=rackFile.files?.[0];rackFile.value='';if(!file)return;if(!['image/png','image/webp'].includes(file.type))return toast('Choose a transparent PNG or WebP.');try{if((await inspectImage(file)).clear<.02)return toast('This image has no real transparent background. Prepare a cutout first.');draft.pair=await uploadBlob(file);changed();renderRack()}catch(e){toast(e.message||'Could not upload rack cutout.')}};
  renderRack();
  const picker=(label,multiple,handle)=>{const l=el('label',label,'drop'),i=el('input');i.type='file';i.accept='image/png,image/jpeg,image/webp';i.multiple=multiple;const take=async files=>{for(const file of files)await handle(file)};i.onchange=async()=>{await take([...i.files]);i.value=''};l.ondragover=e=>e.preventDefault();l.ondrop=e=>{e.preventDefault();take([...e.dataTransfer.files].slice(0,multiple?8:1))};l.append(i);return l};
  const reedit=async(src,options)=>{try{const blob=await(await fetch(src)).blob();return await openImageStudio(blob,options)}catch{toast('Could not open that image.');return null}};
  function images(){
    changed();
    main.replaceChildren(draft.image?shot(draft.image,btn('Crop / edit',async()=>{const x=await reedit(draft.image,{title:'Edit product photo'});if(x){draft.image=x;images()}},'link'),btn('Remove',()=>{draft.image='';images()},'link danger')):el('p','No photo. The store draws an illustration in the chosen colour.','muted'));
    gallery.replaceChildren(...draft.images.map((src,i)=>{const move=d=>{const j=i+d;if(j<0||j>=draft.images.length)return;[draft.images[i],draft.images[j]]=[draft.images[j],draft.images[i]];images()};return shot(src,btn('←',()=>move(-1),'link'),btn('→',()=>move(1),'link'),btn('Make main',()=>{const old=draft.image;draft.image=src;if(old)draft.images[i]=old;else draft.images.splice(i,1);images()},'link'),btn('Crop',async()=>{const x=await reedit(src,{title:'Edit gallery photo'});if(x){draft.images[i]=x;images()}},'link'),btn('Remove',()=>{draft.images.splice(i,1);images()},'link danger'))}));
    spots.redraw();renderRack();
  }
  const part=(title,...kids)=>{const s=el('fieldset');s.append(el('legend',title),...kids.filter(Boolean));return s};
  const save=el('button','Save product','btn solid');save.type='submit';
  const footer=box('row sticky',save);
  if(p){const hide=btn(p.active?'Hide':'Restore',async()=>{if(await toggle(p,hide))ed.close()},'btn');footer.append(btn('Duplicate',()=>duplicate(p),'btn'),hide,btn('Delete',async()=>{if(await remove(p))ed.close()},'btn red'))}
  f.append(...[
    part('Details',fl,gl,cl2,ln,box('two',lc,lp),box('two',lk,lco),ld,la),
    useStudio?part('AI Studio',el('p','Optional. Select both fields, save the product, then queue it from AI Studio.','muted'),box('two',modelLabel,categoryLabel)):null,
    part('Sizes and stock',sizes,btn('+ Add size',()=>{if(sizes.children.length<12){sizes.append(sizeRow());changed()}},'link')),
    part('Main photo',main,picker('Drop a photo or choose a file',false,async file=>{const x=await openImageStudio(file,{title:'Product photo',remove:true,fit:true});if(x){draft.image=x;images()}})),
    part('Rack garment cutout (optional)',el('p','Use a manually prepared transparent garment image. Your original product photo stays unchanged. Busy backgrounds are not removed automatically.','muted'),rackCutout),
    state.extras?part('Gallery (up to 8)',gallery,picker('Add more photos',true,async file=>{if(draft.images.length>=8)return toast('Gallery is full.');const x=await openImageStudio(file,{title:'Gallery photo'});if(x){draft.images.push(x);images()}})):null,
    state.extras?part('Lookbook hotspots',el('p','Shown when this product is in '+name('lookbook')+'.','muted'),spots):null,
    footer].filter(Boolean));
  f.addEventListener('input',changed);
  kind.onchange=colour.onchange=()=>spots.redraw();
  f.onsubmit=async e=>{
    e.preventDefault();const stock={};
    for(const row of sizes.children){const [k,v]=row.querySelectorAll('input'),key=k.value.trim();if(Object.hasOwn(stock,key))return toast('Each size must be unique.');stock[key]=Number(v.value)}
    const data={info:{fit:fit.value,size_guide:guide.value,care:care.value},id:p?.id,version:p?.version,name:n.value,collection:c.value,price:Math.round(Number(price.value)*100),color:colour.value,kind:kind.value,description:desc.value,stock,image:draft.image,pair_image:draft.pair,active:visible.value==='yes'};
    if(useStudio){if(Boolean(model.value)!==Boolean(category.value))return toast('Select both AI Studio fields or leave both blank.');data.studio={gender:model.value,category:category.value}}
    if(state.extras)Object.assign(data,{images:draft.images,hotspots:draft.spots});
    if(await act(save,()=>api('admin/product',data),'Product saved'))ed.close();
  };
  const close=drawer(p?'Edit product':copy?'Duplicate product':'Add product',p&&sample(p)?el('p','Sample piece: shoppers can see it but cannot order it.','notice'):null,f);
  const leave=async()=>{if(!dirty||await ask({title:'Discard changes?',text:'Your edits to this product have not been saved.',ok:'Discard',danger:true}))ed.close()};
  ed.guard=leave;close.onclick=leave;images();dirty=!!copy;
}

function collections(){
  root.append(el('p','Each collection feeds one section of the storefront, so there are four. Rename them here, and drag or use the arrows to set the order shoppers see.','muted'));
  for(const k of COLLECTIONS){
    let items=state.products.filter(p=>p.collection===k),from=null;
    const list=el('ol',undefined,'order-list'),saveOrder=btn('Save order',()=>act(saveOrder,()=>api('admin/reorder',{ids:items.map(p=>p.id)}),'Order saved'),'btn solid');saveOrder.disabled=true;
    const move=(i,j)=>{if(j<0||j>=items.length||i===j)return;items.splice(j,0,...items.splice(i,1));saveOrder.disabled=!state.extras;draw()};
    function draw(){list.replaceChildren(...items.map((p,i)=>{const up=btn('↑',()=>move(i,i-1),'btn'),down=btn('↓',()=>move(i,i+1),'btn');up.disabled=!i;down.disabled=i===items.length-1;up.setAttribute('aria-label','Move '+p.name+' up');down.setAttribute('aria-label','Move '+p.name+' down');const li=el('li');li.draggable=true;li.ondragstart=e=>{from=i;e.dataTransfer.setData('text/plain',p.id)};li.ondragover=e=>e.preventDefault();li.ondrop=e=>{e.preventDefault();if(from!==null)move(from,i);from=null};li.append(el('span','⋮⋮','grip'),garment(p),box('grow',el('strong',p.name),el('small',(p.active?'Visible':'Hidden')+(sample(p)?' · Sample':''))),up,down,btn('Edit',()=>productDrawer(p),'link'));return li}))}
    draw();
    const f=el('form',undefined,'row'),[l,i]=field('Collection name','text',settings[k]),rename=el('button','Rename','btn');rename.type='submit';i.required=true;i.maxLength=100;f.append(l,rename);f.onsubmit=e=>{e.preventDefault();act(rename,()=>api('admin/settings',{[k]:i.value}),'Collection renamed')};
    root.append(card(name(k),f,items.length?list:empty('No products in this collection.'),items.length?saveOrder:null));
  }
}

let stockFilter='all',stockQuery='';
function inventory(){
  const body=el('div');
  const draw=()=>{
    const rows=state.products.filter(p=>p.name.toLowerCase().includes(stockQuery.toLowerCase())&&({all:true,low:isLow(p),sold:!units(p)}[stockFilter]));
    body.replaceChildren(table(['Product','Stock by size','Total',''],rows.map(p=>{
      const inputs={},total=el('strong',units(p)),save=btn('Save',()=>{
        const stock=Object.fromEntries(Object.entries(inputs).map(([k,i])=>[k,Number(i.value)]));
        if(Object.values(inputs).some(i=>i.value===''||!i.checkValidity()))return toast('Stock must be a whole number, 0 or more.');
        // images and hotspots are omitted so the server leaves them unchanged
        act(save,()=>api('admin/product',{id:p.id,version:p.version,name:p.name,collection:p.collection,price:p.price,color:p.color,kind:p.kind,description:p.description,stock,image:p.image,pair_image:p.pair_image,active:!!p.active}),'Stock updated')},'btn solid');
      save.disabled=true;
      const fields=box('row tight',...Object.entries(p.stock).map(([k,v])=>{const [l,i]=field(k,'number',v);i.min=0;i.max=100000;i.step=1;l.className='qty'+(v<=LOW?' warn':'');i.oninput=()=>{save.disabled=false;total.textContent=sum(Object.values(inputs),x=>Number(x.value)||0)};inputs[k]=i;return l}));
      return [box('cell',garment(p),box('grow',el('strong',p.name),el('small',(sample(p)?'Sample · ':'')+(p.active?'Visible':'Hidden')))),fields,total,save];
    }),'No products match.'));
  };
  root.append(card(null,box('toolbar',search('Search products',stockQuery,v=>{stockQuery=v;draw()}),pick('Show',[['all','All stock'],['low','Low (3 or fewer)'],['sold','Sold out']],stockFilter,v=>{stockFilter=v;draw()})),el('small','Saving one row reloads the list, so save each row before editing the next.','muted'),body));draw();
}

function branding(){
  let logo=settings.logo;const preview=box('logo-preview'),paint=()=>{if(!logo)return preview.replaceChildren(el('strong',settings.brand));const i=el('img');i.src=logo;i.alt='Logo';preview.replaceChildren(i)};paint();
  const file=el('input');file.type='file';file.accept='image/png,image/jpeg,image/webp';
  file.onchange=async()=>{const x=file.files[0]&&await openImageStudio(file.files[0],{title:'Store logo'});file.value='';if(x){logo=x;paint();saveLogo.disabled=false}};
  const saveLogo=btn('Save logo',()=>act(saveLogo,()=>api('admin/settings',{logo}),'Logo saved'),'btn solid');saveLogo.disabled=true;
  const label=el('label','Upload logo');label.append(file);
  const locked=state.sales.length>0;
  root.append(card('Logo',preview,label,box('row',saveLogo,btn('Use the brand name instead',()=>{logo='';paint();saveLogo.disabled=false},'link'))),
    settingsForm('Identity',[['brand','Brand name'],['accent','Accent colour','color'],...(locked?[]:[['currency','Currency (locked after the first order)','select',['INR','USD','EUR','GBP'].map(x=>[x,x])]])],locked?'Currency is '+settings.currency+' and is locked because orders exist.':null),
    settingsForm('Storefront wording',[['tagline','Headline'],['intro','Introduction','area'],['hero_kicker','Line above the headline'],['hero_cta','Main button label'],['ticker','Scrolling banner text'],['closing_title','Closing headline'],['footer_note','Footer note']],'Leave a field after the introduction empty to keep the built-in wording.'));
}
let campaignTab='homepage';
function campaignStudio(){
  const fallbackHero='https://images.pexels.com/photos/37233411/pexels-photo-37233411/free-photo-of-elegant-woman-posing-in-fashion-studio.jpeg?auto=compress&cs=tinysrgb&w=1200';
  const fallbackMobile='https://images.pexels.com/photos/34460726/pexels-photo-34460726.jpeg?auto=compress&cs=tinysrgb&w=700';
  const fallbackCategories=[
    ['seasonal','https://images.pexels.com/photos/28593649/pexels-photo-28593649/free-photo-of-fashion-editorial-modern-style-in-studio.jpeg?auto=compress&cs=tinysrgb&w=600','David Mosquera / Pexels'],
    ['lookbook','https://images.pexels.com/photos/13808617/pexels-photo-13808617.jpeg?auto=compress&cs=tinysrgb&w=600','Dennis Truong / Pexels'],
    ['studio','https://images.pexels.com/photos/36976479/pexels-photo-36976479/free-photo-of-portrait-of-woman-in-fashion-studio-setting.jpeg?auto=compress&cs=tinysrgb&w=600','Oscar Steiner / Pexels'],
    ['rail','https://images.pexels.com/photos/34460726/pexels-photo-34460726.jpeg?auto=compress&cs=tinysrgb&w=600','Alena Evseenko / Pexels']
  ];
  const blank={mode:'default',rightsConfirmed:false,hero:{desktopImage:'',mobileImage:'',video:'',title:'',description:'',ctaLabel:'',ctaTarget:'#shop',productId:'',focalX:53,focalY:34,mobileFocalX:54,mobileFocalY:28},categories:[]};
  let draft=JSON.parse(JSON.stringify(state.campaign?.draft||blank));
  draft.hero=Object.assign({},blank.hero,draft.hero||{});
  draft.categories=COLLECTIONS.map(key=>Object.assign({collection:key,image:'',headline:'',description:'',ctaLabel:'Explore',ctaTarget:'#shop',productId:'',focalX:50,focalY:50},(draft.categories||[]).find(x=>x.collection===key)||{}));
  draft.mode=draft.mode==='custom'?'custom':'default';
  const rootPanel=box('campaign-studio'),left=box('campaign-controls'),right=box('campaign-preview-panel');
  const status=el('p',state.campaign?.published?'A custom campaign is live.':'The default campaign imagery is live.','campaign-state');
  const modeLabel=el('label','Live mode');
  const modeSelect=el('select');
  [['default','Default imagery'],['custom','Custom campaign']].forEach(([v,label])=>{const o=el('option',label);o.value=v;o.selected=draft.mode===v;modeSelect.append(o)});
  modeLabel.append(modeSelect);
  const uploadNotice=el('p','Images and videos are uploaded to private admin storage. Draft text and media remain unpublished until you publish.','muted');
  const modeCard=card('Campaign direction',status,modeLabel,uploadNotice);
  const previewHead=box('campaign-preview-head',el('strong','Live preview'),box('campaign-preview-switch'));
  const previewBox=box('campaign-preview');
  const previewMedia=box('campaign-preview-media'),previewImage=el('img'),previewVideo=el('video');
  previewVideo.controls=true;previewVideo.muted=true;previewVideo.playsInline=true;previewVideo.preload='metadata';
  const previewShade=box('campaign-preview-shade'),previewText=box('campaign-preview-copy'),previewKicker=el('small','FORM FOUR / CAMPAIGN'),previewTitle=el('h2'),previewDescription=el('p'),previewCta=el('span','Discover the collection ↗','campaign-preview-cta');
  previewText.append(previewKicker,previewTitle,previewDescription,previewCta);
  previewMedia.append(previewImage,previewVideo,previewShade,previewText);previewBox.append(previewMedia);
  const previewCategories=box('campaign-preview-categories');
  const categoryPreview=[];
  for(const [key,url,credit] of fallbackCategories){const item=box('campaign-preview-category'),img=el('img'),label=el('strong',name(key)),by=el('small',credit);item.append(img,label,by);previewCategories.append(item);categoryPreview.push({key,url,credit,img,label,by})}
  previewBox.append(previewCategories);
  previewHead.querySelector('.campaign-preview-switch').append(btn('Desktop',()=>setPreview('desktop'),'btn'),btn('Mobile',()=>setPreview('mobile'),'btn'));
  let previewMode='desktop';
  function setPreview(mode){previewMode=mode;previewBox.dataset.mode=mode;[...previewHead.querySelectorAll('button')].forEach(b=>{b.setAttribute('aria-pressed',String(b.textContent.toLowerCase()===mode))})}
  setPreview('desktop');
  function renderPreview(){
    const custom=draft.mode==='custom',h=custom?draft.hero:blank.hero;
    const imgPath=previewMode==='mobile'?(h.mobileImage||h.desktopImage||fallbackMobile):(h.desktopImage||fallbackHero);
    previewImage.src=imgPath;previewImage.alt=h.title||'Campaign preview image';
    previewImage.hidden=Boolean(h.video);previewVideo.hidden=!h.video;
    if(h.video){if(previewVideo.src!==location.origin+h.video){previewVideo.src=h.video;previewVideo.poster=imgPath;previewVideo.load()}}
    else if(previewVideo.hasAttribute('src')){previewVideo.removeAttribute('src');previewVideo.load()}
    previewTitle.textContent=h.title||settings.tagline||'Made to be worn.';
    previewDescription.textContent=h.description||settings.intro||'A considered wardrobe. Four perspectives on everyday dressing.';
    previewCta.textContent=(h.ctaLabel||'Discover the collection')+' ↗';
    previewBox.dataset.custom=String(custom);
    categoryPreview.forEach(x=>{const row=custom?draft.categories.find(c=>c.collection===x.key):null;x.img.src=row?.image||x.url;x.img.alt=row?.headline||name(x.key);x.label.textContent=row?.headline||name(x.key);x.by.textContent=row?.image?'FORM FOUR campaign image':x.credit});
  }
  const customFields=el('fieldset',undefined,'campaign-custom-fields');
  customFields.append(el('legend','Campaign media & copy'));
  function changed(){status.textContent='Unsaved campaign changes';renderPreview()}
  function addText(parent,label,obj,key,{areaField=false,max=300,placeholder=''}={}){
    const [l,i]=areaField?area(label,obj[key]||''):field(label,'text',obj[key]||'');
    if(i.maxLength!==undefined)i.maxLength=max;
    if(placeholder)i.placeholder=placeholder;
    i.oninput=()=>{obj[key]=i.value;changed()};parent.append(l);return i;
  }
  function addSelect(parent,label,obj,key,options){
    const [l,s]=select(label,options,obj[key]||options[0]?.[0]||'');s.onchange=()=>{obj[key]=s.value;changed()};parent.append(l);return s;
  }
  const productOptions=[['','No linked catalogue piece'],...state.products.filter(p=>p.active&&!sample(p)).map(p=>[p.id,p.name+' · '+name(p.collection)+' · '+money(p.price)])];
  function addProduct(parent,label,obj,key){
    if(productOptions.length===1){parent.append(el('small','Add a visible catalogue product to link one here.','muted'));return}
    addSelect(parent,label,obj,key,productOptions);
  }
  async function upload(file,type,label){
    if(!file)return '';
    if(type==='video'&&file.size>4_000_000)throw Error('Campaign video must be under 4 MB.');
    if(type==='image'&&!['image/jpeg','image/png','image/webp'].includes(file.type))throw Error('Choose a JPG, PNG or WebP image.');
    if(type==='video'&&!['video/mp4','video/webm'].includes(file.type))throw Error('Choose an MP4 or WebM campaign video.');
    if(file.size<=4_000_000)return uploadBlob(file);
    const result=await openImageStudio(file,{title:label+' — prepare image'});
    return result||'';
  }
  function addUpload(parent,label,obj,key,type,fallback){
    const wrap=box('campaign-upload'),row=box('campaign-upload-head',el('strong',label));
    const input=el('input');input.type='file';input.accept=type==='video'?'video/mp4,video/webm':'image/jpeg,image/png,image/webp';
    const pickFile=el('label','Upload / replace file','btn');pickFile.append(input);
    const remove=btn('Remove',()=>{obj[key]='';changed();paint()},'link');
    const preview=box('campaign-upload-preview'),image=el('img'),current=el('small');
    function paint(){const path=obj[key];if(type==='video'){preview.replaceChildren();current.textContent=path?'Custom video uploaded · under 4 MB':'No campaign video uploaded';preview.append(current)}else{image.src=path||fallback;image.alt=path?'Uploaded campaign image':'Default campaign fallback image';current.textContent=path?'Custom image uploaded':'Default fallback image';preview.replaceChildren(image,current)}remove.disabled=!obj[key]}
    input.onchange=async()=>{const file=input.files?.[0];input.value='';if(!file)return;pickFile.textContent='Uploading…';try{const path=await upload(file,type,label);if(path){obj[key]=path;changed();paint();toast('Campaign media uploaded. Save a draft to keep it.')}}catch(e){toast(e.message)}finally{pickFile.replaceChildren(document.createTextNode('Upload / replace file'),input)}};
    row.append(pickFile,remove);wrap.append(row,preview);parent.append(wrap);paint();
  }
  function addFocal(parent,obj,xKey,yKey,label){
    const set=box('campaign-focal',el('strong',label));
    for(const [key,name_] of [[xKey,'Horizontal'],[yKey,'Vertical']]){const [l,i]=field(name_,'number',String(obj[key]??50));i.min=0;i.max=100;i.step=1;i.oninput=()=>{obj[key]=Math.max(0,Math.min(100,Math.round(Number(i.value)||0)));changed()};set.append(l)}
    parent.append(set)
  }
  const heroBlock=card('Hero image');
  addUpload(heroBlock,'Desktop campaign photograph',draft.hero,'desktopImage','image',fallbackHero);
  addUpload(heroBlock,'Mobile campaign photograph',draft.hero,'mobileImage','image',fallbackMobile);
  addUpload(heroBlock,'Optional silent campaign video',draft.hero,'video','video',fallbackHero);
  const heroFields=box('campaign-field-grid');
  addText(heroFields,'Campaign headline',draft.hero,'title',{max:120,placeholder:'Made to be worn.'});
  addText(heroFields,'Short description',draft.hero,'description',{areaField:true,max:500});
  addText(heroFields,'Button label',draft.hero,'ctaLabel',{max:70,placeholder:'Discover the collection'});
  addSelect(heroFields,'Button destination',draft.hero,'ctaTarget',[['#shop','Shop'],['#runway','Spatial archive'],['#lookbook','Lookbook'],['#studio','Colour studio'],['#rail','Moving rail']]);
  addProduct(heroFields,'Linked catalogue piece',draft.hero,'productId');
  addFocal(heroFields,draft.hero,'focalX','focalY','Desktop focal point (%)');
  addFocal(heroFields,draft.hero,'mobileFocalX','mobileFocalY','Mobile focal point (%)');
  heroBlock.append(heroFields);
  customFields.append(heroBlock);
  const categoriesBlock=card('Collection photographs');
  for(const [key,url] of fallbackCategories){
    const cat=draft.categories.find(x=>x.collection===key),details=el('details',undefined,'campaign-category-edit');details.open=key==='seasonal';
    const summary=el('summary',name(key)+' / campaign image');details.append(summary);
    const imageBlock=card(null);
    addUpload(imageBlock,'Category photograph',cat,'image','image',url);
    const fields=box('campaign-field-grid');
    addText(fields,'Headline',cat,'headline',{max:100,placeholder:name(key)});
    addText(fields,'Description',cat,'description',{areaField:true,max:300});
    addText(fields,'Button label',cat,'ctaLabel',{max:70,placeholder:'Explore'});
    addSelect(fields,'Button destination',cat,'ctaTarget',[['#shop','Collection products'],['#runway','Spatial archive'],['#lookbook','Lookbook'],['#studio','Colour studio'],['#rail','Moving rail']]);
    addProduct(fields,'Linked catalogue piece',cat,'productId');
    addFocal(fields,cat,'focalX','focalY','Photograph focal point (%)');
    imageBlock.append(fields);details.append(imageBlock);categoriesBlock.append(details);
  }
  customFields.append(categoriesBlock);
  const rightsLabel=el('label',undefined,'campaign-rights');
  const rights=el('input');rights.type='checkbox';rights.checked=draft.rightsConfirmed===true;rights.onchange=()=>{draft.rightsConfirmed=rights.checked;changed()};
  rightsLabel.append(rights,el('span','I confirm we have rights to publish the selected photographs and suitable model releases. Linked products must accurately match the campaign image. Stock models must not be presented as endorsing FORM FOUR.'));
  customFields.append(rightsLabel);
  modeSelect.onchange=()=>{draft.mode=modeSelect.value;customFields.disabled=draft.mode!=='custom';changed()};
  customFields.disabled=draft.mode!=='custom';
  const aiNotice=card('Image generation',el('p','AI garment replacement is unavailable. No authorized provider is configured. Manual campaign uploads remain available; no product photograph is altered.','muted'));
  const save=btn('Save draft',async()=>{await act(save,()=>api('admin/campaign',{action:'draft',campaign:draft}),'Campaign draft saved.')},'btn');
  const publish=btn('Publish campaign',async()=>{await act(publish,()=>api('admin/campaign',{action:'publish',campaign:draft}),'Campaign published.')},'btn solid');
  const reset=btn('Reset live campaign to default',async()=>{if(await ask({title:'Restore the default campaign?',text:'The live storefront will return to its existing licensed campaign imagery. Your uploaded files remain until media cleanup runs.',ok:'Reset campaign',phrase:'RESET',danger:true}))await act(reset,()=>api('admin/campaign',{action:'reset'}),'Default campaign restored.')},'btn');
  const cleanup=btn('Clean unlinked uploads',async()=>{await act(cleanup,()=>api('admin/media-cleanup',{}),r=>r.removed+' unlinked uploads removed; '+r.remaining+' remain.')},'btn');
  const actions=box('row campaign-actions',save,publish,reset,cleanup);
  const modeHint=el('p','Default mode keeps the current approved imagery. Custom mode publishes only content you upload and approve.','muted');
  left.append(modeCard,customFields,aiNotice,modeHint,actions);
  right.append(previewHead,previewBox);
  const published=state.campaign?.published;
  const live=published?.mode==='custom'?'Published custom campaign':'Default campaign imagery';
  status.textContent=live+(state.campaign?.updated?' · Last updated '+new Date(state.campaign.updated*1000).toLocaleString():'');
  const head=card('Campaign Studio',el('p','Manage the storefront opening, campaign photographs and collection stories from one reviewable draft.','muted'));
  const homePanel=box('campaign-studio-grid',left,right);
  const scenesPanel=el('section',undefined,'scene-studio');
  homePanel.id='campaign-homepage';
  scenesPanel.id='campaign-scenes';
  const homeTab=btn('Homepage campaign',()=>switchCampaignTab('homepage'),'btn');
  const sceneTab=btn('Shop scenes',()=>switchCampaignTab('scenes'),'btn');
  homeTab.setAttribute('aria-controls',homePanel.id);
  sceneTab.setAttribute('aria-controls',scenesPanel.id);
  const campaignTabs=box('row campaign-section-switch',homeTab,sceneTab);
  campaignTabs.setAttribute('role','group');
  campaignTabs.setAttribute('aria-label','Campaign Studio sections');
  function switchCampaignTab(tab){
    campaignTab=tab;
    const showScenes=tab==='scenes';
    homeTab.setAttribute('aria-pressed',String(!showScenes));
    sceneTab.setAttribute('aria-pressed',String(showScenes));
    homePanel.hidden=showScenes;
    scenesPanel.hidden=!showScenes;
    if(showScenes&&!scenesPanel.childElementCount) mountSceneStudio(scenesPanel,state.products,state.scenes);
  }
  rootPanel.append(head,campaignTabs,homePanel,scenesPanel);root.append(rootPanel);
  switchCampaignTab(campaignTab);
  function renderPreview(){
    const custom=draft.mode==='custom',h=custom?draft.hero:blank.hero,src=previewMode==='mobile'?(h.mobileImage||h.desktopImage||fallbackMobile):(h.desktopImage||fallbackHero);
    previewImage.src=src;previewImage.hidden=Boolean(h.video);previewVideo.hidden=!h.video;
    if(h.video){if(!previewVideo.src.endsWith(h.video)){previewVideo.src=h.video;previewVideo.poster=src;previewVideo.load()}}
    else if(previewVideo.hasAttribute('src')){previewVideo.removeAttribute('src');previewVideo.load()}
    previewTitle.textContent=h.title||settings.tagline||'Made to be worn.';
    previewDescription.textContent=h.description||settings.intro||'A considered wardrobe. Four perspectives on everyday dressing.';
    previewCta.textContent=(h.ctaLabel||'Discover the collection')+' ↗';previewBox.dataset.custom=String(custom);
    categoryPreview.forEach(x=>{const row=custom?draft.categories.find(c=>c.collection===x.key):null;x.img.src=row?.image||x.url;x.label.textContent=row?.headline||name(x.key);x.by.textContent=row?.image?'FORM FOUR campaign image':x.credit});
    customFields.disabled=draft.mode!=='custom';
  }
  const setPreviewOriginal=previewBox.dataset.mode;
  previewBox.dataset.mode=setPreviewOriginal||'desktop';
  renderPreview();
}
function delivery(){
 const panel=card('Delivery coverage',el('p','Enable a state for statewide delivery, or choose individual PIN codes. The bundled directory is a reference, not a carrier guarantee; confirm actual serviceability. Conflicting PIN mappings require an explicit allow rule.','muted')),body=el('div');
 panel.append(body);root.append(panel);
 async function draw(){
  try{
   const states=await api('admin/delivery');if(!panel.isConnected)return;
   body.replaceChildren(table(['State / union territory','Coverage','Directory PINs','PIN rules'],states.map(row=>{
    const [label,mode]=select('Delivery coverage for '+row.state,[['off','Not delivering'],['all','Entire state'],['selected','Selected PINs only']],row.mode);
    mode.onchange=async()=>{mode.disabled=true;try{
     if(mode.value==='off'&&!await ask({title:'Remove '+row.state+'?',text:'This disables delivery and resets its specific PIN rules.'})){mode.value=row.mode;return}
     await api('admin/delivery-state',{state:row.state,mode:mode.value});await draw();toast('Coverage saved');
    }catch(err){toast(err.message);mode.value=row.mode}finally{mode.disabled=false}};
    return [row.state,label,String(row.total),btn('Manage PINs',()=>manage(row.state),'btn')];
   })));
  }catch(err){body.replaceChildren(el('p',err.message,'notice'))}
 }
 function manage(stateName){
  const box_=el('div'),[label,searchInput]=field('Search PIN (prefix)','search'),content=el('div'),prev=btn('Previous',()=>{page--;loadPins()},'btn'),next=btn('Next',()=>{page++;loadPins()},'btn'),info=el('span');let page=0,revision=0;
  searchInput.maxLength=6;searchInput.inputMode='numeric';
  box_.append(el('p','Allow or exclude listed PINs. Reset returns that PIN to the state’s coverage mode.'),label,content,box('row',prev,info,next));
  drawer(stateName+' · PIN codes',box_);
  async function loadPins(){
   const n=++revision;prev.disabled=next.disabled=true;
   try{
    const data=await api('admin/delivery/pins?state='+encodeURIComponent(stateName)+'&q='+encodeURIComponent(searchInput.value.trim())+'&page='+page);
    if(n!==revision||!box_.isConnected)return;
    if(data.mode==='off')content.replaceChildren(el('p','Enable this state in Delivery coverage before changing PINs.','notice'));else content.replaceChildren();
    const rows=data.rows.map(p=>{
     const rule=p.override===null?'Default':p.override?'Allowed':'Excluded',actions=box('row');
     for(const [text,value] of [['Allow',true],['Exclude',false],['Reset',null]]){
      const b=btn(text,async()=>{if(value===true&&p.ambiguous&&!await ask({title:'Verify this PIN?',text:'The directory has conflicting state mappings. Allow only after checking the correct state and carrier coverage.'}))return;
       b.disabled=true;try{await api('admin/delivery-pin',{state:stateName,pin:p.pin,allowed:value});await loadPins();await draw()}catch(err){toast(err.message)}finally{b.disabled=false}
      },'btn');b.disabled=data.mode==='off'||(value===null?p.override===null:p.override===value);actions.append(b);
     }
     return [p.pin+(p.ambiguous?' · Verify':''),p.available?'Available':'Unavailable',rule,actions];
    });
    content.append(table(['PIN','Delivery','Rule',''],rows,'No matching PINs.'));info.textContent=data.total?String(page*100+1)+'–'+Math.min(data.total,(page+1)*100)+' of '+data.total:'0 results';prev.disabled=page===0;next.disabled=(page+1)*100>=data.total;
   }catch(err){if(n===revision)content.replaceChildren(el('p',err.message,'notice'))}
  }
  let timer;searchInput.oninput=()=>{clearTimeout(timer);page=0;timer=setTimeout(loadPins,180)};loadPins();
 }
 draw();
}
function returnsPage(){
 const panel=card('Returns & exchanges',el('p','Seven days from delivery for ordinary requests. Review exceptions and legacy deliveries individually. Bank refunds are simulation-only in the test environment; no money is transferred.','muted')),body=el('div');panel.append(body);root.append(panel);
 api('admin/returns').then(data=>{
  if(!panel.isConnected)return;
  body.replaceChildren(table(['Order','Customer','Request','Status',''],data.rows.map(r=>[r.order_id.slice(0,8),r.email,r.kind+' × '+r.qty,badge(r.status.replaceAll('_',' ')),btn('Review',()=>review(r,data.testMode),'btn')]),'No return or exchange requests.'));
 }).catch(err=>{if(panel.isConnected)body.replaceChildren(el('p',err.message,'notice'))});
 function review(r,testMode){
  const [label,response]=area('Customer-facing update',r.response||'',3);response.maxLength=1000;
  const actions=box('row'),transitions={pending:[['Approve','approved'],['Reject','rejected']],approved:[['Mark item received','received']],received:r.kind==='exchange'?[['Mark exchange complete','exchanged']]:testMode&&r.demo_bank&&r.payment_status==='collected'?[['Simulate bank refund','refunded_test']]:[]};
  for(const [text,status] of transitions[r.status]||[]){const b=btn(text,async()=>{
   if(!await ask({title:text+'?',text:status==='refunded_test'?'This records only a test result. No funds are transferred.':'Confirm the actual request status. Stock and payments are not automatically changed.'}))return;
   if(await act(b,()=>api('admin/return-status',{id:r.id,status,response:response.value}),'Request updated'))ed.close();
  },'btn');actions.append(b)}
  const order=state.orders.find(o=>o.id===r.order_id),item=order?.items?.[r.line_index];
  drawer('Return / exchange',el('p',r.email+' · Order '+r.order_id),el('p',(r.item_name||item?.name||'Order line '+(r.line_index+1))+(r.item_size?' · '+r.item_size:'')+' · Qty '+r.qty),el('p','Reason: '+r.reason.replaceAll('_',' ')+' · '+r.eligibility.replaceAll('_',' ')),el('p',r.note||'No description supplied.'),el('p','Item value '+money(r.item_value,r.currency)+' · '+r.status.replaceAll('_',' ')),r.kind==='return'&&['received','refunded','completed'].includes(r.status)?restockControl(r):null,r.replacement_size?el('p','Requested size: '+r.replacement_size):null,r.kind==='return'?el('p',r.demo_bank?'Fictional test bank details submitted.':'No test bank details submitted.'):null,label,actions);
 }
}
function privacyInbox(){
 const panel=card('Privacy requests',el('p','Review customer requests here. Sending a response records your reply; it does not automatically change or delete account or order records.','muted'));
 const body=el('div');panel.append(body);body.append(el('p','Loading requests…','muted'));
 const labels={access:'Access / copy of data',correction:'Correction',erasure:'Erasure',grievance:'Privacy complaint'};
 function inspect(r){
  const form=el('form',undefined,'form'),[label,input]=area('Response to customer','',4);input.maxLength=1000;input.required=true;
  const send=el('button','Send response','btn solid');send.type='submit';
  form.append(label,send);
  form.onsubmit=async e=>{e.preventDefault();if(!await ask({title:'Send this response?',text:'This closes the pending request with a visible reply. It does not perform erasure or modify the order records.'}))return;if(await act(send,()=>api('admin/privacy-response',{id:r.id,response:input.value}),'Response recorded'))ed.close()};
  drawer(labels[r.kind]||r.kind,el('p',r.email),el('p',r.status+' · '+day(r.created)),el('p',r.note||'No description supplied.'),r.response?el('p','Response: '+r.response):null,r.status==='pending'?form:null);
 }
 api('admin/privacy-requests').then(rows=>{
  if(!panel.isConnected)return;
  body.replaceChildren(el('p','Up to 200 requests; pending requests shown first.','muted'),table(['Customer','Request','Submitted','Status',''],rows.map(r=>[r.email,labels[r.kind]||r.kind,day(r.created),badge(r.status),btn('Review',()=>inspect(r),'btn')]),'No privacy requests.'));
 }).catch(err=>{if(panel.isConnected)body.replaceChildren(el('p',err.message,'notice'))});
 return panel;
}
function support(){
  root.append(settingsForm('Customer support',[['contact','Contact line shown in the footer'],['support_email','Support email','email'],['support_phone','Support phone'],['support_hours','Support hours'],['faq','FAQ','area']],'These details appear on the storefront. Signed-in customers can submit privacy requests; other support uses your configured contact details.'),
    settingsForm('Policies',[['shipping','Shipping','area'],['returns','Returns','area'],['privacy','Privacy','area'],['terms','Terms','area']],'New customer accounts require a published privacy policy. Checkout also requires shipping, returns and terms. Enter the actual reviewed store policies; do not use placeholder text.'),privacyInbox());
}
const PAGES={dashboard,analytics,orders,delivery,returns:returnsPage,customers,payments,products,collections,inventory,aiStudio:()=>renderAIStudio(),campaign:campaignStudio,branding,support};

$('#collapse').onclick=()=>remember('ff-admin-mini',document.body.classList.toggle('mini')?'1':'0');
$('#menu').onclick=()=>document.body.classList.add('menu-open');
$('#scrim').onclick=()=>document.body.classList.remove('menu-open');
$('#reload').onclick=e=>act(e.currentTarget,async()=>{},'Up to date');
$('#logout').onclick=async()=>{try{session=await api('logout',{});signIn()}catch(e){toast(e.message)}};
addEventListener('DOMContentLoaded',async()=>{try{skeleton();session=await api('session');if(session.role==='admin')await enter();else signIn()}catch(e){root.replaceChildren(el('p',e.message),btn('Retry',()=>location.reload(),'btn'));toast(e.message)}});
