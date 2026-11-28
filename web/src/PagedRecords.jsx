import SearchableSelect from './SearchableSelect';
import React,{useState} from 'react';
import './paged-records.css';

export function Pager({total,page,size,onPage,onSize,label='records'}) {
 const pages=Math.max(1,Math.ceil(total/size)),current=Math.min(page,pages),start=(current-1)*size;
 return <nav className="records-pager" aria-label={`${label} pagination`}><label>Rows per page <SearchableSelect aria-label={`Rows per page for ${label}`} value={size} onChange={e=>onSize(Number(e.target.value))}>{[10,25,50,100].map(n=><option key={n}>{n}</option>)}</SearchableSelect></label><span>{total?start+1:0}–{Math.min(start+size,total)} of {total}</span><button type="button" className="btn secondary" disabled={current===1} onClick={()=>onPage(1)}>First</button><button type="button" className="btn secondary" disabled={current===1} onClick={()=>onPage(current-1)}>Previous</button><span aria-live="polite">Page {current} of {pages}</span><button type="button" className="btn secondary" disabled={current===pages} onClick={()=>onPage(current+1)}>Next</button><button type="button" className="btn secondary" disabled={current===pages} onClick={()=>onPage(pages)}>Last</button></nav>;
}
export default function PagedRecords({rows,headers,render,label='Master records',searchable=true}) {
 const [page,setPage]=useState(1),[size,setSize]=useState(10),[search,setSearch]=useState('');
 const filtered=rows.filter(row=>JSON.stringify(row).toLowerCase().includes(search.trim().toLowerCase()));
 const current=Math.min(page,Math.max(1,Math.ceil(filtered.length/size)));
 return <>{searchable&&<div className="records-search"><label>Search {label}<input type="search" value={search} placeholder="Search code, name or mapping…" onChange={e=>{setSearch(e.target.value);setPage(1)}}/></label></div>}<div className="table-scroll"><table><thead><tr>{headers.map(h=><th key={h}>{h}</th>)}</tr></thead><tbody>{filtered.slice((current-1)*size,current*size).map(render)}{!filtered.length&&<tr><td colSpan={headers.length} className="inbound-empty">No matching records.</td></tr>}</tbody></table></div><Pager total={filtered.length} page={current} size={size} onPage={setPage} onSize={n=>{setSize(n);setPage(1)}} label={label}/></>;
}
