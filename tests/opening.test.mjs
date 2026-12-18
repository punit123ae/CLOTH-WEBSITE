import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import worker from '../src/worker.mjs';
import {environment} from './adapter.mjs';
const read=p=>readFileSync(new URL('../public/'+p,import.meta.url),'utf8');
const uploaded=n=>'/uploads/'+n.repeat(48);
function harness(){
 const nodes=new Map();
 function element(){
  const attrs=new Map(),classes=new Set(),styles=new Map();
  return {hidden:true,styles,style:{setProperty:(k,v)=>styles.set(k,v)},
   classList:{toggle:(k,v)=>v?classes.add(k):classes.delete(k),contains:k=>classes.has(k)},
   removeAttribute:k=>attrs.delete(k),get src(){return attrs.get('src')},set src(v){attrs.set('src',v)}};
 }
 const q=k=>{if(!nodes.has(k))nodes.set(k,element());return nodes.get(k)};
 const home=element();home.querySelector=q;
 const window={};vm.runInNewContext(read('opening.js'),{document:{querySelector:()=>home},window});
 return {q,home,update:window.FormFourOpening.update};
}
test('permanent still does not depend on the catalogue or download an automatic film',()=>{
 const {q,update}=harness();update({products:[{image:uploaded('a')}]});assert.equal(q('#campaignImage').src,undefined);
 update({products:[],campaign:{mode:'custom',hero:{video:uploaded('b')}}});
 assert.equal(q('#campaignImage').src,undefined);
 assert.doesNotMatch(read('index.html'),/<video\b|openingAmbient|silk-gallery-loop|openingMotion|ff-opening/);
 assert.match(read('opening.css'),/retail-editorial\.webp/);
});
test('published responsive static campaign photos are optional with permanent fallback',()=>{
 const {q,update,home}=harness();
 update({campaign:{mode:'custom',hero:{desktopImage:uploaded('a'),mobileImage:uploaded('b'),focalX:70,mobileFocalY:30,title:'A'.repeat(60)}}});
 assert.equal(q('#campaignImage').src,uploaded('a'));assert.equal(q('#campaignMobileSource').srcset,uploaded('b'));
 assert.equal(q('#campaignImage').styles.get('--hero-x'),'70%');assert.equal(q('#campaignImage').styles.get('--hero-mobile-y'),'30%');
 assert.equal(home.classList.contains('opening-long'),true);assert.equal(q('.campaign-picture').hidden,true);
 q('#campaignImage').onload();assert.equal(q('.campaign-picture').hidden,false);
 q('#campaignImage').onerror();assert.equal(q('.campaign-picture').hidden,true);
 update({campaign:{mode:'default'}});assert.equal(q('#campaignImage').src,undefined);assert.equal(q('.campaign-picture').hidden,true);
});
test('late photo callbacks cannot show a previous campaign',()=>{
 const {q,update}=harness();update({campaign:{mode:'custom',hero:{desktopImage:uploaded('a')}}});
 const load=q('#campaignImage').onload;update({campaign:{mode:'default'}});load();assert.equal(q('.campaign-picture').hidden,true);
});
test('direct catalogue access with no unrelated photographed collection cards or forced chapters',()=>{
 const html=read('index.html'),hero=html.match(/<section class="hero campaign-hero chapter opening-hero"[\s\S]+?<\/section>/)[0];
 assert.match(hero,/id="openingShop" href="#shop"/);
 assert.match(html.slice(html.indexOf(hero)+hero.length),/^\s*<section id="shop"/);
 assert.doesNotMatch(html,/images\.pexels|id="categories"|id="new-arrivals"|class="ticker"|ff-also/);
 assert.doesNotMatch(read('home.js'),/renderStory|Clothes are not made|ff-manifesto|ff-rooms/);
 for(const hook of ['shopSearch','sizeFilter','sort','filterButtons','stockOnly','savedOnly','grid'])assert.ok(html.includes('id="'+hook+'"'),hook);
 for(const room of ['showroom','runway','lookbook','studio','rail'])assert.match(html,new RegExp('data-room="'+room+'" hidden'));
});
test('campaign cannot replace the primary shop action with a room',()=>{
 const js=read('campaign.js');assert.match(js,/customTarget=linked\|\|target!=='#shop'/);
 assert.match(js,/setLabel\(shopping,customTarget\?'Shop the collection':ctaLabel\)/);assert.match(js,/cta.hidden=!customTarget/);
});
test('local permanent still served correctly and no production film referenced',async()=>{
 const response=await worker.fetch(new Request('https://store.test/opening-assets/retail-editorial.webp'),environment());
 assert.equal(response.status,200);assert.equal(response.headers.get('Content-Type'),'image/webp');
 assert.ok((await response.arrayBuffer()).byteLength>1000);assert.match(response.headers.get('Content-Security-Policy'),/media-src 'self'/);
});
