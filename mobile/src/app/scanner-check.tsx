import {checkBundledDecoder} from '../scanning/decoder-check';
import React,{useCallback,useRef,useState} from 'react';
import {SafeAreaView} from 'react-native-safe-area-context';
import {Redirect,router} from 'expo-router';
import {Screen,Button,Card,ErrorText,Text,s} from '../components/ui';
import {WarehouseHero} from '../components/WarehouseArtwork';
import {ScanCamera} from '../scanning/ScanCamera';
import {barcodeKey,Detection,formats} from '../scanning/core';
import {IS_WMS} from '../lib/application';
/** Public device check: no account data, persistence, API calls or inventory actions. */
export default function ScannerCheck(){
 const [running,setRunning]=useState(false),[paused,setPaused]=useState(false),[rows,setRows]=useState<Detection[]>([]),[error,setError]=useState(''),[checking,setChecking]=useState(false),[checkResult,setCheckResult]=useState('');const seen=useRef(new Map<string,Detection>());
 const receive=useCallback((codes:Detection[])=>{let changed=false;for(const code of codes){const key=barcodeKey(code.value);if(!seen.current.has(key)&&seen.current.size<50){seen.current.set(key,code);changed=true}}if(changed)setRows([...seen.current.values()])},[]);
 if(!IS_WMS)return <Redirect href="/login"/>;
 return <SafeAreaView style={{flex:1}}><Screen><Button title="Back to sign in" icon="arrow-left" secondary onPress={()=>router.replace('/login')}/><WarehouseHero title="Device scanner check" description="Test readable labels on this device before signing in." process="storage" eyebrow="LOCAL CAMERA TEST"/><Card><Text style={s.body}>No warehouse access is available here. Labels stay in this screen memory and are discarded when you leave.</Text><Button title={running?(paused?'Resume camera':'Pause camera'):'Start camera check'} icon="camera" onPress={()=>{if(running)setPaused(value=>!value);else {setPaused(false);setRunning(true)}}}/>{running&&<ScanCamera active={!paused} formats={formats as unknown as string[]} detail={false} centerOnly={false} accepted={rows.map(r=>r.value)} onCodes={receive} onError={setError}/>}<Button title="Run offline multi-label decoder check" secondary icon="check-square" busy={checking} onPress={()=>{setPaused(true);setChecking(true);setError('');void checkBundledDecoder().then(values=>setCheckResult(`Passed: ${values.length}/4 Code 128 labels decoded offline, including leading zeroes.`)).catch(e=>setError(e.message)).finally(()=>setChecking(false))}}/>{checkResult?<Text accessibilityRole="alert" style={s.body}>{checkResult}</Text>:null}<Text style={s.sectionTitle}>{rows.length} unique labels read</Text><ErrorText error={error}/>{rows.map(row=><Text key={row.value}>{row.value} · {row.format}</Text>)}<Button title="Clear test results" secondary disabled={!rows.length} onPress={()=>{seen.current.clear();setRows([])}}/></Card></Screen></SafeAreaView>;
}
