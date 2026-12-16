export const FIELDS=['fee','cod_fee','free_over','eta_min','eta_max'];
// rows: any of nationwide, state and PIN rules. The most specific non-null value wins.
export function quote(rows,flatFee,state,pin,subtotal){
 const find=(s,p)=>rows.find(r=>r.state===s&&r.pin===p),chain=[find(state,pin),find(state,''),find('','')];
 const pick=k=>chain.find(r=>r&&r[k]!=null)?.[k]??null;
 const freeOver=find('','')?.free_over??null,free=freeOver!==null&&subtotal>=freeOver;
 const delivery=free?0:pick('fee')??flatFee,cod=pick('cod_fee')??0,etaRow=chain.find(r=>r&&r.eta_max!=null);
 return {subtotal,delivery,cod,shipping:delivery+cod,total:subtotal+delivery+cod,free,freeOver,eta:etaRow?{min:etaRow.eta_min??etaRow.eta_max,max:etaRow.eta_max}:null};
}
