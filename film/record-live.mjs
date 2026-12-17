// Optional continuous evidence recording of the local Stunt Double viewer.
// Run in a second terminal before starting "bash stunt watch air". The
// frameless browser captures just this app, never the desktop or shell.
import fs from 'node:fs'
import path from 'node:path'
import {once} from 'node:events'
import {spawn} from 'node:child_process'
import {setTimeout as wait} from 'node:timers/promises'
import {chromium} from 'playwright'
import {createHash} from 'node:crypto'

const output=path.resolve(process.argv[2]||'dist/live')
fs.mkdirSync(output,{recursive:true})
const url='http://127.0.0.1:4189'
const hash=b=>createHash('sha256').update(b).digest('hex')
const browser=await chromium.launch({args:['--disable-gpu']})
const page=await browser.newPage({viewport:{width:1440,height:910},deviceScaleFactor:1,serviceWorkers:'block'})
await page.route('**/*',route=>new URL(route.request().url()).origin===url?route.continue():route.abort())
const state=async()=>await (await fetch(url+'/state',{signal:AbortSignal.timeout(2000)})).json()
try{
  let current
  for(let n=0;n<360;n++){
    try{current=await state();break}catch{await wait(250)}
  }
  if(!current||current.id!=='air'||!['starting','source'].includes(current.phase))throw Error('Start a new boarding pass run after the recorder is ready')
  await page.goto(url)
  await page.waitForSelector('#badge.running')
  await page.evaluate(()=>document.fonts.ready)
  const ff=spawn(process.env.FFMPEG||'ffmpeg',[
    '-nostdin','-v','error','-y','-f','image2pipe','-vcodec','png','-framerate','12','-i','pipe:0',
    '-an','-vcodec','libx264','-threads','2','-crf','13','-pix_fmt','yuv420p','-preset','veryfast','-movflags','+faststart',
    '-map_metadata','-1','-metadata','title=Stunt Double | Live browser capture at 6x speed',
    '-metadata','comment=Continuous local viewer. Two samples per second played at 12 fps. Fictional data.',path.join(output,'Live-run-6x.mp4')
  ],{stdio:['pipe','ignore','inherit']})
  const done=once(ff,'close'), start=performance.now()
  let previous='',verifiedAt,changed=false
  try{
    for(let i=0;i<1200;i++){
      await wait(Math.max(0,start+i*500-performance.now()))
      current=await state()
      if(previous!==current.phase){
        previous=current.phase
        console.log('Frame',i,current.phase)
      }
      if(current.phase==='failed')throw Error('Run rejected, no evidence to export.')
      if(current.phase==='verified'&&await page.locator('#links').isVisible()){
        if(!verifiedAt){
          const zip=Buffer.from(await (await fetch(url+'/handoff.zip')).arrayBuffer())
          const receipt=await (await fetch(url+'/evidence.json')).json()
          if(hash(zip)!==current.sha||receipt.handoff.sha256!==current.sha)throw Error('Handoff mismatch')
          fs.writeFileSync(path.join(output,'receipt.json'),JSON.stringify(receipt,null,2)+'\n')
          await page.locator('#screen').evaluate(img=>img.decode())
          await page.screenshot({path:path.join(output,'live.png')})
          verifiedAt=i
        }
        if(!changed&&i-verifiedAt>=20){
          await page.locator('#swap').click()
          changed=true
        }
        if(i-verifiedAt>=36)break
      }else if(!verifiedAt){
        if((await fetch(url+'/handoff.zip',{method:'HEAD'})).status!==404&&!(await state()).end)throw Error('Unexpected early download')
      }
      if(!ff.stdin.write(await page.screenshot()))await once(ff.stdin,'drain')
    }
    if(!verifiedAt)throw Error('No verified result')
  }finally{
    ff.stdin.end()
    if((await done)[0]!==0)throw Error('Encoder failed')
  }
}finally{await browser.close()}
