export function pageWindow(total:number,page:number,size:number){
 const count=Math.max(0,Math.floor(total)),pageSize=Math.max(1,Math.floor(size)),pages=Math.max(1,Math.ceil(count/pageSize));
 const current=Math.max(1,Math.min(Math.floor(page)||1,pages)),start=(current-1)*pageSize;
 return {page:current,pages,start,end:Math.min(start+pageSize,count),total:count,size:pageSize};
}
