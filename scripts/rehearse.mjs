import fs from 'node:fs'
import path from 'node:path'
import {actions,lookup,widthOf} from '../app/catalog.mjs'
import {film} from '../engine/capture.mjs'
import {withBrowser} from '../engine/browser.mjs'
const samples={air:'Grace Winters Blackwood',shop:'nia+snow@sample.test'}
const ids=process.argv[2]?[process.argv[2]]:['air','shop']
for(const id of ids){
  const c=lookup(id)
  const width=widthOf(Number(process.env.SD_WIDTH || 360))
  const value=process.env.SD_FICTIONAL_INPUT || samples[id]
  if(typeof value!=='string'||value.length>54||!value.trim())throw Error('Choose a short fictional input')
  if(Object.values(c.names).some(v=>v.toLowerCase()===value.trim().toLowerCase()))throw Error('Choose a fictional input outside the synthetic bank')
  const dir=path.resolve('private',id)
  fs.mkdirSync(dir,{recursive:true,mode:0o700})
  const facts=await withBrowser(p=>film(p,{id,width,value},dir+'/incident.mp4',actions,dir+'/frame.png'),2)
  if(facts.outcome!==c.failure)throw Error('No matching failure. Choose another input or width.')
  fs.writeFileSync(dir+'/trace.json',JSON.stringify({id,width,value,sequence:actions}),{mode:0o600})
  console.log(id, facts.frames+' recorded frames', facts.outcome)
}
