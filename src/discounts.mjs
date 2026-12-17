// Pure discount arithmetic. The database trigger in 0018 repeats these rules atomically.
export const normalizeCode=v=>String(v??'').trim().toUpperCase();
export function evaluate(d,lines,{now,used=0,mine=0}){
 const subtotal=lines.reduce((n,l)=>n+l.price*l.qty,0);
 if(!d||!d.active)return {error:'That code is not valid.'};
 if(d.expires!=null&&d.expires<=now)return {error:'That code has expired.'};
 if(d.max_uses!=null&&used>=d.max_uses)return {error:'That code has reached its usage limit.'};
 if(mine>=d.per_user)return {error:'You have already used that code.'};
 if(subtotal<d.min_subtotal)return {error:'minimum',minimum:d.min_subtotal};
 const ids=JSON.parse(d.product_ids),ok=l=>!ids.length||ids.includes(l.id);
 const eligible=lines.filter(ok).reduce((n,l)=>n+l.price*l.qty,0);
 const amount=d.kind==='percent'?Math.floor(eligible*d.value/100):Math.min(d.value,eligible);
 if(amount<=0)return {error:'That code does not apply to the pieces in your bag.'};
 // Split across eligible lines so partial returns never refund more than was paid.
 let left=amount;
 const off=lines.map(l=>{const n=ok(l)?Math.floor(amount*l.price*l.qty/eligible):0;left-=n;return n});
 lines.forEach((l,i)=>{if(left&&ok(l)){const add=Math.min(left,l.price*l.qty-off[i]);off[i]+=add;left-=add}});
 return {amount,off};
}
