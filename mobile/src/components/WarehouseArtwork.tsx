import React from 'react';
import {Image,StyleSheet,View,ImageSourcePropType} from 'react-native';
import {LinearGradient} from 'expo-linear-gradient';
import {Icon,Text} from './ui';
export const warehouseImages={receiving:require('../../assets/warehouse/receiving.png'),storage:require('../../assets/warehouse/storage.png'),dispatch:require('../../assets/warehouse/dispatch.png')};
export function WarehouseArtwork({source,children,style}:{source:ImageSourcePropType;children?:React.ReactNode;style?:any}){
 return <View style={[styles.frame,style]}><View pointerEvents="none" style={StyleSheet.absoluteFill}><Image accessible={false} source={source} resizeMode="cover" style={[StyleSheet.absoluteFill,{width:"100%",height:"100%"}]}/><LinearGradient pointerEvents="none" colors={['#0C1038E8','#191746A6','#1D17472B']} start={{x:0,y:1}} end={{x:1,y:0}} style={StyleSheet.absoluteFill}/></View>{children}</View>;
}
export function WarehouseHero({title,description,process='storage',eyebrow='WAREHOUSE OPERATIONS'}:{title:string;description?:string;process?:keyof typeof warehouseImages;eyebrow?:string}){
 return <WarehouseArtwork source={warehouseImages[process]} style={styles.hero}><View style={styles.kicker}><Icon name={process==='receiving'?'download':process==='dispatch'?'truck':'box'} color="#D5C4FF" size={13}/><Text style={styles.eyebrow}>{eyebrow}</Text></View><Text accessibilityRole="header" style={styles.title}>{title}</Text>{description?<Text style={styles.description}>{description}</Text>:null}</WarehouseArtwork>;
}
const styles=StyleSheet.create({frame:{overflow:'hidden',borderRadius:22,backgroundColor:'#111537'},hero:{minHeight:156,padding:22,justifyContent:'flex-end',gap:10},kicker:{flexDirection:'row',alignItems:'center',gap:7},eyebrow:{fontSize:12,fontWeight:'700',letterSpacing:1.7,color:'#DDD3FF'},title:{fontSize:27,fontWeight:'800',letterSpacing:-.8,color:'#fff',maxWidth:310},description:{fontSize:13,lineHeight:20,color:'#E7E3F6',maxWidth:310}});