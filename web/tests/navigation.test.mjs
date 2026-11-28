import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';
const source=readFileSync(new URL('../src/application.js',import.meta.url),'utf8').replaceAll('import.meta.env','env').replaceAll('export const ','const ').replaceAll('export function ','function ');
function routes(app,hash=''){
 const context={env:{VITE_APP_ID:app,PROD:true},location:{hash,hostname:'localhost',pathname:app==='wms'?'/wms/':'/service360/',search:'?view=admin'}};
 vm.runInNewContext(source+'; result={APP_PAGES,initialPage,pageUrl};',context);
 return context.result;
}
test('WMS permits the shared target of both carton mapping buttons',()=>{assert.ok(routes('wms').APP_PAGES.has('putaway-mapping'))});
test('the mapping page opens from its direct URL and after refresh',()=>{assert.equal(routes('wms','#putaway-mapping').initialPage(),'putaway-mapping')});
test('Service360 does not expose WMS mapping routes',()=>{assert.equal(routes('service360','#putaway-mapping').initialPage(),'dashboard')});
test('unknown routes still fall back to dashboard',()=>{assert.equal(routes('wms','#missing').initialPage(),'dashboard')});

for(const app of ['wms','service360']){
 for(const page of routes(app).APP_PAGES){
  test(app+' retains '+page+' after menu navigation and refresh',()=>{
   const url=routes(app).pageUrl(page);
   assert.equal(url,'/'+app+'/?view=admin#'+page);
   assert.equal(routes(app,url.slice(url.indexOf('#'))).initialPage(),page);
  });
 }
 test(app+' ignores unsupported navigation',()=>assert.equal(routes(app).pageUrl('missing'),null));
}
