/** Coalesce optional rendering, never decoder results. No timers or retained frames. */
export class FrameDelivery {
 private lastPresentation=-Infinity;
 constructor(private intervalMs=100){}
 reset(){this.lastPresentation=-Infinity;}
 deliver<T>(values:T[],receive:(values:T[])=>void,present:()=>void,now=Date.now()){
  receive(values);
  if(now>=this.lastPresentation&&now-this.lastPresentation<this.intervalMs)return;
  this.lastPresentation=now;
  present();
 }
}
