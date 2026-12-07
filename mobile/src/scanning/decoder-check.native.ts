/** A deterministic offline engine check; it does not measure phone optics or distance. */
export async function checkBundledDecoder():Promise<string[]>{
 const {loadImage}=await import('react-native-nitro-image');
 const {createBarcodeScanner}=await import('react-native-vision-camera-barcode-scanner');
 const image=await loadImage(require('../../assets/scanner/decoder-check.png'));
 let scanner:ReturnType<typeof createBarcodeScanner>|undefined;
 try{scanner=createBarcodeScanner({barcodeFormats:['code-128']});const found=await scanner.scanCodesInImageAsync(image);const values=found.map(code=>code.rawValue).filter((v):v is string=>!!v);const expected=['SDK-CHECK-MASTER-01','SDK-CHECK-INNER-01','000000000001','000000000002'];if(expected.some(value=>!values.includes(value)))throw Error(`Decoder check read ${values.length}/4 expected labels. Capture this message for support.`);return values}finally{image.dispose();scanner?.dispose()}
}
