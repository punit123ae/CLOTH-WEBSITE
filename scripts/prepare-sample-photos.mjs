// Download public-domain clothing photographs once at build time, not for every customer.
// Source and credit metadata is maintained in src/photos.mjs.
import {mkdir,writeFile,readFile} from 'node:fs/promises';
import {library,image} from '../src/photos.mjs';
const dir=new URL('../public/sample-photos/',import.meta.url);
await mkdir(dir,{recursive:true});
let available=0;
await Promise.all(library.map(async p=>{
  const file=new URL(p.id+'.jpg',dir);
  try{const bytes=await readFile(file);if(bytes[0]===255&&bytes[1]===216&&bytes[2]===255){available++;return}}catch{}
  for(let attempt=0;attempt<2;attempt++){
    try{
      const result=await image(p.url);
      if(!result||result.type!=='image/jpeg')throw Error('Source returned no JPEG');
      const bytes=new Uint8Array(result.bytes);
      if(bytes.length<100||bytes[0]!==255||bytes[1]!==216||bytes[2]!==255)throw Error('Invalid JPEG');
      await writeFile(file,bytes);available++;
      console.log('Sample photo prepared:',p.id);return;
    }catch(e){console.warn('Sample photo unavailable:',p.id,e.message)}
  }
}));
console.log('Sample photo assets:',available,'of',library.length);
if(!available)console.warn('No photos fetched. Deployment continues; the admin can upload sample photos manually.');
