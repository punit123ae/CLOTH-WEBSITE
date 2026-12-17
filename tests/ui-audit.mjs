// Local browser audit (not part of npm test): seeds a synthetic in-memory store, walks the
// customer and admin screens at several viewports, and reports contrast, overflow and console errors.
// Run: NODE_PATH=$(npm root -g) node tests/ui-audit.mjs [outDir]
import {createServer} from 'node:http';import {createRequire} from 'node:module';import {mkdirSync} from 'node:fs';
import worker from '../src/worker.mjs';import {environment} from './adapter.mjs';
const {chromium}=createRequire(import.meta.url)('playwright'),out=process.argv[2]||'/tmp/ui-audit';mkdirSync(out,{recursive:true});
const env=environment(),PORT=8793,BASE='http://127.0.0.1:'+PORT;
const server=createServer(async(q,s)=>{const b=[];for await(const c of q)b.push(c);const r=await worker.fetch(new Request(BASE+q.url,{method:q.method,headers:q.headers,body:b.length?Buffer.concat(b):undefined}),env);s.writeHead(r.status,Object.fromEntries(r.headers));s.end(Buffer.from(await r.arrayBuffer()))}).listen(PORT);
const CONTRAST=()=>{
 const parse=c=>{const m=c.match(/rgba?\(([^)]+)\)/);if(!m)return null;const p=m[1].split(/[ ,\/]+/).filter(Boolean).map(Number);return {r:p[0],g:p[1],b:p[2],a:p[3]??1}};
 const lum=({r,g,b})=>{const f=v=>{v/=255;return v<=.03928?v/12.92:((v+.055)/1.055)**2.4};return .2126*f(r)+.7152*f(g)+.0722*f(b)};
 const over=(top,bot)=>({r:top.r*top.a+bot.r*(1-top.a),g:top.g*top.a+bot.g*(1-top.a),b:top.b*top.a+bot.b*(1-top.a),a:1});
 function bg(node){let layers=[];for(let n=node;n;n=n.parentElement){const s=getComputedStyle(n);if(s.backgroundImage!=='none'&&!s.backgroundImage.startsWith('linear-gradient(rgba(0, 0, 0, 0)'))return null;const c=parse(s.backgroundColor);if(c&&c.a>0){layers.push(c);if(c.a===1)break}}let base={r:255,g:255,b:255,a:1};for(const c of layers.reverse())base=over(c,base);return base}
 const bad=[];const root=document.querySelector('dialog[open]')||document.body,w=document.createTreeWalker(root,NodeFilter.SHOW_TEXT);let t;
 while(t=w.nextNode()){const txt=t.textContent.trim();if(!txt)continue;const e=t.parentElement;if(!e||['SCRIPT','STYLE','NOSCRIPT'].includes(e.tagName))continue;const s=getComputedStyle(e),r=e.getBoundingClientRect();if(s.visibility==='hidden'||s.display==='none'||+s.opacity===0||r.width<2||r.height<2)continue;if(e.closest('[hidden],[aria-hidden=true]'))continue;if(e.closest('dialog:not([open])'))continue;
  const fg0=parse(s.color);let op=1;for(let n=e;n;n=n.parentElement)op*=+getComputedStyle(n).opacity;const b=bg(e);if(!b||!fg0)continue;const fg=over({...fg0,a:fg0.a*op},b),L1=lum(fg),L2=lum(b),ratio=(Math.max(L1,L2)+.05)/(Math.min(L1,L2)+.05),size=parseFloat(s.fontSize),big=size>=24||(size>=18.66&&+s.fontWeight>=700),need=big?3:4.5;
  if(ratio<need&&!(e.disabled||e.closest(':disabled')))bad.push({text:txt.slice(0,50),ratio:+ratio.toFixed(2),need,size,sel:(e.className&&typeof e.className==='string'?e.tagName.toLowerCase()+'.'+e.className.split(' ')[0]:e.tagName.toLowerCase())})}
 return bad};
export {server,env,BASE,out,CONTRAST,chromium};
