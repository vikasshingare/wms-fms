type Row=Record<string,any>;
export type PendingPutaway={asns:Row[];cartons:Row[]};
const key=(value:string)=>value.trim().toUpperCase();
/** Match only against the server's authorized pending cartons, never guess from product prefixes. */
export function resolvePendingMaster(values:string[],options:PendingPutaway){
 const scanned=new Set(values.map(key));
 const matches=options.cartons.filter(c=>scanned.has(key(c.barcode)));
 if(!matches.length)throw Error('No pending master carton label matched. Scan the outer master label, save its inbound manifest, and confirm warehouse access. Product serials cannot identify an unmapped master.');
 if(matches.length!==1)throw Error('Multiple pending master cartons detected. Rescan one master carton at a time.');
 const carton=matches[0],asn=options.asns.find(a=>String(a.id)===String(carton.asn_id));
 if(!asn||String(asn.warehouse_id)!==String(carton.warehouse_id))throw Error('Pending carton warehouse mapping is inconsistent. Refresh the manifest before continuing.');
 if(![carton.units_per_inner,carton.inners_per_master].every(n=>Number.isSafeInteger(Number(n))&&Number(n)>0))throw Error('The ASN product needs a valid carton configuration');
 return {carton,asn};
}
/** All new labels are automatic; mapped and parent labels remain visible but are not posted twice. */
export function automaticLabels(values:string[],existing:string[]=[],parents:string[]=[]){
 const seen=new Set([...existing,...parents].map(key)),result:string[]=[];
 for(const value of values){const k=key(value);if(seen.has(k))continue;seen.add(k);result.push(value);}
 return result;
}
export function nextMasterScanner(master:Row){return master.transfer&&!master.expected_inner_mapping?.length?null:'inner';}
