import {query,fail} from './db.js';
export function validateInnerGroups(carton,line,groups){
 if(!groups?.size)return;
 const units=Number(line.units_per_inner),max=Number(line.inners_per_master);
 if(!Number.isSafeInteger(units)||units<1||!Number.isSafeInteger(max)||max<1)fail('Product packaging configuration is missing');
 const expected=[];for(let remaining=Number(carton.qty);remaining>0;remaining-=units)expected.push(Math.min(units,remaining));
 const counts=[...groups.values()].map(rows=>rows.length).sort((a,b)=>b-a);
 if(expected.length>max||counts.length!==expected.length||counts.some((n,i)=>n!==expected[i]))fail(`Master carton ${carton.barcode} requires ${expected.length} inner cartons containing ${expected.join(', ')} product pieces`);
}
export async function persistInnerGroups(c,carton,line,groups){
 if(!groups?.size)return;
 validateInnerGroups(carton,line,groups);
 const all=new Set([...groups.values()].flat());
 const current=await query('SELECT id,serial,inner_carton_id FROM assets WHERE master_carton_id=? FOR UPDATE',[carton.id],c);
 if(current.length!==all.size||current.some(a=>!all.has(a.serial)))fail('Inner carton mapping must cover all products in the master carton');
 for(const [barcode,serials] of groups){
  let [inner]=await query('SELECT * FROM cartons WHERE barcode=? FOR UPDATE',[barcode],c);
  if(inner&&(inner.type!=='INNER_CARTON'||inner.parent_id!==carton.id||inner.qty!==serials.length))fail(`Inner carton ${barcode} is already assigned elsewhere`,409);
  if(!inner){const r=await query("INSERT INTO cartons(barcode,type,parent_id,original_parent_id,product_id,asn_id,asn_line_id,qty,location_id) VALUES (?,'INNER_CARTON',?,?,?,?,?,?,?)",[barcode,carton.id,carton.id,carton.product_id,carton.asn_id,carton.asn_line_id,serials.length,carton.location_id],c);inner={id:r.insertId};}
  for(const serial of serials){const asset=current.find(a=>a.serial===serial);if(asset.inner_carton_id&&asset.inner_carton_id!==inner.id)fail('An existing product-to-inner-carton mapping cannot be replaced',409);await query('UPDATE assets SET inner_carton_id=?,original_inner_carton_id=COALESCE(original_inner_carton_id,?) WHERE id=?',[inner.id,inner.id,asset.id],c);}
 }
}
export function validateCartonScans(picks,body){
 if(body.scan_mode!=='CARTON')return;
 for(const [field,key,label] of [['scanned_master_barcodes','master_barcode','master'],['scanned_inner_barcodes','inner_barcode','inner']]){
  const expected=new Set(picks.map(p=>(key==='master_barcode'&&p.master_intact===0)||(key==='inner_barcode'&&p.inner_intact===0)?null:p[key]).filter(Boolean)),actual=body[field];
  if(!Array.isArray(actual)||new Set(actual).size!==actual.length||actual.length!==expected.size||actual.some(v=>!expected.has(v)))fail(`Scan every planned ${label} carton exactly once`);
 }
 if(!Array.isArray(body.serials)||body.serials.length!==picks.length||new Set(body.serials).size!==picks.length||picks.some(p=>!body.serials.includes(p.serial)))fail('Scanned products must match the complete FIFO pick list');
}
