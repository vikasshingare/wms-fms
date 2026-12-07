import React,{Component,lazy,Suspense} from 'react';
import {Text,ErrorText} from '../components/ui';
import type {ScanCameraProps} from './ScanCamera.types';
const Engine=lazy(()=>import('./ScanCameraEngine.native').then(module=>({default:module.ScanCamera})));
class CameraBoundary extends Component<{children:React.ReactNode},{error:string}>{
 state={error:''};static getDerivedStateFromError(error:Error){return {error:error.message}}
 render(){return this.state.error?<><ErrorText error="Native scanner is unavailable. Install the updated APK or use manual entry."/><Text>{this.state.error}</Text></>:this.props.children}
}
export function ScanCamera(props:ScanCameraProps){return <CameraBoundary><Suspense fallback={<Text>Preparing native scanner…</Text>}><Engine {...props}/></Suspense></CameraBoundary>}