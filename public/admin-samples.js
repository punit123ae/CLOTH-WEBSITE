'use strict';
// Sample studio: generate, preview, edit and publish sample products (ids start with "demo-", never purchasable).
(()=>{
const PALETTE=[['Bone','#d9d0c1'],['Charcoal','#37383a'],['Olive','#6f7255'],['Rust','#a65a3a'],['Navy','#2d3a55'],['Sand','#bfa98a'],['Oxblood','#6e2f2c'],['Sage','#93a08c'],['Ecru','#e4dccb'],['Slate','#5f6d78'],['Ochre','#b4893c'],['Ink','#202430']];
const KINDS={hood:{nouns:['Hoodie','Pullover','Hooded Sweat'],cloth:['Brushed Fleece','Loopback Cotton','French Terry'],price:[1999,4499],query:'hoodie sweatshirt'},
  coat:{nouns:['Overcoat','Chore Jacket','Field Jacket','Car Coat'],cloth:['Wool Blend','Waxed Cotton','Twill','Canvas'],price:[3999,9999],query:'coat jacket'},
  shirt:{nouns:['Shirt','Overshirt','Tee','Camp Shirt'],cloth:['Oxford','Linen','Poplin','Heavy Jersey'],price:[1299,3499],query:'shirt clothing'},
  dress:{nouns:['Dress','Midi Dress','Slip Dress','Shirt Dress'],cloth:['Satin','Linen','Crepe','Ribbed Knit'],price:[2499,6999],query:'dress fashion'}};
const WORDS=['Harbour','Meridian','Atlas','Quiet','Studio','Northline','Drift','Cinder','Marlow','Vesper','Orchard','Foundry','Solstice','Ridge','Calder','Ember'];
const FITS=['A relaxed cut','A clean, straight fit','An easy oversized shape','A tailored line'],USES=['made for layering through the week','that holds its shape from morning to evening','with room to move','for warm days and cool evenings'];
const SIZES=['XS','S','M','L','XL','XXL'],pools=new Map();
const opts={count:8,collections:new Set(COLLECTIONS),sizes:new Set(['S','M','L','XL']),min:0,max:0,stockMin:0,stockMax:20,provider:'openverse',cut:false,visible:true};
let drafts=[],busy=false,serial=0;
const photoCache=new Map();
function clearPhotoCache(){for(const p of photoCache.values())if(p?.preview)URL.revokeObjectURL(p.preview);photoCache.clear();pools.clear()}
async function checkedPhoto(p){if(photoCache.get(p.id))return photoCache.get(p.id);try{const r=await fetch(p.src,{signal:AbortSignal.timeout(12000)});if(!r.ok)throw Error('Photo unavailable');const blob=await r.blob();if(!['image/jpeg','image/png','image/webp'].includes(blob.type)||blob.size>8000000)throw Error('Unsupported photo');const preview=URL.createObjectURL(blob);try{const img=new Image();img.src=preview;await img.decode();const photo={...p,preview,blob};photoCache.set(p.id,photo);return photo}catch(e){URL.revokeObjectURL(preview);throw e}}catch(e){console.warn('Sample photo failed:',p.id,e.message);photoCache.set(p.id,null);return null}}
const rand=(a,b)=>a+Math.floor(Math.random()*(b-a+1)),one=a=>a[rand(0,a.length-1)];

function uniqueName(kind){
  const taken=new Set([...state.products,...drafts].map(p=>p.name.toLowerCase()));
  for(let i=0;i<60;i++){const n=one(WORDS)+' '+one(KINDS[kind].cloth)+' '+one(KINDS[kind].nouns);if(!taken.has(n.toLowerCase()))return n}
  return one(WORDS)+' '+one(KINDS[kind].nouns)+' '+(++serial+state.products.length);
}
function make(collection){
  const kind=one(Object.keys(KINDS)),[colourName,color]=one(PALETTE),[lo,hi]=opts.max>opts.min?[opts.min,opts.max]:KINDS[kind].price;
  const name=uniqueName(kind),stock=Object.fromEntries(SIZES.filter(s=>opts.sizes.has(s)).map(s=>[s,rand(opts.stockMin,Math.max(opts.stockMin,opts.stockMax))]));
  return {name,kind,collection,color,colourName,stock,price:(Math.max(1,Math.round(rand(lo,hi)/100))*100-1)*100,
    description:one(FITS)+' in '+colourName.toLowerCase()+' '+name.split(' ').slice(1,-1).join(' ').toLowerCase()+', '+one(USES)+'. Sample piece, not for sale.',photo:null,provider:opts.provider,requiresPhoto:opts.provider!=='none'};
}
async function pool(kind,provider){
  const key=provider+kind;
  if(!pools.has(key))pools.set(key,{page:0,list:[],all:[],exhausted:false});
  const p=pools.get(key);
  if(!p.list.length&&!p.exhausted){
    try{
      const page=++p.page,list=await api('admin/photos?provider='+provider+'&page='+page+'&q='+encodeURIComponent(KINDS[kind].query));
      const fresh=list.filter(x=>!p.all.some(y=>x.id===y.id));
      p.list=fresh.sort(()=>Math.random()-.5);p.all.push(...fresh);
      if(!fresh.length||page>=3)p.exhausted=true;
    }catch{p.exhausted=true}
  }
  return p;
}
// Real-photo mode never silently falls back to an illustration.
// Reuse verified photos only after exhausting fresh candidates, so a large batch remains useful.
async function assignPhoto(d){
  if(!d.requiresPhoto){d.photo=null;return}
  const used=new Set(drafts.filter(x=>x!==d).map(x=>x.photo?.id));
  const current=d.photo?.id,p=await pool(d.kind,d.provider);
  let next=null;
  for(let round=0;round<3&&!next;round++){
    while(p.list.length&&!next){
      const candidate=p.list.pop();
      if(candidate.id!==current&&!used.has(candidate.id))next=await checkedPhoto(candidate);
    }
    if(next||p.exhausted)break;
    await pool(d.kind,d.provider);
  }
  if(!next)for(const candidate of p.all.filter(x=>x.id!==current&&!used.has(x.id))){next=await checkedPhoto(candidate);if(next)break}
  if(!next)for(const candidate of p.all.filter(x=>x.id!==current)){next=await checkedPhoto(candidate);if(next)break}
  if(!next&&current)return;
  d.photo=next;
  if(next?.color){d.color=next.color;d.colourName=next.colourName;d.name=one(WORDS)+' '+next.label;const taken=new Set([...state.products,...drafts.filter(x=>x!==d)].map(x=>x.name.toLowerCase()));while(taken.has(d.name.toLowerCase()))d.name=one(WORDS)+' '+next.label+' '+(++serial);d.description=next.label+'. Reference photograph for a demonstration product; not for sale.'}
  d.photoError=next?'':'No usable photograph. Try Upload photo, retry the provider, or remove this draft.';
}
async function generate(){
  const cols=COLLECTIONS.filter(k=>opts.collections.has(k));
  if(!cols.length||!opts.sizes.size)return toast('Choose at least one collection and one size.');
  busy=true;clearPhotoCache();drafts=[];render();
  for(let i=0;i<opts.count;i++)drafts.push(make(cols[i%cols.length]));
  for(const d of drafts){try{await assignPhoto(d)}catch{d.photoError='Photo unavailable. Retry or remove this draft.'}}
  busy=false;render();
  const missing=drafts.filter(d=>d.requiresPhoto&&!d.photo).length;
  if(missing)toast(missing+' drafts need photos before publishing. No illustrations will be substituted.');
}
async function publishOne(d){
  let image='';
  if(d.photo){
    let blob=d.photo.blob;if(!blob){const r=await fetch(d.photo.src);if(!r.ok)throw Error('A photo could not be downloaded. Pick another one.');blob=await r.blob()}
    const prepared=await prepareProductImage(blob,{remove:opts.cut,fit:false,max:1100,quality:.82});image=await uploadBlob(prepared.blob);
  }
  const data={sample:true,name:d.name,collection:d.collection,description:d.description,price:d.price,color:d.color,kind:d.kind,stock:d.stock,image,pair_image:'',active:opts.visible};
  if(d.photo&&!state.upgrade)Object.assign(data,{credit:d.photo.credit,credit_url:d.photo.link});
  await api('admin/product',data);
}
async function publish(button){
  if(drafts.some(d=>d.requiresPhoto&&!d.photo))return toast('Every photo-mode draft needs a valid photograph. Retry or remove the missing drafts.');
  if(drafts.some(d=>d.photo)&&state.upgrade)return toast('Apply the database update first, so photo credits are saved.');
  if(!await ask({title:'Publish '+drafts.length+' sample pieces?',text:'They are labelled as samples and cannot be ordered. Check that every photo shows what you expect.'}))return;
  busy=true;button.disabled=true;let done=0;const total=drafts.length;
  try{while(drafts.length){button.textContent='Publishing '+(done+1)+' of '+total+'…';await publishOne(drafts[0]);drafts.shift();done++}}
  catch(e){toast(e.message+' ('+done+' published, the rest are still here.)')}
  busy=false;if(!drafts.length)clearPhotoCache();await refresh();if(done===total)toast(done+' sample pieces published');
}

function draftCard(d,i){
  const art=el('div',undefined,'art');art.style.setProperty('--c',d.color);
  if(d.photo){const img=el('img');img.src=d.photo.preview||d.photo.src;img.alt=d.name;img.loading='lazy';img.onerror=()=>{d.photo=null;d.photoError='Photo could not be displayed. Retry or remove this draft.';render()};art.append(img)}else if(d.requiresPhoto){art.append(el('p',d.photoError||'Photograph unavailable','muted'))}else art.append(garment(d));
  const [ln,n]=field('Name','text',d.name),[lp,p]=field('Price ('+settings.currency+')','number',d.price/100),[lc,c]=select('Collection',COLLECTIONS.map(k=>[k,name(k)]),d.collection),[lco,co]=field('Colour','color',d.color),[ls,s]=field('Stock','text',Object.entries(d.stock).map(([k,v])=>k+':'+v).join(', ')),[ld,desc]=area('Description',d.description,3);
  n.maxLength=100;p.min=0;
  n.onchange=()=>d.name=n.value.trim()||d.name;p.onchange=()=>d.price=Math.max(0,Math.round(Number(p.value)*100));c.onchange=()=>d.collection=c.value;desc.onchange=()=>d.description=desc.value;co.onchange=()=>{d.color=co.value;render()};
  s.onchange=()=>{const stock={};for(const part of s.value.split(',')){const m=part.trim().match(/^([A-Za-z0-9 /.-]{1,12}):\s*(\d{1,5})$/);if(!m){s.value=Object.entries(d.stock).map(([k,v])=>k+':'+v).join(', ');return toast('Write stock as S:4, M:6')}stock[m[1].trim()]=Number(m[2])}d.stock=stock};
  const photo=btn('Another photo',async()=>{photo.disabled=true;try{pools.delete(d.provider+d.kind);await assignPhoto(d);if(!d.photo)toast('No more photos for this type.')}catch(e){toast(e.message)}render()},'link');
  photo.disabled=!d.requiresPhoto||busy;
  const upload=el('input');upload.type='file';upload.accept='image/jpeg,image/png,image/webp';upload.hidden=true;upload.onchange=async()=>{const blob=upload.files[0];if(!blob)return;if(!['image/jpeg','image/png','image/webp'].includes(blob.type)||blob.size>8000000)return toast('Choose a JPEG, PNG or WebP under 8 MB.');const preview=URL.createObjectURL(blob);try{const img=new Image();img.src=preview;await img.decode();const id='local-'+(++serial),p={id,preview,blob,credit:'Owner-provided photograph',link:''};photoCache.set(id,p);d.photo=p;d.requiresPhoto=true;d.photoError='';render()}catch{URL.revokeObjectURL(preview);toast('Could not read the image. Choose another file.')}};const uploadButton=btn('Upload photo',()=>upload.click(),'link');
  const edit=el('details');edit.append(el('summary','Edit'),box('form',ln,lp,lc,lco,ls,ld));
  return box('product draft',art,el('strong',d.name),el('small',name(d.collection)+' · '+money(d.price)+' · '+d.colourName),d.photo?el('small',d.photo.credit+(drafts.filter(x=>x.photo?.id===d.photo.id).length>1?' · Reused reference photo':'')):el('small',d.requiresPhoto?'Missing photograph — publishing blocked':'Illustration (selected manually)'),
    box('row tight',photo,uploadButton,upload,btn('Regenerate',async()=>{const fresh=make(d.collection);drafts[i]=fresh;try{await assignPhoto(fresh)}catch(e){toast(e.message)}render()},'link'),btn('Remove',()=>{drafts.splice(i,1);render()},'link danger')),edit);
}

PAGES.samples=function(){
  const num=(label,key,min,max)=>{const [l,i]=field(label,'number',opts[key]||'');i.min=min;i.max=max;i.onchange=()=>opts[key]=Math.max(min,Math.min(max,Math.round(Number(i.value)||min)));return l};
  const checks=(legend,list,set)=>box('row tight',el('small',legend),...list.map(([v,label])=>{const l=el('label',undefined,'check');l.append(tick(label,set.has(v),on=>on?set.add(v):set.delete(v)),label);return l}));
  const flag=(label,key)=>{const l=el('label',undefined,'check');l.append(tick(label,opts[key],on=>opts[key]=on),label);return l};
  const providers=[['openverse','Real photos — free photo library + Openverse'],...(state.pexels?[['pexels','Pexels']]:[]),['none','No photos — illustrations']];
  const go=btn(busy?'Working…':drafts.length?'Generate a new batch':'Generate batch',generate,'btn solid');go.disabled=busy;
  const form=card('Sample studio',el('p','Creates clearly labelled sample products that shoppers cannot order. Nothing is stored until you publish.','muted'),
    box('toolbar',num('How many (1–40)','count',1,40),num('Lowest price (blank = by type)','min',0,1000000),num('Highest price','max',0,1000000),num('Lowest stock per size','stockMin',0,1000),num('Highest stock per size','stockMax',0,1000),pick('Photos',providers,opts.provider,v=>{opts.provider=v})),
    checks('Collections',COLLECTIONS.map(k=>[k,name(k)]),opts.collections),checks('Sizes',SIZES.map(s=>[s,s]),opts.sizes),
    box('row tight',flag('Remove plain photo backgrounds','cut'),flag('Visible in store when published','visible')),go,
    el('small','Free public-domain reference photos are included via Wikimedia Commons, with Openverse for more variety. Photos may be reused when the library is exhausted. Check each photo before publishing; these are demonstration products, not your own merchandise. Pexels is optional.','muted'));
  root.append(form);
  if(drafts.length){
    const pub=btn('Publish '+drafts.length+' samples',()=>publish(pub),'btn solid');pub.disabled=busy||drafts.some(d=>d.requiresPhoto&&!d.photo);
    root.append(card('Preview',box('grid',...drafts.map(draftCard)),box('row end',btn('Discard all',()=>{drafts=[];clearPhotoCache();render()},'btn'),pub)));
  }
  manage();
};
function manage(){
  const list=state.products.filter(sample),shown=list.filter(p=>p.active).length;
  const run=async(b,action,title)=>{if(await ask({title,text:'Only sample products are changed.'}))act(b,()=>bulk(action),r=>r.changed+' sample pieces updated')};
  const show=btn('Show all',()=>run(show,'show-samples','Show all samples?'),'btn'),hide=btn('Hide all',()=>run(hide,'hide-samples','Hide all samples?'),'btn');
  const wipe=btn('Delete all',async()=>{if(!await ask({title:'Delete '+list.length+' sample pieces?',text:'This is permanent.',ok:'Delete',phrase:'DELETE',danger:true}))return;act(wipe,async()=>{for(let i=0;i<list.length;i+=90)await bulk('remove-selected',list.slice(i,i+90).map(p=>p.id),{confirmation:'DELETE'})},'Samples removed')},'btn red');
  for(const b of [show,hide,wipe])b.disabled=!list.length;
  const convert=p=>{const b=btn('Make real',async()=>{if(!await ask({title:'Turn “'+p.name+'” into a real product?',text:'It becomes orderable. Stock is set to 0 so you can enter your real counts. Replace the photo and wording if they do not show your actual item.'}))return;act(b,()=>api('admin/convert',{ids:[p.id],keep_stock:false}),'Converted. Set its stock under Inventory.')},'link');return b};
  const clean=btn('Delete unused images',async()=>{if(!await ask({title:'Delete unused images?',text:'Removes stored images that no product, logo or share image uses. Finish any open product edits first.',danger:true}))return;act(clean,async()=>{let removed=0,r;do{r=await api('admin/media-cleanup',{});removed+=r.removed}while(r.remaining&&r.removed);return removed},n=>n+' unused images deleted')},'btn');
  root.append(card('Published samples',el('p',list.length?shown+' visible · '+(list.length-shown)+' hidden':'No sample products yet.','muted'),box('row',show,hide,wipe,clean),
    table(['Piece','Collection','Status','Actions'],list.map(p=>[box('cell',garment(p),el('strong',p.name)),name(p.collection),badge(p.active?'live':'hidden'),box('row tight',convert(p),rowActions(p))]),'Generate a batch above.')));
}
})();
