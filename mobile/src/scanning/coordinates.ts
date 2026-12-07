export type Point={x:number;y:number};
/** Undo Android ML Kit's upright-image rotation before the SDK buffer-to-sensor transform.
 * VisionCamera 5.2.5 maps ImageInfo.rotationDegrees=90 to Frame.orientation='left'. */
export function decodedPointToFrame(point:Point,width:number,height:number,orientation:string):Point{
 'worklet';
 switch(orientation){
  case 'left': return {x:point.y,y:height-point.x};
  case 'down': return {x:width-point.x,y:height-point.y};
  case 'right': return {x:width-point.y,y:point.x};
  default: return {x:point.x,y:point.y};
 }
}
