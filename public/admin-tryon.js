'use strict';
const tryonScenes=['spring','summer','autumn','winter','evening'];
const tryonBase=(data,scene)=>data.photos.find(r=>r.scene===scene)?.image||'';
function tryonImage(src,alt){const im=el('img');im.alt=alt;im.style.cssText='max-width:100%;max-height:260px;object-fit:contain';if(src)im.src=src;else im.hidden=true;return im}
async function uploadTryonFile(file){
 if(!file||!['image/jpeg','image/png','image/webp'].includes(file.type)||file.size>4000000)throw Error('Choose a JPEG, PNG or WebP under 4 MB.');
 const data=await new Promise((resolve,reject)=>{const r=new FileReader();r.onload=()=>resolve(String(r.result).split(',')[1]);r.onerror=()=>reject(Error('Image could not be read'));r.readAsDataURL(file)});
 return (await api('admin/upload',{data})).image;
}
function tryonPicker(){const i=el('input');i.type='file';i.accept='image/jpeg,image/png,image/webp';return i}
async function openCouplePhotos(){
 const content=el('div',undefined,'form');drawer('Couple photographs',content);
 content.append(el('p','Upload only photographs you own or have permission to publish and use for virtual try-on. The section stays hidden until a photograph is uploaded. Changed photos invalidate previous previews.','muted'));
 try{const data=await api('admin/tryon');for(const scene of tryonScenes){
  const img=tryonImage(tryonBase(data,scene),scene+' couple'),pick=tryonPicker(),confirm=el('input'),permission=el('label','I have permission to publish and use this image for try-on.'),save=btn('Upload and save',async()=>{save.disabled=true;try{if(!confirm.checked)throw Error('Confirm image usage permission first.');const image=await uploadTryonFile(pick.files[0]);await api('admin/couple-photo',{scene,image,rights_confirmed:true});toast('Photograph saved');if(content.isConnected)openCouplePhotos()}catch(e){toast(e.message)}finally{save.disabled=false}},'btn solid'),reset=btn('Remove photograph',async()=>{reset.disabled=true;try{await api('admin/couple-photo',{scene,image:''});toast('Photograph removed');if(content.isConnected)openCouplePhotos()}catch(e){toast(e.message)}finally{reset.disabled=false}},'btn');
  confirm.type='checkbox';permission.prepend(confirm);content.append(card(scene,img,pick,permission,box('row',save,reset)));
 }}catch(e){content.append(el('p',e.message,'notice'))}
}
async function openTryonPreviews(p){
 const content=el('div',undefined,'form');drawer('Try-on previews — '+p.name,content);
 content.append(btn('Back to product',()=>productDrawer(p),'btn'));
 if(!p.image){content.append(el('p','Save a product photograph first.'));return}
 try{const data=await api('admin/tryon?product_id='+encodeURIComponent(p.id));
 content.append(el('p','Download the correct model crop and product photo, generate an aligned outfit offline, and upload the actual result. Visitors never call a paid AI service.','muted'));
 const [ls,scene]=select('Season',tryonScenes.map(s=>[s,s]),'autumn'),[lm,side]=select('Model',[['0','Left'],['1','Right']],'0'),work=el('div');content.append(ls,lm,work);
 function draw(){
  const sc=scene.value,si=Number(side.value),base=tryonBase(data,sc),row=data.previews.find(r=>r.scene===sc&&r.side===si),valid=row&&row.product_image===p.image&&row.base_image===base;
  if(!base){work.replaceChildren(el('p','Upload a permitted couple photograph for this season first.'));return}
  const img=tryonImage(valid?row.image:'','Saved outfit preview'),pick=tryonPicker();
  const crop=btn('Download model crop',async()=>{try{const b=new Image();b.src=base;await b.decode();const W=b.naturalWidth,H=b.naturalHeight,x0=si?Math.round(.42*W):0,x1=si?W:Math.round(.58*W),c=document.createElement('canvas');c.width=x1-x0;c.height=H;c.getContext('2d').drawImage(b,x0,0,c.width,H,0,0,c.width,H);const a=el('a');a.download=sc+'-'+(si?'right':'left')+'.png';a.href=c.toDataURL('image/png');a.click()}catch{toast('Base photograph unavailable.')}},'btn');
  const garmentLink=el('a','Download product photo','btn');garmentLink.href=p.image;garmentLink.download=p.id;
  async function persist(image){await api('admin/tryon',{product_id:p.id,scene:sc,side:si,product_image:p.image,base_image:base,image});data.previews=data.previews.filter(r=>r.scene!==sc||r.side!==si);if(image)data.previews.push({scene:sc,side:si,product_image:p.image,base_image:base,image});if(scene.value===sc&&Number(side.value)===si)draw()}
  const save=btn('Upload and save preview',async()=>{save.disabled=true;try{await persist(await uploadTryonFile(pick.files[0]));toast('Preview published')}catch(e){toast(e.message)}finally{save.disabled=false}},'btn solid'),remove=btn('Remove preview',async()=>{remove.disabled=true;try{await persist('');toast('Preview removed')}catch(e){toast(e.message)}finally{remove.disabled=false}},'btn');
  work.replaceChildren(card(valid?'Published preview':row?'Preview invalidated by photo change':'No preview yet',box('row',crop,garmentLink),img,pick,box('row',save,remove)));
 }
 scene.onchange=side.onchange=draw;draw();
 }catch(e){content.append(el('p',e.message,'notice'))}
}
