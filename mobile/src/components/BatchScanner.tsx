import React,{useCallback,useEffect,useRef,useState} from 'react';
import {AppState,Modal,ScrollView,Vibration,View} from 'react-native';
import {SafeAreaView} from 'react-native-safe-area-context';
import {WarehouseHero} from './WarehouseArtwork';
import {Paginated} from './Paginated';
import {Button,Field,Text,ErrorText,C,s} from './ui';
import {SearchableSelect} from './SearchableSelect';
import {ScanCamera} from '../scanning/ScanCamera';
import {addCount,barcodeKey,Detection,formats,ScanEntry,ScanQueue,sessionCsv} from '../scanning/core';
import {saveScanHistory,scanHistory,ScanHistory} from '../scanning/history';
import {exportScanCsv} from '../scanning/export';
import {useStore} from '../lib/store';
export function BatchScanner({label,onScan,onClose,review,fullScreen=false,expectedCount,onComplete}:{fullScreen?:boolean;expectedCount?:number;onComplete?:()=>void;label:string;onScan:(value:string)=>boolean|Promise<boolean>;onClose:()=>void;review?:{values:string[];onEdit:(value:string)=>void;onRemove:(value:string)=>void}}){
 const [toolsOpen,setToolsOpen]=useState(false);
 const {user}=useStore();const userId=user?.id;
 const [camera,setCamera]=useState(!!review),[paused,setPaused]=useState(false),[manual,setManual]=useState(''),[entries,setEntries]=useState<ScanEntry[]>([]),[error,setError]=useState(''),[busy,setBusy]=useState(false),[detail,setDetail]=useState(false),[centerOnly,setCenterOnly]=useState(false),[feedback,setFeedback]=useState(true),[formatMode,setFormatMode]=useState('warehouse'),[saved,setSaved]=useState<ScanHistory|null>(null),[restore,setRestore]=useState(false);
 const ref=useRef<ScanEntry[]>([]),callback=useRef(onScan),mounted=useRef(true),lastAttempt=useRef(new Map<string,number>()),session=useRef<ScanHistory|null>(null),feedbackRef=useRef(feedback),queue=useRef<ScanQueue|null>(null),captureGate=useRef(true),saveChain=useRef<Promise<unknown>>(Promise.resolve());
 useEffect(()=>{callback.current=onScan;feedbackRef.current=feedback},[onScan,feedback]);
 const persist=useCallback((rows:ScanEntry[])=>{
  if(!userId||!rows.length)return;
  if(!session.current)session.current={id:'SCAN-'+Date.now(),label,mode:'UNIQUE',entries:[],updatedAt:''};
  const snapshot={...session.current,updatedAt:new Date().toISOString(),entries:rows};session.current=snapshot;
  saveChain.current=saveScanHistory(userId,snapshot).catch(()=>{if(mounted.current)setError('Scans are captured, but local history could not be saved. Export CSV before closing.')});
 },[userId,label]);
 useEffect(()=>{
  mounted.current=true;
  const lane=new ScanQueue(value=>callback.current(value),code=>{const rows=addCount(ref.current,code,new Date().toISOString());ref.current=rows;if(mounted.current)setEntries(rows);persist(rows);if(feedbackRef.current){try{Vibration.vibrate(40)}catch{/* Feedback must not reject an accepted product. */}}});queue.current=lane;
  const sub=AppState.addEventListener('change',state=>{if(state!=='active')persist(ref.current)});
  if(userId)void scanHistory(userId).then(history=>{if(mounted.current)setSaved(history.find(h=>h.label===label&&h.entries.length>0)||null)}).catch(()=>{if(mounted.current)setError('Saved history could not be read. Current scanning is still available.')});
  return()=>{mounted.current=false;lane.stop();sub.remove()};
 },[userId,label,persist]);
 const cameraCodes=useCallback((codes:Detection[])=>{
  if(!captureGate.current)return;for(const code of codes){const key=barcodeKey(code.value),now=Date.now();if(now-(lastAttempt.current.get(key)||0)<1200)continue;lastAttempt.current.set(key,now);void queue.current?.enqueue(code).then(result=>{if(mounted.current&&result.status==='rejected')setError(result.error||'Label not accepted')})}
 },[]);
 async function addManual(){captureGate.current=false;setBusy(true);setError('');const failed:string[]=[];let reason='';try{for(const value of manual.split(/\r?\n/).map(v=>v.trim()).filter(Boolean)){const result=await queue.current?.enqueue({value,format:'manual'});if(result?.status==='rejected'){failed.push(value);reason=result.error||''}}setManual(failed.join('\n'));if(failed.length)setError(`${failed.length} barcode(s) were not accepted and remain for correction. ${reason}`)}finally{captureGate.current=!paused;setBusy(false)}}
 async function close(completed=false){captureGate.current=false;setPaused(true);setBusy(true);try{queue.current?.stop();await queue.current?.drain();persist(ref.current);await saveChain.current;if(completed&&onComplete)onComplete();else onClose()}finally{if(mounted.current)setBusy(false)}}
 async function exportAccepted(){captureGate.current=false;setPaused(true);setBusy(true);try{await queue.current?.drain();persist(ref.current);await saveChain.current;await exportScanCsv('warehouse-scans.csv',sessionCsv(label,ref.current))}catch(e){setError((e as Error).message)}finally{if(mounted.current)setBusy(false)}}
 const count=review?review.values.length:entries.length,canComplete=count>0&&(expectedCount===undefined||count===expectedCount);
 if(fullScreen&&!toolsOpen)return <Modal visible presentationStyle="fullScreen" animationType="slide" onRequestClose={()=>{if(!busy)void close()}}><SafeAreaView style={{flex:1,backgroundColor:'#111'}}><View style={{padding:12,gap:8,backgroundColor:C.bg}}><Button title="Back to putaway" secondary icon="arrow-left" disabled={busy} onPress={()=>void close()}/><Text style={s.sectionTitle}>{label}</Text><Text accessibilityLiveRegion="polite" style={s.body}>{count}{expectedCount===undefined?'':` / ${expectedCount}`} inner cartons scanned · Duplicates ignored</Text></View><View style={{flex:1}}><ScanCamera fullScreen active={!paused&&!busy} formats={formatMode==='warehouse'?['code-128','code-39','qr-code','data-matrix']:formats as unknown as string[]} detail={detail} centerOnly={centerOnly} accepted={review?.values||entries.map(e=>e.value)} onCodes={cameraCodes} onError={setError}/></View><View style={{padding:12,gap:10,backgroundColor:C.bg}}><Text numberOfLines={1} style={s.body}>Last scan: {review?.values[review.values.length-1]||entries[entries.length-1]?.value||'Waiting for carton'}</Text><ErrorText error={error}/><Button title="Review list / manual entry" secondary icon="list" disabled={busy} onPress={()=>{captureGate.current=false;setPaused(true);setToolsOpen(true)}}/><Button title={busy?'Finishing scans…':'Complete scanning'} icon="check-circle" disabled={busy||!canComplete} onPress={()=>void close(true)}/></View></SafeAreaView></Modal>;
 return <Modal visible animationType="slide" onRequestClose={()=>{if(!busy)void close()}}><SafeAreaView style={{flex:1,backgroundColor:C.bg}}><ScrollView removeClippedSubviews={false} keyboardShouldPersistTaps="handled" contentContainerStyle={{padding:20,gap:14}}>
  {fullScreen&&<Button title="Return to full-screen camera" icon="camera" onPress={()=>{captureGate.current=true;setPaused(false);setToolsOpen(false)}}/>}
  <Button title="Back to process" icon="arrow-left" secondary disabled={busy} onPress={()=>void close()}/>{review?<Text style={s.sectionTitle}>{label}</Text>:<WarehouseHero title="Scan multiple labels" description={label} process={label.startsWith('Outbound')?'dispatch':'storage'} eyebrow="NATIVE MULTI-CODE · UNIQUE MAPPING"/>}
  <Text accessibilityRole="alert" style={s.body}>{review?review.values.length:entries.length} unique barcodes accepted. WMS checks every barcode before adding it. Session limit: 1,000.</Text>
  {!review&&<SearchableSelect label="Barcode formats" value={formatMode} options={[{value:'warehouse',label:'Warehouse: Code 128, Code 39, QR, Data Matrix'},{value:'all',label:'Warehouse + EAN / UPC retail labels'}]} onChange={setFormatMode}/>}
  {review&&<Text accessibilityLiveRegion="polite" style={s.body}>Latest inner: {review.values[review.values.length-1]||'Waiting for scan'}</Text>}
  {!fullScreen&&(camera?<><ScanCamera active={!paused&&!busy} formats={formatMode==='warehouse'?['code-128','code-39','qr-code','data-matrix']:formats as unknown as string[]} detail={detail} centerOnly={centerOnly} accepted={entries.map(r=>r.value)} onCodes={cameraCodes} onError={setError}/><Button title={paused?'Resume scanning':'Pause & review'} secondary icon={paused?'play':'pause'} onPress={()=>{captureGate.current=paused;setPaused(!paused)}}/></>:<Button title="Start native multi-barcode camera" icon="camera" onPress={()=>{captureGate.current=true;setCamera(true);setPaused(false)}}/>)}
  {review&&<><Text style={s.sectionTitle}>Scanned inner cartons ({review.values.length})</Text><Text style={s.small}>New cartons appear immediately. Edit or remove pauses scanning and returns to the draft.</Text><Paginated items={[...review.values].reverse()} initialSize={3} label="Scanned inner cartons" resetKey={`${label}:${review.values.length}`}>{values=>values.map(value=><View key={value} style={{gap:8,padding:10,borderWidth:1,borderColor:C.line,borderRadius:12}}><Text>{value}</Text><Button title={`Edit ${value}`} icon="edit-2" secondary disabled={busy} onPress={()=>void close().then(()=>review.onEdit(value))}/><Button title={`Remove ${value}`} icon="trash-2" secondary disabled={busy} onPress={()=>void close().then(()=>review.onRemove(value))}/></View>)}</Paginated></>}
  {review&&<SearchableSelect label="Barcode formats" value={formatMode} options={[{value:'warehouse',label:'Warehouse: Code 128, Code 39, QR, Data Matrix'},{value:'all',label:'Warehouse + EAN / UPC retail labels'}]} onChange={setFormatMode}/>}
  <View style={{gap:10}}><Button title={detail?'Use standard resolution':'Use detail resolution (small labels)'} secondary icon="aperture" onPress={()=>setDetail(!detail)}/><Button title={centerOnly?'Scan full frame':'Scan center region only'} secondary icon="crop" onPress={()=>setCenterOnly(!centerOnly)}/><Button title={feedback?'Vibration on':'Vibration off'} secondary icon="bell" onPress={()=>setFeedback(!feedback)}/></View>
  <Field label="Manual barcode entry / scanner paste" placeholder="One barcode per line" multiline numberOfLines={4} editable={!busy} autoCapitalize="none" autoCorrect={false} value={manual} onChangeText={setManual}/><Button title="Add entered barcodes" disabled={!manual.trim()||busy} onPress={()=>void addManual()}/>
  {saved&&!restore&&<Button title={`Load saved labels for revalidation (${saved.entries.length})`} secondary icon="rotate-ccw" onPress={()=>{captureGate.current=false;setPaused(true);setRestore(true);setManual(saved.entries.map(e=>e.value).join('\n'))}}/>}
  {!review&&entries.slice(-8).map(row=><Text key={row.value} style={s.small}>✓ {row.value} · {row.format}</Text>)}<ErrorText error={error}/>
  <Button title="Export accepted scans to CSV" secondary icon="download" disabled={!entries.length||busy} onPress={()=>void exportAccepted()}/><Button title={fullScreen?'Complete scanning':'Done scanning'} disabled={busy||(fullScreen&&!canComplete)} icon="check-circle" onPress={()=>void close(fullScreen)}/>
 </ScrollView></SafeAreaView></Modal>;
}
