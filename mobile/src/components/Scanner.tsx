import React,{useCallback,useEffect,useRef,useState} from 'react';
import {Modal,Pressable,ScrollView,StyleSheet,View} from 'react-native';
import {IS_WMS} from '../lib/application';
import {WarehouseHero} from './WarehouseArtwork';
import {Button,ErrorText,Field,Icon,s,Text} from './ui';
import {ScanCamera} from '../scanning/ScanCamera';
import {Detection,ScanQueue} from '../scanning/core';
type Props={visible:boolean;label?:string;onClose:()=>void;onScan:(value:string)=>boolean|void|Promise<boolean|void>};
export function Scanner(props:Props){return props.visible?<SingleScanner {...props}/>:null}
function SingleScanner({onClose,onScan,label='asset barcode'}:Props){
 const [manual,setManual]=useState(''),[camera,setCamera]=useState(false),[error,setError]=useState(''),[busy,setBusy]=useState(false),[candidates,setCandidates]=useState<Detection[]>([]);
 const callback=useRef(onScan),closeRef=useRef(onClose),queue=useRef<ScanQueue|null>(null),mounted=useRef(true),busyRef=useRef(false),attempt=useRef({value:'',time:0});
 useEffect(()=>{callback.current=onScan;closeRef.current=onClose},[onScan,onClose]);
 useEffect(()=>{mounted.current=true;const lane=new ScanQueue(value=>callback.current(value),()=>{},1);queue.current=lane;return()=>{mounted.current=false;lane.stop()}},[]);
 const scan=useCallback(async(value:string,format='manual')=>{
  if(busyRef.current)return;busyRef.current=true;setBusy(true);setError('');
  try{const result=await queue.current?.enqueue({value,format});if(!mounted.current)return;if(result?.status==='accepted'){setCamera(false);closeRef.current()}else if(result?.status==='rejected')setError(result.error||'Barcode is not accepted for this process')}
  finally{busyRef.current=false;if(mounted.current)setBusy(false)}
 },[]);
 const detected=useCallback((codes:Detection[])=>{
  const unique=[...new Map(codes.map(c=>[c.value,c])).values()];setCandidates(unique);
  if(unique.length===1){const code=unique[0],now=Date.now();if(attempt.current.value===code.value&&now-attempt.current.time<1400)return;attempt.current={value:code.value,time:now};void scan(code.value,code.format)}
 },[scan]);
 return <Modal visible transparent animationType="slide" onRequestClose={()=>{if(!busy)onClose()}}><View style={styles.overlay}><View style={styles.sheet}><ScrollView removeClippedSubviews={false} keyboardShouldPersistTaps="handled" contentContainerStyle={{padding:24,paddingBottom:36,gap:18}}>
  <View style={s.split}><View style={[s.row,{flex:1}]}><Icon name="maximize"/><Text style={[s.sectionTitle,{flexShrink:1}]}>Scan {label}</Text></View><Pressable disabled={busy} accessibilityRole="button" accessibilityLabel="Close scanner" onPress={onClose} style={styles.close}><Icon name="x"/></Pressable></View>
  {IS_WMS&&<WarehouseHero title="Scan & verify" description="One label at a time. Multiple labels require your selection." process="storage" eyebrow="MASTER / LOCATION SCANNER"/>}
  {camera?<><ScanCamera active={!busy} formats={['code-128','code-39','qr-code','data-matrix','ean-13','ean-8','upc-a','upc-e']} detail={false} centerOnly={false} onCodes={detected} onError={setError}/>{candidates.length>1&&<><Text style={s.body}>Several labels are visible. Select the intended {label}.</Text>{candidates.map(code=><Button key={code.value} title={`Use ${code.value}`} secondary disabled={busy} onPress={()=>void scan(code.value,code.format)}/>)}</>}<Button title="Stop camera" secondary icon="camera-off" disabled={busy} onPress={()=>setCamera(false)}/></>:<Button title="Open camera scanner" icon="camera" secondary disabled={busy} onPress={()=>setCamera(true)}/>}
  <Field label="Barcode" placeholder="e.g. S360-POS-1001" value={manual} editable={!busy} onChangeText={setManual} autoCapitalize="none" autoCorrect={false} onSubmitEditing={()=>{if(manual.trim())void scan(manual)}}/><ErrorText error={error}/><Button title="Use barcode" busy={busy} disabled={!manual.trim()} onPress={()=>void scan(manual)}/>
 </ScrollView></View></View></Modal>;
}
const styles=StyleSheet.create({overlay:{flex:1,backgroundColor:'#14112688',alignItems:'center',justifyContent:'flex-end'},sheet:{width:'100%',maxWidth:480,maxHeight:'94%',backgroundColor:'#fff',borderTopLeftRadius:24,borderTopRightRadius:24},close:{minHeight:44,minWidth:44,alignItems:'center',justifyContent:'center'}});
