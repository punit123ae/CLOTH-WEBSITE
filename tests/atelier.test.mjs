import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
const source=readFileSync(new URL('../public/atelier.js',import.meta.url),'utf8');
function setup({reduced=false,canvasAvailable=true}={}){
 const events=()=>({handlers:{},addEventListener(k,f){this.handlers[k]=f},removeEventListener(k){delete this.handlers[k]},emit(k,e){this.handlers[k]?.(e)}});
 const node=()=>Object.assign(events(),{style:{setProperty(){}},dataset:{},attrs:{},classList:{add(){}},setAttribute(k,v){this.attrs[k]=v},append(){},getBoundingClientRect(){return {width:500,height:400,left:0,top:0}}});
 const buttons=[node(),node(),node()],pause=node(),left=node(),right=node(),controls=node(),canvas=node(),scene=node();let fills=[],coords=[],raf=new Map(),serial=0,intersection,resize;
 const ctx={setTransform(){},clearRect(){fills=[];coords=[]},createRadialGradient(){return {addColorStop(){}}},save(){},restore(){},translate(){},scale(){},fillRect(){},beginPath(){},moveTo(x,y){coords.push(x,y)},lineTo(x,y){coords.push(x,y)},closePath(){},fill(){fills.push(this.fillStyle)},stroke(){}};canvas.getContext=()=>canvasAvailable?ctx:null;
 scene.querySelectorAll=()=>buttons;scene.querySelector=k=>({'#atelierPause':pause,'#atelierLeft':left,'#atelierRight':right,'.atelier-controls':controls}[k]);
 const rm=Object.assign(events(),{matches:reduced}),document=Object.assign(events(),{hidden:false,documentElement:{scrollHeight:1000},body:node(),createElement:node,querySelector:k=>({'.atelier-scene':scene,'#atelierCanvas':canvas}[k])});
 const win=events();vm.runInNewContext(source,{document,matchMedia:()=>rm,location:{hash:'#home'},sessionStorage:{getItem:()=>null,setItem(){}},innerHeight:500,scrollY:0,devicePixelRatio:1,addEventListener:win.addEventListener.bind(win),removeEventListener:win.removeEventListener.bind(win),requestAnimationFrame:f=>{raf.set(++serial,f);return serial},cancelAnimationFrame:i=>raf.delete(i),ResizeObserver:class{constructor(f){resize=f}observe(){}},IntersectionObserver:class{constructor(f){intersection=f}observe(){}},setTimeout,clearTimeout});
 function frame(t){const queue=[...raf.values()];raf.clear();queue.forEach(f=>f(t))}
 return {buttons,pause,left,right,controls,document,rm,frame,show:v=>intersection?.([{isIntersecting:v}]),resize:()=>resize?.(),pending:()=>raf.size,fills:()=>fills.slice(),coords:()=>coords.slice()};
}
test('textile mesh renders finite projected geometry; finishes and rotation change render',()=>{const s=setup({reduced:true});s.show(true);s.frame(100);assert.ok(s.fills().length>=300);assert.ok(s.coords().every(Number.isFinite));assert.equal(s.pending(),0);assert.equal(s.pause.disabled,true);const first=s.fills();const initial=s.coords();s.buttons[1].emit('click');s.frame(150);assert.equal(s.buttons[1].attrs['aria-pressed'],'true');assert.notDeepEqual(s.fills(),first);s.right.onclick();s.frame(200);assert.notDeepEqual(s.coords(),initial);assert.equal(s.pending(),0)});
test('scene pauses when user pauses, leaves viewport, or document is hidden',()=>{const s=setup();s.show(true);s.frame(100);assert.equal(s.pending(),1);s.pause.onclick();s.frame(150);assert.equal(s.pending(),0);assert.equal(s.pause.attrs['aria-pressed'],'true');s.pause.onclick();s.frame(200);assert.equal(s.pending(),1);s.show(false);assert.equal(s.pending(),0);s.show(true);assert.equal(s.pending(),1);s.document.hidden=true;s.document.emit('visibilitychange');assert.equal(s.pending(),0)});
test('unavailable canvas keeps fallback and hides unusable controls',()=>{const s=setup({canvasAvailable:false});assert.equal(s.controls.hidden,true);assert.equal(s.pending(),0)});
