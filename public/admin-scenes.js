'use strict';

function mountSceneStudio(root, products, initial) {
  const limits = {garments:40, outfits:20, editorial:24};
  const sections = {garments:'Garments', outfits:'Outfits', editorial:'Editorial'};
  const labels = {garments:'garment', outfits:'outfit', editorial:'editorial photograph'};
  const catalog = products.filter(product => product.active && !product.id.startsWith('demo-'));
  const byId = new Map(products.map(product => [product.id,product]));
  const selected = {garments:0,outfits:0,editorial:0};
  const status = el('p','Loading shop scenes…','scene-status');
  status.setAttribute('role','status');
  root.append(status);
  let draft, published, type = 'garments', view = 'desktop', showWorn = false, busy = false, dirty = false;
  let activePin = 0, pinControls = [], pins = [], dragging;
  const body = el('fieldset',undefined,'scene-admin-body');
  const selector = el('div',undefined,'scene-select');
  const fields = el('div',undefined,'scene-fields');
  const preview = el('section',undefined,'scene-preview');
  const stage = el('div',undefined,'scene-stage');
  const art = el('img');
  const overlay = el('div',undefined,'scene-pin-space');
  const emptyPreview = el('p',undefined,'scene-preview-empty');
  const previewTitle = el('h3');
  const previewProducts = el('div',undefined,'scene-preview-products');
  const wornButton = btn('Show on model',() => {
    showWorn = !showWorn;
    paintPreview();
  },'btn');
  const previewControls = el('div',undefined,'row scene-tabs');
  const viewportButtons = [['desktop','Desktop'],['mobile','Mobile']].map(([key,label]) => {
    const button = btn(label,() => {
      view = key;
      paintPreview();
    },'btn');
    previewControls.append(button);
    return button;
  });
  previewControls.append(wornButton);
  stage.append(art,overlay,emptyPreview);
  preview.append(el('h2','Scene preview'),previewControls,stage,previewTitle,previewProducts);
  art.onload = placeOverlay;
  art.onerror = () => {
    art.hidden = true;
    emptyPreview.hidden = false;
    emptyPreview.textContent = 'The image could not be loaded.';
    placeOverlay();
  };
  // Keep the preview coordinates relative to the contained photo across both aspect ratios.
  const draw = new ResizeObserver(() => {
    if(stage.isConnected) placeOverlay();
    else draw.disconnect();
  });

  const tabBar = el('div',undefined,'row scene-tabs');
  tabBar.setAttribute('role','group');
  tabBar.setAttribute('aria-label','Scene asset type');
  const tabButtons = Object.entries(sections).map(([key,label]) => {
    const button = btn(label,() => {
      type = key;
      showWorn = false;
      activePin = 0;
      render();
    },'btn');
    tabBar.append(button);
    return button;
  });
  const editor = el('div',undefined,'scene-panel');
  editor.append(tabBar,selector,fields);
  const split = el('div',undefined,'scene-editor-grid');
  split.append(editor,preview);
  const rights = el('input');
  rights.type = 'checkbox';
  rights.onchange = () => {draft.rightsConfirmed = rights.checked; changed();};
  const rightLabel = el('label',undefined,'campaign-rights');
  rightLabel.append(rights,el('span','I confirm FORM FOUR has permission to use these photographs and suitable releases from the models. Each linked product and colour matches the photographed item.'));
  const actions = el('div',undefined,'row scene-actions');
  const save = btn('Save scene draft',() => write('draft'),'btn');
  const publish = btn('Publish scenes',() => write('publish'),'btn solid');
  const reset = btn('Reset live scenes',async () => {
    if (await ask({title:'Reset the live shop scenes?',text:'The storefront will return to its default rail and catalogue imagery. The current scene draft is kept.',ok:'Reset live scenes',danger:true})) await write('reset');
  },'btn');
  const cleanup = btn('Clean unlinked uploads',async () => {
    setBusy(true);
    updateStatus('Cleaning unlinked uploads…');
    try {
      const result = await api('admin/media-cleanup',{});
      updateStatus(result.removed+' unlinked uploads removed. '+result.remaining+' remain.');
    } catch(error) {updateStatus(error.message);}
    finally {setBusy(false);}
  },'btn');
  actions.append(save,publish,reset,cleanup);
  body.append(split,rightLabel,actions);

  function current() {return draft?.[type]?.[selected[type]];}
  function productName(id) {
    const p = byId.get(id);
    if (!p) return id ? 'Unavailable product' : 'Choose a product';
    return p.name+' · '+(p.colour_name || p.color || p.id)+(p.active?'':' · archived');
  }
  function rowName(row) {
    if (type === 'garments') return productName(row.productId);
    if (type === 'outfits') return row.name || 'Untitled outfit';
    return row.caption || 'Untitled photograph';
  }
  function adopt(s) {
    draft = structuredClone(s.draft || {rightsConfirmed:false,garments:[],outfits:[],editorial:[]});
    published = s.published;
    updateStatus(published ? 'Custom shop scenes are live.' : 'Default shop scenes are live.');
  }
  function updateStatus(message) {
    status.textContent = message;
    reset.disabled = !published;
    publish.disabled = !draft?.rightsConfirmed;
    cleanup.disabled = dirty;
  }
  function changed() {
    dirty = true;
    updateStatus('Unsaved scene changes');
  }
  function productPicker(label,value,onChange,excluded=[]) {
    const offered = catalog.filter(p => !excluded.includes(p.id) || p.id===value);
    const options = [['','Select product and colour'],...offered.map(p => [p.id,productName(p)+' · '+money(p.price)])];
    if (value && !offered.some(p => p.id===value)) options.push([value,productName(value)]);
    const [labelNode,input] = select(label,options,value || '');
    input.onchange = () => onChange(input.value);
    return labelNode;
  }
  function textField(label,obj,key,max) {
    const [control,input] = field(label,'text',obj[key]);
    input.maxLength = max;
    input.oninput = () => {
      obj[key] = input.value;
      changed();
      selector.querySelector('select').selectedOptions[0].textContent = (selected[type]+1)+'. '+rowName(obj);
      paintPreview();
    };
    return control;
  }
  function backgroundField(row) {
    const [label,input] = field('Scene background','color',row.background || '#eee9df');
    input.oninput = () => {row.background = input.value; changed(); paintPreview();};
    const unset = btn('Use default background',() => {
      row.background = '';
      input.value = '#eee9df';
      changed();
      paintPreview();
    },'btn');
    const wrap = el('div',undefined,'scene-background');
    wrap.append(label,unset);
    return wrap;
  }
  async function hasTransparency(file) {
    const bitmap = await createImageBitmap(file);
    try {
      const canvas = el('canvas');
      canvas.width = Math.min(bitmap.width,160);
      canvas.height = Math.min(bitmap.height,160);
      const ctx = canvas.getContext('2d',{willReadFrequently:true});
      ctx.drawImage(bitmap,0,0,canvas.width,canvas.height);
      const pixels = ctx.getImageData(0,0,canvas.width,canvas.height).data;
      for (let i=3;i<pixels.length;i+=4) if (pixels[i]<245) return true;
      return false;
    } finally {bitmap.close();}
  }
  function uploadField(label,row,key,kind) {
    const group = el('div',undefined,'scene-upload');
    const input = el('input');
    const formats = kind==='cutout' ? ['image/png','image/webp'] : ['image/jpeg','image/png','image/webp'];
    input.type = 'file';
    input.accept = formats.join(',');
    const picker = el('label',label);
    const note = el('small');
    const remove = btn('Remove '+label.toLowerCase(),() => {
      row[key] = '';
      changed();
      repaint();
      paintPreview();
      input.focus();
    },'btn');
    function repaint() {
      note.textContent = row[key] ? 'Uploaded' : kind==='cutout' ? 'Transparent PNG or WebP up to 4 MB.' : 'JPEG, PNG or WebP up to 4 MB.';
      remove.hidden = !row[key];
    }
    picker.append(input,note);
    group.append(picker,remove);
    repaint();
    input.onchange = async () => {
      const file = input.files?.[0];
      input.value = '';
      if (!file || busy) return;
      setBusy(true);
      status.textContent = 'Uploading '+label.toLowerCase()+'…';
      try {
        if (!formats.includes(file.type)) throw Error('Choose a supported image format.');
        if (file.size>4_000_000) throw Error('Image must be under 4 MB.');
        if (kind==='cutout' && !await hasTransparency(file)) throw Error('This cutout has no transparent pixels.');
        row[key] = await uploadBlob(file,kind);
        changed();
        repaint();
        paintPreview();
      } catch (error) {updateStatus(error.message || 'The image could not be uploaded.');}
      finally {setBusy(false); if (input.isConnected) input.focus();}
    };
    return group;
  }
  function updatePoint(index,x,y) {
    const piece = current()?.items?.[index];
    if (!piece) return;
    const fit = value => Math.round(Math.min(100,Math.max(0,value))*10)/10;
    piece.x = fit(x);
    piece.y = fit(y);
    pinControls[index]?.forEach((input,n) => {if (document.activeElement!==input) input.value = n ? piece.y : piece.x;});
    placePins();
    changed();
  }
  function placePins() {
    for (const [index,pin] of pins.entries()) {
      const item = current().items[index];
      pin.style.left = item.x+'%';
      pin.style.top = item.y+'%';
      pin.setAttribute('aria-pressed',String(index===activePin));
    }
  }
  function placeOverlay() {
    const visible = !art.hidden && art.naturalWidth && art.naturalHeight && type==='outfits' && pins.length;
    overlay.hidden = !visible;
    if (!visible) return;
    const scale = Math.min(stage.clientWidth/art.naturalWidth,stage.clientHeight/art.naturalHeight);
    overlay.style.width = Math.round(art.naturalWidth*scale)+'px';
    overlay.style.height = Math.round(art.naturalHeight*scale)+'px';
    placePins();
  }
  function paintPreview() {
    const row = current();
    const src = type==='garments' ? (showWorn ? row?.model : row?.cutout) : row?.image;
    preview.dataset.view = view;
    preview.dataset.kind = type;
    preview.dataset.hanger = String(type==='garments' && !showWorn && !!src);
    stage.style.setProperty('--scene-ground',row?.background || '#eee9df');
    art.hidden = !src || (art.getAttribute('src')===src && art.complete && !art.naturalWidth);
    if (src && art.getAttribute('src')!==src) art.src = src;
    if (!src) art.removeAttribute('src');
    art.alt = row ? rowName(row) : '';
    emptyPreview.hidden = !art.hidden;
    emptyPreview.textContent = src ? 'The image could not be loaded.' : row ? 'Upload an image to preview this scene.' : 'Add a '+labels[type]+' to preview it.';
    previewTitle.textContent = row ? rowName(row) : '';
    wornButton.hidden = type!=='garments' || !row?.model;
    wornButton.textContent = showWorn ? 'Show on hanger' : 'Show on model';
    wornButton.setAttribute('aria-pressed',String(showWorn));
    viewportButtons.forEach((b,i) => b.setAttribute('aria-pressed',String((i===0?'desktop':'mobile')===view)));
    previewProducts.replaceChildren();
    const ids = type==='outfits' ? (row?.items || []).map(item => item.productId) : type==='garments' && row ? [row.productId] : [];
    for (const id of ids.filter(Boolean)) {
      const product = byId.get(id);
      const availability = !product?.active ? 'Unavailable' : Object.entries(product.stock).filter(([,qty])=>qty>0).map(([size])=>size).join(' · ') || 'Sold out';
      const line = el('div',undefined,'scene-product-line');
      line.append(el('strong',productName(id)),el('small',[product ? money(product.price) : '',availability].filter(Boolean).join(' / ')));
      previewProducts.append(line);
    }
    placeOverlay();
  }
  function makePins(row) {
    overlay.replaceChildren();
    pins = [];
    if (type!=='outfits' || !row) return;
    for (const [index,item] of row.items.entries()) {
      const pin = btn(String(index+1),() => {activePin = index; placePins();},'scene-admin-pin');
      pin.setAttribute('aria-label','Position hotspot '+(index+1)+' for '+productName(item.productId));
      pin.onkeydown = event => {
        const axis = {ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]}[event.key];
        if (!axis) return;
        event.preventDefault();
        const step = event.shiftKey ? 5 : 1;
        activePin = index;
        updatePoint(index,item.x+axis[0]*step,item.y+axis[1]*step);
      };
      pin.onpointerdown = event => {
        if (!event.isPrimary || event.button!==0) return;
        activePin = index;
        placePins();
        dragging = {id:event.pointerId,index};
        pin.setPointerCapture(event.pointerId);
      };
      pin.onlostpointercapture = () => {dragging = null;};
      pin.onpointermove = event => {
        if (dragging?.id!==event.pointerId || dragging.index!==index) return;
        const rect = overlay.getBoundingClientRect();
        if (rect.width && rect.height) updatePoint(index,100*(event.clientX-rect.left)/rect.width,100*(event.clientY-rect.top)/rect.height);
      };
      pins.push(pin);
      overlay.append(pin);
    }
  }
  function outfitFields(row) {
    fields.append(textField('Outfit name',row,'name',100),uploadField('Model photograph',row,'image','model'));
    const hints = el('p','Drag a numbered pin on the photo, use the arrow keys on a focused pin, or enter coordinates below. Hold Shift with an arrow key to move five points.','muted');
    const list = el('div',undefined,'scene-hotspots');
    fields.append(el('h3','Outfit products and hotspots'),hints,list);
    for (const [index,item] of row.items.entries()) {
      const line = el('fieldset',undefined,'scene-hotspot');
      line.append(el('legend','Hotspot '+(index+1)),
        productPicker('Product and colour',item.productId,value => {
          item.productId = value;
          activePin = index;
          changed();
          makePins(row);
          paintPreview();
          for (const [other,entry] of row.items.entries()) {
            if(other===index) continue;
            const picker = list.children[other].querySelector('select');
            for(const option of picker.options) option.disabled = Boolean(option.value && row.items.some((it,i) => i!==other && it.productId===option.value));
          }
        }));
      const options = line.querySelector('select').options;
      for (const option of options) option.disabled = Boolean(option.value && row.items.some((it,i) => i!==index && it.productId===option.value));
      const coordinates = el('div',undefined,'scene-coordinates');
      pinControls[index] = [];
      for (const [key,axes] of [['x','Horizontal (%)'],['y','Vertical (%)']]) {
        const [label,input] = field(axes,'number',item[key]);
        input.min = 0; input.max = 100; input.step = .1;
        input.onfocus = () => {activePin=index;placePins();};
        input.oninput = () => {
          if (input.value==='' || !Number.isFinite(input.valueAsNumber)) return;
          activePin = index;
          updatePoint(index,key==='x'?input.valueAsNumber:item.x,key==='y'?input.valueAsNumber:item.y);
        };
        input.onchange = () => {input.value = item[key];};
        pinControls[index].push(input);
        coordinates.append(label);
      }
      const remove = btn('Remove hotspot '+(index+1),() => {
        row.items.splice(index,1);
        activePin = Math.min(index,Math.max(0,row.items.length-1));
        changed();
        render();
        fields.querySelector('.scene-add-hotspot').focus();
      },'btn');
      coordinates.append(remove);
      line.append(coordinates);
      list.append(line);
    }
    const add = btn('Add outfit product',() => {
      row.items.push({productId:'',x:50,y:Math.min(82,33+row.items.length*16)});
      activePin = row.items.length-1;
      changed();
      render();
      fields.querySelector('.scene-hotspot:last-child select')?.focus();
    },'btn scene-add-hotspot');
    add.disabled = row.items.length>=6;
    fields.append(add);
  }
  function addRow() {
    const entries = draft[type];
    const templates = {
      garments:{productId:'',cutout:'',model:'',background:''},
      outfits:{name:'',image:'',background:'',items:[{productId:'',x:50,y:33}]},
      editorial:{image:'',caption:''}
    };
    entries.push(templates[type]);
    selected[type] = entries.length-1;
    activePin = 0;
    showWorn = false;
    changed();
    render();
    fields.querySelector('select,input')?.focus();
  }
  function reorder(by) {
    const entries = draft[type], index = selected[type], next = index+by;
    if (!entries[next]) return;
    [entries[index],entries[next]] = [entries[next],entries[index]];
    selected[type] = next;
    changed();
    render();
    selector.querySelector('select').focus();
  }
  function render() {
    const entries = draft[type], index = selected[type] = Math.max(0,Math.min(selected[type],entries.length-1)), row = entries[index];
    selector.replaceChildren();
    fields.replaceChildren();
    pinControls = [];
    Object.keys(sections).forEach((key,i) => tabButtons[i].setAttribute('aria-pressed',String(type===key)));
    if (row) {
      const [label,choice] = select('Display order',entries.map((entry,i)=>[String(i),(i+1)+'. '+rowName(entry)]),String(index));
      choice.onchange = () => {
        selected[type] = Number(choice.value);
        activePin = 0; showWorn = false;
        render();
        selector.querySelector('select').focus();
      };
      const up = btn('Move earlier',() => reorder(-1),'btn');
      const down = btn('Move later',() => reorder(1),'btn');
      up.disabled = index===0;
      down.disabled = index===entries.length-1;
      const remove = btn('Remove '+labels[type],() => {
        entries.splice(index,1);
        activePin = 0; showWorn = false;
        changed();
        render();
        selector.querySelector('select,button').focus();
      },'btn');
      selector.append(label,up,down,remove);
    }
    const add = btn('Add '+labels[type],addRow,'btn');
    add.disabled = entries.length>=limits[type];
    selector.append(add);
    if (type==='garments' && row) {
      const used = entries.filter((_,i)=>i!==index).map(entry=>entry.productId);
      fields.append(productPicker('Product and colour',row.productId,value => {
        row.productId = value;
        changed();
        selector.querySelector('select').selectedOptions[0].textContent = (index+1)+'. '+rowName(row);
        paintPreview();
      },used),backgroundField(row),uploadField('Garment cutout',row,'cutout','cutout'),uploadField('Authorized model photograph',row,'model','model'));
    }
    if (type==='outfits' && row) {
      fields.append(backgroundField(row));
      outfitFields(row);
    }
    if (type==='editorial' && row) fields.append(textField('Caption',row,'caption',180),uploadField('Editorial photograph',row,'image','editorial'));
    rights.checked = draft.rightsConfirmed;
    makePins(row);
    paintPreview();
  }
  function setBusy(value) {
    busy = value;
    body.disabled = value;
    root.setAttribute('aria-busy',String(value));
  }
  async function write(action) {
    if (busy) return;
    setBusy(true);
    updateStatus(action==='reset'?'Resetting live shop scenes…':'Saving shop scenes…');
    try {
      const result = await api('admin/scenes',{action,scenes:action==='reset'?undefined:draft});
      if (action==='reset' && dirty) {
        published = result.published;
        updateStatus('Live shop scenes reset. Your unsaved edits are still open.');
      } else {
        adopt(result);
        dirty = false;
        updateStatus(action==='publish'?'Shop scenes published.':action==='draft'?'Scene draft saved.':'Default shop scenes restored.');
      }
      render();
    } catch (error) {updateStatus(error.message);}
    finally {setBusy(false);}
  }

  async function initialize() {
    try {
      const data = initial || await api('admin/scenes');
      if (!data.ready) {
        status.textContent = 'Apply database migration 0008 to edit the interactive shop scenes.';
        return;
      }
      adopt(data);
      root.append(body);
      draw.observe(stage);
      render();
    } catch (error) {status.textContent = error.message;}
  }
  initialize();
}
