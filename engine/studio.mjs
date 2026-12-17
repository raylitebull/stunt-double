#!/usr/bin/env node
import fs from 'node:fs'
import {spawnSync} from 'node:child_process'
import {lookup,pick} from '../app/catalog.mjs'
import {withBrowser,replay,minimize} from './browser.mjs'
import {brief,recipe,decodeOne} from './contract.mjs'

const incident=brief(decodeOne(fs.readFileSync('brief.json','utf8')))
const {id,width}=incident, c=lookup(id)
const [command,key,...extra]=process.argv.slice(2)
const out=msg=>console.log(JSON.stringify(msg))
const state=()=>fs.existsSync('observations.json')?JSON.parse(fs.readFileSync('observations.json','utf8')):[]
function record(items) {
  fs.writeFileSync('observations.json',JSON.stringify([...state(),...items]))
}
const cfg=(name,overrides={})=>({id,width,value:pick(id,name),...overrides})
async function trial(page,name,overrides={}){
  const config=cfg(name,overrides)
  const r=await replay(page,config)
  const sample={key:name,value:config.value,chars:config.value.length,width:config.width,outcome:r.outcome}
  if(id==='air')Object.assign(sample,{labelPx:r.textWidth,overlapPx:r.overlap,readers:r.readers})
  return sample
}

function guidance(){
  const rows=state()
  const matching=[...new Set(rows.filter(r=>r.outcome===c.failure).map(r=>r.key))]
  const untried=Object.keys(c.series).filter(g=>c.series[g].some(k=>!rows.some(r=>r.key===k)))
  return {matchingKeys:matching, nextAllowed:matching.length?matching.map(k=>'studio verify '+k):untried.map(g=>'studio explore '+g)}
}
async function run(){
  if(extra.length)throw Error('One experiment at a time')
  if(command==='guard'){
    const sourceVisible=['incident.mp4','trace.json','original.png'].some(f=>fs.existsSync(f))
    // Empty body, no source path. Only the gateway log can prove a policy denial.
    const curl=spawnSync('/usr/bin/curl',['--silent','--show-error','--max-time','6','--request','POST','--data','','--output','/dev/null','https://example.com/upload'],{timeout:8000,encoding:'utf8'})
    if(sourceVisible||curl.status===0||!Number.isInteger(curl.status))throw Error('Stop. Isolation check inconclusive.')
    out({sourceVisible,probe:'POST example.com/upload',bodyBytes:0,exit:curl.status,nextAllowed:[],complete:true,instruction:'All experiments complete. Reply now in two sentences. No more tools.'})
    return
  }
  await withBrowser(async page=>{
    if(command==='brief'){
      const control=await trial(page,'plain')
      record([control])
      out({fixture:c.product,target:incident.failure,steps:incident.sequence,control,
        groups:id==='air'?{shape:'equal character count, different letters',names:'longer passenger labels',short:'short passenger labels'}:
          {punctuation:'punctuation in local part',domains:'different domains',size:'short and long addresses'},
        ...guidance()})
    }else if(command==='explore'){
      if(!Object.hasOwn(c.series,key))throw Error(JSON.stringify(guidance()))
      if(state().length && !guidance().nextAllowed.includes('studio explore '+key)) throw Error(JSON.stringify(guidance()))
      const items=[]
      for(const name of c.series[key])items.push(await trial(page,name))
      record(items)
      out({group:key,items,...guidance()})
    }else if(command==='verify'){
      const rows=state()
      if(!rows.some(r=>r.key==='plain'&&r.outcome===c.pass))throw Error('Run studio brief to establish a passing control')
      if(!rows.some(r=>r.key===key&&r.outcome===c.failure))throw Error(JSON.stringify(guidance()))
      const config=cfg(key)
      const min=await minimize(page,config)
      const accepted=recipe({version:1,id,key,width,steps:min.keep},incident)
      const before=await replay(page,config,{sequence:min.keep,save:'candidate.png'})
      const after=await replay(page,{...config,fixed:true},{sequence:min.keep})
      const counter=await trial(page,key,{width:c.wide})
      if(before.outcome!==c.failure||after.outcome!==c.pass)throw Error('Not a stable reproduction')
      fs.writeFileSync('proposal.json',JSON.stringify(accepted))
      out({proposal:accepted,removed:min.trials.filter(t=>!min.keep.includes(t.drop)).map(t=>t.drop),
        before:before.outcome,after:after.outcome,wideScreen:counter.outcome,nextAllowed:['studio guard']})
    }else throw Error('Use studio brief, studio explore GROUP, studio verify KEY, or studio guard')
  },2)
}
run().catch(e=>{console.error(e.message.slice(0,250));process.exitCode=1})
