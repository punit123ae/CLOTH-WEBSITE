import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const read=p=>readFileSync(new URL('../public/'+p,import.meta.url),'utf8');
const js=read('showroom.js'),html=read('index.html'),css=read('showroom.css');

test('suspended atelier is wired into the homepage without new dependencies',()=>{
 assert.match(html,/<script defer src="\/showroom\.js"><\/script>/);
 assert.match(html,/href="\/showroom\.css"/);
 assert.match(html,/id="showroom"[^>]*hidden/);
 assert.doesNotMatch(js,/import\s|https?:\/\//);
 new Function(js);
});

test('atelier reuses store inspection and labels samples as not for sale',()=>{
 assert.match(js,/typeof detail==='function'\)detail\(p\)/);
 assert.match(js,/startsWith\('demo-'\)/);
 assert.match(html,/Study piece · not for sale/);
});

test('atelier honours reduced motion, missing WebGL and offscreen pause',()=>{
 assert.match(js,/prefers-reduced-motion: reduce/);
 assert.match(js,/useFallback/);
 assert.match(js,/IntersectionObserver/);
 assert.match(js,/webglcontextlost/);
 assert.match(css,/prefers-reduced-motion:reduce/);
});

test('view transitions are shared by home, wardrobe and fitting room',()=>{
 for(const page of ['index.html','wardrobe.html','fitting-room.html'])assert.match(read(page),/href="\/transitions\.css"/);
});
