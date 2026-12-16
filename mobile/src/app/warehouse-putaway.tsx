import React,{useCallback,useEffect,useRef,useState} from 'react';
import {Redirect} from 'expo-router';
import {WarehouseScreen} from '../components/WarehouseScreen';
import {Paginated} from '../components/Paginated';
import {SearchableSelect} from '../components/SearchableSelect';
import {LiveBarcodeScanner} from '../components/LiveBarcodeScanner';
import {BarcodeCollection} from '../scanning/collection';
import {Scanner} from '../components/Scanner';
import {resolvePendingMaster,nextMasterScanner} from '../lib/putaway-labels';
import {Text,Button,Card,ErrorText,s} from '../components/ui';
import {request} from '../lib/api';
import {useStore} from '../lib/store';
import {canPutAway,Row} from '../lib/types';
import {eligiblePutawayBins} from '../lib/carton-scanning';
import {DirectProductMapping,directPutawayReadiness,selectDirectProducts} from '../lib/direct-putaway';

type Draft={master:Row|null;rows:DirectProductMapping[]};
const empty:Draft={master:null,rows:[]};
export default function WarehousePutaway(){
 const {token,user,refresh}=useStore();
 const [draft,setDraft]=useState<Draft>(empty),ref=useRef<Draft>(empty);
 const [options,setOptions]=useState<{asns:Row[];cartons:Row[]}>({asns:[],cartons:[]}),[bins,setBins]=useState<Row[]>([]),[destination,setDestination]=useState(''),[condition,setCondition]=useState('GOOD');
 const [scanner,setScanner]=useState<'master'|'bin'|'product'|null>(null),[busy,setBusy]=useState(false),[error,setError]=useState(''),[notice,setNotice]=useState('');
 const [sessions]=useState(()=>new Map<string,BarcodeCollection>()),[activeSession,setActiveSession]=useState<BarcodeCollection>();
 const update=(next:Draft)=>{ref.current=next;setDraft(next)};
 const load=useCallback(async()=>{if(token)setOptions(await request('/inbound/putaway-options',token))},[token]);
 useEffect(()=>{let active=true;if(token&&canPutAway(user))request('/inbound/putaway-options',token).then(r=>{if(active)setOptions(r)}).catch(e=>{if(active)setError(e.message)});return()=>{active=false}},[token,user]);
 if(!token)return <Redirect href="/login"/>;
 if(!canPutAway(user))return <Redirect href="/(tabs)"/>;
 const master=draft.master;
 const destinationValid=bins.some(bin=>String(bin.id)===destination);
 const {productsComplete,canSelectLocation,canSubmit}=directPutawayReadiness(master as any,draft.rows,destinationValid,condition);
 async function fetchBins(warehouseId:number,productId:number){
  const [masters,snapshot]=await Promise.all([request('/inbound/masters',token),request('/bootstrap',token)]);
  const eligible=eligiblePutawayBins(masters,snapshot.locations||[],warehouseId,productId);setBins(eligible);
  setDestination(current=>eligible.some(bin=>String(bin.id)===current)?current:'');
 }
 async function refreshBins(){if(!master)return;setBusy(true);setError('');try{await fetchBins(master.warehouse_id,master.product_id)}catch(e){setError((e as Error).message)}finally{setBusy(false)}}
 function openScanner(stage:'master'|'bin'|'product'){
  if(stage==='master')void load().catch(e=>setError(e.message));
  if(stage!=='bin'){const key=stage==='master'?'master':`products:${ref.current.master?.barcode}`;let session=sessions.get(key);if(!session){session=new BarcodeCollection();sessions.set(key,session)}setActiveSession(session)}
  setScanner(stage);
 }
 async function captureMaster(values:string[]){
  setBusy(true);setError('');setNotice('');
  try{
   const fresh=await request('/inbound/putaway-options',token);setOptions(fresh);
   const {carton,asn}=resolvePendingMaster(values,fresh);
   await fetchBins(asn.warehouse_id,carton.product_id);
   sessions.clear();update({master:carton,rows:[]});setCondition('GOOD');setDestination('');
  }catch(e){setError((e as Error).message);throw e}finally{setBusy(false)}
 }
 function products(values:string[]){
  const current=ref.current;if(!current.master)throw Error('Scan a master carton first');
  const rows=selectDirectProducts(current.master as any,current.rows,values);update({...current,rows});setError('');
 }
 function captureBin(value:string){
  if(!canSelectLocation)throw Error('Complete the expected Product S/N scans before choosing a destination bin');
  const bin=bins.find(b=>[b.code,b.storage_code].includes(value.trim()));
  if(!bin)throw Error('Destination bin is not eligible for this master carton and warehouse');
  setDestination(String(bin.id));return true;
 }
 function completeMasterScan(){if(ref.current.master)openScanner(nextMasterScanner(ref.current.master));}
 async function save(){
  if(!master||busy||!canSubmit)return;
  setBusy(true);setError('');setNotice('');
  try{
   await request(`/inbound/asns/${master.asn_id}/entry/putaway-mapping`,token,{workflow_version:'2.0',destination_location_id:Number(destination),rows:draft.rows.map(row=>({product_barcode:row.product_barcode,master_carton_barcode:master.barcode,condition}))});
   sessions.clear();update(empty);setDestination('');setBins([]);setNotice('Master carton and Product S/N mapping saved. Putaway completed.');await refresh();await load();
  }catch(e){setError((e as Error).message)}finally{setBusy(false)}
 }
 return <WarehouseScreen title="Inbound putaway" subtitle="Master carton → Product S/N → Destination Bin → Save Mapping and Put Away">
  {!master&&<Card><Text style={s.sectionTitle}>1. Master carton</Text><Text style={s.body}>{options.asns.length} manifests ready for putaway</Text><Button title="Scan / enter master carton" disabled={busy} onPress={()=>openScanner('master')}/><Button title="Refresh pending cartons" secondary disabled={busy} onPress={()=>void load().catch(e=>setError(e.message))}/></Card>}
  {master&&<>
   <Card><Text style={s.sectionTitle}>1. Master carton</Text><Text selectable style={s.body}>{master.barcode}</Text><Text style={s.body}>{master.product_name} · Expected {master.qty} products</Text><Text style={s.small}>Every captured Product S/N is mapped directly to this master carton.</Text><SearchableSelect label="Carton condition" value={condition} options={[{value:'GOOD',label:'Good'},{value:'BAD',label:'Bad'},{value:'DAMAGE',label:'Damaged'}]} disabled={busy} onChange={setCondition}/>{condition!=='GOOD'&&<Text style={s.small}>Existing quality and quarantine rules apply to bad or damaged stock.</Text>}</Card>
   <Card><Text style={s.sectionTitle}>2. Product S/N barcodes</Text><Text accessibilityLiveRegion="polite" style={s.body}>{draft.rows.length}/{master.qty} unique products captured</Text><Button title={productsComplete?'All expected products captured':'Scan multiple Product S/N barcodes'} icon="maximize" disabled={busy||productsComplete} onPress={()=>openScanner('product')}/>
    <Paginated items={draft.rows} label="Captured Product S/N barcodes" resetKey={master.barcode}>{rows=>rows.map(row=><Card key={row.product_barcode}><Text selectable>{row.product_barcode}</Text><Button title="Remove product scan" icon="trash-2" secondary disabled={busy} onPress={()=>{update({...ref.current,rows:ref.current.rows.filter(r=>r.product_barcode!==row.product_barcode)});setDestination('');setError('')}}/></Card>)}</Paginated>
   </Card>
   {canSelectLocation&&<Card><Text style={s.sectionTitle}>3. Destination Bin</Text><Text style={s.body}>All {master.qty} products in this master carton use one destination bin.</Text><SearchableSelect label="Destination Bin" value={destination} disabled={busy} options={bins.map(b=>({value:String(b.id),label:b.storage_code||b.code,description:b.name}))} onChange={setDestination}/>{!bins.length&&<Text accessibilityRole="alert" style={s.body}>No eligible bins were found in this warehouse. Refresh locations or contact your warehouse manager.</Text>}<Button title="Scan / enter destination bin" icon="maximize" secondary disabled={busy||!bins.length} onPress={()=>openScanner('bin')}/><Button title="Refresh bin locations" secondary icon="refresh-cw" disabled={busy} onPress={()=>void refreshBins()}/></Card>}
   <Card><Button title="Save Mapping and Put Away" icon="check-circle" disabled={busy||!canSubmit} onPress={()=>void save()}/>{!canSubmit&&<Text style={s.small}>{!productsComplete?`Capture exactly ${master.qty} unique Product S/N barcodes before choosing the destination.`:'Select an eligible Destination Bin before saving.'}</Text>}<Button title="Discard unsaved scans" secondary disabled={busy} onPress={()=>{sessions.clear();update(empty);setDestination('');setBins([]);setError('');setNotice('')}}/></Card>
  </>}
  <ErrorText error={error}/>{notice?<Text accessibilityRole="alert" style={s.body}>{notice}</Text>:null}
  {scanner==='master'?<LiveBarcodeScanner key="master" single session={activeSession} label="Scan master carton" onSubmit={captureMaster} onSubmitted={completeMasterScan} onClose={()=>setScanner(null)}/>:scanner==='product'?<LiveBarcodeScanner key={`products:${master?.barcode}`} session={activeSession} label={`Product S/N for ${master?.barcode}`} expectedCount={Number(master?.qty)} parentValues={[master?.barcode||'']} existingValues={draft.rows.map(r=>r.product_barcode)} onSubmit={products} onClose={()=>setScanner(null)}/>:scanner==='bin'&&<Scanner visible label="Destination Bin" onClose={()=>setScanner(null)} onScan={captureBin}/>}
 </WarehouseScreen>;
}
