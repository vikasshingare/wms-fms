import React,{useCallback,useEffect,useMemo,useRef,useState} from 'react';
import {AppState,Linking,Platform,View,StyleSheet} from 'react-native';
import {useFocusEffect} from 'expo-router';
import {Camera,CameraRef,Frame,useCameraDevice,useCameraPermission,useFrameOutput} from 'react-native-vision-camera';
import {useBarcodeScanner,TargetBarcodeFormat} from 'react-native-vision-camera-barcode-scanner';
import {scheduleOnRN} from 'react-native-worklets';
import {useSharedValue} from 'react-native-reanimated';
import {ScannerCameraControls} from '../components/ScannerCameraControls';
import {Button,Text,C,s} from '../components/ui';
import {barcodeKey,BarcodeTracker,clampRect,Detection} from './core';
import type {ScanCameraProps,CameraScanStats} from './ScanCamera.types';
import {decodedPointToFrame} from './coordinates';
import {FrameDelivery} from './frame-delivery';
const ANDROID_POINTS=Platform.OS==='android';
type CameraCode={value:string;format:string;points:{x:number;y:number}[]};
export function ScanCamera({active,onAvailability,formats,detail,centerOnly,immersive=false,permissionTop=130,controlsTop,controlsHeight,controlsRight,fullScreen=false,advancedControls=false,accepted=[],onCodes,onError,onStats}:ScanCameraProps){
 const device=useCameraDevice('back',{physicalDevices:['wide-angle']}),permission=useCameraPermission();const [focused,setFocused]=useState(true);
 useFocusEffect(useCallback(()=>{setFocused(true);return()=>setFocused(false)},[]));
 const [foreground,setForeground]=useState(AppState.currentState==='active'),[torch,setTorch]=useState(false),[zoom,setZoom]=useState(1),[exposure,setExposure]=useState(0),[started,setStarted]=useState(false),[boxes,setBoxes]=useState<Detection[]>([]),[latency,setLatency]=useState(0);
 const camera=useRef<CameraRef>(null),cameraRunning=useRef(false),delivery=useRef(new FrameDelivery()),tracker=useRef(new BarcodeTracker()),layout=useRef({width:1,height:280}),gate=useRef(false),frames=useSharedValue(0),lastEmptyPublish=useSharedValue(0);
 useEffect(()=>{onAvailability?.(permission.hasPermission&&!!device)},[permission.hasPermission,device,onAvailability]);
 const formatKey=formats.join('|');const barcodeFormats=useMemo(()=>formatKey.split('|') as TargetBarcodeFormat[],[formatKey]);
 const scanner=useBarcodeScanner({barcodeFormats});
 useEffect(()=>{const sub=AppState.addEventListener('change',state=>setForeground(state==='active'));return()=>sub.remove()},[]);
 useEffect(()=>{gate.current=active&&focused&&foreground;if(!gate.current){tracker.current.reset();delivery.current.reset();}return()=>{gate.current=false}},[active,focused,foreground]);
 const receive=useCallback((codes:CameraCode[],stats:CameraScanStats)=>{
  if(!gate.current)return;
  const emit=(values:Detection[])=>{try{onCodes(values)}catch(e){onError((e as Error).message)}};
  const present=()=>{
  const {width,height}=layout.current;const converted:Detection[]=[];
  for(const code of codes){try{const points=code.points.map(p=>camera.current!.convertCameraPointToViewPoint(p));if(!points.length){if(!centerOnly)converted.push({value:code.value,format:code.format});continue;}const xs=points.map(p=>p.x),ys=points.map(p=>p.y),rect=clampRect({x:Math.min(...xs),y:Math.min(...ys),width:Math.max(...xs)-Math.min(...xs),height:Math.max(...ys)-Math.min(...ys)},width,height);if(!rect.width||!rect.height){if(!centerOnly)converted.push({value:code.value,format:code.format});continue;}const cx=rect.x+rect.width/2,cy=rect.y+rect.height/2;if(centerOnly&&(cx<width*.1||cx>width*.9||cy<height*.15||cy>height*.85))continue;converted.push({value:code.value,format:code.format,rect})}catch{if(!centerOnly)converted.push({value:code.value,format:code.format}) /* Decoded identities remain usable without optional preview geometry. */}}
  if(centerOnly)emit(converted);
  const tracked=tracker.current.update(converted,Date.now());setBoxes(tracked);setLatency(stats.decodeMs);onStats?.(stats);
  };
  // ROI consumers need geometry for validation. Full-frame collection never waits for overlays.
  if(centerOnly)present();else delivery.current.deliver(codes.map(code=>({value:code.value,format:code.format})),emit,present);
 },[centerOnly,onCodes,onError,onStats]);
 
 const report=useCallback((message:string)=>{if(!gate.current&&/Camera is not active/i.test(message))return;onError(message.split('\n')[0].slice(0,240))},[onError]);
 const onFrame=useCallback((frame:Frame)=>{
  'worklet';try{
   const now=Date.now();frames.set(frames.get()+1);
   // scanCodes waits for ML Kit on this background runtime, not the UI thread.
   // The media.Image remains alive until scanning AND coordinate copying finish.
   const found=scanner.scanCodes(frame),result:CameraCode[]=[];
   for(const code of found){
    if(!code.rawValue)continue;
    let points:{x:number;y:number}[]=[];
    try{const corners=code.cornerPoints;points=corners.map(p=>frame.convertFramePointToCameraPoint(ANDROID_POINTS?decodedPointToFrame(p,frame.width,frame.height,frame.orientation):p))}catch{/* Optional overlay conversion must never discard a decoded identity. */}
    result.push({value:code.rawValue,format:code.format,points});
   }
   // Every nonempty decoder result is forwarded immediately. Only empty UI telemetry is coalesced.
   if(result.length||now-lastEmptyPublish.get()>=250){lastEmptyPublish.set(now);scheduleOnRN(receive,result,{frames:frames.get(),width:frame.width,height:frame.height,pixelFormat:frame.pixelFormat,orientation:frame.orientation,decoded:result.length,decodeMs:Date.now()-now})}
  }catch(e){scheduleOnRN(report,(e as Error).message||'Camera frame could not be processed')}finally{frame.dispose()}
 },[scanner,frames,lastEmptyPublish,receive,report]);
 const output=useFrameOutput({targetResolution:detail?{width:1920,height:1080}:{width:1280,height:720},pixelFormat:'yuv',enablePhysicalBufferRotation:false,dropFramesWhileBusy:true,onFrame});
 const outputs=useMemo(()=>[output],[output]);
 if(!permission.hasPermission)return <View style={immersive?{flex:1,justifyContent:'flex-start',padding:32,paddingTop:permissionTop,gap:10,alignItems:'flex-start'}:{gap:10}}><Text style={immersive?{color:'#fff',textAlign:'center'}:s.body}>Allow camera access to scan locally. No photos are uploaded or retained.</Text><View style={immersive?{width:'100%',maxWidth:320}:{width:'100%'}}><Button title={permission.canRequestPermission?'Allow camera access':'Open camera permission settings'} icon="camera" onPress={()=>{if(permission.canRequestPermission)void permission.requestPermission().then(ok=>{if(!ok)onError('Camera access denied. Manual entry is still available.')}).catch(e=>onError(e.message));else void Linking.openSettings()}}/></View></View>;
 if(!device)return <View style={immersive?{flex:1,padding:32,paddingTop:permissionTop}:{}}><Text accessibilityRole="alert" style={{color:immersive?'#EBD2A1':C.red,maxWidth:320}}>No rear camera is available. Use manual barcode entry.</Text></View>;
 const acceptedKeys=new Set(accepted.map(barcodeKey));
 const quickControls=<View style={styles.controls}><View style={{flex:1}}><Button title={torch?'Torch off':'Torch on'} icon="zap" secondary disabled={!device.hasTorch} onPress={()=>setTorch(!torch)}/></View><View style={{flex:1}}><Button title={`Zoom ${zoom.toFixed(1)}×`} icon="zoom-in" secondary onPress={()=>setZoom(current=>current>=Math.min(3,device.maxZoom)?1:Math.min(current+.5,3,device.maxZoom))}/></View></View>;
 return <View style={fullScreen?{flex:1,backgroundColor:'#111'}:{gap:10}}><View style={[styles.preview,fullScreen&&{flex:1,height:undefined,borderRadius:0}]} onLayout={e=>{layout.current=e.nativeEvent.layout;if(cameraRunning.current&&active&&focused&&foreground&&device.supportsFocusMetering)void camera.current?.focusTo({x:layout.current.width/2,y:layout.current.height/2},{responsiveness:'snappy',adaptiveness:'continuous'}).catch(e=>report(e.message))}}><Camera ref={camera} style={StyleSheet.absoluteFill} device={device} resizeMode={immersive?"cover":"contain"} isActive={active&&focused&&foreground} outputs={outputs} zoom={started&&active&&focused&&foreground?Math.max(device.minZoom,Math.min(device.maxZoom,zoom)):undefined} torchMode={started&&active&&focused&&foreground&&device.hasTorch?(torch?'on':'off'):undefined} exposure={started&&active&&focused&&foreground&&device.supportsExposureBias?Math.max(device.minExposureBias,Math.min(device.maxExposureBias,exposure)):undefined} enableNativeTapToFocusGesture={device.supportsFocusMetering} onStarted={()=>{cameraRunning.current=true;setStarted(true);if(device.supportsFocusMetering&&layout.current.width>1)void camera.current?.focusTo({x:layout.current.width/2,y:layout.current.height/2},{responsiveness:'snappy',adaptiveness:'continuous'}).catch(e=>report(e.message))}} onStopped={()=>{cameraRunning.current=false;setStarted(false)}} onError={e=>report(e.message)}/><View pointerEvents="none" style={StyleSheet.absoluteFill}>{centerOnly&&<View style={styles.region}/>} {boxes.filter(box=>box.rect).map(box=><View key={box.trackId} style={[styles.box,{left:box.rect?.x,top:box.rect?.y,width:box.rect?.width,height:box.rect?.height,borderColor:acceptedKeys.has(barcodeKey(box.value))?'#37E39A':'#CEACFF'}]}><Text numberOfLines={1} style={styles.boxLabel}>{box.value}</Text></View>)}</View></View>{immersive?<ScannerCameraControls torch={torch} torchAvailable={device.hasTorch} zoom={zoom.toFixed(1)+'×'} top={controlsTop} maxHeight={controlsHeight} right={controlsRight} onTorch={()=>setTorch(!torch)} onZoom={()=>setZoom(current=>current>=Math.min(3,device.maxZoom)?1:Math.min(current+.5,3,device.maxZoom))} exposure={advancedControls&&device.supportsExposureBias?exposure.toFixed(1)+' EV':undefined} onExposure={advancedControls&&device.supportsExposureBias?()=>setExposure(value=>value===0?Math.min(1,device.maxExposureBias):value>0?Math.max(-1,device.minExposureBias):0):undefined} focusAvailable={started&&device.supportsFocusMetering} onFocus={advancedControls?()=>void camera.current?.focusTo({x:layout.current.width/2,y:layout.current.height/2},{responsiveness:'snappy',adaptiveness:'continuous'}).catch(e=>onError(e.message)):undefined}/>:fullScreen?<View style={{position:'absolute',bottom:12,left:12,right:12}}>{quickControls}{advancedControls&&<><Button title={`Exposure ${exposure>0?"+":""}${exposure.toFixed(1)} EV`} icon="sun" secondary disabled={!device.supportsExposureBias} onPress={()=>setExposure(value=>value===0?Math.min(1,device.maxExposureBias):value>0?Math.max(-1,device.minExposureBias):0)}/><Button title="Focus scan area" icon="crosshair" secondary disabled={!started||!device.supportsFocusMetering} onPress={()=>void camera.current?.focusTo({x:layout.current.width/2,y:layout.current.height/2},{responsiveness:'snappy',adaptiveness:'continuous'}).catch(e=>onError(e.message))}/></>}</View>:<><Text style={s.small}>{active&&foreground?'ML Kit multi-code scanning':'Camera paused'} · {boxes.length} readable labels · Decode {latency} ms</Text>{quickControls}<Button title={`Exposure ${exposure>0?"+":""}${exposure.toFixed(1)} EV`} icon="sun" secondary disabled={!device.supportsExposureBias} onPress={()=>setExposure(value=>value===0?Math.min(1,device.maxExposureBias):value>0?Math.max(-1,device.minExposureBias):0)}/><Button title="Focus scan area" icon="crosshair" secondary disabled={!started||!device.supportsFocusMetering} onPress={()=>void camera.current?.focusTo({x:layout.current.width/2,y:layout.current.height/2},{responsiveness:'snappy',adaptiveness:'continuous'}).catch(e=>onError(e.message))}/><Text style={s.small}>Tap the preview to focus. Keep labels steady with clear margins. Move Data Matrix labels through the camera center. Zoom cannot recover missing print detail.</Text></>}</View>;
}
const styles=StyleSheet.create({preview:{height:280,overflow:'hidden',borderRadius:16,backgroundColor:'#111'},region:{position:'absolute',left:'10%',top:'15%',width:'80%',height:'70%',borderWidth:1,borderStyle:'dashed',borderColor:'#FFFFFFA0',borderRadius:10},box:{position:'absolute',borderWidth:2,borderRadius:3},boxLabel:{position:'absolute',top:-22,left:0,color:'#fff',backgroundColor:'#15153ECC',fontSize:12,padding:2,maxWidth:160},controls:{flexDirection:'row',gap:10}});
