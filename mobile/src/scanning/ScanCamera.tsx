import React,{useEffect,useState} from 'react';
import {AppState,View} from 'react-native';
import {CameraView,useCameraPermissions,BarcodeType} from 'expo-camera';
import {ScannerCameraControls} from '../components/ScannerCameraControls';
import {Button,Text,s} from '../components/ui';
import type {ScanCameraProps} from './ScanCamera.types';
const names:Record<string,BarcodeType>={'code-128':'code128','code-39':'code39','code-93':'code93','codabar':'codabar','itf':'itf14','ean-13':'ean13','ean-8':'ean8','upc-a':'upc_a','upc-e':'upc_e','qr-code':'qr','data-matrix':'datamatrix'};
/** Browser/Expo camera fallback. Native builds use the ML Kit frame pipeline. */
export function ScanCamera({active,onAvailability,formats,fullScreen=false,immersive=false,permissionTop=130,controlsTop,controlsHeight,controlsRight,onCodes,onError}:ScanCameraProps){
 const [permission,ask]=useCameraPermissions(),[foreground,setForeground]=useState(AppState.currentState==='active'),[torch,setTorch]=useState(false),[zoom,setZoom]=useState(0);
 useEffect(()=>{const sub=AppState.addEventListener('change',state=>setForeground(state==='active'));return()=>sub.remove()},[]);
 useEffect(()=>{onAvailability?.(!!permission?.granted)},[permission?.granted,onAvailability]);
 if(!permission?.granted)return <View style={immersive?{flex:1,justifyContent:'flex-start',padding:32,paddingTop:permissionTop}:{}}><View style={immersive?{width:'100%',maxWidth:320}:{width:'100%'}}><Button title="Allow camera access" icon="camera" onPress={()=>void ask().then(p=>{if(!p.granted)onError('Camera permission denied. Use manual barcode entry or enable access in settings.')}).catch(e=>onError(e.message))}/></View></View>;
 return <View style={fullScreen?{flex:1}:{gap:10}}>{active&&foreground?<CameraView style={fullScreen?{flex:1}:{height:280,borderRadius:16,overflow:'hidden'}} facing="back" enableTorch={torch} zoom={zoom} barcodeScannerSettings={{barcodeTypes:formats.map(f=>names[f]).filter(Boolean)}} onMountError={e=>onError(e.message)} onBarcodeScanned={r=>{try{onCodes([{value:r.data,format:r.type}])}catch(e){onError((e as Error).message)}}}/>:<View style={{flex:1,justifyContent:'center'}}><Text style={immersive?{color:'#fff',textAlign:'center'}:s.body}>Camera paused.</Text></View>}{immersive?<ScannerCameraControls torch={torch} torchAvailable zoom={(1+zoom*2).toFixed(1)+'×'} top={controlsTop} maxHeight={controlsHeight} right={controlsRight} onTorch={()=>setTorch(!torch)} onZoom={()=>setZoom(v=>v>=1?0:v+.25)}/>:<><Button title={torch?'Turn torch off':'Turn torch on'} secondary icon="zap" onPress={()=>setTorch(!torch)}/><Text style={s.small}>Browser fallback reads individual camera events. Native Android uses simultaneous ML Kit frame detection and tracked boxes.</Text></>}</View>;
}
