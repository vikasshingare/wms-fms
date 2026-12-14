export type ProductMapping={product_barcode:string;inner_carton_barcode?:string};
type InnerMaster={barcode:string;qty:number;units_per_inner:number;expected_inner_mapping?:ProductMapping[]};
export function validateInnerCarton(value:string,inners:string[],rows:ProductMapping[],master:InnerMaster,replacing=''){
 const code=value.trim(),key=code.toUpperCase();
 if(!code||code.length>80||/[\x00-\x1f\x7f]/.test(code))throw Error('Enter a valid inner carton barcode');
 if(key===master.barcode.toUpperCase()||rows.some(r=>r.product_barcode.toUpperCase()===key))throw Error('Inner carton label must differ from master and product labels');
 if(inners.some(i=>i!==replacing&&i.toUpperCase()===key))throw Error('Inner carton already scanned. Select it from the list.');
 if(master.expected_inner_mapping?.length&&!master.expected_inner_mapping.some(r=>r.inner_carton_barcode===code))throw Error('Inner carton is not on this transfer');
 if(!replacing&&inners.length>=Math.ceil(Number(master.qty)/Number(master.units_per_inner)))throw Error('All configured inner cartons have already been added');
 if(replacing&&master.expected_inner_mapping?.length&&rows.some(r=>r.inner_carton_barcode===replacing&&!master.expected_inner_mapping!.some(e=>e.product_barcode===r.product_barcode&&e.inner_carton_barcode===code)))throw Error('Captured products belong to the original transfer inner carton. Remove its scans before replacing it.');
 return code;
}
export function editInnerCarton(inners:string[],rows:ProductMapping[],master:InnerMaster,original:string,value:string){
 if(!inners.includes(original))throw Error('Inner carton is no longer in this draft');
 const code=validateInnerCarton(value,inners,rows,master,original);
 return {inners:inners.map(i=>i===original?code:i),rows:rows.map(r=>r.inner_carton_barcode===original?{...r,inner_carton_barcode:code}:r),code};
}
export function removeInnerCarton(inners:string[],rows:ProductMapping[],code:string){return {inners:inners.filter(i=>i!==code),rows:rows.filter(r=>r.inner_carton_barcode!==code)};}
export function addMappedProduct(rows:ProductMapping[],barcode:string,inner:string,master:{barcode:string;qty:number;units_per_inner:number;transfer?:boolean;expected_serials?:string[];expected_inner_mapping?:ProductMapping[]},legacy=false){
 const value=barcode.trim();if(!value||/[\x00-\x1f\x7f]/.test(value)||value.length>100)throw new Error('Enter a valid product barcode');
 if(rows.length>=Number(master.qty))throw new Error('This master carton is already complete');
 if(value.toUpperCase()===master.barcode.toUpperCase()||value.toUpperCase()===inner.toUpperCase())throw new Error('Product, inner and master carton labels must differ');
 if(rows.some(r=>r.product_barcode.toUpperCase()===value.toUpperCase()))throw new Error('Product barcode already captured');
 if(!legacy&&!inner)throw new Error('Scan an inner carton first');
 if(!legacy&&rows.filter(r=>r.inner_carton_barcode===inner).length>=Number(master.units_per_inner))throw new Error('This inner carton is full. Scan the next inner carton');
 if(master.expected_serials?.length&&!master.expected_serials.includes(value))throw new Error('Product is not part of the transferred master carton');
 if(master.expected_inner_mapping?.length&&!master.expected_inner_mapping.some(r=>r.product_barcode===value&&r.inner_carton_barcode===inner))throw new Error('Product belongs to another inner carton');
 return [...rows,{product_barcode:value,...(!legacy?{inner_carton_barcode:inner}:{})}];
}
export function addPickScan(picks:any[],proof:{masters:string[];inners:string[];serials:string[]},stage:'master'|'inner'|'product',barcode:string){
 const key=stage==='master'?'master_barcode':stage==='inner'?'inner_barcode':'serial',field=stage==='master'?'masters':stage==='inner'?'inners':'serials';
 picks=picks.map(p=>({...p,master_barcode:p.master_intact===0?null:p.master_barcode,inner_barcode:p.inner_intact===0?null:p.inner_barcode}));
 const matches=picks.filter(p=>p[key]===barcode);if(!matches.length)throw new Error('Barcode is not on this FIFO pick list');
 if(proof[field].includes(barcode))throw new Error('Barcode already scanned');
 if(stage==='inner'&&matches.some(p=>p.master_barcode&&!proof.masters.includes(p.master_barcode)))throw new Error('Scan the parent master carton first');
 if(stage==='product'&&matches.some(p=>(p.master_barcode&&!proof.masters.includes(p.master_barcode))||(p.inner_barcode&&!proof.inners.includes(p.inner_barcode))))throw new Error('Scan the parent master and inner carton first');
 return {...proof,[field]:[...proof[field],barcode]};
}

export function completedInnerMappings(master:InnerMaster,inners:string[]){
 const expected=Math.ceil(Number(master.qty)/Number(master.units_per_inner));
 if(!expected||inners.length!==expected||new Set(inners.map(i=>i.toUpperCase())).size!==expected)throw Error('Scan all configured inner cartons before completing');
 const known=master.expected_inner_mapping||[];
 if(!known.length)return [];
 let rows:ProductMapping[]=[];
 for(const row of known.filter(r=>r.inner_carton_barcode&&inners.includes(r.inner_carton_barcode)))rows=addMappedProduct(rows,row.product_barcode,row.inner_carton_barcode!,master);
 if(rows.length!==Number(master.qty))return [];
 return rows;
}

export function putawayReadiness(masterSelected:boolean,innerScanComplete:boolean,productsComplete:boolean,legacy=false,editing=false){
 const canSelectLocation=masterSelected&&(legacy||innerScanComplete)&&!editing;
 return {canSelectLocation,canSubmit:canSelectLocation&&productsComplete};
}
export function eligiblePutawayBins(masters:Record<string,any>[],locations:Record<string,any>[],warehouseId:number|string,productId:number|string):Record<string,any>[]{
 const permitted=new Map(masters.filter(m=>m.kind==='PALLET'&&m.active&&Number(m.warehouse_id)===Number(warehouseId)&&m.location_id).map(m=>[Number(m.location_id),m]));
 return locations.filter(l=>l.type==='BIN'&&permitted.has(Number(l.id))&&(!l.product_id||Number(l.product_id)===Number(productId))).map(l=>({...l,storage_code:permitted.get(Number(l.id))!.code}));
}

export function selectInnerBatch(master:InnerMaster,inners:string[],rows:ProductMapping[],values:string[]){
 const next=[...inners];for(const value of values)next.push(validateInnerCarton(value,next,rows,master));
 const known=completedInnerMappings(master,next);
 return {inners:next,inner:next[next.length-1]||'',rows:rows.length?[...rows]:known};
}
export function selectProductBatch(master:Parameters<typeof addMappedProduct>[3],inners:string[],rows:ProductMapping[],inner:string,values:string[],legacy=false){
 let next=[...rows];for(const value of values){if(inners.some(i=>i.toUpperCase()===value.trim().toUpperCase()))throw Error('Scan a product barcode, not an inner carton label');next=addMappedProduct(next,value,inner,master,legacy)}return next;
}
