import {validBarcode, type Detection} from './core';

export const serialFormats=['code-128','code-39','code-93','codabar','itf','ean-13','ean-8','upc-a','upc-e'];
export type CollectedBarcode={value:string;format:string;selected:boolean;firstRead:number;source:'camera'|'manual'};
/** Session identity is the complete decoded string. WMS validation is separate. */
export class BarcodeCollection {
 private rows=new Map<string,CollectedBarcode>();
 private autoSelect=true;
 private duplicates=0;
 private observations=0;
 private invalid=0;
 private cameraReads=0;
 private started:number;
 constructor(private single=false,private limit=1000,now=Date.now()){this.started=now;}
 add(codes:Detection[],now=Date.now(),source:'camera'|'manual'='camera'){
  let added=0;
  for(const code of codes){
   this.observations++;
   let value:string;
   try {value=validBarcode(code.value);}catch{this.invalid++;continue;}
   if(this.rows.has(value)){this.duplicates++;continue;}
   if(this.rows.size>=this.limit)throw Error(`Session holds ${this.limit} unique values. Continue or clear it before collecting more.`);
   const selected=this.autoSelect&&(!this.single||![...this.rows.values()].some(r=>r.selected));
   this.rows.set(value,{value,format:code.format,selected,firstRead:now,source});
   if(source==='camera')this.cameraReads++;
   added++;
  }
  return added;
 }
 snapshot(){return [...this.rows.values()];}
 invalidCount(){return this.invalid;}
 selected(){return this.snapshot().filter(r=>r.selected).map(r=>r.value);}
 toggle(value:string){
  const row=this.rows.get(value);if(!row)return;
  if(this.single&&!row.selected)for(const [key,r] of this.rows)if(r.selected)this.rows.set(key,{...r,selected:false});
  this.rows.set(value,{...row,selected:!row.selected});
 }
 selectAll(){
  if(this.single){const first=this.snapshot()[0];this.deselectAll();if(first)this.toggle(first.value);return;}
  this.autoSelect=true;for(const [key,r] of this.rows)this.rows.set(key,{...r,selected:true});
 }
 deselectAll(){this.autoSelect=false;for(const [key,r] of this.rows)this.rows.set(key,{...r,selected:false});}
 clear(now=Date.now()){this.rows.clear();this.autoSelect=true;this.duplicates=0;this.observations=0;this.invalid=0;this.cameraReads=0;this.started=now;}
 metrics(now=Date.now()){
  const times=this.snapshot().filter(r=>r.source==='camera').map(r=>r.firstRead);
  const end=times.length?Math.max(...times):this.started;
  return {unique:this.rows.size,selected:this.selected().length,cameraUnique:this.cameraReads,observations:this.observations,duplicatesPrevented:this.duplicates,invalid:this.invalid,durationMs:Math.max(0,now-this.started),meanNewCameraReadMs:times.length?(end-this.started)/times.length:null};
 }
 csv(label:string,now=Date.now()){
  const metrics=this.metrics(now);
  const escape=(value:unknown)=>{let text=String(value??'');if(/^\s*[=+@-]|^[\t\r\n]/.test(text))text="'"+text;return '"'+text.replace(/"/g,'""')+'"'};
  return '\uFEFF'+[
   ['session','barcode','format','selected','source','first_read','unique','duplicates_prevented','duration_ms','mean_new_camera_read_ms'],
   ...this.snapshot().map(r=>[label,r.value,r.format,r.selected,r.source,new Date(r.firstRead).toISOString(),metrics.unique,metrics.duplicatesPrevented,metrics.durationMs,metrics.meanNewCameraReadMs]),
  ].map(row=>row.map(escape).join(',')).join('\r\n');
 }
}
