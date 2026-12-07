import AsyncStorage from '@react-native-async-storage/async-storage';
import {APP_ID} from '../lib/application';
import type {ScanEntry} from './core';
export type ScanHistory={id:string;label:string;updatedAt:string;mode:'UNIQUE'|'COUNT';entries:ScanEntry[]};
const legacyKey=(user:number)=>`${APP_ID}.scans.v1.${user}`;
const indexKey=(user:number)=>`${APP_ID}.scans.v2.${user}.index`;
const sessionKey=(user:number,id:string)=>`${APP_ID}.scans.v2.${user}.session.${encodeURIComponent(id)}`;
let writes:Promise<unknown>=Promise.resolve();
function sessions(text:string):ScanHistory[]{
 const data=JSON.parse(text);if(!Array.isArray(data))throw Error('Saved scan history is invalid');
 return data.filter(s=>s&&typeof s.id==='string'&&Array.isArray(s.entries)).slice(0,10);
}
function ids(text:string):string[]{
 const data=JSON.parse(text);if(!Array.isArray(data)||data.some(id=>typeof id!=='string'))throw Error('Saved scan index is invalid');
 return [...new Set<string>(data)].slice(0,10);
}
export async function scanHistory(user:number):Promise<ScanHistory[]>{
 const index=await AsyncStorage.getItem(indexKey(user));
 if(index===null){const old=await AsyncStorage.getItem(legacyKey(user));return old?sessions(old):[];}
 const keys=ids(index).map(id=>sessionKey(user,id));if(!keys.length)return [];
 const records=await AsyncStorage.multiGet(keys);
 return records.flatMap(([,value])=>value?sessions(`[${value}]`):[]);
}
/** Separate records keep 10 x 1,000 labels below Android's per-entry storage limit. */
export function saveScanHistory(user:number,session:ScanHistory){
 const snapshot=JSON.parse(JSON.stringify(session)) as ScanHistory;
 const task=writes.catch(()=>{}).then(async()=>{
  const index=await AsyncStorage.getItem(indexKey(user));let previous:string[];
  if(index===null){
   const old=await AsyncStorage.getItem(legacyKey(user));const history=old?sessions(old):[];
   if(history.length)await AsyncStorage.multiSet(history.map(item=>[sessionKey(user,item.id),JSON.stringify(item)]));
   previous=history.map(item=>item.id);
  }else previous=ids(index);
  const selected=[snapshot.id,...previous.filter(id=>id!==snapshot.id)].slice(0,10);
  // Write the record before publishing its index, so readers never see an unfinished record.
  await AsyncStorage.setItem(sessionKey(user,snapshot.id),JSON.stringify(snapshot));
  await AsyncStorage.setItem(indexKey(user),JSON.stringify(selected));
  const expired=previous.filter(id=>!selected.includes(id)).map(id=>sessionKey(user,id));
  if(expired.length)await AsyncStorage.multiRemove(expired);
  if(index===null)await AsyncStorage.removeItem(legacyKey(user));
 });writes=task;return task;
}
