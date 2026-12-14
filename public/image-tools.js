'use strict';
// Browser-side cleanup for simple studio backgrounds. No third-party upload or AI claim.
function hasCheckerboardEdge(pixels,w,h){
 const a=pixels.data;
 // Detect repeated alternating neutral bands on two perpendicular outer edges.
 // Conservative: never infer transparency or delete pixels from a preview.
 function edge(length,pixel){
  let runs=[],last=null,count=0;
  for(let i=0;i<length;i++){
   const j=pixel(i)*4,r=a[j],g=a[j+1],b=a[j+2];
   const neutral=a[j+3]>245&&Math.max(r,g,b)-Math.min(r,g,b)<12&&Math.min(r,g,b)>145;
   const v=neutral?Math.round((r+g+b)/3):null;
   if(v!==null&&last!==null&&Math.abs(v-last)<9){count++;continue}
   if(count)runs.push({v:last,n:count});last=v;count=1;
  }
  if(count)runs.push({v:last,n:count});
  for(let i=1;i+5<runs.length;i++){
   const s=runs.slice(i,i+6),base=s[0],other=s[1];
   if(base.v===null||other.v===null||Math.abs(base.v-other.v)<12||base.n<3||base.n>64)continue;
   if(s.every((r,k)=>r.v!==null&&Math.abs(r.v-(k%2?other.v:base.v))<9&&Math.abs(r.n-base.n)<=Math.max(2,base.n*.25)))return true;
  }
  return false;
 }
 return (edge(w,i=>i)||edge(w,i=>(h-1)*w+i))&&(edge(h,i=>i*w)||edge(h,i=>i*w+w-1));
}
function cutStudioBackground(pixels,w,h){
 const a=pixels.data,n=w*h,seen=new Uint8Array(n),q=new Int32Array(n),samples=[];
 for(let i=0;i<12;i++){let x=Math.round((w-1)*i/11),y=Math.round((h-1)*i/11);for(let p of [x,(h-1)*w+x,y*w,y*w+w-1])if(a[p*4+3]>245)samples.push([a[p*4],a[p*4+1],a[p*4+2]])}
 if(!samples.length)return {status:'Already transparent',removed:0};
 if(hasCheckerboardEdge(pixels,w,h))return {status:'Checkerboard preview detected — kept original; use a transparent source image',removed:0};
 const bg=[0,1,2].map(c=>samples.map(s=>s[c]).sort((x,y)=>x-y)[Math.floor(samples.length/2)]);
 const dist=(r,g,b)=>Math.hypot(r-bg[0],g-bg[1],b-bg[2]);
 const consistent=samples.filter(s=>dist(...s)<38).length/samples.length;
 if(consistent<.84)return {status:'Complex background — kept original',removed:0};
 let head=0,tail=0,removed=0;
 function add(p){if(seen[p])return;seen[p]=1;let j=p*4;if(a[j+3]<12||dist(a[j],a[j+1],a[j+2])<43)q[tail++]=p}
 for(let x=0;x<w;x++){add(x);add((h-1)*w+x)}for(let y=0;y<h;y++){add(y*w);add(y*w+w-1)}
 while(head<tail){let p=q[head++],x=p%w,y=(p/w)|0;if(a[p*4+3]>12)removed++;if(x)add(p-1);if(x<w-1)add(p+1);if(y)add(p-w);if(y<h-1)add(p+w)}
 if(removed<n*.025||removed>n*.78)return {status:'Background uncertain — kept original',removed:0};
 for(let i=0;i<tail;i++)a[q[i]*4+3]=0;
 softenEdges(pixels,w,h,bg);
 return {status:'Studio background removed — inspect edges',removed};
}
// Anti-aliases the outermost ring and removes backdrop colour from it. Pixels inside stay untouched.
function softenEdges(pixels,w,h,bg){
 const a=pixels.data,edge=[];
 const clear=(x,y)=>x>=0&&y>=0&&x<w&&y<h&&a[(y*w+x)*4+3]===0;
 const beside=(x,y)=>clear(x-1,y)||clear(x+1,y)||clear(x,y-1)||clear(x,y+1);
 for(let y=0;y<h;y++)for(let x=0;x<w;x++)if(a[(y*w+x)*4+3]&&beside(x,y))edge.push([x,y]);
 const out=[];
 for(const [x,y] of edge){
  const f=[0,0,0];let n=0;
  for(let dy=-2;dy<=2;dy++)for(let dx=-2;dx<=2;dx++){const u=x+dx,v=y+dy,j=(v*w+u)*4;if(u<0||v<0||u>=w||v>=h||!a[j+3]||beside(u,v))continue;f[0]+=a[j];f[1]+=a[j+1];f[2]+=a[j+2];n++}
  if(!n)continue;
  const i=(y*w+x)*4,d=f.map((s,c)=>s/n-bg[c]),length=d[0]*d[0]+d[1]*d[1]+d[2]*d[2];
  if(length<2500)continue;
  const mix=Math.max(0,Math.min(1,d.reduce((s,dc,c)=>s+(a[i+c]-bg[c])*dc,0)/length));
  if(mix>=.96)continue;
  out.push([i,mix,[0,1,2].map(c=>mix>.35?(a[i+c]-(1-mix)*bg[c])/mix:f[c]/n)]);
 }
 for(const [i,mix,colour] of out){a[i]=colour[0];a[i+1]=colour[1];a[i+2]=colour[2];a[i+3]=Math.round(mix*255)}
}
// Share of the frame that is genuinely clear or partly clear, measured from real alpha.
function transparencyReport(data){let clear=0,soft=0;for(let i=3;i<data.length;i+=4){if(data[i]<16)clear++;else if(data[i]<240)soft++}const n=data.length/4;return {clear:clear/n,soft:soft/n}}
async function inspectImage(source){const bitmap=await createImageBitmap(source),c=document.createElement('canvas'),z=Math.min(1,256/Math.max(bitmap.width,bitmap.height));c.width=Math.max(1,Math.round(bitmap.width*z));c.height=Math.max(1,Math.round(bitmap.height*z));const x=c.getContext('2d',{willReadFrequently:true});x.drawImage(bitmap,0,0,c.width,c.height);bitmap.close();return transparencyReport(x.getImageData(0,0,c.width,c.height).data)}
async function prepareProductImage(file,{remove=true,fit=true,crop=null,max=1600,quality=.9,align='garment'}={}){
 if(!file||!['image/jpeg','image/png','image/webp'].includes(file.type)||file.size>20_000_000)throw Error('Choose a JPG, PNG or WebP under 20 MB.');
 const url=URL.createObjectURL(file);let im=new Image();try{im.src=url;await im.decode();if(!im.naturalWidth||!im.naturalHeight||im.naturalWidth*im.naturalHeight>60_000_000)throw Error('Image dimensions too large.');
 const box=crop||{x:0,y:0,w:1,h:1},cx=box.x*im.naturalWidth,cy=box.y*im.naturalHeight,cw=Math.max(1,box.w*im.naturalWidth),ch=Math.max(1,box.h*im.naturalHeight);
 const scale=Math.min(1,max/Math.max(cw,ch)),w=Math.max(1,Math.round(cw*scale)),h=Math.max(1,Math.round(ch*scale));
 let c=document.createElement('canvas');c.width=w;c.height=h;let ctx=c.getContext('2d',{willReadFrequently:true});ctx.drawImage(im,cx,cy,cw,ch,0,0,w,h);let pixels=ctx.getImageData(0,0,w,h),a=pixels.data;
 let transparency=0;for(let i=3;i<a.length;i+=4)if(a[i]<245)transparency++;
 let status='Background preserved';if(remove){if(transparency>w*h*.002)status='Existing transparency preserved';else {status=cutStudioBackground(pixels,w,h).status;ctx.putImageData(pixels,0,0)}}
 let out=c;if(fit){let x0=w,y0=h,x1=-1,y1=-1;for(let y=0;y<h;y++)for(let x=0;x<w;x++)if(a[(y*w+x)*4+3]>20){x0=Math.min(x0,x);y0=Math.min(y0,y);x1=Math.max(x1,x);y1=Math.max(y1,y)}if(x1<x0)throw Error('Image is empty.');let sw=x1-x0+1,sh=y1-y0+1;out=document.createElement('canvas');const model=align==='model';out.width=model?768:960;out.height=model?1152:1200;let z=Math.min(out.width*(model?.96:.9)/sw,out.height*(model?.95:.9)/sh),dw=sw*z,dh=sh*z;out.getContext('2d').drawImage(c,x0,y0,sw,sh,(out.width-dw)/2,model?out.height*.98-dh:(out.height-dh)/2,dw,dh)}
 const encode=q=>new Promise(r=>out.toBlob(r,'image/webp',q));let q=quality,blob=await encode(q);while(blob&&blob.size>4_000_000&&q>.45){q-=.12;blob=await encode(q)}if(!blob||blob.size>4_000_000)throw Error('Optimized image too large.');const alpha=transparencyReport(out.getContext('2d').getImageData(0,0,out.width,out.height).data);
 return {blob,alpha,status:status+(fit?` · aligned ${out.width} × ${out.height}`:' · optimized')};
 }finally{URL.revokeObjectURL(url)}
}
