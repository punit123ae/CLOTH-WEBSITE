'use strict';

const studioApi=(action,data)=>api('admin/ai-studio/'+action,data);
const studioHref=(action,params)=>'/api/admin/ai-studio/'+action+'?'+new URLSearchParams(params);
const studioImage=(src,alt)=>{const image=el('img');image.alt=alt;image.src=src;image.loading='lazy';return box('shots',box('shot',image))};
const studioLabels={idle:'Not queued',queued:'Waiting for local runner',processing:'Processing on local PC',review:'Ready for approval',failed:'Failed — retry available',approved:'Approved'};

function studioUpload({label,rights,labelSubmit,remove=false,send,reload}){
  const form=el('form',undefined,'form'),[fileLabel,file]=field(label,'file');
  file.accept='image/jpeg,image/png,image/webp';file.required=true;
  const rightsLabel=el('label',rights,'studio-consent'),confirm=el('input');confirm.type='checkbox';confirm.required=true;rightsLabel.prepend(confirm);
  const cleanupLabel=el('label','Remove a plain studio background','studio-consent'),cleanup=el('input');cleanup.type='checkbox';cleanupLabel.prepend(cleanup);
  const info=el('p','','muted');info.setAttribute('role','status');
  const save=el('button',labelSubmit,'btn solid');save.type='submit';
  form.append(fileLabel,...(remove?[cleanupLabel]:[]),rightsLabel,box('row',save),info);
  form.onsubmit=async event=>{
    event.preventDefault();if(save.disabled)return;save.disabled=true;info.textContent='Preparing image…';
    try{
      const {blob,status}=await prepareProductImage(file.files[0],{fit:false,remove:remove&&cleanup.checked});
      if(remove&&cleanup.checked&&status.includes('kept original')){info.textContent=status+'. Use a prepared image or uncheck background removal.';return}
      if(remove&&cleanup.checked&&!await ask({title:'Publish this prepared image?',text:status+'. This will replace the live studio image.',ok:'Publish'})){info.textContent='Not published.';return}
      const data=await new Promise((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(reader.result.split(',')[1]);reader.onerror=()=>reject(new Error('Could not read the selected image'));reader.readAsDataURL(blob)});
      await send(data);toast('Image saved');await reload();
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
        const button=btn(label,async()=>{button.disabled=true;try{if(options.confirm&&!await ask(options.confirm))return;await studioApi(action,{...job,rights:options.rights===true});toast(options.message);await loadStudio()}catch(error){toast(error.message)}finally{button.disabled=false}},'btn');
        controls.append(button);
      };
      const status=el('p',studioLabels[record?.status||'idle'],'notice');status.setAttribute('role','status');
      details.append(status,el('p',record?.gender&&record?.category?`${record.gender} · ${record.category} · ${record.attempts} processing attempt(s)`:'Choose the model and garment category in the product editor.','muted'));
      if(record?.error)details.append(el('p',record.error,'muted'));
      if(record?.approved)details.append(el('p','Approved imagery is assigned to this product. Hidden products remain private.','muted'));
      if(record?.status==='review'&&record.candidate){
        details.append(studioImage(studioHref('candidate',{productId:product.id,job:record.job}),'Unpublished dressing result'));
        if(!record.stale)mutate('Approve and publish','approve',{rights:true,message:'Approved imagery synchronized',confirm:{title:'Publish this result?',text:'Confirm you reviewed it and have commercial usage rights. This replaces the product image across catalog-driven sections.',ok:'Approve and publish'}});
        else details.append(el('p','The product changed after queuing. Regenerate before approval.','notice'));
      }
      if(data.runnerConfigured&&record?.gender&&record?.category&&data.models.includes(record.gender)&&!['queued','processing'].includes(record.status)){
        mutate(record.status==='failed'?'Retry dressing':record.job||record.approved?'Regenerate':'Queue dressing','queue',{message:'Dressing job queued',confirm:record.status==='review'?{title:'Replace pending result?',text:'The current unapproved result will be discarded.',ok:'Regenerate'}:null});
      }
      if(record?.approved||['queued','processing','review','failed'].includes(record?.status))mutate('Restore original photo','restore',{message:'Original photo restored',confirm:{title:'Restore the original?',text:'This removes the studio override and cancels any outstanding job.',ok:'Restore original'}});
      details.append(controls,card('Manual override',el('p','Use your own finished image without the local PC. It replaces the approved studio image, not your original upload.','muted'),studioUpload({label:'Finished product image',rights:'I have commercial rights to publish this image',labelSubmit:'Publish manual image',remove:true,send:bytes=>studioApi('manual',{...job,rights:true,data:bytes}),reload:loadStudio})));
    }
    body.replaceChildren(
      card('FORM FOUR AI Studio',el('p','Manage permanent adult model references and review dressing jobs. The storefront keeps working when the local PC is offline.','muted'),!data.runnerConfigured?el('p','Local runner is not configured. You can still upload and publish manual imagery.','notice'):null,btn('Refresh processing status',loadStudio,'btn')),
      box('split',...['male','female'].map(gender=>{
        const title=gender==='male'?'Male adult model':'Female adult model';
        return card(title,data.models.includes(gender)?studioImage(studioHref('model-image',{gender}),title):el('p','No reference uploaded.','muted'),studioUpload({label:title+' reference image',rights:'This model is an adult and I have permission for commercial AI dressing',labelSubmit:data.models.includes(gender)?'Replace reference':'Save reference',send:bytes=>studioApi('reference',{gender,rights:true,data:bytes}),reload:loadStudio}));
      })),
      card('Product processing',choose,details)
    );
  }
  await loadStudio();
}
