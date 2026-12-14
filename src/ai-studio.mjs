import {randomBytes} from 'node:crypto';

export class StudioError extends Error {
  constructor(message,status=400){super(message);this.status=status}
}
const require=(ok,message,status)=>{if(!ok)throw new StudioError(message,status)};
const sql=(e,q,...args)=>e.DB.prepare(q).bind(...args);
const first=(e,q,...args)=>sql(e,q,...args).first();
const all=async(e,q,...args)=>(await sql(e,q,...args).all()).results;
const id=()=>randomBytes(24).toString('hex');
const stamp=()=>Math.floor(Date.now()/1000);
const key=/^[a-f0-9]{48}$/;
const productKey=/^[a-zA-Z0-9_-]{1,64}$/;
const upload=/^\/uploads\/([a-f0-9]{48})$/;
const genders=['male','female'], categories=['upper','lower','full','footwear'];
const imageTypes=['image/jpeg','image/png','image/webp'];
const leaseSeconds=300, maxAttempts=3;
const enabledResolutions=['384x576','512x768']; // Both completed a local single-image benchmark; HD remains optional.
const supportedResolutions=['384x576','512x768','768x1152'];
// Fixed wording for the runner's automatic checks; the runner cannot send free text.
const reviewNotes={blank:'The image looks blank.',unchanged:'The garment may not have been changed.',framing:'The model may not be fully in frame.',colour:'The garment colour may not match the original.',identity:'The face or head may have changed.',backdrop:'The backdrop is not plain.',opaque:'No transparent cut-out could be made.',low_memory:'Rendered with low-memory settings after a failed attempt.'};
const randomSeed=()=>randomBytes(4).readUInt32BE(0)&0x7fffffff;
const stampMs=()=>Date.now();
const versionMatches='EXISTS (SELECT 1 FROM products p WHERE p.id=studio_products.product_id AND p.version=studio_products.product_version)';
const isKey=value=>typeof value==='string'&&key.test(value);
const imageUrl=asset=>'/studio-image/'+asset;

export async function studioAvailable(e){
  return (await all(e,"SELECT name FROM sqlite_master WHERE type='table' AND name IN ('studio_products','studio_models')")).length===2;
}
async function studioJobsAvailable(e){return await studioAvailable(e)&&Boolean(await first(e,"SELECT name FROM sqlite_master WHERE type='table' AND name='studio_job_details'"))}
export function studioPreference(e,d,productId){
  if(d.studio===undefined)return null;
  const {gender,category}=d.studio||{};
  require((gender===''&&category==='')||(genders.includes(gender)&&categories.includes(category)),'Choose both a reference model and a garment category');
  return sql(e,`INSERT INTO studio_products(product_id,gender,category) SELECT ?,?,? WHERE changes()=1
    ON CONFLICT(product_id) DO UPDATE SET gender=excluded.gender,category=excluded.category`,productId,gender,category);
}
async function saveAsset(e,data){
  require(typeof data==='string'&&data.length<=5_333_336&&/^[A-Za-z0-9+/]+={0,2}$/.test(data),'Choose a JPEG, PNG or WebP under 4 MB');
  const buffer=Buffer.from(data,'base64');
  require(buffer.length>12&&buffer.length<=4_000_000,'Choose a JPEG, PNG or WebP under 4 MB');
  const type=buffer.subarray(0,3).equals(Buffer.from([255,216,255]))?'image/jpeg':
    buffer.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10]))?'image/png':
    buffer.toString('ascii',0,4)==='RIFF'&&buffer.toString('ascii',8,12)==='WEBP'?'image/webp':null;
  require(type,'Only JPEG, PNG or WebP images are allowed');
  const asset=id();
  await e.MEDIA.put('studio:'+asset,Uint8Array.from(buffer).buffer,{metadata:{contentType:type}});
  return asset;
}
async function getAsset(e,asset,publicImage=false){
  const {value,metadata}=await e.MEDIA.getWithMetadata(asset,'arrayBuffer');
  require(value&&imageTypes.includes(metadata?.contentType),'Image is not available yet',404);
  return new Response(value,{headers:{'Content-Type':metadata.contentType,'Cache-Control':publicImage?'public, max-age=60, must-revalidate':'private, no-store'}});
}
export async function studioPublicImage(e,asset){
  require(isKey(asset)&&await studioAvailable(e),'Image not found',404);
  require(await first(e,`SELECT 1 FROM studio_products s JOIN products p ON p.id=s.product_id
    WHERE s.approved=? AND s.approved_source=p.image AND p.active=1`,asset),'Image not found',404);
  return getAsset(e,'studio:'+asset,true);
}
export async function applyStudioImages(e,products){
  if(!await studioAvailable(e))return products;
  const approved=new Map((await all(e,`SELECT s.product_id,s.approved FROM studio_products s JOIN products p ON p.id=s.product_id
    WHERE s.approved IS NOT NULL AND s.approved_source=p.image AND p.active=1`)).map(r=>[r.product_id,imageUrl(r.approved)]));
  return products.map(p=>approved.has(p.id)?{...p,original_image:p.image,image:approved.get(p.id),studio_image:approved.get(p.id)}:p);
}

export async function studioAdmin(e,action,d){
  require(await studioJobsAvailable(e),'Apply database migrations 0009 and 0010 to enable AI Studio',409);
  const time=stamp();
  if(action==='list'){
    const models=(await all(e,'SELECT gender FROM studio_models')).map(row=>row.gender);
    const products=await all(e,`SELECT s.product_id,s.gender,s.category,s.job,s.status,s.attempts,s.error,
      s.candidate IS NOT NULL AS candidate,s.approved IS NOT NULL AND s.approved_source=p.image AS approved,
      s.product_version IS NOT p.version AS stale,s.expires,p.version,
      COALESCE(jd.resolution,'384x576') AS resolution,jd.seed,jd.started_at,jd.duration_ms,
      COALESCE(jd.stage,s.status) AS stage
      FROM studio_products s JOIN products p ON p.id=s.product_id
      LEFT JOIN studio_job_details jd ON jd.job=s.job`);
    return {models,products:products.map(({expires,...p})=>({...p,status:p.status==='processing'&&expires<=time?(p.attempts>=maxAttempts?'failed':'queued'):p.status})),runnerConfigured:/^[a-f0-9]{64}$/.test(e.STUDIO_WORKER_TOKEN||''),resolutions:supportedResolutions,enabledResolutions};
  }
  if(action==='model-image'||action==='reference'){
    require(genders.includes(d.gender),'Unknown model slot');
    if(action==='model-image'){
      const model=await first(e,'SELECT asset FROM studio_models WHERE gender=?',d.gender);
      require(model,'Reference image not found',404);
      return getAsset(e,'studio:'+model.asset);
    }
    require(d.rights===true,'Confirm the adult model’s permission and commercial usage rights');
    const asset=await saveAsset(e,d.data);
    await sql(e,'INSERT INTO studio_models(gender,asset) VALUES(?,?) ON CONFLICT(gender) DO UPDATE SET asset=excluded.asset',d.gender,asset).run();
    return {saved:true};
  }
  require(typeof d.productId==='string'&&productKey.test(d.productId)&&!d.productId.startsWith('demo-'),'Choose a real product');
  const product=await first(e,'SELECT id,version,image FROM products WHERE id=?',d.productId);
  require(product,'Product not found',404);
  const row=await first(e,'SELECT * FROM studio_products WHERE product_id=?',product.id);
  if(action==='candidate'){
    require(row&&isKey(d.job)&&row.job===d.job&&row.candidate,'Review image not found',404);
    return getAsset(e,'studio:'+row.candidate);
  }
  require(Number.isSafeInteger(d.version)&&product.version===d.version,'Product changed. Refresh AI Studio.',409);
  if(action==='queue'){
    require(/^[a-f0-9]{64}$/.test(e.STUDIO_WORKER_TOKEN||''),'Configure the local runner token first',409);
    require(row?.gender&&row.category,'Select a reference model and category in the product editor',409);
    require(row.job===(d.job??null),'Job changed. Refresh AI Studio.',409);
    const input=upload.exec(product.image)?.[1];
    require(input&&imageTypes.includes((await first(e,'SELECT type FROM media WHERE id=?',input))?.type),'Upload an original garment photo first',409);
    const model=await first(e,'SELECT asset FROM studio_models WHERE gender=?',row.gender);
    require(model,'Upload the selected adult reference model first',409);
    const resolution=d.resolution??'384x576';
    require(supportedResolutions.includes(resolution),'Choose a supported resolution');
    require(enabledResolutions.includes(resolution),'This resolution is locked until it passes a benchmark on the local PC',409);
    const seed=d.seed===undefined||d.seed===''?randomSeed():d.seed;
    require(Number.isSafeInteger(seed)&&seed>=0&&seed<=2147483647,'Seed must be an integer from 0 to 2147483647');
    const job=id();
    const result=await e.DB.batch([
      sql(e,`UPDATE studio_products SET job=?,status='queued',source=?,reference=?,job_gender=gender,
        job_category=category,product_version=?,lease=NULL,expires=0,attempts=0,candidate=NULL,error=NULL,updated=?
        WHERE product_id=? AND job IS ? AND gender=? AND category=? AND (status NOT IN ('queued','processing') OR (status='processing' AND expires<=? AND attempts>=?))
        AND EXISTS(SELECT 1 FROM products WHERE id=? AND version=?)`,job,product.image,model.asset,product.version,time,product.id,row.job,row.gender,row.category,time,maxAttempts,product.id,product.version),
      sql(e,`INSERT INTO studio_job_details(job,resolution,seed,stage)
        SELECT ?,?,?,'queued' WHERE changes()=1`,job,resolution,seed)
    ]);
    require(result[0].meta.changes,'A job is already waiting or processing, or the product changed',409);
    return {job,seed,resolution};
  }
  require(['approve','manual','restore'].includes(action),'Unknown studio action',404);
  if(action!=='restore')require(d.rights===true,'Confirm commercial usage rights before publishing');
  if(action==='approve'){
    require(row?.job===d.job&&row.status==='review'&&row.candidate&&row.product_version===d.version,'This result is no longer current. Regenerate it.',409);
    await getAsset(e,'studio:'+row.candidate);
    const result=await sql(e,`UPDATE studio_products SET approved=candidate,approved_source=source,status='approved',error=NULL,updated=?
      WHERE product_id=? AND job=? AND status='review' AND ${versionMatches}`,time,product.id,d.job).run();
    require(result.meta.changes,'Result changed. Refresh AI Studio.',409);
    return {saved:true};
  }
  const asset=action==='manual'?await saveAsset(e,d.data):null;
  if(asset)await getAsset(e,'studio:'+asset);
  const result=await sql(e,`INSERT INTO studio_products(product_id,approved,approved_source,updated,status)
    SELECT id,?,?,?,? FROM products WHERE id=? AND version=?
    ON CONFLICT(product_id) DO UPDATE SET approved=excluded.approved,approved_source=excluded.approved_source,
    updated=excluded.updated,status=excluded.status,job=NULL,lease=NULL,expires=0,attempts=0,candidate=NULL,
    source=NULL,reference=NULL,error=NULL,product_version=NULL`,asset,asset?product.image:null,time,asset?'approved':'idle',product.id,product.version).run();
  require(result.meta.changes,'Product changed. Refresh AI Studio.',409);
  return {saved:true};
}

export async function studioRunner(e,action,d){
  require(await studioJobsAvailable(e),'Apply database migration 0010 to enable AI Studio job settings',409);
  const time=stamp(),now=stampMs();
  if(action==='claim'){
    await sql(e,`UPDATE studio_products SET status='failed',lease=NULL,expires=0,error='The runner repeatedly went offline.'
      WHERE status='processing' AND expires<=? AND attempts>=?`,time,maxAttempts).run();
    const row=await first(e,`UPDATE studio_products SET status='processing',lease=?,expires=?,attempts=attempts+1,updated=?
      WHERE product_id=(SELECT product_id FROM studio_products WHERE status='queued' OR (status='processing' AND expires<=?) ORDER BY updated,product_id LIMIT 1)
      RETURNING job,lease,job_gender AS gender,job_category AS category`,id(),time+leaseSeconds,time,time);
    if(!row)return {job:null,leaseSeconds};
    await sql(e,`UPDATE studio_job_details SET stage='preparing',started_at=NULL,duration_ms=NULL WHERE job=? AND EXISTS(SELECT 1 FROM studio_products WHERE job=? AND lease=? AND status='processing' AND expires>?)`,row.job,row.job,row.lease,stamp()).run();
    let settings=await first(e,'SELECT resolution,seed FROM studio_job_details WHERE job=?',row.job);
    if(!settings){
      await sql(e,`INSERT OR IGNORE INTO studio_job_details(job,resolution,seed,stage) VALUES(?,'384x576',?,'preparing')`,row.job,randomSeed()).run();
      settings=await first(e,'SELECT resolution,seed FROM studio_job_details WHERE job=?',row.job);
    }
    if(!await first(e,`SELECT 1 FROM studio_products WHERE job=? AND lease=? AND status='processing' AND expires>?`,row.job,row.lease,stamp()))return {job:null,leaseSeconds};
    return {job:{...row,...settings},leaseSeconds};
  }
  require(isKey(d.job)&&isKey(d.lease),'Invalid job lease',403);
  const active="job=? AND lease=? AND status='processing' AND expires>?";
  const args=[d.job,d.lease,time];
  if(action==='garment'||action==='model'){
    const row=await first(e,`SELECT source,reference FROM studio_products WHERE ${active}`,...args);
    require(row,'Job lease no longer active',409);
    return getAsset(e,action==='model'?'studio:'+row.reference:upload.exec(row.source)?.[1]);
  }
  let result;
  if(action==='heartbeat'){
    const stage=d.stage??null;
    require(stage===null||['preparing','rendering'].includes(stage),'Invalid runner stage');
    const updates=[sql(e,`UPDATE studio_products SET expires=? WHERE ${active}`,time+leaseSeconds,...args)];
    if(stage)updates.push(sql(e,`UPDATE studio_job_details SET stage=?,started_at=CASE WHEN ?='rendering' THEN COALESCE(started_at,?) ELSE started_at END WHERE job=? AND changes()=1`,stage,stage,now,d.job));
    [result]=await e.DB.batch(updates);
  }else if(action==='fail'){
    const error={engine:'Local model adapter failed. Check its local log.',input:'Could not read the job input images.',output:'Local adapter did not produce a valid PNG.'}[d.reason];
    require(typeof error==='string','Invalid failure reason');
    [result]=await e.DB.batch([sql(e,`UPDATE studio_products SET status='failed',error=?,lease=NULL,expires=0,updated=? WHERE ${active}`,error,time,...args),sql(e,`UPDATE studio_job_details SET stage='failed',duration_ms=CASE WHEN started_at IS NULL THEN NULL ELSE MAX(0,?-started_at) END WHERE job=? AND changes()=1`,now,d.job)]);
  }else if(action==='complete'){
    require(await first(e,`SELECT 1 FROM studio_products WHERE ${active}`,...args),'Job lease no longer active',409);
    const notes=d.notes??[];
    require(Array.isArray(notes)&&notes.length<=8&&notes.every(code=>Object.hasOwn(reviewNotes,code)),'Invalid review notes');
    require(d.seed===undefined||(Number.isSafeInteger(d.seed)&&d.seed>=0&&d.seed<=2147483647),'Invalid seed');
    const candidate=await saveAsset(e,d.data);
    const finished=stamp();
    [result]=await e.DB.batch([sql(e,`UPDATE studio_products SET status='review',candidate=?,lease=NULL,expires=0,error=?,updated=? WHERE ${active}`,candidate,notes.map(code=>reviewNotes[code]).join(' ')||null,finished,d.job,d.lease,finished),sql(e,`UPDATE studio_job_details SET stage='complete',duration_ms=CASE WHEN started_at IS NULL THEN NULL ELSE MAX(0,?-started_at) END,seed=COALESCE(?,seed) WHERE job=? AND changes()=1`,stampMs(),d.seed??null,d.job)]);
  }else throw new StudioError('Unknown runner action',404);
  require(result.meta.changes,'Job lease no longer active',409);
  return {saved:true};
}
