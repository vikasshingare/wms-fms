import React,{useEffect,useState} from 'react';
import {AppState,View} from 'react-native';
import {CameraView,useCameraPermissions,BarcodeType} from 'expo-camera';
import {Button,Text,s} from '../components/ui';
import type {ScanCameraProps} from './ScanCamera.types';
const names:Record<string,BarcodeType>={'code-128':'code128','code-39':'code39','code-93':'code93','codabar':'codabar','itf':'itf14','ean-13':'ean13','ean-8':'ean8','upc-a':'upc_a','upc-e':'upc_e','qr-code':'qr','data-matrix':'datamatrix'};
/** Browser/Expo camera fallback. Native builds use the ML Kit frame pipeline. */
export function ScanCamera({active,formats,fullScreen=false,onCodes,onError}:ScanCameraProps){
 const [permission,ask]=useCameraPermissions(),[foreground,setForeground]=useState(AppState.currentState==='active'),[torch,setTorch]=useState(false);
 useEffect(()=>{const sub=AppState.addEventListener('change',state=>setForeground(state==='active'));return()=>sub.remove()},[]);
 if(!permission?.granted)return <Button title="Allow camera access" icon="camera" onPress={()=>void ask().then(p=>{if(!p.granted)onError('Camera permission denied. Use manual barcode entry or enable access in settings.')}).catch(e=>onError(e.message))}/>;
 return <View style={fullScreen?{flex:1}:{gap:10}}>{active&&foreground?<CameraView style={fullScreen?{flex:1}:{height:280,borderRadius:16,overflow:'hidden'}} facing="back" enableTorch={torch} barcodeScannerSettings={{barcodeTypes:formats.map(f=>names[f]).filter(Boolean)}} onMountError={e=>onError(e.message)} onBarcodeScanned={r=>{try{onCodes([{value:r.data,format:r.type}])}catch(e){onError((e as Error).message)}}}/>:<Text style={s.body}>Camera paused.</Text>}<Button title={torch?'Turn torch off':'Turn torch on'} secondary icon="zap" onPress={()=>setTorch(!torch)}/><Text style={s.small}>Browser fallback reads individual camera events. Native Android uses simultaneous ML Kit frame detection and tracked boxes.</Text></View>;
}
