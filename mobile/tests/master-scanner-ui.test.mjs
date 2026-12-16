import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createRequire} from 'node:module';
import vm from 'node:vm';
const require=createRequire(new URL('../package.json',import.meta.url)),ts=require('typescript');
function load(file,deps={}){const module={exports:{}};vm.runInNewContext(ts.transpileModule(readFileSync(new URL(file,import.meta.url),'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS}}).outputText,{module,exports:module.exports,Date,Map,Set,require:name=>deps[name]});return module.exports;}
const core=load('../src/scanning/core.ts');
const {BarcodeCollection}=load('../src/scanning/collection.ts',{'./core':core});
const labels=load('../src/lib/putaway-labels.ts');
const {submitScanSession}=load('../src/scanning/submit-session.ts',{'../lib/putaway-labels':labels});
const {masterScannerLayout}=load('../src/scanning/master-layout.ts');
const add=(s,values)=>s.add(values.map(value=>({value,format:'code-128'})));
// Software vectors; these are not camera decoding or physical Android tests.
test('master submission respects latest selections and duplicates never restore a deselected candidate',async()=>{const s=new BarcodeCollection();add(s,['A','B']);s.toggle('B');add(s,['B','C']);let values;await submitScanSession(s,'',[],[],undefined,v=>{values=Array.from(v)},()=>{},true);assert.deepEqual(values,['A','C']);assert.equal(s.snapshot().length,0)});
test('all unselected blocks submission and retains collection',async()=>{const s=new BarcodeCollection();add(s,['A']);s.deselectAll();await assert.rejects(()=>submitScanSession(s,'',[],[],undefined,()=>assert.fail('validation must not run'),()=>{},true),/Scan or enter/);assert.equal(s.snapshot().length,1)});
test('validation rejection retains values and selection without success handoff',async()=>{const s=new BarcodeCollection();add(s,['A','B']);s.toggle('B');let handoffs=0;await assert.rejects(()=>submitScanSession(s,'',[],[],undefined,()=>{throw Error('No pending master')},()=>handoffs++,true),/No pending master/);assert.equal(handoffs,0);assert.deepEqual(Array.from(s.selected()),['A']);assert.equal(s.snapshot().length,2)});
test('explicit pending manual value is selected after unselect all and flushed before validation',async()=>{const s=new BarcodeCollection();add(s,['A']);s.deselectAll();let values;await submitScanSession(s,'000B',[],[],undefined,v=>{values=Array.from(v)},()=>{},true);assert.deepEqual(values,['000B'])});
test('non-master default still submits all collected values without changing its workflow',async()=>{const s=new BarcodeCollection();add(s,['A','B']);s.deselectAll();let values;await submitScanSession(s,'',[],[],2,v=>{values=Array.from(v)},()=>{});assert.deepEqual(values,['A','B'])});
test('bulk selection and clear reset retained selections and auto-collection',()=>{const s=new BarcodeCollection();add(s,['A','B']);s.deselectAll();add(s,['C']);assert.equal(s.selected().length,0);s.selectAll();assert.equal(s.selected().length,3);s.clear();add(s,['0001']);assert.deepEqual(Array.from(s.selected()),['0001'])});
for(const [w,h,t,b] of [[320,568,0,0],[390,844,54,34],[844,390,0,21],[768,1024,24,20]])test(`responsive scanner geometry stays within ${w}x${h} safe bounds`,()=>{const l=masterScannerLayout(w,h,t,b);assert.ok(l.panelWidth<=w-32);assert.ok(l.panelHeight<h-t-b-140);assert.ok(l.frameHeight>=40);assert.ok(l.controlsTop>t+60);assert.ok(l.permissionTop<l.controlsTop+100)});
