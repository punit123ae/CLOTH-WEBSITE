import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {Script} from 'node:vm';
const read=p=>readFileSync(new URL('../public/'+p,import.meta.url),'utf8');
test('cinema and all three scene scripts parse; fitting loads renderer first',()=>{
 for(const p of ['cinema.js','fitting-room.js','wardrobe.js','hanging-room.js']) assert.doesNotThrow(()=>new Script(read(p),{filename:p}));
 const html=read('fitting-room.html');assert.ok(html.indexOf('/cinema.js')>=0);assert.ok(html.indexOf('/cinema.js')<html.indexOf('/fitting-room.js'));
});
test('fitting room renders only the selected full outfit and keeps the static fallback',()=>{
 const js=read('fitting-room.js');assert.match(js,/attach\(actor,image,null,\{modelOnly:true,stage\}\)/);assert.match(js,/clearCinema\(\);/);assert.match(read('fitting-room.css'),/\.figure\.ff-gl > img\{opacity:0\}/);
});
test('cinema supports single images, suspends inactive frames and preserves model geometry',()=>{
 const js=read('cinema.js');assert.match(js,/1\.,uSingle\)/);assert.match(js,/if\(uModelOnly>\.5\)\{dx=0\.;slope=0\.;\}/);assert.match(js,/visible && !document\.hidden && !reduced\.matches/);assert.match(js,/suspend\(\); canvas\.hidden = true/);
});
test('wardrobe separates approved worn imagery from the flat garment source',()=>{
 const js=read('shared.js');assert.match(js,/const flat=upload\(p\.pair_image\)\?p\.pair_image:original/);assert.match(js,/worn:approved\(p\.studio_image\)\?p\.studio_image/);assert.match(read('wardrobe.js'),/sceneCatalogue\(products\)/);
});

test('hanging room upgrades a flat render when its worn image finishes loading',()=>{
 const js=read('hanging-room.js');assert.match(js,/film\.modelReady !== modelReady/);assert.match(js,/film = \{host, ctrl, modelReady\}/);
});

test('three rooms use only uploaded real products and approved studio images, never pre-made scenes',()=>{
 for(const p of ['wardrobe.js','hanging-room.js','fitting-room.js']){
  const js=read(p);assert.match(js,/sceneCatalogue\(products\)/);assert.doesNotMatch(js,/scene-test|scene-demo|demoLooks|const synthetic|scenes\?\./);
 }
 const context={};new Script(read('shared.js')+'\nthis.selectSceneProducts=sceneCatalogue;').runInNewContext(context);
 const upload='/uploads/'+'a'.repeat(48),worn='/studio-image/'+'b'.repeat(48);
 const rows=context.selectSceneProducts([{id:'demo-x',image:upload},{id:'hidden',active:0,image:upload},{id:'made-up',image:'/scene-test/shirt-1.webp'},{id:'real',image:worn,original_image:upload,studio_image:worn},{id:'flat',image:upload,worn:'/scene-test/model-1.webp'}]);
 assert.deepEqual(Array.from(rows,p=>p.id),['real','flat']);assert.equal(rows[0].image,upload);assert.equal(rows[0].worn,worn);assert.equal(rows[1].worn,'');
 assert.equal(context.selectSceneProducts([]).length,0);
});

test('fitting room follows the garment colour, drops broken looks and stays try-on free',()=>{
 const js=read('fitting-room.js'),css=read('fitting-room.css'),html=read('fitting-room.html');
 assert.match(js,/setProperty\('--tone'/);assert.match(js,/broken\.add\(look\.image\)/);assert.match(js,/reduced\.matches/);
 assert.match(css,/prefers-reduced-motion:reduce\)\{[^}]*animation:none/);
 assert.doesNotMatch(js+html,/try-?on|getUserMedia|type="file"/i);
});
