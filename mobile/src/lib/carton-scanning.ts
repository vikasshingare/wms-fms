export type ProductMapping={product_barcode:string;inner_carton_barcode?:string};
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
