import React,{useCallback,useEffect,useRef,useState} from 'react';
import {AppState,FlatList,Modal,Platform,Pressable,ScrollView,useWindowDimensions,View} from 'react-native';
import {SafeAreaView} from 'react-native-safe-area-context';
import {Button,C,ErrorText,Field,Icon,s,Text} from './ui';
import {MasterScannerView} from './MasterScannerView';
import {SearchableSelect} from './SearchableSelect';
import {ScanCamera} from '../scanning/ScanCamera';
import type {CameraScanStats} from '../scanning/ScanCamera.types';
import {BarcodeCollection,serialFormats,type CollectedBarcode} from '../scanning/collection';
import {barcodeKey,formats,type Detection} from '../scanning/core';
import {exportScanCsv} from '../scanning/export';
import {automaticLabels} from '../lib/putaway-labels';
import {submitScanSession} from '../scanning/submit-session';

type Props={session?:BarcodeCollection;label:string;single?:boolean;parentValues?:string[];existingValues?:string[];expectedCount?:number;onClose:()=>void;onSubmitted?:()=>void;onSubmit:(values:string[])=>void|Promise<void>};
/** A non-posting collection. Only Continue calls the existing warehouse validator. */
export function LiveBarcodeScanner({session,label,single=false,parentValues=[],existingValues=[],expectedCount,onClose,onSubmitted,onSubmit}:Props){
 const {height}=useWindowDimensions();
 const collection=useRef(session||new BarcodeCollection());
 const [cameraAvailable,setCameraAvailable]=useState(false);
 const [rows,setRows]=useState<CollectedBarcode[]>(()=>session?.snapshot()||[]),[paused,setPaused]=useState(false),[busy,setBusy]=useState(false),[error,setError]=useState(''),[manual,setManual]=useState(''),[tools,setTools]=useState(false),[advanced,setAdvanced]=useState(false),[detail,setDetail]=useState(true),[profile,setProfile]=useState('serial'),[stats,setStats]=useState<CameraScanStats|null>(null);
 const mounted=useRef(true),gate=useRef(true),submitting=useRef(false);
 const snapshot=useCallback(()=>setRows(collection.current.snapshot()),[]);
 useEffect(()=>{mounted.current=true;const sub=AppState.addEventListener('change',state=>{if(state!=='active'){gate.current=false;setPaused(true)}});return()=>{mounted.current=false;gate.current=false;sub.remove()}},[]);
 const receive=useCallback((codes:Detection[])=>{
  if(!mounted.current||!gate.current)return;
  try{const before=collection.current.invalidCount();if(collection.current.add(codes)){snapshot();setError('')}if(collection.current.invalidCount()>before)setError('A decoded label contains unsupported characters or exceeds 100 characters. Scan a plain barcode label.')}catch(e){snapshot();setError((e as Error).message)}
 },[snapshot]);
 const existing=new Set(existingValues.map(barcodeKey));
 const collected=automaticLabels(rows.filter(r=>!single||r.selected).map(r=>r.value),existingValues,parentValues);
 const parents=new Set(parentValues.map(barcodeKey));
 const total=existing.size+collected.length;
 const canContinue=!!manual.trim()||(expectedCount===undefined?collected.length>0:total===expectedCount);
 function pause(){gate.current=false;setPaused(true)}
 function resume(){gate.current=true;setPaused(false);setTools(false)}
 function clear(rescan=false){collection.current.clear();snapshot();setError('');setManual('');if(rescan)resume()}
 async function submit(){
  if(submitting.current||!canContinue)return;
  submitting.current=true;pause();setBusy(true);setError('');
  try{await submitScanSession(collection.current,manual,existingValues,parentValues,expectedCount,onSubmit,()=>{if(mounted.current)(onSubmitted||onClose)()},single)}
  catch(e){if(mounted.current){snapshot();setManual('');setError((e as Error).message)}}
  finally{submitting.current=false;if(mounted.current)setBusy(false)}
 }
 function enter(){
  try{collection.current.add(manual.split(/\r?\n/).filter(v=>v.trim()).map(value=>({value,format:'manual'})),Date.now(),'manual');if(single)for(const row of collection.current.snapshot())if(manual.split(/\r?\n/).some(v=>v.trim()===row.value)&&!row.selected)collection.current.toggle(row.value);snapshot();setManual('');setError('')}
  catch(e){snapshot();setError((e as Error).message)}
 }
 async function exportResults(){
  pause();setBusy(true);try{
   await exportScanCsv('barcode-session.csv',collection.current.csv(label));
  }catch(e){setError((e as Error).message)}finally{if(mounted.current)setBusy(false)}
 }
 const scanFormats=profile==='serial'?serialFormats:formats as unknown as string[];
 const toggle=useCallback((value:string)=>{collection.current.toggle(value);snapshot()},[snapshot]);
 const selectAll=useCallback(()=>{collection.current.selectAll();snapshot()},[snapshot]);
 const unselectAll=useCallback(()=>{collection.current.deselectAll();snapshot()},[snapshot]);
 const settings=(<ScrollView style={single?{flex:1,backgroundColor:C.bg}:{maxHeight:240}} contentContainerStyle={{padding:12,gap:8}} keyboardShouldPersistTaps="handled">
    <SearchableSelect label="Barcode formats" value={profile} options={[{value:'serial',label:'Product serials: 1D only'},{value:'all',label:'1D + QR / Data Matrix (if needed)'}]} onChange={setProfile}/>
    <Button title={detail?'1080p dense-label mode':'720p large-label mode'} secondary icon="aperture" onPress={()=>setDetail(!detail)}/>
    <Button title={advanced?'Hide focus / exposure controls':'Show focus / exposure controls'} secondary icon="sun" onPress={()=>setAdvanced(!advanced)}/>
    <Field label="Manual entry — one barcode per line" multiline numberOfLines={2} value={manual} editable={!busy} autoCapitalize="none" autoCorrect={false} onChangeText={setManual}/><Button title="Collect entered values" disabled={busy||!manual.trim()} onPress={enter}/><Button title="Export collected values" secondary icon="download" disabled={busy||!rows.length} onPress={()=>void exportResults()}/>
   </ScrollView>);
 if(single)return <Modal visible presentationStyle="fullScreen" statusBarTranslucent navigationBarTranslucent animationType="slide" onRequestClose={()=>{if(!busy){pause();onClose()}}}><MasterScannerView cameraAvailable={cameraAvailable} rows={rows} paused={paused} busy={busy} error={error} tools={tools} stats={stats} description="Match master labels against your authorized saved manifests" canSubmit={canContinue} settings={settings} camera={layout=><ScanCamera fullScreen immersive onAvailability={setCameraAvailable} permissionTop={layout.permissionTop} controlsTop={layout.controlsTop} controlsHeight={layout.controlsHeight} controlsRight={layout.controlsRight} advancedControls={advanced} active={!paused&&!busy} formats={scanFormats} detail={detail} centerOnly={false} accepted={rows.map(r=>r.value)} onCodes={receive} onError={setError} onStats={setStats}/>} onBack={()=>{pause();onClose()}} onPause={()=>paused?resume():pause()} onTools={()=>{if(tools)resume();else{pause();setTools(true)}}} onClear={()=>clear()} onRescan={()=>clear(true)} onToggle={toggle} onSelectAll={selectAll} onUnselectAll={unselectAll} onSubmit={()=>void submit()}/></Modal>;
 return <Modal visible presentationStyle="fullScreen" animationType="slide" onRequestClose={()=>{if(!busy){pause();onClose()}}}>
  <SafeAreaView style={{flex:1,backgroundColor:C.bg}}>
   <View style={{padding:10,gap:4}}>
    <CompactAction title="Back to process" disabled={busy} onPress={()=>{pause();onClose()}}/>
    <Text numberOfLines={1} style={s.sectionTitle}>{label}</Text>
    <Text accessibilityLiveRegion="polite" style={s.body}>{rows.length} unique readable · {collected.length} collected{expectedCount===undefined?'':` · ${total}/${expectedCount} mapped + collected`}</Text>
    <Text style={s.small}>{single?'Master labels are matched automatically against fresh authorized manifests.':'All new barcodes are collected automatically and validated when you continue.'}</Text>
   </View>
   {!tools&&<View style={{height:Math.max(140,Math.min(280,height*.30))}}><ScanCamera fullScreen advancedControls={advanced} active={!paused&&!busy} formats={scanFormats} detail={detail} centerOnly={false} accepted={rows.map(r=>r.value)} onCodes={receive} onError={setError} onStats={setStats}/></View>}
   <View style={{paddingHorizontal:12,gap:6}}>
    <Text numberOfLines={2} style={s.small}>{paused?'Scanning paused; collected values retained.':'Continuous scanning'}{stats?` · Frames ${stats.frames} · ${stats.width}×${stats.height} ${stats.pixelFormat} ${stats.orientation} · Last decoder ${stats.decoded} · ${stats.decodeMs} ms`: Platform.OS==='web'?' · Browser fallback; native diagnostics unavailable':' · Waiting for camera frames'}</Text>
    <View style={{flexDirection:'row',gap:8}}><View style={{flex:1}}><CompactAction title={paused?'Resume':'Pause'} disabled={busy} onPress={()=>paused?resume():pause()}/></View><View style={{flex:1}}><CompactAction title={tools?'Camera':'Settings / manual'} disabled={busy} onPress={()=>{if(tools)resume();else{pause();setTools(true)}}}/></View></View>
   </View>
   {tools&&settings}
   <View style={{padding:12,gap:8}}>
    <View style={{flexDirection:'row',flexWrap:'wrap',gap:8}}>
     <CompactAction title="Clear All" disabled={busy||!rows.length} onPress={()=>clear()}/>
     <CompactAction title="Rescan" disabled={busy} onPress={()=>clear(true)}/>
    </View>

   </View>
   <FlatList style={{flex:1,minHeight:60}} data={rows} keyExtractor={r=>r.value} initialNumToRender={12} maxToRenderPerBatch={16} windowSize={5} keyboardShouldPersistTaps="handled"
    renderItem={({item})=>{const prior=existing.has(barcodeKey(item.value)),parent=parents.has(barcodeKey(item.value));return <View style={{padding:12,borderBottomWidth:1,borderColor:C.line,flexDirection:'row',gap:10}}><Icon name="check-circle"/><View style={{flex:1}}><Text selectable style={s.body}>{item.value}</Text><Text style={s.small}>{item.format}{prior?' · already mapped':parent?' · parent label; not a product scan':' · collected automatically'}</Text></View></View>}}
    ListEmptyComponent={<Text style={[s.small,{padding:12}]}>No decoded labels collected yet. Keep small labels sharp and fill more of the camera view; the preview alone does not prove decoding.</Text>}/>
   <View style={{padding:10,gap:6}}><ErrorText error={error}/>
    <Button title={busy?'Validating collected values…':single?'Use scanned master':'Complete scan / Continue'} icon="check-circle" disabled={busy||!canContinue} onPress={()=>void submit()}/>
   </View>
  </SafeAreaView>
 </Modal>;
}

function CompactAction({title,disabled=false,onPress}:{title:string;disabled?:boolean;onPress:()=>void}){return <Pressable accessibilityRole="button" accessibilityLabel={title} disabled={disabled} onPress={onPress} style={{minHeight:36,padding:8,borderRadius:8,borderWidth:1,borderColor:C.line,opacity:disabled?.5:1,justifyContent:'center'}}><Text style={s.small}>{title}</Text></Pressable>}
