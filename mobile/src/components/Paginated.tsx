import React,{useState} from 'react';
import {View} from 'react-native';
import {Button,Text,C} from './ui';
import {SearchableSelect} from './SearchableSelect';
import {pageWindow} from '../lib/pagination';

type PaginationProps<T>={items:readonly T[];children:(rows:T[])=>React.ReactNode;label?:string;resetKey?:string;initialSize?:number};
export function Paginated<T>({initialSize=10,...props}:PaginationProps<T>){
 const [size,setSize]=useState(initialSize);
 // A new query or page size starts a new page selection, retaining the chosen size.
 return <PageRows {...props} key={JSON.stringify([props.resetKey||'',size])} size={size} onSize={setSize}/>;
}
function PageRows<T>({items,children,label='Records',size,onSize}:Omit<PaginationProps<T>,'initialSize'>&{size:number;onSize:(size:number)=>void}){
 const [page,setPage]=useState(1);
 const window=pageWindow(items.length,page,size);
 return <View style={{gap:14}}>{children(items.slice(window.start,window.end))}{items.length>0&&<View accessibilityLabel={`${label} pagination`} style={{gap:10,paddingVertical:14,borderTopWidth:1,borderTopColor:C.line}}><Text accessibilityLiveRegion="polite" style={{color:C.muted,fontSize:12}}>{window.start+1}–{window.end} of {window.total} · Page {window.page} of {window.pages}</Text><View style={{flexDirection:'row',gap:10}}><View style={{flex:1}}><Button title="Previous" secondary disabled={window.page===1} onPress={()=>setPage(window.page-1)}/></View><View style={{flex:1}}><Button title="Next" secondary disabled={window.page===window.pages} onPress={()=>setPage(window.page+1)}/></View></View><SearchableSelect label={`${label}: rows per page`} value={String(size)} options={[...new Set([size,10,25,50])].sort((a,b)=>a-b).map(n=>({value:String(n),label:String(n)}))} onChange={value=>onSize(Number(value))}/></View>}</View>;
}
