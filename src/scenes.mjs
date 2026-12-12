import {randomBytes} from 'node:crypto';

const mediaPath = /^\/scene-media\/([a-f0-9]{48})$/;
const imageTypes = new Set(['image/jpeg', 'image/png', 'image/webp']);
const mediaKinds = new Set(['cutout', 'model', 'editorial']);
const seconds = () => Math.floor(Date.now() / 1000);
const statement = (e, sql, ...values) => e.DB.prepare(sql).bind(...values);
const one = (e, sql, ...values) => statement(e, sql, ...values).first();
const rows = async (e, sql, ...values) => (await statement(e, sql, ...values).all()).results;
const run = (e, sql, ...values) => statement(e, sql, ...values).run();
const blank = () => ({rightsConfirmed:false, garments:[], outfits:[], editorial:[]});

export class SceneError extends Error {
  constructor(message, status = 400) {
    super(message);
    this.status = status;
  }
}
function requireScene(ok, message, status) {
  if (!ok) throw new SceneError(message, status);
}
async function ready(e) {
  return Boolean((await one(e, "SELECT count(*) AS count FROM sqlite_master WHERE type='table' AND name IN ('scene_content','scene_media')")).count === 2);
}
async function requireReady(e) {
  requireScene(await ready(e), 'Apply database migration 0008 to manage storefront scenes.', 409);
}

export async function scenesState(e, publicOnly = false) {
  const available = await ready(e);
  const row = available && await one(e, publicOnly
    ? 'SELECT published FROM scene_content WHERE id=1'
    : 'SELECT draft,published,updated FROM scene_content WHERE id=1');
  const published = row?.published ? JSON.parse(row.published) : null;
  if (publicOnly) return published;
  return {draft:row ? JSON.parse(row.draft) : blank(), published, updated:row?.updated ?? 0, ready:available};
}

function object(value) {
  requireScene(value && typeof value === 'object' && !Array.isArray(value), 'Invalid scene entry.');
  return value;
}
function list(value, max, label) {
  requireScene(Array.isArray(value) && value.length <= max, 'Include up to ' + max + ' ' + label + '.');
  return value;
}
function text(value, max, required = false) {
  requireScene(typeof value === 'string' && value.length <= max && (!required || value.trim()), 'Complete the scene text fields.');
  return value.trim();
}
function colour(value) {
  requireScene(typeof value === 'string' && (value === '' || /^#[a-f0-9]{6}$/i.test(value)), 'Choose a six-digit background colour.');
  return value;
}
function coordinate(value) {
  requireScene(Number.isFinite(value) && value >= 0 && value <= 100, 'Hotspot coordinates must be from 0 to 100.');
  return value;
}
function uniqueProductIds(list) {
  const ids = list.filter(Boolean);
  requireScene(new Set(ids).size === ids.length, 'Each colour variant can appear only once in this list.');
}
async function cleanScenes(e, input, publishing) {
  const source = object(input);
  const rightsConfirmed = source.rightsConfirmed === true;
  requireScene(!publishing || rightsConfirmed, 'Confirm image rights and accurate product links before publishing.');
  const media = new Map(), products = new Set();
  function asset(value, kind, required = false) {
    requireScene(typeof value === 'string' && (!required || value), 'Select an image for each published scene.');
    if (!value) return '';
    const id = mediaPath.exec(value)?.[1];
    requireScene(id, 'Upload scene photographs through Campaign Studio.');
    requireScene(!media.has(id) || media.get(id) === kind, 'Invalid scene image use.');
    media.set(id, kind);
    return value;
  }
  function productId(value) {
    const id = text(value, 64, publishing);
    requireScene(!id.startsWith('demo-'), 'Sample products cannot be linked to scenes.');
    if (id) products.add(id);
    return id;
  }
  const garments = list(source.garments, 40, 'garment entries').map(entry => {
    const row = object(entry);
    const cutout = asset(row.cutout ?? '', 'cutout');
    const model = asset(row.model ?? '', 'model');
    requireScene(!publishing || cutout || model, 'Upload a cutout or a worn photograph for each linked garment.');
    return {productId:productId(row.productId ?? ''), cutout, model, background:colour(row.background ?? '')};
  });
  uniqueProductIds(garments.map(row => row.productId));
  const outfits = list(source.outfits, 20, 'outfit entries').map(entry => {
    const row = object(entry);
    const items = list(row.items ?? [], 6, 'outfit pieces').map(entry => {
      const item = object(entry);
      return {productId:productId(item.productId ?? ''), x:coordinate(item.x), y:coordinate(item.y)};
    });
    requireScene(!publishing || items.length, 'Choose at least one product in every published outfit.');
    uniqueProductIds(items.map(item => item.productId));
    return {name:text(row.name ?? '', 100, publishing), image:asset(row.image ?? '', 'model', publishing),
      background:colour(row.background ?? ''), items};
  });
  const editorial = list(source.editorial, 24, 'editorial frames').map(entry => {
    const row = object(entry);
    return {image:asset(row.image ?? '', 'editorial', publishing), caption:text(row.caption ?? '', 180)};
  });
  if (media.size) {
    const found = await rows(e,'SELECT id,kind FROM scene_media WHERE deleting=0 AND id IN (SELECT value FROM json_each(?))',JSON.stringify([...media.keys()]));
    requireScene(found.length === media.size && found.every(row => media.get(row.id) === row.kind), 'Select valid uploaded scene images.');
  }
  if (products.size) {
    const found = await one(e,'SELECT count(*) AS count FROM products WHERE active=1 AND id IN (SELECT value FROM json_each(?))',JSON.stringify([...products]));
    requireScene(found.count === products.size, 'Choose an active catalogue product for each link.');
  }
  return {scenes:{rightsConfirmed, garments, outfits, editorial}, media:[...media.keys()], products:[...products]};
}

export async function saveScenes(e, input) {
  await requireReady(e);
  const {action} = input;
  requireScene(['draft','publish','reset'].includes(action), 'Invalid scene action.');
  const {scenes, media, products} = action === 'reset'
    ? {scenes:blank(), media:[], products:[]}
    : await cleanScenes(e, input.scenes, action === 'publish');
  const raw = JSON.stringify(scenes);
  // Recheck within the write. A product can be archived or cleanup can claim an
  // image after validation, but never between the guard and the scene update.
  const result = await run(e, `INSERT INTO scene_content(id,draft,published,updated)
    SELECT 1,CASE ? WHEN 'reset' THEN COALESCE((SELECT draft FROM scene_content WHERE id=1),?) ELSE ? END,
      CASE ? WHEN 'draft' THEN (SELECT published FROM scene_content WHERE id=1) WHEN 'publish' THEN ? ELSE NULL END,?
    WHERE NOT EXISTS (SELECT 1 FROM json_each(?) j LEFT JOIN scene_media m ON m.id=j.value WHERE COALESCE(m.deleting,1)=1)
      AND NOT EXISTS (SELECT 1 FROM json_each(?) j LEFT JOIN products p ON p.id=j.value WHERE COALESCE(p.active,0)!=1)
    ON CONFLICT(id) DO UPDATE SET draft=excluded.draft,published=excluded.published,updated=excluded.updated`,
    action, raw, raw, action, raw, seconds(), JSON.stringify(media), JSON.stringify(products));
  requireScene(result.meta.changes === 1, 'Scene media or products changed. Refresh the editor and try again.', 409);
  return scenesState(e);
}

function png(bytes) {
  const magic = Buffer.from([137,80,78,71,13,10,26,10]);
  if (bytes.length < 45 || !bytes.subarray(0,8).equals(magic) ||
      bytes.readUInt32BE(8) !== 13 || bytes.toString('ascii',12,16) !== 'IHDR') return null;
  const width = bytes.readUInt32BE(16), height = bytes.readUInt32BE(20);
  let alpha = [4,6].includes(bytes[25]), data = false;
  for (let offset = 33; offset + 12 <= bytes.length;) {
    const length = bytes.readUInt32BE(offset);
    const kind = bytes.toString('ascii',offset+4,offset+8);
    const end = offset + 12 + length;
    if (end > bytes.length || kind === 'acTL') return null;
    if (kind === 'tRNS') alpha = true;
    if (kind === 'IDAT' && length) data = true;
    if (kind === 'IEND') return length === 0 && data && end === bytes.length ? {type:'image/png',width,height,alpha} : null;
    offset = end;
  }
  return null;
}

function webp(bytes) {
  if (bytes.length < 25 || bytes.toString('ascii',0,4) !== 'RIFF' ||
      bytes.toString('ascii',8,12) !== 'WEBP' || bytes.readUInt32LE(4) + 8 !== bytes.length) return null;
  let canvas, frame, alpha = false;
  for (let offset = 12; offset + 8 <= bytes.length;) {
    const kind = bytes.toString('ascii',offset,offset+4);
    const length = bytes.readUInt32LE(offset+4);
    const data = offset + 8, end = data + length + (length & 1);
    if (end > bytes.length || kind === 'ANIM' || kind === 'ANMF') return null;
    if (kind === 'VP8X' && length === 10) {
      if (bytes[data] & 2) return null;
      canvas = {width:bytes.readUIntLE(data+4,3)+1,height:bytes.readUIntLE(data+7,3)+1};
    }
    if (kind === 'ALPH' && length > 1) alpha = true;
    if (kind === 'VP8L' && length > 5 && bytes[data] === 0x2f) {
      const flags = bytes.readUInt32LE(data+1);
      if (flags >>> 29 !== 0) return null;
      frame = {width:(flags & 0x3fff)+1,height:((flags >>> 14) & 0x3fff)+1};
      alpha ||= Boolean(flags & 0x10000000);
    }
    if (kind === 'VP8 ' && length > 10 && bytes.toString('hex',data+3,data+6) === '9d012a') {
      frame = {width:bytes.readUInt16LE(data+6) & 0x3fff,height:bytes.readUInt16LE(data+8) & 0x3fff};
    }
    offset = end;
  }
  if (!frame || (canvas && (canvas.width !== frame.width || canvas.height !== frame.height))) return null;
  return {type:'image/webp',...frame,alpha};
}

function jpeg(bytes) {
  if (bytes.length < 30 || bytes[0] !== 255 || bytes[1] !== 216 ||
      bytes[bytes.length-2] !== 255 || bytes[bytes.length-1] !== 217) return null;
  for (let offset = 2; offset + 4 < bytes.length;) {
    if (bytes[offset++] !== 255) return null;
    while (bytes[offset] === 255) offset++;
    const marker = bytes[offset++];
    if (offset + 2 > bytes.length) return null;
    const length = bytes.readUInt16BE(offset);
    if (length < 2 || offset + length > bytes.length) return null;
    if ([192,193,194].includes(marker) && length >= 8) {
      return {type:'image/jpeg',height:bytes.readUInt16BE(offset+3),width:bytes.readUInt16BE(offset+5),alpha:false};
    }
    if (marker === 0xda || marker === 0xd9) return null;
    offset += length;
  }
  return null;
}

export async function uploadSceneMedia(e, input) {
  await requireReady(e);
  const {data,kind} = input;
  requireScene(mediaKinds.has(kind), 'Choose the type of scene photograph.');
  requireScene(typeof data === 'string' && /^[A-Za-z0-9+/]+={0,2}$/.test(data), 'Invalid image encoding.');
  const bytes = Buffer.from(data, 'base64');
  requireScene(bytes.length <= 4_000_000, 'Scene images must be under 4 MB.', 413);
  const format = png(bytes) ?? webp(bytes) ?? jpeg(bytes);
  requireScene(format && format.width >= 1 && format.height >= 1 && format.width <= 4096 &&
    format.height <= 4096 && format.width * format.height <= 12_000_000,
    'Choose a still JPEG, PNG or WebP up to 4096 pixels per side and 12 megapixels.');
  requireScene(kind !== 'cutout' || format.alpha, 'Garment cutouts require a PNG or WebP with an alpha channel.');
  const id = randomBytes(24).toString('hex');
  await e.MEDIA.put('scene/'+id, Uint8Array.from(bytes).buffer, {metadata:{contentType:format.type}});
  try {
    await run(e,'INSERT INTO scene_media(id,kind,type,created) VALUES(?,?,?,?)',id,kind,format.type,seconds());
  } catch (err) {
    await e.MEDIA.delete('scene/'+id).catch(()=>{});
    throw err;
  }
  return {image:'/scene-media/'+id};
}

export async function sceneMedia(e, path, isAdmin, method) {
  const id = mediaPath.exec(path)?.[1];
  if (!id || !await ready(e)) return new Response(null,{status:404});
  const media = await one(e,`SELECT type FROM scene_media
    WHERE id=? AND deleting=0
      AND (?=1 OR EXISTS (SELECT 1 FROM scene_content c, json_tree(c.published) j WHERE j.key IN ('cutout','model','image') AND j.value=?))`,
    id, Number(isAdmin), path);
  if (!media || !imageTypes.has(media.type)) return new Response(null,{status:404});
  const {value, metadata} = await e.MEDIA.getWithMetadata('scene/'+id,'arrayBuffer');
  if (value === null || metadata?.contentType !== media.type) return new Response(null,{status:404});
  return new Response(method === 'HEAD' ? null : value,{headers:{
    'Content-Type':media.type, 'Content-Length':String(value.byteLength), 'Cache-Control':'private,no-store'
  }});
}

const orphanFilter = `created<?
  AND NOT EXISTS (
    SELECT 1 FROM scene_content c, json_tree(c.draft) j WHERE j.key IN ('cutout','model','image') AND j.value='/scene-media/'||scene_media.id)
  AND NOT EXISTS (
    SELECT 1 FROM scene_content c, json_tree(c.published) j WHERE j.key IN ('cutout','model','image') AND j.value='/scene-media/'||scene_media.id)`;

export async function cleanSceneMedia(e, limit) {
  if (!await ready(e)) return {removed:0,remaining:0};
  // Give unsaved previews time to be attached. Claim rows in one guarded write
  // before deleting their KV objects so another admin cannot attach a claimed file.
  const threshold = seconds() - 86400;
  const claimed = limit ? await rows(e,`UPDATE scene_media SET deleting=1
    WHERE id IN (SELECT id FROM scene_media WHERE ${orphanFilter} ORDER BY created,id LIMIT ?)
    RETURNING id`, threshold, limit) : [];
  for (const row of claimed) {
    await e.MEDIA.delete('scene/'+row.id);
    await run(e,'DELETE FROM scene_media WHERE id=? AND deleting=1',row.id);
  }
  const {count} = await one(e,`SELECT count(*) AS count FROM scene_media WHERE ${orphanFilter}`,threshold);
  return {removed:claimed.length,remaining:count};
}
