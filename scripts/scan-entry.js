// Bundle locally with @zxing/library 0.23.0 and esbuild. See ZXING-LICENSE.txt.
import Reader from '@zxing/library/esm/core/oned/MultiFormatUPCEANReader.js';
import Source from '@zxing/library/esm/core/RGBLuminanceSource.js';
import Binarizer from '@zxing/library/esm/core/common/GlobalHistogramBinarizer.js';
import Bitmap from '@zxing/library/esm/core/BinaryBitmap.js';
globalThis.readGroceryCode=({data,width,height})=>{
 const luma=new Uint8ClampedArray(width*height);
 for(let p=0,k=0;p<luma.length;p++,k+=4)luma[p]=(data[k]+2*data[k+1]+data[k+2])>>2;
 const image=new Bitmap(new Binarizer(new Source(luma,width,height)));
 try{return new Reader(new Map()).decode(image,new Map()).getText()}catch{return ''}
};
