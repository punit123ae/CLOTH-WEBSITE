// Optional licensed-photo providers for sample products. Nothing here is required to run the store.
// openverse: public domain (CC0 / PDM) results, no key. pexels: needs the PEXELS_API_KEY secret.
const proxied=u=>'/api/admin/photo?src='+encodeURIComponent(u);
const THUMB=/^https:\/\/api\.openverse\.(org|engineering)\/v1\/images\/[a-f0-9-]{36}\/thumb\/(\?full_size=true)?$/;
export const allowed=u=>THUMB.test(u)||/^https:\/\/images\.pexels\.com\/photos\/\d+\/[\w.-]+(\?[\w=&.-]*)?$/.test(u);
export async function search(env,provider,q,page){
  if(provider==='pexels'){
    const r=await fetch('https://api.pexels.com/v1/search?orientation=portrait&per_page=30&page='+page+'&query='+encodeURIComponent(q),{headers:{Authorization:env.PEXELS_API_KEY}});
    if(!r.ok)return null;
    return (await r.json()).photos.map(p=>({id:'px-'+p.id,src:proxied(p.src.large),credit:'Photo by '+p.photographer+' on Pexels',link:p.url})).filter(p=>/^https:\/\/www\.pexels\.com\//.test(p.link));
  }
  const r=await fetch('https://api.openverse.org/v1/images/?license=cc0,pdm&category=photograph&mature=false&page_size=20&page='+page+'&q='+encodeURIComponent(q),{headers:{'User-Agent':'form-four-store'}});
  if(!r.ok)return null;
  return (await r.json()).results.filter(p=>THUMB.test(p.thumbnail||'')).map(p=>({id:'ov-'+p.id,src:proxied(p.thumbnail+'?full_size=true'),credit:((p.creator?p.creator+' · ':'')+'Public domain via Openverse').slice(0,200),link:/^https:\/\//.test(p.foreign_landing_url||'')?p.foreign_landing_url.slice(0,500):''}));
}
export async function image(src){
  if(!allowed(src))return null;
  const r=await fetch(src,{redirect:'follow',headers:{'User-Agent':'form-four-store'}}),type=(r.headers.get('Content-Type')||'').split(';')[0];
  if(!r.ok||!['image/jpeg','image/png','image/webp'].includes(type)||Number(r.headers.get('Content-Length')||0)>8_000_000)return null;
  const bytes=await r.arrayBuffer();return bytes.byteLength>8_000_000?null:{bytes,type};
}
