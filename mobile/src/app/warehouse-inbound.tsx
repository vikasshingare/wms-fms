import React,{useEffect,useState} from 'react';
import {Redirect,router,useLocalSearchParams} from 'expo-router';
import {WarehouseScreen} from '../components/WarehouseScreen';
import {Card,Text,Button,Field,ErrorText,s} from '../components/ui';
import {Paginated} from '../components/Paginated';
import {useStore} from '../lib/store';
import {request} from '../lib/api';
import {canPutAway,Row} from '../lib/types';
export default function WarehouseInbound(){const {q,searchKey}=useLocalSearchParams<{q?:string;searchKey?:string}>();return <WarehouseInboundContent key={(q||'')+'|'+(searchKey||'')} initialSearch={q||''}/>}
function WarehouseInboundContent({initialSearch}:{initialSearch:string}){
 const {token,user,data,refresh}=useStore(),[selected,setSelected]=useState<Row|null>(null),[draft,setDraft]=useState<Record<string,Record<string,number>>>({}),[busy,setBusy]=useState(false),[error,setError]=useState(''),[search,setSearch]=useState(initialSearch);
 const selectedId=selected?.id;
 useEffect(()=>{let active=true;if(token&&selectedId)request(`/inbound/asns/${selectedId}/entry`,token).then(r=>{if(active){setSelected(r.asn);setDraft(r.manifest||Object.fromEntries(r.asn.lines.map((line:Row)=>[line.id,{GOOD:0,BAD:0,DAMAGE:0}])))} }).catch(e=>{if(active)setError(e.message)});return()=>{active=false}},[token,selectedId]);
 if(!token)return <Redirect href="/login"/>;if(!canPutAway(user))return <Redirect href="/(tabs)"/>;
 const rows=(data?.asns||[]).filter(a=>[a.code,a.status,a.warehouse].join(' ').toLowerCase().includes(search.toLowerCase()));
 async function save(){setBusy(true);setError('');try{await request(`/inbound/asns/${selected!.id}/entry/manifest`,token,{lines:selected!.lines.map((l:Row)=>({id:l.id,...draft[l.id]}))});await refresh();setSelected(null);setDraft({});router.push('/warehouse-putaway')}catch(e){setError((e as Error).message)}finally{setBusy(false)}}
 return <WarehouseScreen title="Inbound manifests" subtitle="Record box counts before carton mapping"><ErrorText error={error}/>{selected?<><Card><Text style={s.sectionTitle}>{selected.code}</Text><Text style={s.body}>Count master boxes only. Product S/N barcodes are mapped directly to master cartons during putaway.</Text>{selected.lines?.map((line:Row)=><Card key={line.id}><Text style={s.sectionTitle}>{line.sku} · {line.product_name}</Text><Text style={s.body}>{line.expected_qty} PCS · {line.expected_boxes} master boxes</Text>{['GOOD','BAD','DAMAGE'].map(key=><Field key={key} label={`${key} boxes`} keyboardType="number-pad" editable={!busy} value={String(draft[line.id]?.[key]??0)} onChangeText={value=>setDraft(prev=>({...prev,[line.id]:{...prev[line.id],[key]:Number(value)}}))}/>)}</Card>)}<Button title="Save manifest and open putaway" disabled={busy||!selected.lines?.length} onPress={()=>void save()}/><Button title="Back to inbound list" secondary disabled={busy} onPress={()=>setSelected(null)}/></Card></>:<><Field label="Search inbound ASN" value={search} onChangeText={setSearch}/><Paginated items={rows} label="Inbound manifests" resetKey={search}>{pageRows=>pageRows.map(asn=><Card key={asn.id}><Text style={s.sectionTitle}>{asn.code}</Text><Text style={s.body}>{asn.warehouse} · {asn.status} · {asn.received_qty||0}/{asn.expected_qty} PCS</Text>{!asn.received_qty&&<Button title={asn.manifest_ready?'Review box counts':'Enter box counts'} secondary onPress={()=>{setError('');setSelected(asn)}}/>}<Button title="Scan cartons for putaway" secondary onPress={()=>router.push('/warehouse-putaway')}/></Card>)}</Paginated></>}</WarehouseScreen>;
}
