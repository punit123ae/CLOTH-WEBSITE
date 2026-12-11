// Licensed sample photos. Curated CC0/public-domain garment photographs work without API keys.
// Remote searches add variety; the curated entries are also the fallback when Openverse is down.
const proxied=u=>'/api/admin/photo?src='+encodeURIComponent(u);
const THUMB=/^https:\/\/api\.openverse\.(org|engineering)\/v1\/images\/[a-f0-9-]{36}\/thumb\/(\?full_size=true)?$/;
const PEXELS=/^https:\/\/images\.pexels\.com\/photos\/\d+\/[\w.-]+(\?[\w=&.-]*)?$/;
export const library=[
 ['hood','Hoodie m7agar.jpg','c/c2/Hoodie_m7agar.jpg','YoussefTahoun','CC0','Charcoal','#37383a','Graphic hoodie'],
 ['shirt','White-tshirt.jpg','a/a7/White-tshirt.jpg','Paulinaela','CC0','White','#f0efec','White V-neck tee'],
 ['shirt','T-shirt2.jpg','0/0f/T-shirt2.jpg','Elkagye','Public domain','White','#e9e7e2','Classic white tee'],
 ['shirt',"Plaid IZOD men's shirt.jpg",'a/ae/Plaid_IZOD_men%27s_shirt.jpg','Punker1999','CC0','Charcoal plaid','#403b36','Plaid shirt'],
 ['coat','Jean jacket.jpg','0/06/Jean_jacket.jpg','NikosLikomitros','CC0','Denim blue','#738da7','Denim jacket'],
 ['dress','Shirt dress.jpg','2/26/Shirt_dress.jpg','Bestvintage','Public domain','Mustard','#b8a056','Vintage shirt dress'],
 ['dress','Dress MET DP321109.jpg','0/03/Dress_MET_DP321109.jpg','The Metropolitan Museum of Art','CC0','Emerald','#32654f','Archive green dress'],
 ['dress','Dress MET DP334102.jpg','c/cd/Dress_MET_DP334102.jpg','The Metropolitan Museum of Art','CC0','Black','#29292b','Archive black dress']
].map(([kind,file,path,creator,license,colourName,color,label],i)=>({kind,id:'library-'+i,url:'https://upload.wikimedia.org/wikipedia/commons/'+path,link:'https://commons.wikimedia.org/wiki/File:'+encodeURIComponent(file.replaceAll(' ','_')),credit:creator+' · '+license+' · Wikimedia Commons',colourName,color,label}));
const known=new Set(library.map(p=>p.url));
export const localAsset=u=>{const p=library.find(p=>p.url===u);return p?'/sample-photos/'+p.id+'.jpg':null};
export const allowed=u=>typeof u==='string'&&(known.has(u)||THUMB.test(u)||PEXELS.test(u));
function curated(q){const k=/hood|sweatshirt/i.test(q)?'hood':/coat|jacket/i.test(q)?'coat':/dress/i.test(q)?'dress':/shirt|tee/i.test(q)?'shirt':'';return library.filter(p=>!k||p.kind===k).map(({url,kind,...p})=>({...p,src:proxied(url)}))}
async function boundedJSON(r){
  if(!r.body||Number(r.headers.get('Content-Length')||0)>1_000_000)throw new Error('Photo response too large');
  const reader=r.body.getReader(),decoder=new TextDecoder();let size=0,text='';try{while(true){const {done,value}=await reader.read();if(done)break;size+=value.byteLength;if(size>1_000_000){await reader.cancel();throw new Error('Photo response too large')}text+=decoder.decode(value,{stream:true})}return JSON.parse(text+decoder.decode())}finally{reader.releaseLock()}
}
export async function search(env,provider,q,page){
  const fallback=curated(q);
  // The first page is independent of Openverse availability and needs no external search request.
  if(provider==='openverse'&&page===1)return fallback;
  try{
    if(provider==='pexels'){
      const r=await fetch('https://api.pexels.com/v1/search?orientation=portrait&per_page=30&page='+page+'&query='+encodeURIComponent(q),{headers:{Authorization:env.PEXELS_API_KEY},redirect:'error',signal:AbortSignal.timeout(7000)});
      if(!r.ok)return fallback;
      const results=(await boundedJSON(r)).photos.map(p=>({id:'px-'+p.id,src:proxied(p.src.large),credit:'Photo by '+p.photographer+' on Pexels',link:p.url})).filter(p=>/^https:\/\/www\.pexels\.com\//.test(p.link));
      return results.length?results:fallback;
    }
    const r=await fetch('https://api.openverse.org/v1/images/?license=cc0,pdm&category=photograph&mature=false&page_size=20&page='+Math.max(1,page-1)+'&q='+encodeURIComponent(q+' clothing garment'),{headers:{'User-Agent':'FORM-FOUR-SampleStudio/1.0'},signal:AbortSignal.timeout(7000),redirect:'error'});
    if(!r.ok)return fallback;
    const results=(await boundedJSON(r)).results.filter(p=>THUMB.test(p.thumbnail||'')&&['cc0','pdm'].includes(p.license)).map(p=>({id:'ov-'+p.id,src:proxied(p.thumbnail.replace(/\?full_size=true$/,'')),credit:((p.creator?p.creator+' · ':'')+'Public domain via Openverse').slice(0,200),link:/^https:\/\//.test(p.foreign_landing_url||'')?p.foreign_landing_url.slice(0,500):''}));
    return results.length?results:fallback;
  }catch{return fallback}
}
export async function image(src){
  if(!allowed(src))return null;
  // Redirects are not permitted to arbitrary hosts. Do not expand the URL allowlist.
  const r=await fetch(src,{redirect:'error',headers:{'User-Agent':'FORM-FOUR-SampleStudio/1.0 (public-domain garment catalog; https://form-four-store.punitmotwani25.workers.dev/)'},signal:AbortSignal.timeout(10000)}),type=(r.headers.get('Content-Type')||'').split(';')[0].trim().toLowerCase();
  if(!r.ok||!['image/jpeg','image/png','image/webp'].includes(type)||Number(r.headers.get('Content-Length')||0)>8_000_000)return null;
  // Bound streaming reads even when the server omits Content-Length.
  if(!r.body)return null;
  const reader=r.body.getReader(),chunks=[];let n=0;
  try{while(true){const {done,value}=await reader.read();if(done)break;n+=value.byteLength;if(n>8_000_000){await reader.cancel();return null}chunks.push(value)}}finally{reader.releaseLock()}
  if(!n)return null;
  const bytes=new Uint8Array(n);let off=0;for(const chunk of chunks){bytes.set(chunk,off);off+=chunk.length}
  return {bytes:bytes.buffer,type};
}
