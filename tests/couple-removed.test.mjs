import test from 'node:test';
import assert from 'node:assert/strict';
import worker from '../src/worker.mjs';
import {environment} from './adapter.mjs';
function client(env){let cookie='',csrf='';return async(path,data)=>{const r=await worker.fetch(new Request('https://store.test/api/'+path,{method:data===undefined?'GET':'POST',headers:{Cookie:cookie,Origin:'https://store.test','X-CSRF-Token':csrf,'Content-Type':'application/json'},body:data===undefined?undefined:JSON.stringify(data)}),env);if(r.headers.has('set-cookie'))cookie=r.headers.get('set-cookie').split(';')[0];const out=await r.json();if(out.csrf)csrf=out.csrf;return {status:r.status,out}}}
test('removed couple and try-on endpoints stay unavailable',async()=>{
 const e=environment(),c=client(e);await c('session');await c('setup',{email:'admin@example.com',password:'test-password-123',token:e.SETUP_TOKEN});
 assert.equal((await c('tryon?config=1')).status,404);
 assert.equal((await c('admin/tryon')).status,404);
 assert.equal((await c('admin/tryon',{})).status,404);
 assert.equal((await c('admin/couple-photo',{})).status,404);
 assert.equal((await c('store')).status,200);
});
