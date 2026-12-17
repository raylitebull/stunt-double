import fs from 'node:fs'
import {createRequire} from 'node:module'
import jsQR from 'jsqr'
import {PNG} from 'pngjs'
import {prepareZXingModule,readBarcodes} from 'zxing-wasm/reader'
import {QR_VALUE} from '../app/catalog.mjs'

const require=createRequire(import.meta.url)
const wasm=fs.readFileSync(require.resolve('zxing-wasm/reader/zxing_reader.wasm'))
prepareZXingModule({overrides:{wasmBinary:new Uint8Array(wasm).buffer}})

export function crop(data,box,viewport) {
  const scale=data.width/viewport
  const [x,y,width,height]=['x','y','width','height'].map(k=>Math.round(box[k]*scale))
  if (x<0 || y<0 || width<=0 || height<=0 || x+width>data.width || y+height>data.height) throw Error('Target outside recording')
  const cut=new PNG({width,height})
  PNG.bitblt(data,cut,x,y,width,height,0,0)
  return cut
}
export async function scan(png,box,viewport) {
  const {data,width,height}=crop(png,box,viewport)
  const pixels=new Uint8ClampedArray(data)
  const a=jsQR(pixels,width,height,{inversionAttempts:'dontInvert'})?.data
  const b=(await readBarcodes({data:pixels,width,height},{formats:['QRCode'],tryHarder:true})).map(r=>r.text)
  if ((a && a!==QR_VALUE) || b.some(text=>text!==QR_VALUE)) throw Error('Unexpected barcode payload')
  return {jsQR:a===QR_VALUE,zxing:b.includes(QR_VALUE)}
}
export function agree(result) {
  return result.jsQR===result.zxing
}
export function similarity(a,b) {
  if(a.width!==b.width||a.height!==b.height) return 0
  let sum=0
  for(let i=0;i<a.data.length;i+=4)for(let k=0;k<3;k++)sum+=Math.abs(a.data[i+k]-b.data[i+k])
  return 1-sum/(a.width*a.height*3*255)
}

// A changed letter can disappear into a high *average* similarity score.
// The supported 2x Chromium captures use CRF 12. Allow small codec noise in
// the label, but reject a cluster of high-contrast changes in visible ink.
export function sameInk(a,b) {
  if(a.width!==b.width||a.height!==b.height||similarity(a,b)<.985)return false
  let different=0
  for(let i=0;i<a.data.length;i+=4){
    const delta=.299*(a.data[i]-b.data[i])+.587*(a.data[i+1]-b.data[i+1])+.114*(a.data[i+2]-b.data[i+2])
    if(Math.abs(delta)>96&&++different>=8)return false
  }
  return true
}
