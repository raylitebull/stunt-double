import fs from 'node:fs'
import {spawn} from 'node:child_process'
import {once} from 'node:events'
import {actions,HEIGHT} from '../app/catalog.mjs'
import {begin,perform,inspect} from './browser.mjs'

// A deterministic screencast of a real Chromium session. Time between inputs
// is retimed for clarity. Every visible frame comes from the running app.
export async function film(page,config,file,sequence=actions,poster) {
  await begin(page,config)
  const {value}=config
  const ff=spawn(process.env.FFMPEG || 'ffmpeg',[
    '-nostdin','-v','error','-y','-f','image2pipe','-framerate','24','-vcodec','png','-i','pipe:0',
    '-an','-vcodec','libx264','-threads','3','-preset','veryfast','-crf','12','-pix_fmt','yuv420p',
    '-movflags','+faststart',file
  ],{stdio:['pipe','ignore','inherit']})
  const done=once(ff,'close')
  let frames=0
  const hold=async n=>{
    const frame=await page.screenshot({animations:'disabled'})
    for(let i=0;i<n;i++)if(!ff.stdin.write(frame))await once(ff.stdin,'drain')
    frames+=n
  }
  const pointer=async (target,pressed=false)=>{
    const box=await target.boundingBox()
    if(!box)throw Error('Control missing')
    await page.evaluate(({x,y,pressed})=>{
      const dot=document.getElementById('touch')||document.createElement('i')
      dot.id='touch'
      dot.style.cssText='position:fixed;pointer-events:none;z-index:1000;border:2px solid #fff;background:#fa5228b0;box-shadow:0 1px 5px #0005;border-radius:100%;width:18px;height:18px;left:'+x+'px;top:'+y+'px;transform:translate(-50%,-50%) scale('+(pressed?0.68:1)+')'
      document.body.append(dot)
    },{x:box.x+(box.width>80?box.width*0.72:box.width/2),y:box.y+box.height/2,pressed})
  }
  const hide=()=>page.evaluate(()=>document.getElementById('touch')?.remove())
  try {
    await hold(14)
    for(const act of sequence){
      const target=page.locator(act==='fill'?'#field':'[data-act="'+act+'"]')
      await pointer(target);await hold(4);await pointer(target,true);await hold(2);await hide()
      if(act==='fill'){
        await target.focus()
        for(let i=0;i<value.length;i+=2){
          await target.fill(value.slice(0,i+2));await hold(2)
        }
      } else await perform(page,act,value)
      await hold(act==='submit'?44:10)
    }
    const result=await inspect(page,config,poster)
    return {frames,fps:24,height:HEIGHT,...result}
  }finally{
    ff.stdin.end()
    const [code]=await done
    if(code!==0) throw Error('Could not encode the recorded browser frames')
  }
}
