import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import worker from '../src/worker.mjs';
import {environment} from './adapter.mjs';

const read=p=>readFileSync(new URL('../public/'+p,import.meta.url),'utf8');
const uploaded=n=>'/uploads/'+n.repeat(48);
const defaultFilm='/opening-assets/silk-gallery-loop.mp4';

function harness({reduced=false,saveData=false,observer=false}={}){
 const nodes=new Map(),docListeners=new Map(),mediaListeners=new Map(),windowListeners=new Map();
 let intersect;
 function element(){
  const attrs=new Map(),listeners=new Map(),classes=new Set(),styles=new Map();
  return {hidden:true,dataset:{},attrs,styles,paused:true,style:{setProperty:(k,v)=>styles.set(k,v)},
   classList:{add:k=>classes.add(k),remove:k=>classes.delete(k),toggle:(k,v)=>v?classes.add(k):classes.delete(k),contains:k=>classes.has(k)},
   setAttribute:(k,v)=>attrs.set(k,v),getAttribute:k=>attrs.get(k),removeAttribute:k=>attrs.delete(k),
   get src(){return attrs.get('src')},set src(v){attrs.set('src',v)},
   addEventListener:(k,v)=>listeners.set(k,v),click:()=>listeners.get('click')?.(),dispatch:(k,e)=>listeners.get(k)?.(e),
   pause(){this.paused=true},play(){this.paused=false;return Promise.resolve()},load(){}};
 }
 const q=k=>{if(!nodes.has(k))nodes.set(k,element());return nodes.get(k)};
 const home=element();home.querySelector=q;
 q('#openingAmbient').dataset.src=defaultFilm;
 const document={querySelector:()=>home,addEventListener:(k,v)=>docListeners.set(k,v),hidden:false};
 const window={};
 const connection={saveData,addEventListener:(k,v)=>mediaListeners.set('connection:'+k,v)};
 const media={matches:reduced,addEventListener:(k,v)=>mediaListeners.set(k,v)};
 class IO{constructor(fn){intersect=fn} observe(){}}
 if(observer)window.IntersectionObserver=IO;
 const context=vm.createContext({document,window,navigator:{connection},
  matchMedia:()=>media,IntersectionObserver:IO,
  sessionStorage:{getItem:()=> '1'},location:{hash:''},setTimeout,clearTimeout,
  addEventListener:(k,v)=>windowListeners.set(k,v)});
 vm.runInContext(read('opening.js'),context);
 const update=(data={})=>window.FormFourOpening.update(data);
 return {q,home,update,document,media,connection,
  visible:value=>intersect?.([{isIntersecting:value}]),
  setHidden:value=>{document.hidden=value;docListeners.get('visibilitychange')?.()},
  setMotion:value=>{media.matches=value;mediaListeners.get('change')?.()},
  setSaveData:value=>{connection.saveData=value;mediaListeners.get('connection:change')?.()}
 };
}
test('permanent hero never depends on products being added, removed or hidden',()=>{
 const {q,update}=harness();
 update({products:[{id:'shirt',image:uploaded('a'),studio_image:uploaded('b')}]});
 assert.equal(q('#openingAmbient').src,defaultFilm);
 assert.equal(q('#campaignImage').src,undefined);
 update({products:[]});
 assert.equal(q('#openingAmbient').src,defaultFilm);
 assert.equal(q('#campaignImage').src,undefined);
 assert.equal(q('#openingMotion').hidden,false);
});
test('published custom campaign photograph takes priority and broken media falls back to permanent scene',()=>{
 const {q,update}=harness();
 update({campaign:{mode:'custom',hero:{desktopImage:uploaded('a'),mobileImage:uploaded('b'),focalX:70,mobileFocalY:30}}});
 assert.equal(q('#campaignImage').src,uploaded('a'));assert.equal(q('#campaignMobileSource').srcset,uploaded('b'));
 assert.equal(q('#campaignImage').styles.get('--hero-x'),'70%');assert.equal(q('#campaignImage').styles.get('--hero-mobile-y'),'30%');
 assert.equal(q('#openingAmbient').paused,true);
 q('#campaignImage').onload();
 assert.equal(q('.campaign-picture').hidden,false);assert.equal(q('#openingMotion').hidden,true);
 q('#campaignImage').onerror();
 assert.equal(q('.campaign-picture').hidden,true);assert.equal(q('#openingAmbient').paused,false);
});
test('only one film plays, pause controls apply to either film, and broken campaign video falls back',()=>{
 const {q,update}=harness();
 const ambient=q('#openingAmbient'),video=q('#campaignVideo'),motion=q('#openingMotion');
 update({campaign:{mode:'custom',hero:{video:uploaded('a')}}});
 assert.equal(video.src,uploaded('a'));assert.equal(video.paused,false);assert.equal(ambient.paused,true);
 motion.click();assert.equal(video.paused,true);assert.equal(motion.attrs.get('aria-pressed'),'true');assert.equal(motion.attrs.get('aria-label'),'Play background motion');
 motion.click();assert.equal(video.paused,false);
 video.dispatch('error');assert.equal(video.paused,true);assert.equal(ambient.paused,false);
});
test('film downloads and playback respect viewport visibility, hidden tabs, data saver and reduced motion',()=>{
 const {q,visible,setHidden,setMotion,setSaveData}=harness({observer:true});
 assert.equal(q('#openingAmbient').src,undefined);
 visible(true);assert.equal(q('#openingAmbient').src,defaultFilm);assert.equal(q('#openingAmbient').paused,false);
 visible(false);assert.equal(q('#openingAmbient').paused,true);
 visible(true);setHidden(true);assert.equal(q('#openingAmbient').paused,true);
 setHidden(false);assert.equal(q('#openingAmbient').paused,false);
 setMotion(true);assert.equal(q('#openingAmbient').paused,true);assert.equal(q('#openingMotion').hidden,true);
 setMotion(false);setSaveData(true);assert.equal(q('#openingAmbient').paused,true);assert.equal(q('#openingMotion').hidden,true);
});
test('reduced-motion and data saver users never fetch default or custom video on initial load',()=>{
 for(const options of [{reduced:true},{saveData:true}]){
  const {q,update}=harness(options);update({campaign:{mode:'custom',hero:{video:uploaded('b')}}});
  assert.equal(q('#openingAmbient').src,undefined);assert.equal(q('#campaignVideo').src,undefined);
  assert.equal(q('#openingMotion').hidden,true);
 }
});
test('shop follows the compact hero directly and the primary action always goes to the catalogue',()=>{
 const html=read('index.html'),hero=html.match(/<section class="hero campaign-hero chapter opening-hero"[\s\S]+?<\/section>/)[0];
 assert.match(hero,/id="openingShop" href="#shop"/);
 assert.doesNotMatch(hero,/openingProductImage|openingAlternate|openingControls|openingPiece/);
 assert.match(html.slice(html.indexOf(hero)+hero.length),/^\s*<section id="shop"/);
 for(const hook of ['shopSearch','sizeFilter','sort','filterButtons','stockOnly','savedOnly','grid'])assert.ok(html.includes('id="'+hook+'"'),hook);
 const css=read('opening.css');
 assert.match(css,/min-height:clamp\(460px,68svh,620px\)/);
 assert.match(css,/min-height:clamp\(390px,57svh,490px\)/);
});
test('campaign can offer a secondary link without replacing the primary Shop action',()=>{
 const js=read('campaign.js');
 assert.match(js,/customTarget=linked\|\|target!=='#shop'/);
 assert.match(js,/setLabel\(shopping,customTarget\?'Shop the collection':ctaLabel\)/);
 assert.match(js,/cta.hidden=!customTarget/);
 assert.match(js,/openProduct\(hero.productId\)/);
});
test('local permanent film and poster are served with correct MIME types and security policy',async()=>{
 const env=environment();
 for(const [path,type] of [['silk-installation.webp','image/webp'],['silk-gallery-loop.mp4','video/mp4']]){
  const response=await worker.fetch(new Request('https://store.test/opening-assets/'+path),env);
  assert.equal(response.status,200);assert.equal(response.headers.get('Content-Type'),type);
  assert.ok((await response.arrayBuffer()).byteLength>1000);
  assert.match(response.headers.get('Content-Security-Policy'),/media-src 'self'/);
 }
 assert.match(read('opening.js'),/ff-opening-folio/);
 assert.match(read('opening.js'),/setTimeout\(dismiss,1500\)/);
});
