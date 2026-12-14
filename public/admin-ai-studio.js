'use strict';

const studioApi=(action,data)=>api('admin/ai-studio/'+action,data);
const studioHref=(action,params)=>'/api/admin/ai-studio/'+action+'?'+new URLSearchParams(params);
const studioImage=(src,alt)=>{const image=el('img');image.alt=alt;image.src=src;image.loading='lazy';return box('shots',box('shot',image))};
// Review view: the file is shown as stored; the backdrops behind it are display only.
function transparencyViewer(source,alt){
  const src=typeof source==='string'?source:URL.createObjectURL(source);
  const view=box('cutout-view checker'),image=el('img'),info=el('p','Checking transparency…','muted'),tools=box('row');
  image.alt=alt;image.src=src;view.append(image);info.setAttribute('role','status');
  const choices=['checker','light','dark'].map(name=>{const b=btn(name[0].toUpperCase()+name.slice(1),()=>{view.className='cutout-view '+name;choices.forEach(c=>c.setAttribute('aria-pressed',String(c===b)))},'btn');b.setAttribute('aria-pressed',String(name==='checker'));return b});
  tools.append(...choices);
  // The page policy forbids fetching blob: URLs, so a local Blob is measured directly.
  Promise.resolve(typeof source==='string'?fetch(source).then(r=>{if(!r.ok)throw 0;return r.blob()}):source).then(inspectImage).then(({clear})=>{info.textContent=clear<.02?'Opaque image: the background is still part of the picture.':`Real transparency: ${Math.round(clear*100)}% of the frame is clear. Check the edges on dark and light.`}).catch(()=>{info.textContent='Could not check transparency.'});
  return box('cutout-review',view,tools,info);
}
function zoomImage(src,title){
  const dialog=el('dialog',undefined,'studio-zoom'),view=box('cutout-view checker'),image=el('img');
  image.src=src;image.alt=title;view.append(image);
  const size=factor=>{image.style.width=factor?image.naturalWidth*factor+'px':''};
  dialog.append(box('row',el('h3',title),btn('Fit',()=>size(0),'btn'),btn('100%',()=>size(1),'btn'),btn('200% detail',()=>size(2),'btn'),btn('Close',()=>dialog.close(),'btn')),view);
  dialog.onclose=()=>dialog.remove();document.body.append(dialog);dialog.showModal();
}
// One column of the side-by-side comparison.
function comparison(title,src,content){
  const link=el('a','Download','link');link.href=src;link.download='';
  return card(title,content||studioImage(src,title),box('row',btn('Inspect detail',()=>zoomImage(src,title),'btn'),link));
}
const reviewChecks=['Colour, fabric and print match the original garment','Collar, buttons, pockets, seams and length are correct','Face, hands, feet and pose are natural','Whole body is in frame and the edges are clean'];
const studioLabels={idle:'Not queued',queued:'Waiting for local runner',processing:'Processing on local PC',review:'Ready for approval',failed:'Failed — retry available',approved:'Approved'};

function studioUpload({label,rights,labelSubmit,remove=false,send,reload}){
  const form=el('form',undefined,'form'),[fileLabel,file]=field(label,'file');
  file.accept='image/jpeg,image/png,image/webp';file.required=true;
  const rightsLabel=el('label',rights,'studio-consent'),confirm=el('input');confirm.type='checkbox';confirm.required=true;rightsLabel.prepend(confirm);
  const cleanupLabel=el('label','Remove a plain studio background','studio-consent'),cleanup=el('input');cleanup.type='checkbox';cleanupLabel.prepend(cleanup);
  const trimLabel=el('label','Trim padding and align the model','studio-consent'),trim=el('input');trim.type='checkbox';trimLabel.prepend(trim);
  const info=el('p','','muted');info.setAttribute('role','status');
  const preview=box('cutout-preview');let prepared=null;
  const reset=()=>{prepared=null;const old=preview.querySelector('img');if(old)URL.revokeObjectURL(old.src);preview.replaceChildren();save.textContent=labelSubmit;info.textContent=''};
  const save=el('button',labelSubmit,'btn solid');save.type='submit';
  form.append(fileLabel,...(remove?[cleanupLabel,trimLabel]:[]),rightsLabel,box('row',save),info,preview);
  file.onchange=cleanup.onchange=trim.onchange=reset;
  form.onsubmit=async event=>{
    event.preventDefault();if(save.disabled)return;save.disabled=true;info.textContent='Preparing image…';
    try{
      const source=file.files[0],cut=remove&&cleanup.checked,align=remove&&trim.checked;
      if(!prepared){
        const result=await prepareProductImage(source,{fit:align,remove:cut,align:'model'});
        if(cut&&result.alpha.clear<.02){info.textContent=result.status+'. Use a prepared image or uncheck background removal.';return}
        // An untouched transparent PNG is sent byte for byte so fabric detail is not re-encoded.
        const untouched=!cut&&!align&&source.type==='image/png'&&source.size<=4_000_000&&(await inspectImage(source)).clear>=.02;
        prepared=untouched?source:result.blob;
        if(cut||align){
          preview.replaceChildren(transparencyViewer(prepared,'Prepared image preview'));
          info.textContent=result.status+'. Inspect the preview, then publish.';save.textContent='Publish prepared image';return;
        }
      }
      const blob=prepared;
      const data=await new Promise((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(reader.result.split(',')[1]);reader.onerror=()=>reject(new Error('Could not read the selected image'));reader.readAsDataURL(blob)});
      await send(data);toast('Image saved');reset();await reload();
    }catch(error){info.textContent=error.message}finally{save.disabled=false}
  };
  return form;
}

async function renderAIStudio(){
  const body=box('form studio-admin');root.append(body);
  let selected='';
  async function loadStudio(){
    body.replaceChildren(el('p','Loading AI Studio…','muted'));
    try{show(await studioApi('list'))}catch(error){body.replaceChildren(el('p',error.message,'notice'),btn('Refresh AI Studio',loadStudio,'btn'))}
  }
  function show(data){
    const records=new Map(data.products.map(row=>[row.product_id,row]));
    const eligible=state.products.filter(p=>!sample(p));
    const [choose,productSelect]=select('Product',[['','Choose a real product'],...eligible.map(p=>[p.id,p.name+(p.active?'':' · hidden')])],selected);
    productSelect.onchange=()=>{selected=productSelect.value;show(data)};
    const product=eligible.find(p=>p.id===selected),record=records.get(selected),details=box('form');
    if(product){
      const job={productId:product.id,version:record?.version??product.version,job:record?.job??null};
      const controls=box('row');
      const mutate=(label,action,options={})=>{
        const button=btn(label,async()=>{button.disabled=true;try{if(options.confirm&&!await ask(options.confirm))return;const settings=action==='queue'?{resolution:resolution.value,...(seed.value===''?{}:{seed:Number(seed.value)})}:{};await studioApi(action,{...job,...settings,rights:options.rights===true});toast(options.message);await loadStudio()}catch(error){toast(error.message)}finally{button.disabled=false}},'btn');
        controls.append(button);return button;
      };
      const status=el('p',studioLabels[record?.status||'idle'],'notice');status.setAttribute('role','status');
      details.append(status,el('p',record?.gender&&record?.category?`${record.gender} · ${record.category} · ${record.attempts} processing attempt(s)`:'Choose the model and garment category in the product editor.','muted'));
      if(record?.status==='processing'){
        const stage=record.stage==='rendering'?'Local model inference':record.stage==='preparing'?'Preparing local inputs':'Waiting for runner';
        const elapsed=record.started_at?Math.max(0,Math.floor((Date.now()-record.started_at)/1000)):0;
        details.append(el('p',`${stage}${elapsed?` · ${elapsed}s elapsed`:''}`,'muted'));
      }
      if(record?.duration_ms!=null)details.append(el('p',`Generation duration: ${(record.duration_ms/1000).toFixed(1)}s`,'muted'));
      if(record?.job)details.append(el('p',`Resolution ${record.resolution} · seed ${record.seed}`,'muted'));
      if(record?.error&&record.status!=='review')details.append(el('p',record.error,'muted'));
      const enabledResolutions=new Set(data.enabledResolutions||['384x576']);
      const resolutionNames={'384x576':'384 × 576','512x768':'512 × 768','768x1152':'768 × 1152'};
      const resolutionOptions=(data.resolutions||['384x576','512x768','768x1152']).map(value=>[value,`${resolutionNames[value]} · ${enabledResolutions.has(value)?'available':'local benchmark required'}`]);
      const initialResolution=enabledResolutions.has(record?.resolution)?record.resolution:enabledResolutions.has('512x768')?'512x768':'384x576';
      const [resolutionLabel,resolution]=select('Output resolution',resolutionOptions,initialResolution);
      for(const option of [...resolution.options])if(!enabledResolutions.has(option.value)){option.disabled=true;option.title='Enable only after a successful benchmark on the target Windows PC.'}
      const [seedLabel,seed]=field('Seed (optional)','number','');seed.min=0;seed.max=2147483647;seed.step=1;seed.placeholder='Random for each queued run';
      details.append(box('two',resolutionLabel,seedLabel),el('p','512 × 768 gives more garment detail; choose 384 × 576 if the PC runs out of memory. 768 × 1152 remains locked. Review every result.','muted'));
      if(record?.approved)details.append(el('p','Approved imagery is assigned to this product. Hidden products remain private.','muted'));
      if(record?.status==='review'&&record.candidate){
        const result=studioHref('candidate',{productId:product.id,job:record.job}),original=product.original_image||product.image;
        const columns=[comparison('Original garment photo',original)];
        if(data.models.includes(record.gender))columns.push(comparison('Current model reference',studioHref('model-image',{gender:record.gender})));
        columns.push(comparison('Result to review',result,transparencyViewer(result,'Unpublished dressing result')));
        const note=el('p',record.error?'Automatic checks flagged: '+record.error:'Automatic checks reported nothing obvious. They are rough and do not replace your review.',record.error?'notice':'muted');
        details.append(box('studio-compare',...columns),note);
        if(!record.stale){
          const boxes=reviewChecks.map(text=>{const label=el('label',text,'studio-consent'),input=el('input');input.type='checkbox';label.prepend(input);return {label,input}});
          details.append(box('studio-checks',...boxes.map(b=>b.label)));
          const approve=mutate('Approve and publish','approve',{rights:true,message:'Approved imagery synchronized',confirm:{title:'Publish this result?',text:'Confirm you reviewed it and have commercial usage rights. This replaces the product image across catalog-driven sections.',ok:'Approve and publish'}});
          approve.disabled=true;for(const b of boxes)b.input.onchange=()=>{approve.disabled=!boxes.every(x=>x.input.checked)};
        }
        else details.append(el('p','The product changed after queuing. Regenerate before approval.','notice'));
      }
      if(data.runnerConfigured&&record?.gender&&record?.category&&data.models.includes(record.gender)&&!['queued','processing'].includes(record.status)){
        mutate(record.status==='failed'?'Retry dressing':record.job||record.approved?'Regenerate':'Queue dressing','queue',{message:'Dressing job queued',confirm:record.status==='review'?{title:'Replace pending result?',text:'The current unapproved result will be discarded.',ok:'Regenerate'}:null});
      }
      if(record?.approved||['queued','processing','review','failed'].includes(record?.status))mutate('Restore original photo','restore',{message:'Original photo restored',confirm:{title:'Restore the original?',text:'This removes the studio override and cancels any outstanding job.',ok:'Restore original'}});
      details.append(controls,card('Manual override',el('p','Use your own finished image without the local PC. It replaces the approved studio image, not your original upload.','muted'),studioUpload({label:'Finished product image',rights:'I have commercial rights to publish this image',labelSubmit:'Publish manual image',remove:true,send:bytes=>studioApi('manual',{...job,rights:true,data:bytes}),reload:loadStudio})));
    }
    body.replaceChildren(
      card('FORM FOUR AI Studio',el('p','Manage permanent adult model references and review dressing jobs. Results copy the reference pose and framing, so use a sharp, evenly lit, head-to-feet photo with a relaxed natural pose on a plain backdrop. The storefront keeps working when the local PC is offline.','muted'),!data.runnerConfigured?el('p','Local runner is not configured. You can still upload and publish manual imagery.','notice'):null,btn('Refresh processing status',loadStudio,'btn')),
      box('split',...['male','female'].map(gender=>{
        const title=gender==='male'?'Male adult model':'Female adult model';
        return card(title,data.models.includes(gender)?studioImage(studioHref('model-image',{gender}),title):el('p','No reference uploaded.','muted'),studioUpload({label:title+' reference image',rights:'This model is an adult and I have permission for commercial AI dressing',labelSubmit:data.models.includes(gender)?'Replace reference':'Save reference',send:bytes=>studioApi('reference',{gender,rights:true,data:bytes}),reload:loadStudio}));
      })),
      card('Product processing',choose,details)
    );
  }
  await loadStudio();
}
