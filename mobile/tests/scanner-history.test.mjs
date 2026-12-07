import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createRequire} from 'node:module';
import vm from 'node:vm';
const require=createRequire(new URL('../package.json',import.meta.url)),ts=require('typescript');
function fixture(){
 const data=new Map();const storage={getItem:async k=>data.get(k)??null,setItem:async(k,v)=>{if(Buffer.byteLength(v)>1024*1024)throw Error('Per-entry size limit');data.set(k,v)},removeItem:async k=>data.delete(k),multiGet:async keys=>keys.map(k=>[k,data.get(k)??null]),multiSet:async rows=>{for(const[k,v]of rows)await storage.setItem(k,v)},multiRemove:async keys=>{for(const k of keys)data.delete(k)}};
 const module={exports:{}};const code=ts.transpileModule(readFileSync(new URL('../src/scanning/history.ts',import.meta.url),'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS}}).outputText;
 vm.runInNewContext(code,{module,exports:module.exports,require:name=>name==='@react-native-async-storage/async-storage'?{__esModule:true,default:storage}:{APP_ID:'wms'},Promise,Date,Map,Set,encodeURIComponent});return {...module.exports,data};
}
const record=(id,count=1)=>({id,label:'Scan',mode:'UNIQUE',updatedAt:'t',entries:Array.from({length:count},(_,i)=>({value:String(i).padStart(100,'0'),format:'code-128',quantity:1,firstRead:'2026-11-29T00:00:00Z',lastRead:'2026-11-29T00:00:00Z'}))});
test('large scan histories use bounded individual records and retain the latest ten',async()=>{const f=fixture();for(let i=0;i<11;i++)await f.saveScanHistory(1,record(String(i),1000));const rows=await f.scanHistory(1);assert.equal(rows.length,10);assert.equal(rows[0].id,'10');assert.equal(rows[9].id,'1');assert.equal(rows[0].entries[0].value.length,100);assert.equal([...f.data.keys()].filter(k=>k.includes('.session.')).length,10);assert.ok([...f.data.values()].every(v=>Buffer.byteLength(v)<1024*1024))});
test('legacy history migrates without sharing records between users',async()=>{const f=fixture();f.data.set('wms.scans.v1.1',JSON.stringify([record('old')]));assert.equal((await f.scanHistory(1))[0].id,'old');await Promise.all([f.saveScanHistory(1,record('new')),f.saveScanHistory(2,record('other'))]);assert.equal((await f.scanHistory(1)).map(r=>r.id).join(','),'new,old');assert.equal((await f.scanHistory(2)).map(r=>r.id).join(','),'other');assert.equal(f.data.has('wms.scans.v1.1'),false)});
