import React,{useState} from 'react';
import {Modal,Pressable,View,StyleSheet,ScrollView} from 'react-native';
import {SafeAreaView} from 'react-native-safe-area-context';
import {router} from 'expo-router';
import {Screen,Header,Text,Button,Icon,C} from './ui';
import {useStore} from '../lib/store';
const links=[['Warehouse home','home','/warehouse-home'],['Inbound manifests','download','/warehouse-inbound'],['Scan & put away','maximize','/warehouse-putaway'],['Pallet / bin inventory','layers','/warehouse-inventory'],['Outbound pick & ship','truck','/warehouse-outbound']] as const;
export function WarehouseScreen({title,subtitle,children,back=true}:{title:string;subtitle?:string;children:React.ReactNode;back?:boolean}){
 const [open,setOpen]=useState(false);const {user,logout}=useStore();
 return <><Screen header={<Header title={title} subtitle={subtitle} back={back} right={<Pressable accessibilityRole="button" accessibilityLabel="Open warehouse menu" onPress={()=>setOpen(true)} style={{padding:10}}><Icon name="menu" color="#fff"/></Pressable>}/>}>{children}</Screen><Modal visible={open} transparent animationType="fade" onRequestClose={()=>setOpen(false)}><View style={styles.overlay}><Pressable accessibilityRole="button" accessibilityLabel="Close warehouse menu" style={StyleSheet.absoluteFill} onPress={()=>setOpen(false)}/><SafeAreaView style={styles.drawer}><ScrollView contentContainerStyle={{flexGrow:1,gap:14}}><Text accessibilityRole="header" style={{fontSize:26,fontWeight:'700',color:C.purple}}>WMS</Text><Text style={{color:C.muted,marginBottom:20}}>{user?.name}</Text>{links.map(([label,icon,path])=><Button key={path} title={label} icon={icon} secondary onPress={()=>{setOpen(false);router.push(path)}}/>)}<View style={{flex:1}}/><Button title="Close menu" secondary onPress={()=>setOpen(false)}/><Button title="Sign out" secondary onPress={()=>{setOpen(false);void logout()}}/></ScrollView></SafeAreaView></View></Modal></>;
}
const styles=StyleSheet.create({overlay:{flex:1,backgroundColor:'#090d3b88'},drawer:{width:'88%',maxWidth:340,height:'100%',padding:20,gap:14,backgroundColor:C.bg}});
