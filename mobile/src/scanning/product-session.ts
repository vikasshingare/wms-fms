import type {Detection} from './core';
import {expectedProductCount,selectDirectProducts,type DirectProductMapping,type DirectPutawayMaster} from '../lib/direct-putaway';
export type ProductScanRow={value:string;format:string;selected:boolean;source:'camera'|'manual';capturedAt:number};
const key=(value:string)=>value.trim().toUpperCase();
/** Product-only collection. No shared master scanner state or validation is changed. */
export class ProductScanSession {
 private rows=new Map<string,ProductScanRow>();
 private ignored=new Set<string>();
 private existing:Set<string>;
 private reserved:Set<string>;
 private automatic=true;
 private submitting=false;
 private committed=false;
 private duplicates=0;
 private rejected=0;
 readonly existingRows:DirectProductMapping[];
 readonly expected:number;
 constructor(readonly master:DirectPutawayMaster,existing:DirectProductMapping[]=[],reservedBarcodes:string[]=[]){
  this.expected=expectedProductCount(master);
  this.existingRows=selectDirectProducts(master,[],existing.map(row=>row.product_barcode));
  this.existing=new Set(this.existingRows.map(row=>key(row.product_barcode)));
  this.reserved=new Set([master.barcode,...reservedBarcodes].map(key));
 }
 collect(codes:Detection[],source:'camera'|'manual'='camera',now=Date.now()){
  let added=0,rejected=0;const errors:string[]=[];
  if(this.submitting||this.committed)return {added,rejected,errors};
  for(const code of codes){
   try{
    const value=selectDirectProducts(this.master,[],[code.value])[0].product_barcode,k=key(value);
    if(this.reserved.has(k))throw Error('Scan a Product S/N barcode, not a carton label');
    if(this.existing.has(k)||this.rows.has(k)){this.duplicates++;continue;}
    if(source==='camera'&&this.ignored.has(k))continue;
    if(this.rows.size>=10000)throw Error('Review or clear this session before collecting more products');
    this.ignored.delete(k);
    this.rows.set(k,{value,format:code.format,selected:source==='manual'||(this.automatic&&this.counts().selected<this.expected),source,capturedAt:now});added++;
   }catch(e){this.rejected++;rejected++;errors.push((e as Error).message);}
  }
  return {added,rejected,errors};
 }
 snapshot(){return [...this.rows.values()].map(row=>({...row}));}
 selected(){return this.snapshot().filter(row=>row.selected).map(row=>row.value);}
 toggle(value:string){if(this.submitting||this.committed)return;const k=key(value),row=this.rows.get(k);if(row)this.rows.set(k,{...row,selected:!row.selected});}
 selectAll(){if(this.submitting||this.committed)return;this.automatic=true;for(const [k,row] of this.rows)this.rows.set(k,{...row,selected:true});}
 unselectAll(){if(this.submitting||this.committed)return;this.automatic=false;for(const [k,row] of this.rows)this.rows.set(k,{...row,selected:false});}
 removeLast(){
  if(this.submitting||this.committed)return null;
  const last=this.snapshot().at(-1);if(!last)return null;
  const k=key(last.value);this.rows.delete(k);this.ignored.add(k);return last.value;
 }
 counts(){return {selected:this.existingRows.length+this.selected().length,captured:this.rows.size,existing:this.existingRows.length,expected:this.expected,duplicates:this.duplicates,rejected:this.rejected};}
 completionValues(){
  const values=this.selected(),rows=selectDirectProducts(this.master,this.existingRows,values);
  if(rows.length!==this.expected)throw Error(`Select exactly ${this.expected} unique Product S/N barcodes (${rows.length} selected)`);
  return values;
 }
 clear(){if(this.submitting||this.committed)return;this.reset();}
 private reset(){this.rows.clear();this.ignored.clear();this.automatic=true;this.duplicates=0;this.rejected=0;}
 async complete(accept:(values:string[])=>void|Promise<void>){
  if(this.submitting||this.committed)return false;
  this.submitting=true;
  try{const values=this.completionValues();await accept(values);this.reset();this.committed=true;return true;}finally{this.submitting=false;}
 }
}
