'use strict';
// Image studio (crop, cut-out, resize, compress) and lookbook hotspot placement.
async function uploadBlob(blob,sceneKind){if(!blob||blob.size>4_000_000)throw Error('Image must be under 4 MB.');const data=await new Promise((res,rej)=>{const r=new FileReader();r.onload=()=>res(r.result.split(',')[1]);r.onerror=rej;r.readAsDataURL(blob)});return (await (sceneKind?api('admin/scene-upload',{data,kind:sceneKind}):api('admin/upload',{data}))).image}

// Resolves with the uploaded path, or null when cancelled.
function openImageStudio(file,{title='Prepare image',remove=false,fit=false,requireAlpha=false}={}){return new Promise(done=>{
  const d=$('#imageStudio');
  if(!['image/jpeg','image/png','image/webp'].includes(file.type)||file.size>20_000_000){toast('Choose a JPG, PNG or WebP under 20 MB.');return done(null)}
  const src=URL.createObjectURL(file),stage=el('div',undefined,'crop-stage'),img=el('img'),box=el('div',undefined,'crop-box'),result=el('img',undefined,'studio-result'),status=el('small','Preparing preview…');
  let crop=null,blob=null,out='',run=0,start=null,finished=false;
  img.src=src;img.alt='Original';img.draggable=false;box.hidden=true;result.alt='Processed preview';stage.append(img,box);
  const check=(label,on)=>{const l=el('label',undefined,'check'),i=el('input');i.type='checkbox';i.checked=on;l.append(i,label);return [l,i]};
  const [lr,cut]=check('Remove plain background',remove),[lf,centre]=check('Centre on 960 × 1200',fit),[lm,size]=select('Longest side',[['800','800 px'],['1200','1200 px'],['1600','1600 px'],['2000','2000 px']],'1600'),[lq,quality]=field('Quality','range','90');
  quality.min=50;quality.max=100;
  async function process(){
    const token=++run;use.disabled=true;status.textContent='Processing…';
    try{const r=await prepareProductImage(file,{remove:cut.checked,fit:centre.checked,crop,max:Number(size.value),quality:quality.value/100});
      if(token!==run)return;blob=r.blob;if(out)URL.revokeObjectURL(out);out=URL.createObjectURL(blob);result.src=out;const opaque=requireAlpha&&r.alpha.clear<.02;status.textContent=r.status+' · '+Math.round(blob.size/1024)+' KB'+(opaque?' · still opaque, so it cannot be used as a cutout':'');use.disabled=opaque;
    }catch(e){if(token===run){blob=null;status.textContent=e.message}}
  }
  const at=e=>{const r=img.getBoundingClientRect();return [Math.max(0,Math.min(1,(e.clientX-r.left)/r.width)),Math.max(0,Math.min(1,(e.clientY-r.top)/r.height))]};
  const paint=()=>{box.hidden=!crop;if(crop)Object.assign(box.style,{left:crop.x*100+'%',top:crop.y*100+'%',width:crop.w*100+'%',height:crop.h*100+'%'})};
  stage.onpointerdown=e=>{e.preventDefault();start=at(e);stage.setPointerCapture(e.pointerId)};
  stage.onpointermove=e=>{if(!start)return;const p=at(e);crop={x:Math.min(p[0],start[0]),y:Math.min(p[1],start[1]),w:Math.abs(p[0]-start[0]),h:Math.abs(p[1]-start[1])};paint()};
  stage.onpointerup=stage.onpointercancel=()=>{if(!start)return;start=null;if(crop&&(crop.w<.04||crop.h<.04))crop=null;paint();process()};
  cut.onchange=centre.onchange=size.onchange=quality.onchange=process;
  const finish=path=>{if(finished)return;finished=true;run++;URL.revokeObjectURL(src);if(out)URL.revokeObjectURL(out);d.onclose=null;d.close();done(path)};
  const use=btn('Upload image',async()=>{use.disabled=true;use.textContent='Uploading…';try{finish(await uploadBlob(blob))}catch(e){toast(e.message);use.disabled=false;use.textContent='Upload image'}},'btn solid');
  const controls=el('div',undefined,'studio-controls'),views=el('div',undefined,'studio-views'),actions=el('div',undefined,'row end'),left=el('figure'),right=el('figure');
  left.append(el('figcaption','Original — drag to crop'),stage);right.append(el('figcaption','Result'),result);views.append(left,right);
  controls.append(lr,lf,lm,lq,btn('Reset crop',()=>{crop=null;paint();process()},'btn'));
  actions.append(status,btn('Cancel',()=>finish(null),'btn'),use);
  d.replaceChildren(el('h2',title),views,controls,actions);d.onclose=()=>finish(null);d.showModal();process();
})}

// spots is edited in place. Positions are percentages of the image box, matching the lookbook.
function hotspotEditor(spots,source,changed){
  const wrap=el('div',undefined,'spots'),stage=el('div',undefined,'spot-stage'),list=el('div',undefined,'spot-list');
  function draw(){
    const p=source(),img=garment(p);img.draggable=false;stage.replaceChildren(img);
    stage.style.setProperty('--ar',300/410);
    if(p.image)img.onload=()=>stage.style.setProperty('--ar',img.naturalWidth/img.naturalHeight);
    spots.forEach((h,i)=>{
      const dot=btn(String(i+1),()=>{},'spot-dot');dot.style.left=h.x+'%';dot.style.top=h.y+'%';dot.setAttribute('aria-label','Hotspot '+(i+1)+': drag or use arrow keys');
      const move=(x,y)=>{h.x=Math.round(Math.max(0,Math.min(100,x))*10)/10;h.y=Math.round(Math.max(0,Math.min(100,y))*10)/10;dot.style.left=h.x+'%';dot.style.top=h.y+'%';changed()};
      dot.onpointerdown=e=>{e.stopPropagation();dot.setPointerCapture(e.pointerId)};
      dot.onpointermove=e=>{if(!dot.hasPointerCapture(e.pointerId))return;const r=stage.getBoundingClientRect();move((e.clientX-r.left)/r.width*100,(e.clientY-r.top)/r.height*100)};
      dot.onkeydown=e=>{const v={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]}[e.key];if(v){e.preventDefault();move(h.x+v[0],h.y+v[1])}};
      stage.append(dot);
    });
    list.replaceChildren(el('p',spots.length?'Drag a marker to move it.':'Click the garment to place a marker. With none, the lookbook uses its automatic positions.','muted'));
    spots.forEach((h,i)=>{
      const row=el('div',undefined,'spot-row'),[a,t]=field('Marker '+(i+1)+' title','text',h.title),[b,x]=field('Text','text',h.text);t.maxLength=60;x.maxLength=300;
      t.oninput=()=>{h.title=t.value;changed()};x.oninput=()=>{h.text=x.value;changed()};
      row.append(a,b,btn('Remove',()=>{spots.splice(i,1);changed();draw()},'link danger'));list.append(row);
    });
  }
  stage.onclick=e=>{if(e.target.closest('.spot-dot'))return;if(spots.length>=5)return toast('Up to 5 markers.');const r=stage.getBoundingClientRect();spots.push({x:Math.round((e.clientX-r.left)/r.width*1000)/10,y:Math.round((e.clientY-r.top)/r.height*1000)/10,title:'',text:''});changed();draw()};
  wrap.append(stage,list);wrap.redraw=draw;draw();return wrap;
}
