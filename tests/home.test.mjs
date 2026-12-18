import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const read=p=>readFileSync(new URL('../public/'+p,import.meta.url),'utf8');
const js=read('home.js'),css=read('home.css'),html=read('index.html');

test('homepage layer is self-hosted, catalogue-only and respects motion settings',()=>{
  assert.ok(html.indexOf('/home.js')>html.indexOf('/showroom.js'));
  assert.doesNotMatch(css,/https?:\/\//);
  for(const [,file] of css.matchAll(/url\(\/(fonts\/[\w-]+\.woff2)\)/g))assert.ok(readFileSync(new URL('../public/'+file,import.meta.url)).length>1000);
  assert.match(read('fonts/OFL-Instrument-Serif.txt'),/Open Font License/);
  assert.match(read('fonts/OFL-Instrument-Sans.txt'),/Open Font License/);
  assert.match(js,/data-room/);
  assert.doesNotMatch(js,/renderStory|ff-manifesto/);
  assert.match(read('opening.js'),/mode==='custom'/);
  assert.doesNotMatch(read('opening.js'),/sceneCatalogue\(|data\.products/);
  assert.match(read('opening.css'),/prefers-reduced-motion:reduce/);
  assert.match(css,/prefers-reduced-motion:reduce/);
  assert.doesNotMatch(js,/innerHTML|try-?on/i);
});

test('footer keeps the hooks the store fills in',()=>{
  for(const hook of ['id="footerContact"','id="legalLinks"','id="storeNotice"','data-page="privacy"','data-brand'])assert.ok(html.includes(hook),hook);
});
