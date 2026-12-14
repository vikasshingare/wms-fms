import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createRequire} from 'node:module';
import vm from 'node:vm';
const require=createRequire(new URL('../package.json',import.meta.url)),ts=require('typescript');
function load(file,deps={}){const module={exports:{}};vm.runInNewContext(ts.transpileModule(readFileSync(new URL(file,import.meta.url),'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS}}).outputText,{module,exports:module.exports,Date,Map,Set,require:name=>deps[name]});return module.exports;}
const core=load('../src/scanning/core.ts');
const {BarcodeCollection}=load('../src/scanning/collection.ts',{'./core':core});
const code=value=>({value,format:'code-128'});
// Software vectors only. These do NOT measure a camera or decoder.
for(const n of [1,5,10,20,21,30,40,50,75,250])test(`collection retains ${n} exact values across overlapping result batches`,()=>{
 const session=new BarcodeCollection(false,1000,0),values=Array.from({length:n},(_,i)=>`000Serial${i}`);
 for(let i=0;i<n;i+=7){session.add(values.slice(Math.max(0,i-2),i+7).map(code),i+1);session.add([],i+2);}
 assert.equal(session.snapshot().length,n);assert.deepEqual(Array.from(session.selected()),values);
});
test('selection survives repeats and new results; deselect all disables new auto-selection',()=>{
 const s=new BarcodeCollection();s.add(['000A','000B'].map(code));s.toggle('000A');s.add(['000A','000B','000C'].map(code));assert.deepEqual(Array.from(s.selected()),['000B','000C']);
 s.deselectAll();s.add([code('000D')]);assert.equal(s.selected().length,0);s.selectAll();assert.equal(s.selected().length,4);assert.equal(s.metrics().duplicatesPrevented,2);
});
test('one-master selection retains all candidates without truncating identity',()=>{
 const s=new BarcodeCollection(true);s.add(['000a','000A','Long-complete-serial-123456789'].map(code));assert.equal(s.snapshot().length,3);assert.deepEqual(Array.from(s.selected()),['000a']);s.toggle('000A');assert.deepEqual(Array.from(s.selected()),['000A']);
});
test('clear resets collection, counters and subsequent capture',()=>{
 const s=new BarcodeCollection(false,1000,0);s.add([code('A'),code('A')],10);s.clear(20);assert.equal(s.metrics(25).unique,0);assert.equal(s.metrics(25).duplicatesPrevented,0);s.add([code('A')],30);assert.equal(s.metrics(40).meanNewCameraReadMs,10);
});
test('session capacity rejects excess without evicting previous values; invalid values excluded',()=>{
 const s=new BarcodeCollection(false,2);s.add([code(''),code('A\u0000B'),code('0001'),code('0002')]);assert.equal(s.metrics().invalid,2);assert.throws(()=>s.add([code('0003')]),/Session holds/);assert.deepEqual(Array.from(s.selected()),['0001','0002']);
});
test('diagnostic export distinguishes manual input and selections from camera reads',()=>{
 const s=new BarcodeCollection(false,1000,0);s.add([code('0001'),code('0001')],10);s.add([code('=manual')],20,'manual');s.toggle('0001');const csv=s.csv('test',40);assert.match(csv,/duplicates_prevented/);assert.match(csv,/'=manual/);assert.match(csv,/"false","camera"/);assert.equal(s.metrics(40).cameraUnique,1);
});

const {FrameDelivery}=load('../src/scanning/frame-delivery.ts');
for(const count of [21,50])test(`all ${count} decoded batches arrive immediately despite coalesced overlay updates`,()=>{
 const session=new BarcodeCollection(),delivery=new FrameDelivery(),events=[];let paints=0;
 for(let i=0;i<count;i++)delivery.deliver([code(`000P${i}`)],values=>{session.add(values);events.push('decode')},()=>{paints++;events.push('paint')},i);
 assert.equal(session.snapshot().length,count);assert.equal(paints,1);assert.equal(events[0],'decode');assert.equal(events[1],'paint');
 delivery.deliver([code('000P0')],values=>session.add(values),()=>paints++,101);assert.equal(paints,2);assert.equal(session.snapshot().length,count);assert.equal(session.metrics().duplicatesPrevented,1);
 delivery.reset();delivery.deliver([],()=>{},()=>paints++,102);assert.equal(paints,3);
});
