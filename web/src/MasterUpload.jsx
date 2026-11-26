import React,{useRef,useState} from 'react';
import {AlertCircle,CheckCircle2,Download,FileSpreadsheet,FileText,LoaderCircle,ShieldCheck,UploadCloud,X} from 'lucide-react';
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
export default function MasterUpload({kind,call,onSaved,canWrite=true,warehouseMode=false}){
 const [file,setFile]=useState(null),[payload,setPayload]=useState(null),[result,setResult]=useState(null),[busy,setBusy]=useState(false),[busyAction,setBusyAction]=useState(''),[dragging,setDragging]=useState(false),[error,setError]=useState(''),[notice,setNotice]=useState('');
 const fileInput=useRef(null);
 const config=formats[kind];if(!config)return null;
 const endpoint=kind==='STATE'?'/fsm/states':'/inbound/masters';
 const run=async(fn,action='')=>{setBusy(true);setBusyAction(action);setError('');try{await fn();}catch(e){setError(e.message);}finally{setBusy(false);setBusyAction('');}};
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
  },'reading');
 };
 const validate=()=>run(async()=>{setNotice('');setResult(await call(endpoint+'/preview',{...payload,kind}));},'validating');
 const save=()=>run(async()=>{const saved=await call(endpoint+'/import',{...payload,kind});setResult({...saved,preview:false});setNotice(`${saved.created_count} created, ${kind==="STATE"?`${saved.updated_count||0} GST codes added, `:""}${saved.existing_count} already present.`);await onSaved();},'importing');
 const fileSize=bytes=>bytes<1024?`${bytes} B`:bytes<1024*1024?`${(bytes/1024).toFixed(1)} KB`:`${(bytes/(1024*1024)).toFixed(2)} MB`;
 const resetFile=()=>{if(fileInput.current)fileInput.current.value='';void choose(null);};
 return <section className={`master-upload panel ${warehouseMode?'warehouse-master-upload':''}`} aria-label="Bulk master upload">
  {warehouseMode?<>
   <div className="warehouse-upload-heading"><span className="warehouse-upload-icon"><UploadCloud size={20}/></span><div><h2>Bulk Import</h2><p>Import warehouse master records using Excel or CSV templates.</p></div></div>
   <div className="warehouse-template-actions"><button type="button" className="btn secondary" disabled={busy} onClick={()=>run(()=>downloadMasterFile(kind,'xlsx'),'downloading')}><FileSpreadsheet size={15}/>Download Excel Template</button><button type="button" className="btn secondary" disabled={busy} onClick={()=>run(()=>downloadMasterFile(kind,'csv'),'downloading')}><FileText size={15}/>Download CSV Template</button></div>
   {kind==='STATE'&&<div className="master-source"><span>GST list from your supplied file (37 rows, including legacy entries):</span><button type="button" className="btn secondary" disabled={busy} onClick={()=>run(()=>downloadMasterFile(kind,'xlsx',gstStates),'downloading')}><FileSpreadsheet size={15}/>Download GST states Excel</button><button type="button" className="btn secondary" disabled={busy} onClick={()=>run(()=>downloadMasterFile(kind,'csv',gstStates),'downloading')}><FileText size={15}/>Download GST states CSV</button></div>}
   {canWrite&&<div className="warehouse-bulk-workflow">
    <div className={`warehouse-upload-dropzone ${dragging?'dragging':''} ${file?'has-file':''}`} onDragEnter={e=>{e.preventDefault();setDragging(true)}} onDragOver={e=>{e.preventDefault();setDragging(true)}} onDragLeave={e=>{e.preventDefault();if(!e.currentTarget.contains(e.relatedTarget))setDragging(false)}} onDrop={e=>{e.preventDefault();setDragging(false);if(!busy&&e.dataTransfer.files?.[0])void choose(e.dataTransfer.files[0])}}>
     <input ref={fileInput} className="warehouse-file-input" type="file" accept=".csv,.xlsx" aria-label="Choose Excel or CSV master file" disabled={busy} onChange={e=>{const next=e.target.files?.[0];e.currentTarget.value='';if(next)void choose(next)}}/>
     <span className="warehouse-drop-icon"><UploadCloud size={22}/></span><div className="warehouse-drop-copy"><b>{file?'File selected':'Drag and drop your file here or browse files.'}</b><small>Excel (.xlsx) or CSV (.csv) · Maximum 5 MB</small></div>
     <button type="button" className="btn secondary warehouse-browse-button" disabled={busy} onClick={()=>fileInput.current?.click()}>Browse files</button>
     {file&&<div className="warehouse-selected-file"><span><FileText size={15}/><b>{file.name}</b><small>{fileSize(file.size)}</small></span><button type="button" aria-label="Remove selected file" title="Remove selected file" disabled={busy} onClick={resetFile}><X size={16}/></button></div>}
    </div>
    <div className="warehouse-import-rules"><div className="warehouse-rules-title"><ShieldCheck size={16}/><b>Import safeguards</b></div><ul><li>Up to 1,000 data rows and 5 MB per file.</li><li>Validate the file before importing; preview saves no records.</li><li>Identical records are skipped; conflicting details are rejected.</li><li>If any row fails, the import saves no records.</li></ul></div>
    {kind==='STATE'&&<p className="warehouse-state-note">State imports may fill a missing GST code without replacing the state.</p>}
    <div className="warehouse-import-actions"><button type="button" className="btn secondary" disabled={busy||!payload} onClick={validate}>{busyAction==='validating'?<LoaderCircle className="spin" size={15}/>:<CheckCircle2 size={15}/>} {busyAction==='validating'?'Validating…':'Validate Master File'}</button><button type="button" className="btn primary" disabled={busy||!result?.valid||!result.preview} onClick={save}>{busyAction==='importing'?<LoaderCircle className="spin" size={15}/>:<UploadCloud size={15}/>} {busyAction==='importing'?'Importing…':'Import Validated Records'}</button></div>
   </div>}
   {busyAction==='reading'&&<div className="warehouse-upload-status info" role="status"><LoaderCircle className="spin" size={16}/>Reading and checking the selected file…</div>}
   {error&&<div className="form-error warehouse-upload-error" role="alert"><AlertCircle size={16}/><span>{error}</span></div>}
   {notice&&<div className="warehouse-upload-status success" role="status"><CheckCircle2 size={16}/><span>{notice}</span></div>}
   {result&&<><div className={`warehouse-upload-status ${result.preview?(result.valid?'success':'warning'):'success'}`} role="status">{result.preview?(result.valid?<CheckCircle2 size={16}/>:<AlertCircle size={16}/>):<CheckCircle2 size={16}/>}<span>{result.preview?(result.valid?'Validation passed. No records were saved.':'Validation completed with row errors.'):'Import complete.'} {result.created_count} new, {kind==='STATE'&&`${result.updated_count||0} GST updates, `}{result.existing_count} identical, {result.error_count} errors.</span></div>{result.rows?.length>0&&<div className="warehouse-import-preview"><h3>Validation details</h3><div className="master-preview table-scroll"><table><thead><tr><th>File row</th><th>Code</th><th>Result</th><th>Details</th></tr></thead><tbody>{result.rows.map(r=><tr key={r.row}><td>{r.row}</td><td>{r.code||'—'}</td><td><span className={'warehouse-import-result '+String(r.status||'').toLowerCase()}>{r.status}</span></td><td>{r.message||'Validated'}</td></tr>)}</tbody></table></div></div>}</>}
  </>:<>
   <div className="section-head"><div><h2>Excel / CSV bulk upload</h2><p>{config.help}</p></div></div>
   <div className="inline-actions"><button type="button" className="btn secondary" disabled={busy} onClick={()=>run(()=>downloadMasterFile(kind,'xlsx'))}>Download Excel template</button><button type="button" className="btn secondary" disabled={busy} onClick={()=>run(()=>downloadMasterFile(kind,'csv'))}>Download CSV template</button></div>
   {kind==='STATE'&&<div className="master-source"><span>GST list from your supplied file (37 rows, including legacy entries):</span><button type="button" className="btn secondary" disabled={busy} onClick={()=>run(()=>downloadMasterFile(kind,'xlsx',gstStates))}>Download GST states Excel</button><button type="button" className="btn secondary" disabled={busy} onClick={()=>run(()=>downloadMasterFile(kind,'csv',gstStates))}>Download GST states CSV</button></div>}
   {canWrite&&<><label className="field"><span>Upload {kind==='STATE'?'state':kind.toLowerCase()} master file</span><input type="file" accept=".csv,.xlsx" disabled={busy} onChange={e=>void choose(e.target.files?.[0]||null)}/></label><p className="muted">Upload up to 1,000 rows / 5 MB. Validate first. Identical records are skipped; conflicting details are rejected. No rows are saved if any row fails. {kind==="STATE"&&"State imports may fill a missing GST code without replacing the state."}</p><div className="inline-actions"><button type="button" className="btn secondary" disabled={busy||!payload} onClick={validate}>Validate master file</button><button type="button" className="btn primary" disabled={busy||!result?.valid||!result.preview} onClick={save}>Import validated records</button>{file&&<span>{file.name}</span>}</div></>}
   {error&&<div className="form-error" role="alert">{error}</div>}{notice&&<div className="info-banner" role="status">{notice}</div>}
   {result&&<><p role="status">{result.preview?'Preview - no records saved.':'Import complete.'} {result.created_count} new, {kind==="STATE"&&`${result.updated_count||0} GST updates, `} {result.existing_count} existing, {result.error_count} errors.</p><div className="master-preview table-scroll"><table><thead><tr><th>File row</th><th>Code</th><th>Result</th><th>Details</th></tr></thead><tbody>{result.rows.map(r=><tr key={r.row}><td>{r.row}</td><td>{r.code}</td><td>{r.status}</td><td>{r.message||'Validated'}</td></tr>)}</tbody></table></div></>}
  </>}
 </section>;
}
