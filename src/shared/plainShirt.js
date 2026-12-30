// Confirmed blank costs, in centavos. Overrides are scoped to one draft.
export const shirts = Object.freeze({'Softext':10500,'Reductive Cotton':14200,'Premium Cotton':19700,'Boxtee':22200,'Oversize':23700});
export function shirtSizes(message,qty) {
  const field = key => String(message).split(/\r?\n/).find(l=>l.startsWith(key+' — '))?.slice(key.length+3).trim();
  if(!['T-shirt','Boxtee','Oversize'].includes(field('Garment')) || /customer|client/i.test(field('Supplied by')||'')) return [];
  const sizes=field('Sizes');
  if(!sizes) return [{size:'All sizes',qty}];
  const rows=sizes.split(/,\s*/).map(entry=>{
    const m=entry.match(/^(.+?)\s*[×x]\s*(\d+)$/i);
    return m && {size:m[1],qty:Number(m[2])};
  });
  if(rows.some(r=>!r)||rows.length>100||rows.reduce((n,r)=>n+r.qty,0)!==qty)return [];
  return rows.filter(r=>r.qty>0);
}
export const extended = rows => rows.reduce((n,r)=>n+r.qty*r.cents,0);
export function validShirt(shirt,message,qty,average){
  const sizes=shirtSizes(message,qty);
  return !!shirt && typeof shirt.name==='string' && Object.hasOwn(shirts,shirt.name) &&
    sizes.length>0 && Array.isArray(shirt.rows) && shirt.rows.length===sizes.length &&
    sizes.every((s,i)=>{
      const r=shirt.rows[i];
      return r && s.size===r.size && s.qty===r.qty && Number.isSafeInteger(r.cents) && r.cents>0 && r.cents<=9999999;
    }) && Math.round(extended(shirt.rows)/qty)===average;
}
