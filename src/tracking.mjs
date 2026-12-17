export const NEXT={order:{placed:['confirmed','cancelled'],confirmed:['packed','cancelled'],packed:['shipped','cancelled'],shipped:['out_for_delivery','delivered'],out_for_delivery:['delivered'],delivered:['returned'],cancelled:[],returned:[]},
 pickup:{'':['scheduled'],scheduled:['picked_up'],picked_up:['delivered'],delivered:[]},
 replacement:{'':['packed'],packed:['shipped'],shipped:['out_for_delivery','delivered'],out_for_delivery:['delivered'],delivered:[]}};
export const STATUS={confirmed:'processing',shipped:'shipped',delivered:'delivered',cancelled:'cancelled'};
// Where an order stands when it has no recorded event for its current status.
export const current=(status,stages)=>{const last=stages.at(-1),base=status==='processing'?'confirmed':status;if(last==='returned'||(status==='processing'&&last==='packed')||(status==='shipped'&&last==='out_for_delivery'))return last;return base};
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
export function invoice(o,m,ship=[]){
 const cash=n=>esc(o.currency+' '+(n/100).toLocaleString('en-IN',{minimumFractionDigits:2,maximumFractionDigits:2})),c=o.charges||{delivery:o.shipping,cod:0},date=t=>new Date(t*1000).toLocaleDateString('en-IN',{day:'numeric',month:'long',year:'numeric',timeZone:'Asia/Kolkata'});
 const items=o.items.map((i,n)=>`<tr><td class="n">${String(n+1).padStart(2,'0')}</td><td><b>${esc(i.name)}</b><span>Size ${esc(i.size)}</span></td><td class="r">${i.qty}</td><td class="r">${cash(i.price)}</td><td class="r">${cash(i.price*i.qty)}</td></tr>`).join('');
 const subtotal=o.items.reduce((n,i)=>n+i.price*i.qty,0),line=(k,v,cls='')=>`<div class="${cls}"><dt>${k}</dt><dd>${v}</dd></div>`;
 const merchant=[m.address,m.email,m.phone].filter(Boolean).map(esc).join('<br>')||'<i>Merchant details have not been added yet.</i>';
 const to=[o.address.name,o.address.line,[o.address.city,o.address.postal].filter(Boolean).join(' '),o.address.state,o.address.country].filter(Boolean).map(esc).join('<br>');
 const track=ship.filter(x=>x.leg==='order').map(x=>`${esc(x.courier)} · ${esc(x.number)}${x.url?`<br><small>${esc(x.url)}</small>`:''}`).join('<br>')||'Not yet assigned';
 const pay=o.payment_status==='collected'?'Cash collected':'Cash on delivery · payment due on delivery';
 return `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Order summary ${esc(o.id)}</title><style>
@page{size:A4;margin:16mm 15mm}
*{box-sizing:border-box}
body{margin:0;background:#e9e3d8;color:#1d1713;font:14px/1.55 Georgia,"Times New Roman",serif}
.sheet{max-width:210mm;margin:24px auto;background:#faf8f4;padding:18mm 16mm;border:1px solid #cdc4b6}
.top{display:flex;justify-content:space-between;gap:24px;align-items:flex-start;border-bottom:2px solid #1d1713;padding-bottom:16px}
.brand{font:400 32px/1 Georgia,serif;letter-spacing:.14em;margin:0}.brand i{font-style:italic;letter-spacing:.02em}
.top p{margin:6px 0 0;color:#4a443c;font-size:13px}
.doc{text-align:right}.doc h2{margin:0;font:600 11px Arial,sans-serif;letter-spacing:.22em;text-transform:uppercase;color:#4a443c}.doc strong{display:block;font:400 22px/1.2 Georgia,serif;margin-top:6px;overflow-wrap:anywhere}
.meta{display:grid;grid-template-columns:repeat(3,1fr);gap:20px;margin:22px 0}
.meta h3{margin:0 0 6px;font:600 10px Arial,sans-serif;letter-spacing:.2em;text-transform:uppercase;color:#4a443c}
.meta p{margin:0;overflow-wrap:anywhere}
table{width:100%;border-collapse:collapse;margin-top:6px}
thead{display:table-header-group}
th{font:600 10px Arial,sans-serif;letter-spacing:.16em;text-transform:uppercase;color:#4a443c;text-align:left;padding:8px 6px;border-bottom:1px solid #1d1713}
td{padding:11px 6px;border-bottom:1px solid #d6cdbf;vertical-align:top}
tr{break-inside:avoid;page-break-inside:avoid}
td b{display:block;font-weight:400;font-size:15px;overflow-wrap:anywhere}td span{color:#4a443c;font-size:12px}
.r{text-align:right;white-space:nowrap}.n{color:#4a443c;width:34px}th.r{text-align:right}
.sum{margin:18px 0 0 auto;width:min(100%,300px);break-inside:avoid;page-break-inside:avoid}
.sum div{display:flex;justify-content:space-between;gap:16px;padding:5px 0;border-bottom:1px solid #e0d8cb}
.sum dt,.sum dd{margin:0}.sum .t{border-top:2px solid #1d1713;border-bottom:0;margin-top:6px;padding-top:10px;font-size:19px}
.note{margin-top:26px;padding-top:12px;border-top:1px solid #cdc4b6;color:#4a443c;font-size:12px;break-inside:avoid;page-break-inside:avoid}
.hint{max-width:210mm;margin:16px auto;text-align:center;color:#4a443c;font:13px Arial,sans-serif}
@media(max-width:620px){.sheet{margin:0;padding:20px 16px;border:0}.top{flex-direction:column}.doc{text-align:left}.meta{grid-template-columns:1fr}}
@media print{body{background:#fff}.sheet{margin:0;border:0;padding:0;max-width:none}.hint{display:none}}
</style><p class="hint">Use your browser's Print command (Ctrl/Cmd + P) and choose A4, or Save as PDF.</p><main class="sheet">
<header class="top"><div><h1 class="brand">${esc(m.name||'FORM FOUR')}</h1><p>${merchant}</p></div><div class="doc"><h2>Order summary</h2><strong>${esc(o.id)}</strong><p>Placed ${date(o.created)}</p></div></header>
<section class="meta"><div><h3>Deliver to</h3><p>${to}</p></div><div><h3>Order</h3><p>Status: ${esc(String(o.status).replace(/_/g,' '))}<br>Payment: ${esc(pay)}</p></div><div><h3>Courier</h3><p>${track}</p></div></section>
<table><thead><tr><th>No.</th><th>Item</th><th class="r">Qty</th><th class="r">Price</th><th class="r">Amount</th></tr></thead><tbody>${items}</tbody></table>
<dl class="sum">${line('Items',cash(subtotal))}${line('Delivery',c.delivery?cash(c.delivery):'Free')}${line('Cash on delivery charge',cash(c.cod))}${c.discount?line('Discount ('+String(c.code).replace(/[^A-Z0-9-]/g,'')+')','-'+cash(c.discount)):''}${line('Total',cash(o.total),'t')}</dl>
<p class="note">This is an order summary for your records. It is not a tax invoice and does not show any tax registration details. Amounts are in ${esc(o.currency)}.</p></main></html>`;
}
