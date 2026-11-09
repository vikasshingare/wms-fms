import {parse} from 'csv-parse/sync';
import {transaction,fail} from './db.js';

const key=value=>String(value??'').trim().toLowerCase().replace(/[^a-z0-9]+/g,'_').replace(/^_|_$/g,'');
export function masterRows(body,columns,aliases={}){
 let input=body.rows;
 if(body.csv!==undefined){
  if(typeof body.csv!=='string'||Buffer.byteLength(body.csv)>5*1024*1024)fail('CSV must be at most 5 MB');
  let matrix;try{matrix=parse(body.csv,{bom:true,skip_empty_lines:true,relax_column_count:false});}catch{fail('Invalid CSV: check quoted values and the number of columns');}
  const [headers,...data]=matrix;
  if(!headers?.length)fail('File is empty');
  input=data.map(row=>Object.fromEntries(headers.map((h,i)=>[h,row[i]])));
  const normalized=headers.filter(h=>key(h)).map(h=>aliases[key(h)]||(key(h).startsWith('tin_number')?'gst_code':key(h)));
  if(new Set(normalized).size!==normalized.length)fail('Duplicate column headers');
 }
 if(!Array.isArray(input)||!input.length||input.length>1000)fail('Upload between 1 and 1,000 data rows');
 if(Buffer.byteLength(JSON.stringify(input))>5*1024*1024)fail('File data must be at most 5 MB');
 return input.map((raw,index)=>{
  if(!raw||typeof raw!=='object'||Array.isArray(raw))fail(`Row ${index+2}: invalid record`);
  const row={};for(const [header,v] of Object.entries(raw)){
   const normalized=key(header);if(!normalized)continue;
   const field=aliases[normalized]||(normalized.startsWith('tin_number')?'gst_code':normalized);
   if(!columns.includes(field))fail(`Unknown column ${header}. Download the current template.`);
   if(Object.hasOwn(row,field))fail(`Duplicate column ${header}`);
   row[field]=String(v??'').trim();
  }
  return row;
 });
}

// Preview exercises the same validations and writes, then rolls the transaction
// back. Import commits only when every row succeeds. Savepoints isolate row errors.
export async function importMasters(rows,preview,save){
 const rolledBack={};
 try{return await transaction(async c=>{
  const results=[];
  for(let i=0;i<rows.length;i++){
   await c.query('SAVEPOINT master_row');
   try{results.push({row:i+2,...await save(rows[i],c)});}
   catch(e){await c.query('ROLLBACK TO SAVEPOINT master_row');results.push({row:i+2,code:rows[i].code||rows[i].state_code||rows[i].sku||'',status:'ERROR',message:e.status?e.message:e.code==='ER_DUP_ENTRY'?'Duplicate code, name or mapping conflicts with an existing record':'Unable to save this row; check values and mappings'});}
  }
  const errors=results.filter(r=>r.status==='ERROR');
  const result={valid:!errors.length,rows:results,created_count:results.filter(r=>r.status==='NEW').length,updated_count:results.filter(r=>r.status==='UPDATED').length,existing_count:results.filter(r=>r.status==='EXISTING').length,error_count:errors.length,preview};
  if(preview||errors.length){rolledBack.result=result;throw rolledBack;}
  return result;
 });}catch(e){if(e===rolledBack)return rolledBack.result;throw e;}
}

export function importResponse(res,result){
 if(!result.preview&&!result.valid)return res.status(400).json({...result,error:'No records imported. '+result.rows.filter(r=>r.status==='ERROR').slice(0,5).map(r=>`Row ${r.row}: ${r.message}`).join('; ')});
 return res.status(result.preview?200:201).json(result);
}
