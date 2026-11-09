import React,{useState} from 'react';
import gstStates from './data/gst-states.json';
import './master-upload.css';

const formats={
 STATE:{columns:['state_code','state_name','gst_code'],help:'State code is the abbreviation (MH); GST/TIN code is two digits (27). Your original GST workbook headers are also accepted. The supplied list retains the original names and legacy entries.'},
 WAREHOUSE:{columns:['code','name','region'],help:'Example: BHW01, Bhiwandi, West. A receiving location is created automatically.'},
 HUB:{columns:['code','name','region'],help:'Example: MUM-HUB, Mumbai Hub, West. A hub receiving location is created automatically.'},
 ZONE:{columns:['code','name','warehouse_code','warehouse_kind'],help:'Create the Warehouse/Hub first. warehouse_kind is WAREHOUSE or HUB; use it when a code exists in both types.'},
 PALLET:{columns:['code','name','warehouse_code','warehouse_kind','zone_code','location_type','capacity'],help:'Create warehouse and zone first. location_type: BIN or PALLET. Capacity is positive PCS. The same position code may exist in different warehouses.'},
 PRODUCT:{columns:['sku','name','model','category','units_per_master'],help:'SKU and name are required. units_per_master is a positive number of pieces in a master carton. Model/category are optional.'},
 PACK:{columns:['code','name','product_code','units_per_master'],help:'product_code is an existing Product SKU. units_per_master is the number of PCS per master carton.'},
 COMBO:{columns:['code','name','product_codes','quantities'],help:'Use | between product SKUs and quantities. Example: POS-PRO-X1|PRINT-T80 with quantities 1|2. Products must exist first.'},
 PARTNER:{columns:['code','name','city','address'],help:'Code and name are required. City and address are optional. Quote addresses containing commas in CSV.'},
 MATERIAL_SOURCE:{columns:['code','name'],help:'Create material sources using a unique code and name.'},TRANSPORT:{columns:['code','name'],help:'Create transport modes using a unique code and name.'},FACTORY:{columns:['code','name'],help:'Create factories using a unique code and name.'}
};
function downloadBlob(blob,name){const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=name;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),60000);}
export async function downloadMasterFile(kind,type,records=[]){
 const headers=formats[kind].columns,name=(kind==='STATE'?'state':kind.toLowerCase())+'-master-'+(records.length?'gst-data':'template');
 if(type==='csv'){
  const quote=v=>'"'+String(v??'').replaceAll('"','""')+'"';
  const lines=[headers,...records.map(r=>headers.map(h=>r[h]??''))];
  downloadBlob(new Blob(['\uFEFF'+lines.map(row=>row.map(quote).join(',')).join('\r\n')+'\r\n'],{type:'text/csv;charset=utf-8'}),name+'.csv');
 }else{
  const {default:writeExcelFile}=await import('write-excel-file/browser');
  const data=[headers.map(value=>({value,fontWeight:'bold',backgroundColor:'#6137df',color:'#ffffff'})),...(records.length?records.map(r=>headers.map(h=>({value:String(r[h]??''),type:String,format:'@'}))):[headers.map(()=>({value:'',type:String,format:'@'}))])];
  await writeExcelFile(data,{columns:headers.map(h=>({width:Math.max(h.length+3,h.includes('name')?38:22)})),stickyRowsCount:1}).toFile(name+'.xlsx');
 }
}
export default function MasterUpload({kind,call,onSaved,canWrite=true}){
 const [file,setFile]=useState(null),[payload,setPayload]=useState(null),[result,setResult]=useState(null),[busy,setBusy]=useState(false),[error,setError]=useState(''),[notice,setNotice]=useState('');
 const config=formats[kind];if(!config)return null;
 const endpoint=kind==='STATE'?'/fsm/states':'/inbound/masters';
 const run=async fn=>{setBusy(true);setError('');try{await fn();}catch(e){setError(e.message);}finally{setBusy(false);}};
 const choose=async next=>{
  setFile(next);setPayload(null);setResult(null);setNotice('');if(!next)return;
  await run(async()=>{
   if(next.size>5*1024*1024)throw Error('Choose a file of at most 5 MB.');
   if(/\.csv$/i.test(next.name))setPayload({csv:await next.text()});
   else if(/\.xlsx$/i.test(next.name)){
    const {readSheet}=await import('read-excel-file/browser');const [headers,...matrix]=await readSheet(next);
    if(!headers?.length)throw Error('File is empty. Download the current template.');
    const cleaned=headers.map(h=>String(h??'').trim());const used=cleaned.filter(Boolean).map(h=>h.toLowerCase());
    if(new Set(used).size!==used.length)throw Error('Duplicate column headers.');
    if(matrix.length>1000)throw Error('Upload at most 1,000 rows.');
    const rows=matrix.filter(r=>r.some(v=>v!==null&&v!==undefined&&String(v).trim())).map(r=>Object.fromEntries(cleaned.map((h,i)=>[h,String(r[i]??'')]).filter(([h])=>h)));
    setPayload({rows});
   }else throw Error('Choose .csv or .xlsx.');
  });
 };
 const validate=()=>run(async()=>{setNotice('');setResult(await call(endpoint+'/preview',{...payload,kind}));});
 const save=()=>run(async()=>{const saved=await call(endpoint+'/import',{...payload,kind});setResult({...saved,preview:false});setNotice(`${saved.created_count} created, ${kind==="STATE"?`${saved.updated_count||0} GST codes added, `:""}${saved.existing_count} already present.`);await onSaved();});
 return <section className="master-upload panel" aria-label="Bulk master upload">
  <div className="section-head"><div><h2>Excel / CSV bulk upload</h2><p>{config.help}</p></div></div>
  <div className="inline-actions"><button type="button" className="btn secondary" disabled={busy} onClick={()=>run(()=>downloadMasterFile(kind,'xlsx'))}>Download Excel template</button><button type="button" className="btn secondary" disabled={busy} onClick={()=>run(()=>downloadMasterFile(kind,'csv'))}>Download CSV template</button></div>
  {kind==='STATE'&&<div className="master-source"><span>GST list from your supplied file (37 rows, including legacy entries):</span><button type="button" className="btn secondary" disabled={busy} onClick={()=>run(()=>downloadMasterFile(kind,'xlsx',gstStates))}>Download GST states Excel</button><button type="button" className="btn secondary" disabled={busy} onClick={()=>run(()=>downloadMasterFile(kind,'csv',gstStates))}>Download GST states CSV</button></div>}
  {canWrite&&<><label className="field"><span>Upload {kind==='STATE'?'state':kind.toLowerCase()} master file</span><input type="file" accept=".csv,.xlsx" disabled={busy} onChange={e=>void choose(e.target.files?.[0]||null)}/></label><p className="muted">Upload up to 1,000 rows / 5 MB. Validate first. Identical records are skipped; conflicting details are rejected. No rows are saved if any row fails. {kind==="STATE"&&"State imports may fill a missing GST code without replacing the state."}</p><div className="inline-actions"><button type="button" className="btn secondary" disabled={busy||!payload} onClick={validate}>Validate master file</button><button type="button" className="btn primary" disabled={busy||!result?.valid||!result.preview} onClick={save}>Import validated records</button>{file&&<span>{file.name}</span>}</div></>}
  {error&&<div className="form-error" role="alert">{error}</div>}{notice&&<div className="info-banner" role="status">{notice}</div>}
  {result&&<><p role="status">{result.preview?'Preview - no records saved.':'Import complete.'} {result.created_count} new, {kind==="STATE"&&`${result.updated_count||0} GST updates, `} {result.existing_count} existing, {result.error_count} errors.</p><div className="master-preview table-scroll"><table><thead><tr><th>File row</th><th>Code</th><th>Result</th><th>Details</th></tr></thead><tbody>{result.rows.map(r=><tr key={r.row}><td>{r.row}</td><td>{r.code}</td><td>{r.status}</td><td>{r.message||'Validated'}</td></tr>)}</tbody></table></div></>}
 </section>;
}
