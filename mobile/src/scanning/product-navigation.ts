import type {ProductScanSession} from './product-session';
type Launch={id:string;userId:number;session:ProductScanSession;state:'pending'|'open'|'closed';accept:(values:string[])=>void|Promise<void>;close:()=>boolean};
const launches=new Map<string,Launch>();let sequence=0;
/** One pending/open product route per Putaway owner. Stale completions cannot reopen it. */
export class ProductScannerNavigation {
 private active:string|null=null;
 request(userId:number,session:ProductScanSession,accept:Launch['accept'],closed:()=>void){
  if(this.active||launches.size)return null;
  const id=`product-${Date.now().toString(36)}-${++sequence}`;this.active=id;
  const launch:Launch={id,userId,session,state:'pending',accept:values=>{if(this.active!==id||launch.state!=='open')throw Error('This Product S/N scanner is no longer active');return accept(values);},close:()=>{if(this.active!==id||launch.state==='closed')return false;launch.state='closed';launches.delete(id);this.active=null;closed();return true;}};
  launches.set(id,launch);return id;
 }
 activate(id:string){const launch=launches.get(id);if(this.active!==id||launch?.state!=='pending')return false;launch.state='open';return true;}
 destroy(){if(this.active)launches.get(this.active)?.close();}
}
export function productScannerLaunch(id:string,userId:number){const launch=launches.get(id);return launch?.state==='open'&&launch.userId===userId?launch:null;}
