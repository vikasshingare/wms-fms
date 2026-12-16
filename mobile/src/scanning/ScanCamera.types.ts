import type {Detection} from './core';
export type CameraScanStats={frames:number;width:number;height:number;pixelFormat:string;orientation:string;decoded:number;decodeMs:number};
export type ScanCameraProps={active:boolean;onAvailability?:(available:boolean)=>void;immersive?:boolean;permissionTop?:number;controlsTop?:number;controlsHeight?:number;controlsRight?:number;advancedControls?:boolean;onStats?:(stats:CameraScanStats)=>void;fullScreen?:boolean;formats:string[];detail:boolean;centerOnly:boolean;accepted?:string[];onCodes:(codes:Detection[])=>void;onError:(message:string)=>void};
