'use strict';
// Browser-side cleanup for simple studio backgrounds. No third-party upload or AI claim.
function cutStudioBackground(pixels,w,h){
 const a=pixels.data,n=w*h,seen=new Uint8Array(n),q=new Int32Array(n),samples=[];
 for(let i=0;i<12;i++){let x=Math.round((w-1)*i/11),y=Math.round((h-1)*i/11);for(let p of [x,(h-1)*w+x,y*w,y*w+w-1])if(a[p*4+3]>245)samples.push([a[p*4],a[p*4+1],a[p*4+2]])}
 if(!samples.length)return {status:'Already transparent',removed:0};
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
 return {status:'Studio background removed — inspect edges',removed};
}
async function prepareProductImage(file,{remove=true,fit=true,crop=null,max=1600,quality=.9}={}){
 if(!file||!['image/jpeg','image/png','image/webp'].includes(file.type)||file.size>20_000_000)throw Error('Choose a JPG, PNG or WebP under 20 MB.');
 const url=URL.createObjectURL(file);let im=new Image();try{im.src=url;await im.decode();if(!im.naturalWidth||!im.naturalHeight||im.naturalWidth*im.naturalHeight>60_000_000)throw Error('Image dimensions too large.');
 const box=crop||{x:0,y:0,w:1,h:1},cx=box.x*im.naturalWidth,cy=box.y*im.naturalHeight,cw=Math.max(1,box.w*im.naturalWidth),ch=Math.max(1,box.h*im.naturalHeight);
 const scale=Math.min(1,max/Math.max(cw,ch)),w=Math.max(1,Math.round(cw*scale)),h=Math.max(1,Math.round(ch*scale));
 let c=document.createElement('canvas');c.width=w;c.height=h;let ctx=c.getContext('2d',{willReadFrequently:true});ctx.drawImage(im,cx,cy,cw,ch,0,0,w,h);let pixels=ctx.getImageData(0,0,w,h),a=pixels.data;
 let transparency=0;for(let i=3;i<a.length;i+=4)if(a[i]<12)transparency++;
 let status='Background preserved';if(remove){if(transparency>w*h*.015)status='Existing transparency preserved';else {status=cutStudioBackground(pixels,w,h).status;ctx.putImageData(pixels,0,0)}}
 let out=c;if(fit){let x0=w,y0=h,x1=-1,y1=-1;for(let y=0;y<h;y++)for(let x=0;x<w;x++)if(a[(y*w+x)*4+3]>20){x0=Math.min(x0,x);y0=Math.min(y0,y);x1=Math.max(x1,x);y1=Math.max(y1,y)}if(x1<x0)throw Error('Image is empty.');let sw=x1-x0+1,sh=y1-y0+1;out=document.createElement('canvas');out.width=960;out.height=1200;let z=Math.min(840/sw,1080/sh),dw=sw*z,dh=sh*z;out.getContext('2d').drawImage(c,x0,y0,sw,sh,(960-dw)/2,(1200-dh)/2,dw,dh)}
 const encode=q=>new Promise(r=>out.toBlob(r,'image/webp',q));let q=quality,blob=await encode(q);while(blob&&blob.size>4_000_000&&q>.45){q-=.12;blob=await encode(q)}if(!blob||blob.size>4_000_000)throw Error('Optimized image too large.');return {blob,status:status+(fit?' · centered 960 × 1200':' · optimized')};
 }finally{URL.revokeObjectURL(url)}
}
