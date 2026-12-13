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
 const js=read('wardrobe.js');assert.match(js,/image:scene\?\.cutout\|\|p\.pair_image\|\|p\.original_image/);assert.match(js,/worn:p\.studio_image\|\|scene\?\.model/);
});

test('hanging room upgrades a flat render when its worn image finishes loading',()=>{
 const js=read('hanging-room.js');assert.match(js,/film\.modelReady !== modelReady/);assert.match(js,/film = \{host, ctrl, modelReady\}/);
});
