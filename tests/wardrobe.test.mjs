import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {Script} from 'node:vm';
const read=p=>readFileSync(new URL('../public/'+p,import.meta.url),'utf8');

test('wardrobe loads the shared renderer and rail motion before the page script',()=>{
 const html=read('wardrobe.html');
 const at=name=>html.indexOf('src="/'+name+'"');
 assert.ok(at('cinema.js')>=0&&at('cinema.js')<at('wardrobe-rail.js'));
 assert.ok(at('wardrobe-rail.js')<at('wardrobe.js'));
 assert.doesNotThrow(()=>new Script(read('wardrobe-rail.js'),{filename:'wardrobe-rail.js'}));
});

test('rail motion honours reduced motion, cleans up and drops broken garments',()=>{
 const js=read('wardrobe-rail.js');
 assert.match(js,/prefers-reduced-motion: reduce/);
 assert.match(js,/signal\.addEventListener\('abort'/);
 assert.match(js,/cancelAnimationFrame\(raf\)/);
 assert.match(js,/addEventListener\('error'[^\n]*drop\(piece\.id\)/);
 assert.doesNotMatch(js,/https:\/\/|scene-demo|scene-test|try-?on/i);
});
