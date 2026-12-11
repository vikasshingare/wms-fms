import type {Detection} from './core';
export type ScanCameraProps={active:boolean;fullScreen?:boolean;formats:string[];detail:boolean;centerOnly:boolean;accepted?:string[];onCodes:(codes:Detection[])=>void;onError:(message:string)=>void};
