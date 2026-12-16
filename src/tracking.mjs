export const NEXT={order:{placed:['confirmed','cancelled'],confirmed:['packed','cancelled'],packed:['shipped','cancelled'],shipped:['out_for_delivery','delivered'],out_for_delivery:['delivered'],delivered:['returned'],cancelled:[],returned:[]},
 pickup:{'':['scheduled'],scheduled:['picked_up'],picked_up:['delivered'],delivered:[]},
 replacement:{'':['packed'],packed:['shipped'],shipped:['out_for_delivery','delivered'],out_for_delivery:['delivered'],delivered:[]}};
export const STATUS={confirmed:'processing',shipped:'shipped',delivered:'delivered',cancelled:'cancelled'};
// Where an order stands when it has no recorded event for its current status.
export const current=(status,stages)=>{const last=stages.at(-1),base=status==='processing'?'confirmed':status;if(last==='returned'||(status==='processing'&&last==='packed')||(status==='shipped'&&last==='out_for_delivery'))return last;return base};
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
export function invoice(o,m){
 const cash=n=>esc(o.currency+' '+(n/100).toFixed(2)),c=o.charges||{delivery:o.shipping,cod:0};
 const items=o.items.map(i=>`<tr><td>${esc(i.name)} (${esc(i.size)})</td><td>${i.qty}</td><td>${cash(i.price)}</td><td>${cash(i.price*i.qty)}</td></tr>`).join('');
 const sum=(k,v)=>`<tr><td colspan="3">${k}</td><td>${v}</td></tr>`;
 return `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Order summary ${esc(o.id)}</title><style>body{font:15px/1.5 Georgia,serif;max-width:46rem;margin:auto;padding:1rem;color:#222;background:#fff}table{width:100%;border-collapse:collapse}td,th{padding:.4rem;border-bottom:1px solid #ddd;text-align:left}p{white-space:pre-line}</style>
<h1>${esc(m.name||'FORM FOUR')}</h1><p>${esc([m.address,m.email,m.phone].filter(Boolean).join('\n'))}</p><h2>Order summary</h2>
<p>Order ${esc(o.id)}\nPlaced ${new Date(o.created*1000).toISOString().slice(0,10)}\nStatus: ${esc(o.status)}\nPayment: cash on delivery, ${esc(o.payment_status)}</p>
<p>${esc([o.address.name,o.address.line,o.address.city,o.address.state,o.address.postal,o.address.country].filter(Boolean).join('\n'))}</p>
<table><tr><th>Item</th><th>Qty</th><th>Price</th><th>Amount</th></tr>${items}${sum('Delivery',cash(c.delivery))}${sum('Cash on delivery charge',cash(c.cod))}${sum('Discount',cash(0))}${sum('<b>Total</b>','<b>'+cash(o.total)+'</b>')}</table><p>This is an order summary, not a tax invoice.</p></html>`;
}
