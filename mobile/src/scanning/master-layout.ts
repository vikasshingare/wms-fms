export function masterScannerLayout(width:number,height:number,top=0,bottom=0,left=0,right=0){
 const landscape=width>height,compact=height<720;
 const usableWidth=Math.max(240,width-left-right-32);
 const headerHeight=(landscape?70:compact?118:108)+top;
 const footerHeight=100+Math.max(bottom,12);
 const bodyHeight=Math.max(80,height-headerHeight-footerHeight-12);
 const panelHeight=landscape?bodyHeight:Math.min(compact?220:250,Math.max(compact?220:132,height*.28));
 const panelWidth=landscape?Math.min(340,Math.max(248,usableWidth*.42)):usableWidth;
 const scanHeight=landscape?bodyHeight:Math.max(48,bodyHeight-panelHeight-12);
 return {landscape,compact,bodyHeight,panelHeight,panelWidth,frameHeight:Math.max(40,Math.min(210,scanHeight-44)),
  permissionTop:headerHeight+12,controlsHeight:Math.max(92,scanHeight-16),controlsTop:headerHeight+8,controlsRight:right+(landscape?panelWidth+40:16)};
}
