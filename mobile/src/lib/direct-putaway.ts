export type DirectProductMapping={product_barcode:string};
export type DirectPutawayMaster={barcode:string;qty:number;expected_serials?:string[]};
const key=(value:string)=>value.trim().toUpperCase();
export function expectedProductCount(master:DirectPutawayMaster){const qty=Number(master.qty);if(!Number.isSafeInteger(qty)||qty<1)throw Error('Master carton has an invalid expected product count');return qty;}
/** Build an atomic batch directly under the selected master. Historical carton grouping is not an input. */
export function selectDirectProducts(master:DirectPutawayMaster,rows:DirectProductMapping[],values:string[]){
 const expected=expectedProductCount(master),next=rows.map(row=>({product_barcode:row.product_barcode})),seen=new Set(next.map(row=>key(row.product_barcode)));
 for(const raw of values){
  const value=raw.trim();
  if(!value||value.length>100||/[\x00-\x1f\x7f]/.test(value))throw Error('Enter a valid Product S/N barcode');
  if(key(value)===key(master.barcode))throw Error('Scan a Product S/N barcode, not the master carton label');
  if(seen.has(key(value)))throw Error('Product S/N already captured');
  if(master.expected_serials?.length&&!master.expected_serials.includes(value))throw Error('Product S/N is not part of this master carton');
  if(next.length>=expected)throw Error(`Master carton requires exactly ${expected} products`);
  seen.add(key(value));next.push({product_barcode:value});
 }
 return next;
}
export function directPutawayReadiness(master:DirectPutawayMaster|null,rows:DirectProductMapping[],destinationValid:boolean,condition='GOOD'){
 let productsComplete=false;
 if(master)try{const checked=selectDirectProducts(master,[],rows.map(row=>row.product_barcode));productsComplete=checked.length===expectedProductCount(master)}catch{/* Invalid drafts cannot enable warehouse writes. */}
 return {productsComplete,canSelectLocation:productsComplete,canSubmit:productsComplete&&destinationValid&&['GOOD','BAD','DAMAGE'].includes(condition)};
}
