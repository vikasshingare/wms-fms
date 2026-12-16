import React,{useEffect,useRef,useState} from 'react';
import {Redirect,router,useLocalSearchParams} from 'expo-router';
import {ProductSerialScanner} from '../components/ProductSerialScanner';
import {productScannerLaunch} from '../scanning/product-navigation';
import {useStore} from '../lib/store';
import {canPutAway} from '../lib/types';
export default function WarehouseProductScanner(){
 const {sessionId}=useLocalSearchParams<{sessionId?:string}>(),{token,user}=useStore();
 const [launch]=useState(()=>productScannerLaunch(sessionId||'',Number(user?.id)));
 const mounted=useRef(true);
 useEffect(()=>{mounted.current=true;return()=>{mounted.current=false;void Promise.resolve().then(()=>{if(!mounted.current)launch?.close()})}},[launch]);
 if(!token)return <Redirect href="/login"/>;
 if(!canPutAway(user)||!launch||launch.id!==sessionId||launch.state==='closed'||launch.userId!==Number(user?.id))return <Redirect href="/warehouse-putaway"/>;
 const close=()=>{if(launch.close())router.back()};
 return <ProductSerialScanner session={launch.session} onSubmit={launch.accept} onClose={close} onCompleted={close}/>;
}
