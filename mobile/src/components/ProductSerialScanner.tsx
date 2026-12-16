import React,{useCallback,useEffect,useRef,useState} from 'react';
import {AppState,ScrollView} from 'react-native';
import {Button,C,Field} from './ui';
import {SearchableSelect} from './SearchableSelect';
import {ProductScannerView} from './ProductScannerView';
import {ScanCamera} from '../scanning/ScanCamera';
import type {CameraScanStats} from '../scanning/ScanCamera.types';
import {serialFormats} from '../scanning/collection';
import {formats,type Detection} from '../scanning/core';
import {ProductScanSession} from '../scanning/product-session';
type Props={session:ProductScanSession;onClose:()=>void;onCompleted:()=>void;onSubmit:(values:string[])=>void|Promise<void>};
/** A separate product screen; it never invokes or renders the Master Carton scanner. */
export function ProductSerialScanner({session,onClose,onCompleted,onSubmit}:Props){
 const [rows,setRows]=useState(()=>session.snapshot()),[paused,setPaused]=useState(false),[busy,setBusy]=useState(false),[error,setError]=useState(''),[manual,setManual]=useState(''),[tools,setTools]=useState(false),[advanced,setAdvanced]=useState(false),[detail,setDetail]=useState(true),[profile,setProfile]=useState('serial'),[available,setAvailable]=useState(false),[stats,setStats]=useState<CameraScanStats|null>(null);
 const lastRender=useRef(0),mounted=useRef(true),gate=useRef(true),submitting=useRef(false);
 const snapshot=useCallback(()=>setRows(session.snapshot()),[session]);
 useEffect(()=>{mounted.current=true;const sub=AppState.addEventListener('change',state=>{if(state!=='active'){gate.current=false;setPaused(true)}});return()=>{mounted.current=false;gate.current=false;sub.remove()}},[]);
 const receive=useCallback((codes:Detection[])=>{
  if(!mounted.current||!gate.current)return;
  const result=session.collect(codes);const now=Date.now();if(result.added||now-lastRender.current>=250){snapshot();lastRender.current=now;}
  if(result.rejected)setError(result.errors[0]);else if(result.added)setError('');
 },[session,snapshot]);
 function pause(){gate.current=false;setPaused(true)}
 function resume(){gate.current=true;setPaused(false);setTools(false)}
 function collectManual(){const result=session.collect(manual.split(/\r?\n/).filter(v=>v.trim()).map(value=>({value,format:'manual'})),'manual');snapshot();if(!result.rejected||result.added)setManual('');setError(result.errors[0]||'');return !result.rejected;}
 function clear(rescan=false){session.clear();snapshot();setManual('');setError('');setStats(null);if(rescan)resume()}
 function removeLast(){pause();const removed=session.removeLast();snapshot();setError(removed?`Removed ${removed}. It will be ignored by the camera until Rescan or explicit manual entry.`:'')}
 const toggle=useCallback((value:string)=>{session.toggle(value);snapshot()},[session,snapshot]);
 const selectAll=useCallback(()=>{session.selectAll();snapshot()},[session,snapshot]);
 const unselectAll=useCallback(()=>{session.unselectAll();snapshot()},[session,snapshot]);
 async function complete(){
  if(submitting.current)return;
  pause();if(manual.trim()&&!collectManual())return;
  submitting.current=true;setBusy(true);setError('');
  try{if(await session.complete(onSubmit)){if(mounted.current)onCompleted()}}
  catch(e){if(mounted.current){snapshot();setError((e as Error).message)}}
  finally{submitting.current=false;if(mounted.current)setBusy(false)}
 }
 const counts=session.counts(),canComplete=counts.selected===counts.expected;
 const scanFormats=profile==='serial'?serialFormats:formats as unknown as string[];
 const settings=<ScrollView style={{flex:1,backgroundColor:C.bg}} contentContainerStyle={{padding:12,gap:8}} keyboardShouldPersistTaps="handled"><SearchableSelect label="Product barcode formats" value={profile} options={[{value:'serial',label:'Product S/N: 1D barcodes'},{value:'all',label:'1D + QR / Data Matrix'}]} onChange={setProfile}/><Button title={detail?'1080p dense-label mode':'720p large-label mode'} secondary icon="aperture" onPress={()=>setDetail(!detail)}/><Button title={advanced?'Hide focus / exposure controls':'Show focus / exposure controls'} secondary icon="sun" onPress={()=>setAdvanced(!advanced)}/><Field label="Product S/N — one per line" multiline numberOfLines={2} value={manual} editable={!busy} autoCapitalize="none" autoCorrect={false} onChangeText={setManual}/><Button title="Collect Product S/N values" disabled={busy||!manual.trim()} onPress={collectManual}/></ScrollView>;
 return <ProductScannerView counts={counts} cameraAvailable={available} rows={rows} paused={paused} busy={busy} error={error} tools={tools} stats={stats} description={`Master: ${session.master.barcode}`} canSubmit={canComplete||!!manual.trim()} settings={settings} camera={layout=><ScanCamera fullScreen immersive onAvailability={setAvailable} permissionTop={layout.permissionTop} controlsTop={layout.controlsTop} controlsHeight={layout.controlsHeight} controlsRight={layout.controlsRight} advancedControls={advanced} active={!paused&&!busy} formats={scanFormats} detail={detail} centerOnly={false} accepted={rows.map(row=>row.value)} onCodes={receive} onError={setError} onStats={setStats}/>} onBack={()=>{pause();onClose()}} onPause={()=>paused?resume():pause()} onTools={()=>{if(tools)resume();else{pause();setTools(true)}}} onClear={()=>clear()} onRescan={()=>clear(true)} onRemoveLast={removeLast} onToggle={toggle} onSelectAll={selectAll} onUnselectAll={unselectAll} onSubmit={()=>void complete()}/>;
}
