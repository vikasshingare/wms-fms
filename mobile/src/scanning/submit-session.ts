import type {BarcodeCollection} from './collection';
import {automaticLabels} from '../lib/putaway-labels';

/** Read the session after pausing capture, not a potentially older React render. */
export async function submitScanSession(
 session:BarcodeCollection,
 pendingManual:string,
 existing:string[],
 parents:string[],
 expectedCount:number|undefined,
 accept:(values:string[])=>void|Promise<void>,
 accepted:()=>void,
 selectedOnly=false,
){
 if(pendingManual.trim()){
  const entries=pendingManual.split(/\r?\n/).filter(v=>v.trim());
  session.add(entries.map(value=>({value,format:'manual'})),Date.now(),'manual');
  if(selectedOnly)for(const row of session.snapshot())if(entries.some(value=>value.trim()===row.value)&&!row.selected)session.toggle(row.value);
 }
 const values=automaticLabels(session.snapshot().filter(row=>!selectedOnly||row.selected).map(row=>row.value),existing,parents);
 if(expectedCount!==undefined&&new Set(existing.map(v=>v.trim().toUpperCase())).size+values.length!==expectedCount)throw Error(`Complete the configured ${expectedCount} carton scans before continuing`);
 if(!values.length&&expectedCount===undefined)throw Error('Scan or enter a barcode before continuing');
 await accept(values);
 session.clear();
 accepted();
}
