// Trusted observer. Runs in the source sandbox, never as an LLM tool.
// There is exactly one stdout message. Errors must not include source values.
import fs from 'node:fs'
import {execFileSync} from 'node:child_process'
import {PNG} from 'pngjs'
import {lookup,widthOf,actions,HEIGHT} from '../app/catalog.mjs'
import {withBrowser,replay} from './browser.mjs'
import {scan,similarity,sameInk,crop} from './pixels.mjs'

try {
  const file='incident.mp4'
  if(fs.statSync(file).size>16*1024*1024 || fs.statSync('trace.json').size>4096)throw Error()
  const trace=JSON.parse(fs.readFileSync('trace.json','utf8'))
  if(Object.keys(trace).sort().join(',')!=='id,sequence,value,width')throw Error()
  const {id,width,value,sequence}=trace
  if(typeof id!=='string')throw Error()
  const spec=lookup(id)
  widthOf(width)
  if(typeof value!=='string'||value.length>54||!value.trim()||/[\u0000-\u001f]/u.test(value)) throw Error()
  if(JSON.stringify(sequence)!==JSON.stringify(actions))throw Error()
  if(id==='air'?!/^[A-Za-z '-]{1,54}$/.test(value):!/^[-A-Za-z0-9._]+\+[-A-Za-z0-9._+]+@[-A-Za-z0-9.]+\.test$/i.test(value))throw Error()
  if(Object.values(spec.names).some(v=>v.toLowerCase()===value.trim().toLowerCase()))throw Error()
  const end=PNG.sync.read(execFileSync(process.env.FFMPEG || 'ffmpeg',[
    '-nostdin','-threads','2','-v','error','-protocol_whitelist','file,pipe','-sseof','-0.65','-f','mov','-i',file,
    '-frames:v','1','-an','-vcodec','png','-f','image2pipe','pipe:1'
  ],{maxBuffer:6e6,timeout:15000,stdio:['ignore','pipe','ignore']}))
  if(end.width!==width*2 || end.height!==HEIGHT*2)throw Error()
  await withBrowser(async page=>{
    const original=await replay(page,{id,width,value},{save:'original.png',sequence})
    const frame=PNG.sync.read(fs.readFileSync('original.png'))
    if(original.outcome!==spec.failure || similarity(end,frame)<0.98)throw Error()
    const region=await page.locator(id==='air'?'.identity':'.pair').boundingBox()
    if(!region||!sameInk(...[frame,end].map(p=>crop(p,region,width))))throw Error()
    if(id==='air'){
      const s=await scan(end,original.code,width)
      if(s.jsQR || s.zxing || original.overlap<=0)throw Error()
      const crops=[frame,end].map(p=>crop(p,original.code,width))
      if(similarity(...crops)<0.95)throw Error()
    }
    // Blind brief. Raw text, footage, bounding boxes and even name length stay here.
    console.log(JSON.stringify({version:1,id,width,failure:spec.failure,sequence:actions}))
  },2)
}catch{
  console.error('Vault rejected the recording. Verify the fixture, recording size, action trace and failure.')
  process.exitCode=2
}
