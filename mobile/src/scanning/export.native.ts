import {File,Paths} from 'expo-file-system';
import * as Sharing from 'expo-sharing';
export async function exportScanCsv(name:string,csv:string){
 if(!await Sharing.isAvailableAsync())throw Error('File sharing is unavailable on this device');
 const file=new File(Paths.cache,name);file.create({overwrite:true});await file.write(csv);
 await Sharing.shareAsync(file.uri,{mimeType:'text/csv',UTI:'public.comma-separated-values-text',dialogTitle:'Export barcode session'});
}
