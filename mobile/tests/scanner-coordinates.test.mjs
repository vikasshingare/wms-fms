import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createRequire} from 'node:module';
import vm from 'node:vm';
const require=createRequire(new URL('../package.json',import.meta.url)),ts=require('typescript'),module={exports:{}};
vm.runInNewContext(ts.transpileModule(readFileSync(new URL('../src/scanning/coordinates.ts',import.meta.url),'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS}}).outputText,{module,exports:module.exports});
const {decodedPointToFrame}=module.exports,plain=value=>JSON.parse(JSON.stringify(value));
// Known ML Kit upright-image coordinates for a 640 x 480 raw buffer.
for(const [orientation,point,corner] of [
 ['up',{x:100,y:200},{x:640,y:480}],
 ['left',{x:280,y:100},{x:0,y:640}],
 ['down',{x:540,y:280},{x:0,y:0}],
 ['right',{x:200,y:540},{x:480,y:0}],
])test(`Android ${orientation} barcode coordinates return to the original buffer`,()=>{
 assert.deepEqual(plain(decodedPointToFrame(point,640,480,orientation)),{x:100,y:200});
 assert.deepEqual(plain(decodedPointToFrame(corner,640,480,orientation)),{x:640,y:480});
});
