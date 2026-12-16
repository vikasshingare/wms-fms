/** CSV remains text throughout so leading zeroes in product serials survive. */
export function parseMappingCsv(text){
 text=text.replace(/^\uFEFF/,'');
 const rows=[];let row=[],value='',quoted=false,closed=false;
 const cell=()=>{row.push(value);value='';closed=false;};
 for(let i=0;i<text.length;i++){
  const c=text[i];
  if(quoted){if(c==='"'){if(text[i+1]==='"'){value+='"';i++;}else{quoted=false;closed=true;}}else value+=c;continue;}
  if(c==='"'){if(value||closed)throw Error('Invalid CSV quoting');quoted=true;continue;}
  if(c===','){cell();continue;}
  if(c==='\r'||c==='\n'){if(c==='\r'&&text[i+1]==='\n')i++;cell();if(row.some(v=>v.trim()))rows.push(row);row=[];continue;}
  if(closed&&c.trim())throw Error('Invalid CSV quoting');
  value+=c;
 }
 if(quoted)throw Error('Unclosed CSV quote');
 if(value||row.length||closed){cell();if(row.some(v=>v.trim()))rows.push(row);}
 return mappingMatrix(rows);
}
export function mappingMatrix(matrix){
 const [rawHeaders,...cells]=matrix,headers=rawHeaders?.map(h=>String(h??'').replace(/^\uFEFF/,'').trim());
 if(!headers?.length||new Set(headers).size!==headers.length||!['master_carton_barcode','product_barcode','condition'].every(h=>headers.includes(h)))throw Error('Use the column names from the mapping template.');
 return cells.filter(row=>row.some(value=>value!=null&&String(value).trim())).map(row=>{if(row.length>headers.length)throw Error('CSV row has too many columns');return Object.fromEntries(headers.map((h,i)=>[h,row[i]??'']))});
}
export function validateDirectMapping(rows,asn){
 if(!Array.isArray(rows)||!rows.length||rows.length>10000)throw Error('Provide 1–10,000 product mapping rows');
 const cartons=new Map((asn?.cartons||[]).filter(c=>c.type==='MASTER_CARTON').map(c=>[c.barcode,c])),groups=new Map(),seen=new Set();
 const barcode=v=>{if(typeof v!=='string'||!v.trim()||v.trim().length>100||/[\x00-\x1f\x7f]/.test(v))throw Error('Enter barcode columns as text; preserve leading zeroes.');return v.trim();};
 const normalized=rows.map(row=>{
  const master=barcode(row.master_carton_barcode),serial=barcode(row.product_barcode),condition=String(row.condition||'').trim().toUpperCase();
  if(!cartons.has(master))throw Error('Master carton does not belong to the selected ASN');
  if(row.inner_carton_barcode)throw Error('Use the current direct-product mapping template');
  if(!['GOOD','BAD','DAMAGE'].includes(condition))throw Error('Condition must be GOOD, BAD or DAMAGE');
  if(seen.has(serial.toUpperCase()))throw Error('Duplicate Product S/N '+serial);seen.add(serial.toUpperCase());
  if(!groups.has(master))groups.set(master,{count:0,condition});const group=groups.get(master);
  if(group.condition!==condition)throw Error('Use one condition per master carton');group.count++;
  return {master_carton_barcode:master,product_barcode:serial,condition,putaway_location:String(row.putaway_location||'').trim()};
 });
 for(const [master,group] of groups){if(seen.has(master.toUpperCase()))throw Error('Master and Product S/N barcodes must differ');if(group.count!==Number(cartons.get(master).qty))throw Error(`Master carton ${master} requires exactly ${cartons.get(master).qty} products`);}
 return {rows:normalized,masters:groups.size,products:normalized.length};
}
