export type Rect={x:number;y:number;width:number;height:number};
export type Detection={value:string;format:string;rect?:Rect;trackId?:number;hits?:number};
export type ScanEntry={value:string;format:string;quantity:number;firstRead:string;lastRead:string};
export const formats=['code-128','code-39','ean-13','ean-8','upc-a','upc-e','qr-code','data-matrix'] as const;
export const barcodeKey=(value:string)=>value.trim().toUpperCase();
export function validBarcode(value:string){const text=value.trim();if(!text||text.length>100||/[\x00-\x1f\x7f]/.test(text))throw Error('Barcode must contain 1–100 printable characters');return text;}
export function clampRect(r:Rect,width:number,height:number,margin=0):Rect{
 const x=Math.min(width,Math.max(0,r.x-margin)),y=Math.min(height,Math.max(0,r.y-margin));
 return {x,y,width:Math.max(0,Math.min(width,r.x+r.width+margin)-x),height:Math.max(0,Math.min(height,r.y+r.height+margin)-y)};
}
function overlap(a:Rect,b:Rect){const area=Math.max(0,Math.min(a.x+a.width,b.x+b.width)-Math.max(a.x,b.x))*Math.max(0,Math.min(a.y+a.height,b.y+b.height)-Math.max(a.y,b.y));return area/(a.width*a.height+b.width*b.height-area||1);}
type Track=Detection&{trackId:number;hits:number;seen:number};
/** Lightweight observation association, not physical-item identity or SORT. */
export class BarcodeTracker{
 private tracks:Track[]=[];private next=1;
 update(codes:Detection[],now:number):Track[]{
  const previous=this.tracks.filter(t=>now-t.seen<900),used=new Set<number>();
  const current=codes.slice(0,100).map(code=>{
   const match=previous.filter(t=>!used.has(t.trackId)&&t.value===code.value&&t.format===code.format&&(!code.rect||!t.rect||overlap(t.rect,code.rect)>.15)).sort((a,b)=>(code.rect&&b.rect?overlap(b.rect,code.rect):0)-(code.rect&&a.rect?overlap(a.rect,code.rect):0))[0];
   if(match)used.add(match.trackId);
   const rect=code.rect&&match?.rect?Object.fromEntries((['x','y','width','height'] as const).map(k=>[k,match.rect![k]*.5+code.rect![k]*.5])) as Rect:code.rect;
   return {...code,rect,trackId:match?.trackId||this.next++,hits:(match?.hits||0)+1,seen:now};
  });this.tracks=[...current,...previous.filter(t=>!used.has(t.trackId))].slice(0,200);return current;
 }
 reset(){this.tracks=[];}
}
export type ScanOutcome={status:'accepted'|'duplicate'|'rejected';value:string;error?:string};
/** A single validation lane prevents races between camera, paste and manual entry. */
export class ScanQueue{
 private accepted=new Set<string>();private pending=new Map<string,Promise<ScanOutcome>>();private tail:Promise<unknown>=Promise.resolve();private closed=false;
 constructor(private validate:(value:string)=>boolean|void|Promise<boolean|void>,private accept:(code:Detection)=>void,private limit=1000){}
 enqueue(code:Detection):Promise<ScanOutcome>{
  if(this.closed)return Promise.resolve({status:"rejected",value:code.value,error:"Scanning stopped"});
  let value:string;try{value=validBarcode(code.value)}catch(e){return Promise.resolve({status:'rejected',value:code.value,error:(e as Error).message})}
  const key=barcodeKey(value);if(this.accepted.has(key))return Promise.resolve({status:'duplicate',value});
  const pending=this.pending.get(key);if(pending)return pending.then(r=>r.status==='accepted'?{...r,status:'duplicate'}:r);
  if(this.pending.size>=200)return Promise.resolve({status:'rejected',value,error:'Scanner queue is full. Pause and retry the missing label.'});
  const task=this.tail.then(async():Promise<ScanOutcome>=>{
   try{if(this.closed)throw Error('Scanning stopped');if(this.accepted.size>=this.limit)throw Error('Session limit reached. Complete this session and start another.');if(await this.validate(value)===false)throw Error('Barcode was not accepted by the current warehouse process');this.accepted.add(key);this.accept({...code,value});return {status:'accepted',value}}catch(e){return {status:'rejected',value,error:(e as Error).message}}finally{this.pending.delete(key)}
  });this.pending.set(key,task);this.tail=task;return task;
 }
 async drain(){await this.tail;}
 stop(){this.closed=true;}
}
export function addCount(rows:ScanEntry[],code:Detection,now:string,unique=true):ScanEntry[]{
 const value=validBarcode(code.value),key=barcodeKey(value),old=rows.find(r=>barcodeKey(r.value)===key);
 if(!old&&rows.length>=1000)throw Error('Session limit reached. Complete this session and start another.');
 if(!old)return [...rows,{value,format:code.format,quantity:1,firstRead:now,lastRead:now}];
 return rows.map(r=>r===old?{...r,quantity:unique?r.quantity:r.quantity+1,lastRead:now}:r);
}
export function sessionCsv(label:string,rows:ScanEntry[]){
 const escape=(value:unknown)=>{let text=String(value??'');if(/^\s*[=+@-]|^[\t\r\n]/.test(text))text="'"+text;return '"'+text.replace(/"/g,'""')+'"'};
 return '\uFEFF'+[['session','barcode','format','quantity','first_read','last_read'],...rows.map(r=>[label,r.value,r.format,r.quantity,r.firstRead,r.lastRead])].map(row=>row.map(escape).join(',')).join('\r\n');
}
