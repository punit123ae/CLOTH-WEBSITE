import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
const read=p=>readFileSync(new URL('../public/'+p,import.meta.url),'utf8');

function element(tag='',text='',className=''){
 const n={tag,text:String(text??''),className,children:[],attrs:{},hidden:false,isConnected:true,
  append(...nodes){for(const child of nodes){if(typeof child==='object')child.parentNode=this;this.children.push(child)}},
  replaceChildren(...nodes){this.children=[];this.append(...nodes)},
  insertBefore(child,ref){child.parentNode=this;this.children.splice(this.children.indexOf(ref),0,child)},
  setAttribute(k,v){this.attrs[k]=v},removeAttribute(k){delete this.attrs[k]},checkValidity(){return true},
  get textContent(){return this.text+this.children.map(n=>typeof n==='object'?n.textContent:String(n)).join(' ')},
  set textContent(v){this.text=String(v);this.children=[]}};
 return n;
}
const all=(n,fn)=>[...(fn(n)?[n]:[]),...n.children.flatMap(x=>typeof x==='object'?all(x,fn):[])];
function harness(){
 const p={id:'shirt',name:'Studio shirt',price:129900,stock:{M:3}},bag=[{id:'shirt',size:'M',qty:2}],body=element('body'),calls=[],persisted=[];
 const field=(label,type,value='')=>{const l=element('label',label),i=element('input');i.value=value;i.type=type;l.append(i);return [l,i]};
 const select=(label,options,value)=>{const l=element('label',label),i=element('select');i.value=value;i.options=options;l.append(i);return [l,i]};
 const context={bag,checkoutKey:null,settings:{checkout:'cod',currency:'INR'},session:{email:'test@example.invalid'},reduced:true,modal:{open:true,classList:{add(){}},close(){}},
  $:()=>null,open:()=>{body.replaceChildren();return body},el:element,btn:(text,fn,c)=>Object.assign(element('button',text,c),{click:fn}),field,select,byId:()=>p,garment:()=>element('img'),money:n=>'₹'+(n/100).toFixed(2),persist:()=>persisted.push(1),toast:()=>{},deliveryChecker:()=>element('form'),publishedPolicies:()=>true,policyDetails:k=>element('details',k),
  api:async(path,data)=>{calls.push([path,data]);if(path==='delivery/states')return ['Maharashtra'];if(path==='checkout/quote')return {subtotal:259800,discount:10000,delivery:5000,cod:2000,total:256800,eta:{min:3,max:5}};throw Error('unexpected API call')}};
 const source=read('app.js'),bagCode=source.slice(source.indexOf('function showBag()'),source.indexOf("$('#bag').onclick=showBag;")),checkoutCode=source.slice(source.indexOf('async function checkout()'),source.indexOf('function checkoutChoice()'));
 vm.createContext(context);vm.runInContext(bagCode+'\n'+checkoutCode,context);
 return {context,body,calls,persisted};
}
test('bag rows show each size, quantity, line total and real subtotal; edits do not call checkout',()=>{
 const {context,body,calls}=harness();context.showBag();
 assert.match(body.textContent,/Studio shirt/);assert.match(body.textContent,/Size M/);assert.match(body.textContent,/Subtotal.*₹2598\.00/);
 const plus=all(body,n=>n.attrs['aria-label']==='Increase quantity of Studio shirt')[0];plus.click();assert.equal(context.bag[0].qty,3);assert.match(body.textContent,/₹3897\.00/);
 all(body,n=>n.text==='Remove')[0].click();assert.equal(context.bag.length,0);assert.match(body.textContent,/Your bag is empty/);assert.equal(calls.length,0);
});
test('checkout displays the actual server quote in the billing panel and keeps submit gated',async()=>{
 const {context,body,calls}=harness();await context.checkout();
 const fld=label=>all(body,n=>n.tag==='label'&&n.text===label)[0].children[0];
 const submit=all(body,n=>n.type==='submit')[0];assert.equal(submit.disabled,true);
 assert.match(body.textContent,/Cash on delivery/);assert.match(body.textContent,/Enter your state and PIN code/);
 fld('State / union territory').value='Maharashtra';fld('Postal code').value='411001';fld('Discount code (optional)').value='TEST';
 await fld('State / union territory').onchange();
 const bill=all(body,n=>n.className==='ff-bill')[0];
 assert.match(bill.textContent,/Discount \(TEST\).*₹100\.00/);assert.match(bill.textContent,/Delivery.*₹50\.00/);assert.match(bill.textContent,/Cash on delivery charge.*₹20\.00/);assert.match(bill.textContent,/Total to pay on delivery.*₹2568\.00/);
 assert.equal(submit.disabled,false);assert.deepEqual(calls.map(c=>c[0]),['delivery/states','checkout/quote']);
 fld('Discount code (optional)').oninput();assert.equal(submit.disabled,true);
});
test('room selection opens only the requested experience; closing restores shopping',()=>{
 let click,hashChange,scrolled='',hash='';
 const rooms=['showroom','runway','lookbook','studio','rail'].map(id=>({dataset:{room:id},hidden:true,querySelector:()=>({classList:{toggle(){},remove(){}}}),scrollIntoView:()=>{scrolled=id}}));
 const shop={scrollIntoView:()=>{scrolled='shop'}};
 const context={document:{querySelectorAll:()=>rooms,querySelector:s=>s==='#shop'?shop:null,addEventListener:(type,fn)=>{click=fn}},matchMedia:()=>({matches:true}),dispatchEvent(){},Event:class{},history:{replaceState:(_,x,h)=>{hash=h}},location:{hash:''},addEventListener:(type,fn)=>{hashChange=fn},window:{}};
 vm.runInNewContext(read('home.js'),context);
 assert.ok(rooms.every(r=>r.hidden));
 click({target:{closest:s=>s.startsWith('[data-close')?null:{getAttribute:()=> '#rail'}},preventDefault(){}});
 assert.deepEqual(rooms.filter(r=>!r.hidden).map(r=>r.dataset.room),['rail']);assert.equal(hash,'#rail');assert.equal(scrolled,'rail');
 click({target:{closest:s=>s.startsWith('[data-close')?{}:null}});
 assert.ok(rooms.every(r=>r.hidden));assert.equal(hash,'#shop');assert.equal(scrolled,'shop');
});
