import React,{useCallback,useEffect,useRef,useState} from 'react';
import {Redirect} from 'expo-router';
import {WarehouseScreen} from '../components/WarehouseScreen';
import {Paginated} from '../components/Paginated';
import {SearchableSelect} from '../components/SearchableSelect';
import {LiveBarcodeScanner} from '../components/LiveBarcodeScanner';
import {BarcodeCollection} from '../scanning/collection';
import {Scanner} from '../components/Scanner';
import {Text,Button,Card,Field,ErrorText,s} from '../components/ui';
import {request} from '../lib/api';
import {useStore} from '../lib/store';
import {canPutAway,Row} from '../lib/types';
import {ProductMapping,editInnerCarton,removeInnerCarton,putawayReadiness,eligiblePutawayBins,selectInnerBatch,selectProductBatch} from '../lib/carton-scanning';
type Draft={master:Row|null;inner:string;inners:string[];rows:ProductMapping[]};
const empty:Draft={master:null,inner:'',inners:[],rows:[]};
export default function WarehousePutaway(){
 const {token,user,refresh}=useStore();
 const [draft,setDraft]=useState<Draft>(empty),ref=useRef<Draft>(empty),[options,setOptions]=useState<{asns:Row[];cartons:Row[]}>({asns:[],cartons:[]}),[bins,setBins]=useState<Row[]>([]),[destination,setDestination]=useState(''),[condition,setCondition]=useState('GOOD'),[scanner,setScanner]=useState<'master'|'inner'|'bin'|'product'|null>(null),[busy,setBusy]=useState(false),[error,setError]=useState(''),[notice,setNotice]=useState('');
 const [innersDone,setInnersDone]=useState(false),[showProducts,setShowProducts]=useState(false);
 const [sessions]=useState(()=>new Map<string,BarcodeCollection>()),[activeSession,setActiveSession]=useState<BarcodeCollection>();
 const [editing,setEditing]=useState(''),[editValue,setEditValue]=useState('');
 const update=(next:Draft)=>{ref.current=next;setDraft(next)};
 const load=useCallback(async()=>{if(token)setOptions(await request('/inbound/putaway-options',token))},[token]);
 useEffect(()=>{let active=true;if(token&&canPutAway(user))request('/inbound/putaway-options',token).then(r=>{if(active)setOptions(r)}).catch(e=>{if(active)setError(e.message)});return()=>{active=false}},[token,user]);
 if(!token)return <Redirect href="/login"/>;
 if(!canPutAway(user))return <Redirect href="/(tabs)"/>;
 const master=draft.master,units=Number(master?.units_per_inner||1),expectedInners=master?Math.ceil(Number(master.qty)/units):0;
 const legacy=!!master?.transfer&&!master.expected_inner_mapping?.length;
 const expectedCounts=master?Array.from({length:expectedInners},(_,i)=>Math.min(units,Number(master.qty)-i*units)):[];
 const counts=draft.inners.map(inner=>draft.rows.filter(r=>r.inner_carton_barcode===inner).length).sort((a,b)=>b-a);
 const complete=master&&draft.rows.length===Number(master.qty)&&(legacy||(counts.length===expectedCounts.length&&counts.every((n,i)=>n===expectedCounts[i])));
 const {canSelectLocation,canSubmit}=putawayReadiness(!!master,innersDone,!!complete,legacy,!!editing);
 async function fetchBins(warehouseId:number,productId:number){const [masters,snapshot]=await Promise.all([request('/inbound/masters',token),request('/bootstrap',token)]);const eligible=eligiblePutawayBins(masters,snapshot.locations||[],warehouseId,productId);setBins(eligible);if(destination&&!eligible.some(b=>String(b.id)===destination))setDestination('');}
 async function refreshBins(){if(!master)return;setBusy(true);setError('');try{await fetchBins(master.warehouse_id,master.product_id)}catch(e){setError((e as Error).message)}finally{setBusy(false)}}
 function openScanner(stage:'master'|'inner'|'bin'|'product'){if(stage!=='bin'){const key=stage==='master'?'master':`${stage}:${ref.current.master?.barcode}:${stage==='product'?ref.current.inner:''}`;let session=sessions.get(key);if(!session){session=new BarcodeCollection(stage==='master');sessions.set(key,session)}setActiveSession(session)}setScanner(stage);}
 async function capture(value:string,stage:'master'|'bin'){
  setError('');setNotice('');value=value.trim();
  try{
   if(stage==='master'){
    const carton=options.cartons.find(c=>c.barcode===value),asn=options.asns.find(a=>a.id===carton?.asn_id);
    if(!carton||!asn)throw new Error('Master carton has no pending saved manifest in your authorized warehouse');
    setBusy(true);await fetchBins(asn.warehouse_id,carton.product_id);
    if(!carton.units_per_inner||!carton.inners_per_master)throw new Error('The ASN product needs a valid carton configuration');
    setInnersDone(false);setShowProducts(false);setEditing('');update({master:carton,inner:'',inners:[],rows:[]});setCondition('GOOD');setDestination('');return true;
   }
   if(stage==='bin'){if(!canSelectLocation)throw new Error('Complete scanning before choosing the pallet/bin');const bin=bins.find(b=>[b.code,b.storage_code].includes(value));if(!bin)throw new Error('Pallet/bin is not eligible for this master carton and warehouse');setDestination(String(bin.id));return true;}
  }catch(e){setError((e as Error).message);throw e}finally{setBusy(false)}
 }
 function products(values:string[]){const current=ref.current;if(!current.master)throw Error('Scan a master carton first');if(!legacy&&!innersDone)throw Error('Complete the inner carton scan first');const rows=selectProductBatch(current.master as any,current.inners,current.rows,current.inner,values,legacy);update({...current,rows});setError('');}
 function finishInnerSelection(values:string[]){const current=ref.current;if(!current.master)throw Error('Scan a master carton first');const next=selectInnerBatch(current.master as any,current.inners,current.rows,values);update({...current,...next});setDestination('');setInnersDone(true);setError('');setNotice('Selected inner cartons validated. Select the pallet/bin; complete any missing product mappings before submitting.');}
 function beginEdit(inner:string){setEditing(inner);setEditValue(inner);setError('');}
 function saveInnerEdit(){try{const current=ref.current;if(!current.master)return;const next=editInnerCarton(current.inners,current.rows,current.master as any,editing,editValue);if(next.code!==editing){setInnersDone(false);setDestination('')}update({...current,inners:next.inners,rows:next.rows,inner:current.inner===editing?next.code:current.inner});setEditing('');setError('');setNotice('Inner carton corrected.');}catch(e){setError((e as Error).message)}}
 function removeInner(inner:string){setInnersDone(false);setDestination('');const current=ref.current,next=removeInnerCarton(current.inners,current.rows,inner);update({...current,...next,inner:current.inner===inner?(next.inners[0]||''):current.inner});if(editing===inner)setEditing('');setNotice('Inner carton and its product scans removed.');setError('');}
 function closeScanner(){if(scanner==='master'&&ref.current.master&&!(ref.current.master.transfer&&!ref.current.master.expected_inner_mapping?.length))openScanner('inner');else setScanner(null);}
 async function save(){if(!master||!canSubmit)return;if((condition==='GOOD'||master.transfer)&&!destination){setError('Select the destination pallet/bin before submitting');return;}setBusy(true);setError('');try{await request(`/inbound/asns/${master.asn_id}/entry/putaway-mapping`,token,{destination_location_id:condition==='GOOD'||master.transfer?Number(destination):undefined,rows:draft.rows.map(row=>({...row,master_carton_barcode:master.barcode,condition}))});update(empty);setNotice('Master, inner cartons and products mapped successfully. Stock location updated.');await refresh();await load()}catch(e){setError((e as Error).message)}finally{setBusy(false)}}
 return <WarehouseScreen title="Inbound putaway" subtitle="Master → full-screen inner scan → complete → pallet/bin → submit">
  {!master&&<Card><Text style={s.sectionTitle}>1. Master carton</Text><Text style={s.body}>{options.asns.length} manifests ready for putaway</Text><Button title="Scan / enter master carton" disabled={busy||!!master} onPress={()=>openScanner('master')}/><Button title="Refresh pending cartons" secondary disabled={busy} onPress={()=>void load().catch(e=>setError(e.message))}/></Card>}
  {master&&<><Card><Text style={s.sectionTitle}>{master.barcode}</Text><Text style={s.body}>{master.product_name} · {master.qty} PCS</Text><Text style={s.body}>Product configuration: {master.units_per_inner} products per inner carton; up to {master.inners_per_master} inner cartons per master. This box requires {expectedInners} inner cartons.</Text><SearchableSelect label="Carton condition" value={condition} options={[{value:'GOOD',label:'Good'},{value:'BAD',label:'Bad'},{value:'DAMAGE',label:'Damaged'}]} disabled={busy} onChange={setCondition}/>
  {canSelectLocation&&(condition==='GOOD'||master.transfer)&&<Card><Text style={s.sectionTitle}>Destination pallet / bin</Text><Text style={s.body}>Select or scan the destination pallet/bin.</Text><SearchableSelect label="Pallet / bin location" value={destination} disabled={busy} options={bins.map(b=>({value:String(b.id),label:b.storage_code||b.code,description:b.name}))} onChange={setDestination}/>{!bins.length&&<Text accessibilityRole="alert" style={s.body}>No eligible pallet/bin locations were found in this warehouse. Refresh locations or ask your warehouse manager to check the location setup.</Text>}<Button title="Scan / enter pallet or bin" secondary disabled={busy||!bins.length} onPress={()=>setScanner('bin')}/><Button title="Refresh pallet locations" secondary icon="refresh-cw" disabled={busy} onPress={()=>void refreshBins()}/>{!complete&&<Text style={s.small}>You can select the pallet now. Capture the remaining product barcodes before submitting ({draft.rows.length}/{master.qty} captured).</Text>}</Card>}
  {canSelectLocation&&condition!=='GOOD'&&!master.transfer&&<Text style={s.body}>Bad/damaged cartons are routed to quarantine; pallet selection is not required.</Text>}

  {!legacy&&<><Text style={s.sectionTitle}>2. Scan multiple inner cartons</Text><Text accessibilityRole="alert" style={s.body}>{draft.inners.length}/{expectedInners} inner cartons identified. Duplicate numbers are not added.</Text><Button title="Scan multiple inner cartons / manual entry" icon="maximize" disabled={busy} onPress={()=>openScanner('inner')}/>
  {editing&&<Card><Text style={s.body}>Correct inner carton: {editing}</Text><Field label="Correct carton barcode" value={editValue} onChangeText={setEditValue} autoCapitalize="none" autoCorrect={false}/><Button title="Save carton correction" icon="check" disabled={busy||!editValue.trim()} onPress={saveInnerEdit}/><Button title="Cancel edit" secondary onPress={()=>setEditing('')}/></Card>}
  <Paginated items={[...draft.inners].reverse()} initialSize={3} label="Scanned inner cartons" resetKey={`${master.barcode}:${draft.inners.length}`}>{inners=>inners.map(inner=><Card key={inner}><Text style={s.body}>{inner}{draft.inner===inner?' · Selected':''}</Text><Text style={s.small}>{draft.rows.filter(r=>r.inner_carton_barcode===inner).length} products mapped</Text><Button title="Select for product scanning" icon="check-circle" secondary disabled={busy} onPress={()=>update({...ref.current,inner})}/><Button title="Edit carton" icon="edit-2" secondary disabled={busy} onPress={()=>beginEdit(inner)}/><Button title="Remove carton" icon="trash-2" secondary disabled={busy} onPress={()=>removeInner(inner)}/></Card>)}</Paginated>
  <Text style={s.small}>Removing a carton also removes its captured product scans. Editing keeps its product mapping when valid.</Text></>}

  {legacy&&<Text style={s.body}>This older transfer uses direct product mapping. Preserve its original product barcodes; no new inner cartons will be created.</Text>}
  {complete&&<Button title={showProducts?'Hide product mappings':'Review product mappings'} secondary onPress={()=>setShowProducts(!showProducts)}/>}
  {(innersDone||legacy)&&(!complete||showProducts)&&<><Text style={s.sectionTitle}>3. Product mapping</Text>{!legacy&&<Text style={s.body}>Current inner carton: {draft.inner||'Select a carton from the list'}</Text>}<Text style={s.body}>{draft.rows.length}/{master.qty} products captured {draft.inner?`· Current inner: ${draft.rows.filter(r=>r.inner_carton_barcode===draft.inner).length}/${Math.min(units,Number(master.qty)-draft.rows.filter(r=>r.inner_carton_barcode!==draft.inner).length)}`:''}</Text><Button title="Scan multiple products / manual entry" disabled={busy||(!legacy&&!draft.inner)||draft.rows.length>=Number(master.qty)} onPress={()=>openScanner('product')}/>
  <Paginated items={draft.rows} label="Captured products" resetKey={master.barcode}>{rows=>rows.map(row=><Card key={row.product_barcode}><Text>{row.inner_carton_barcode||'Direct mapping'} → {row.product_barcode}</Text><Button title="Remove product scan" secondary disabled={busy} onPress={()=>{update({...ref.current,rows:ref.current.rows.filter(r=>r.product_barcode!==row.product_barcode)})}}/></Card>)}</Paginated></>}

  <Button title="Submit putaway details" disabled={busy||!canSubmit||((condition==='GOOD'||master.transfer)&&!destination)} onPress={()=>void save()}/><Button title="Discard unsaved scans" secondary disabled={busy} onPress={()=>{sessions.clear();update(empty)}}/></Card></>}
  <ErrorText error={error}/>{notice?<Text accessibilityRole="alert" style={s.body}>{notice}</Text>:null}
  {scanner==='master'?<LiveBarcodeScanner key="master" single session={activeSession} label="Select one master carton" onSubmit={async values=>{if(values.length!==1)throw Error('Select one master carton');await capture(values[0],'master')}} onClose={closeScanner}/>:scanner==='inner'?<LiveBarcodeScanner key={`inners:${master?.barcode}`} session={activeSession} label={`Inner cartons for ${master?.barcode}`} expectedCount={expectedInners} existingValues={draft.inners} onSubmit={finishInnerSelection} onClose={()=>setScanner(null)}/>:scanner==='product'?<LiveBarcodeScanner key={`products:${draft.inner}`} session={activeSession} label={`Products for ${draft.inner||master?.barcode}`} existingValues={draft.rows.map(r=>r.product_barcode)} onSubmit={products} onClose={()=>setScanner(null)}/>:scanner==='bin'&&<Scanner visible label="pallet / bin" onClose={()=>setScanner(null)} onScan={value=>capture(value,'bin')}/>}
 </WarehouseScreen>;
}
