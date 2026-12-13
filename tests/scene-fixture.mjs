// Local-only synthetic catalogue for the three product rooms.
// Seeds real upload-shaped media from the licensed project assets in public/scene-demo.
// Never contains production data. Used by tests/preview.mjs when
// FORM_FOUR_SCENE_FIXTURE=1 is set.
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';

const pieces=[
  {id:'fixture-1',name:'Coastline Overshirt',kind:'shirt',flat:'scene-demo/shirt-1.webp',worn:'scene-demo/model-1.webp',pair:'scene-demo/shirt-2.webp',colour:'Sand',hex:'#b7a58c',price:289900},
  {id:'fixture-2',name:'Studio Trench',kind:'coat',flat:'scene-demo/shirt-3.webp',worn:'scene-demo/model-2.webp',pair:'scene-demo/shirt-4.webp',colour:'Olive',hex:'#6d7259',price:449900},
  {id:'fixture-3',name:'Meridian Trouser',kind:'trouser',flat:'scene-demo/trouser-1.webp',worn:'scene-demo/model-3.webp',pair:'scene-demo/trouser-2.webp',colour:'Ink',hex:'#343a44',price:219900},
  {id:'fixture-4',name:'Atelier Hood',kind:'hood',flat:'scene-demo/shirt-5.webp',worn:'scene-demo/model-4.webp',pair:'scene-demo/shirt-6.webp',colour:'Bone',hex:'#ddd4c2',price:189900},
  {id:'fixture-5',name:'Archive Shirt With A Deliberately Long Name For Wrapping Checks',kind:'shirt',flat:'scene-demo/shirt-2.webp',worn:'scene-demo/model-5.webp',pair:'scene-demo/shirt-1.webp',colour:'Clay',hex:'#a9785e',price:259900},
  {id:'fixture-6',name:'Evening Dress',kind:'dress',flat:'scene-demo/shirt-4.webp',worn:'scene-demo/model-6.webp',pair:'scene-demo/trouser-5.webp',colour:'Ochre',hex:'#c1a15d',price:399900}
];

const media=(path,type='image/webp')=>{
  const bytes=readFileSync(new URL('../public/'+path,import.meta.url));
  return {id:createHash('sha256').update(bytes).digest('hex').slice(0,48),bytes,type};
};

async function store(env,file){
  const asset=media(file);
  if(!env.db.prepare('SELECT id FROM media WHERE id=?').get(asset.id)){
    const buffer=asset.bytes.buffer.slice(asset.bytes.byteOffset,asset.bytes.byteOffset+asset.bytes.byteLength);
    await env.MEDIA.put(asset.id,buffer,{metadata:{contentType:asset.type}});
    env.db.prepare('INSERT OR IGNORE INTO media VALUES(?,?)').run(asset.id,asset.type);
  }
  return '/uploads/'+asset.id;
}
async function studio(env,file){
  const asset=media(file);
  const buffer=asset.bytes.buffer.slice(asset.bytes.byteOffset,asset.bytes.byteOffset+asset.bytes.byteLength);
  await env.MEDIA.put('studio:'+asset.id,buffer,{metadata:{contentType:asset.type}});
  return asset.id;
}

export async function seedSceneFixture(env){
  const sizes=JSON.stringify({S:2,M:4,L:3,XL:1});
  for(const piece of pieces){
    const image=await store(env,piece.flat);
    const pair=await store(env,piece.pair);
    env.db.prepare(`INSERT INTO products(id,name,collection,description,price,color,image,kind,stock,active,pair_image,version)
      VALUES(?,?,?,?,?,?,?,?,?,?,?,?)`).run(piece.id,piece.name,'studio','Synthetic local fixture; not for sale.',piece.price,piece.hex,image,piece.kind,sizes,1,pair,1);
    const approved=await studio(env,piece.worn);
    env.db.prepare(`INSERT INTO studio_products(product_id,status,approved,approved_source,updated,product_version)
      VALUES(?,?,?,?,?,?)`).run(piece.id,'approved',approved,image,Date.now(),1);
  }

  // Valid flat pair but an approved studio asset with no backing media:
  // the rooms must fall back to the hanger/flat image without breaking.
  const wornBrokenImage=await store(env,'scene-demo/trouser-3.webp');
  env.db.prepare(`INSERT INTO products(id,name,collection,description,price,color,image,kind,stock,active,pair_image,version)
    VALUES(?,?,?,?,?,?,?,?,?,?,?,?)`).run('fixture-worn-broken','Unavailable Model Study','studio','Synthetic local fixture; not for sale.',199900,'#6b6f63',wornBrokenImage,'shirt',sizes,1,wornBrokenImage,1);
  env.db.prepare(`INSERT INTO studio_products(product_id,status,approved,approved_source,updated,product_version)
    VALUES(?,?,?,?,?,?)`).run('fixture-worn-broken','approved','e'.repeat(48),wornBrokenImage,Date.now(),1);

  // Explicitly hidden product must never appear in the rooms.
  const hidden=await store(env,'scene-demo/shirt-6.webp');
  env.db.prepare(`INSERT INTO products(id,name,collection,description,price,color,image,kind,stock,active,pair_image,version)
    VALUES(?,?,?,?,?,?,?,?,?,?,?,?)`).run('fixture-hidden','Hidden Study','studio','Synthetic local fixture; not for sale.',199900,'#777777',hidden,'shirt',sizes,0,hidden,1);

  // Valid upload path with no backing media: the rooms must skip it, not crash.
  env.db.prepare(`INSERT INTO products(id,name,collection,description,price,color,image,kind,stock,active,pair_image,version)
    VALUES(?,?,?,?,?,?,?,?,?,?,?,?)`).run('fixture-broken','Missing Image Study','studio','Synthetic local fixture; not for sale.',199900,'#666666','/uploads/'+'f'.repeat(48),'shirt',sizes,1,'',1);

  return pieces.length;
}
