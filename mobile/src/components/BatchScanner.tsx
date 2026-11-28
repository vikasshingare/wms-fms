import {WarehouseHero} from './WarehouseArtwork';
import React,{useRef,useState} from 'react';
import {Modal,View,StyleSheet,ScrollView} from 'react-native';
import {CameraView,useCameraPermissions,scanFromURLAsync} from 'expo-camera';
import {SafeAreaView} from 'react-native-safe-area-context';
import {Button,Field,Text,ErrorText,C,s} from './ui';
export function BatchScanner({label,onScan,onClose}:{label:string;onScan:(value:string)=>boolean|Promise<boolean>;onClose:()=>void}){
 const [permission,ask]=useCameraPermissions();
 const [camera,setCamera]=useState(false),[ready,setReady]=useState(false),[manual,setManual]=useState(''),[count,setCount]=useState(0),[error,setError]=useState(''),[working,setWorking]=useState(false);
 const cameraRef=useRef<CameraView>(null),accepted=useRef(new Set<string>()),inFlight=useRef(new Set<string>()),last=useRef(new Map<string,number>()),batchLock=useRef(false),lastError=useRef('');
 async function scan(value:string,force=false):Promise<boolean>{
  const barcode=value.trim(),key=barcode.toUpperCase();
  if(!barcode)return false;if(accepted.current.has(key))return true;if(inFlight.current.has(key))return false;
  const now=Date.now();if(!force&&now-(last.current.get(key)||0)<1000)return false;
  last.current.set(key,now);inFlight.current.add(key);
  try{if(!await onScan(barcode))throw new Error('Barcode was not accepted');accepted.current.add(key);setCount(n=>n+1);return true}
  catch(e){lastError.current=(e as Error).message;setError(lastError.current);return false}finally{inFlight.current.delete(key)}
 }
 async function batch(values:string[]){
  const failed:string[]=[];lastError.current='';setError('');for(const value of values)if(!await scan(value,true))failed.push(value);
  if(failed.length)setError(`${failed.length} barcode(s) were not accepted. They remain in the manual entry box for correction. ${lastError.current}`);
  setManual(failed.join('\n'));
 }
 return <Modal visible animationType="slide" onRequestClose={()=>{if(!working)onClose()}}><SafeAreaView style={{flex:1,backgroundColor:C.bg}}><ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={styles.root}>
  <Button title="Back to process" icon="arrow-left" secondary disabled={working} onPress={onClose}/><WarehouseHero title="Capture barcodes" description={label} process={label.startsWith("Outbound")?"dispatch":"storage"} eyebrow="SCAN · VERIFY · CONTINUE"/><Text style={s.body}>Keep scanning labels. Accepted barcodes are counted once. {count} accepted in this scan session.</Text>
  {camera&&permission?.granted?<><View style={{height:260}}><CameraView ref={cameraRef} style={{flex:1}} facing="back" onCameraReady={()=>setReady(true)} barcodeScannerSettings={{barcodeTypes:['code128','code39','qr','ean13','ean8','datamatrix']}} onBarcodeScanned={({data})=>{if(!batchLock.current)void scan(data)}}/></View>
   <Button title="Capture frame: read multiple barcodes" disabled={!ready||working} onPress={()=>{if(batchLock.current)return;batchLock.current=true;setWorking(true);void(async()=>{try{const photo=await cameraRef.current?.takePictureAsync({quality:1});if(!photo)throw new Error('Camera did not return a picture');const found=await scanFromURLAsync(photo.uri,['code128','code39','qr','ean13','ean8','datamatrix']);if(!found.length)throw new Error('No labels detected. Move closer or enter missing barcodes manually.');await batch([...new Set(found.map(r=>r.data))])}catch(e){setError((e as Error).message)}finally{batchLock.current=false;setWorking(false)}})()}}/>
  </>:<Button title="Start continuous camera scan" icon="camera" onPress={async()=>{try{const p=permission?.granted?permission:await ask();if(!p.granted)throw new Error('Camera permission denied. Use manual entry below.');setCamera(true)}catch(e){setError((e as Error).message)}}}/>}
  <Field label="Manual barcode entry / scanner paste" placeholder="One barcode per line" multiline numberOfLines={4} editable={!working} autoCapitalize="none" autoCorrect={false} value={manual} onChangeText={setManual}/>
  <Button title="Add entered barcodes" disabled={!manual.trim()||working} onPress={()=>{if(batchLock.current)return;batchLock.current=true;setWorking(true);void batch(manual.split(/\r?\n/).map(v=>v.trim()).filter(Boolean)).finally(()=>{batchLock.current=false;setWorking(false)})}}/>
  <ErrorText error={error}/><Button title="Done scanning" secondary disabled={working} onPress={onClose}/>
 </ScrollView></SafeAreaView></Modal>;
}
const styles=StyleSheet.create({root:{flexGrow:1,backgroundColor:C.bg,padding:20,gap:14}});
