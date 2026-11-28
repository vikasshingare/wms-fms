import React,{useState} from 'react';
import {View} from 'react-native';
import {Button,Text,C} from './ui';
import {SearchableSelect} from './SearchableSelect';
import {pageWindow} from '../lib/pagination';

export function Paginated<T>({items,children,label='Records',resetKey='',initialSize=10}:{items:readonly T[];children:(rows:T[])=>React.ReactNode;label?:string;resetKey?:string;initialSize?:number}){
 const [state,setState]=useState({page:1,size:initialSize,key:resetKey});
 const window=pageWindow(items.length,state.key===resetKey?state.page:1,state.size);
 const move=(page:number)=>setState({...state,page,key:resetKey});
 return <View style={{gap:14}}>{children(items.slice(window.start,window.end))}{items.length>0&&<View accessibilityLabel={`${label} pagination`} style={{gap:10,paddingVertical:14,borderTopWidth:1,borderTopColor:C.line}}><Text accessibilityLiveRegion="polite" style={{color:C.muted,fontSize:12}}>{window.start+1}–{window.end} of {window.total} · Page {window.page} of {window.pages}</Text><View style={{flexDirection:'row',gap:10}}><View style={{flex:1}}><Button title="Previous" secondary disabled={window.page===1} onPress={()=>move(window.page-1)}/></View><View style={{flex:1}}><Button title="Next" secondary disabled={window.page===window.pages} onPress={()=>move(window.page+1)}/></View></View><SearchableSelect label={`${label}: rows per page`} value={String(state.size)} options={[10,25,50].map(n=>({value:String(n),label:String(n)}))} onChange={value=>setState({size:Number(value),page:1,key:resetKey})}/></View>}</View>;
}
