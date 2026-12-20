// Build-time compatibility for Expo's Android package refactor on Windows.
// Expo passes path.join() paths to tinyglobby, whose patterns require forward
// slashes. Normalize patterns in this process; do not modify dependencies or
// generated native source. This file is loaded only during local CNG prebuild.
if(process.platform==='win32'){
 const Module=require('node:module'),load=Module._load,wrapped=new WeakMap();
 Module._load=function(name,parent,isMain){const value=load.call(this,name,parent,isMain);if(name!=='tinyglobby')return value;if(wrapped.has(value))return wrapped.get(value);const normalize=p=>Array.isArray(p)?p.map(normalize):typeof p==='string'?p.replaceAll('\\','/'):p;const proxy=new Proxy(value,{get(target,key){if(key==='glob'||key==='globSync')return(patterns,...rest)=>target[key](normalize(patterns),...rest);return target[key];}});wrapped.set(value,proxy);return proxy;};
}
