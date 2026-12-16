import React from 'react';
import {Pressable,ScrollView,StyleSheet} from 'react-native';
import {Icon,Text} from './ui';
type Props={torch:boolean;torchAvailable:boolean;zoom:string;onTorch:()=>void;onZoom:()=>void;top?:number;maxHeight?:number;right?:number;exposure?:string;onExposure?:()=>void;onFocus?:()=>void;focusAvailable?:boolean};
/** Presentation only: device state and actions remain owned by ScanCamera. */
export function ScannerCameraControls(p:Props){return <ScrollView keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false} contentContainerStyle={{gap:8}} style={[styles.root,{top:p.top??180,right:p.right??16,maxHeight:p.maxHeight}]}>
 <CameraAction icon="zap" title="Torch" label={p.torch?'Turn torch off':'Turn torch on'} active={p.torch} disabled={!p.torchAvailable} onPress={p.onTorch}/>
 <CameraAction icon="zoom-in" title={p.zoom} label={'Zoom '+p.zoom} onPress={p.onZoom}/>
 {p.onExposure&&<CameraAction icon="sun" title={p.exposure||'Exposure'} label={'Exposure '+p.exposure} onPress={p.onExposure}/>}
 {p.onFocus&&<CameraAction icon="crosshair" title="Focus" label="Focus scan area" disabled={!p.focusAvailable} onPress={p.onFocus}/>}
 </ScrollView>}
function CameraAction({icon,title,label,onPress,disabled=false,active=false}:{icon:string;title:string;label:string;onPress:()=>void;disabled?:boolean;active?:boolean}){return <Pressable accessibilityRole="button" accessibilityLabel={label} accessibilityState={{disabled,selected:active}} disabled={disabled} onPress={onPress} style={({pressed})=>[styles.button,active&&styles.active,disabled&&{opacity:.35},pressed&&{opacity:.7}]}><Icon name={icon} size={19} color={active?'#C7B3FF':'#fff'}/><Text style={styles.label}>{title}</Text></Pressable>}
const styles=StyleSheet.create({root:{position:'absolute'},button:{minWidth:50,minHeight:52,padding:8,borderRadius:16,alignItems:'center',justifyContent:'center',gap:4,backgroundColor:'#090D3BCC',borderWidth:1,borderColor:'#FFFFFF26'},active:{backgroundColor:'#5825E8CC',borderColor:'#B99AFF'},label:{color:'#fff',fontSize:10,fontWeight:'600'}});
