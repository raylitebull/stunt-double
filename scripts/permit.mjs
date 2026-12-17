import fs from 'node:fs'
import path from 'node:path'
import {isDeepStrictEqual} from 'node:util'
import {lookup} from '../app/catalog.mjs'
import {command,hash,insist,json} from './evidence.mjs'

export function vocabulary(id){
  const c=lookup(id)
  return ['studio brief',...Object.keys(c.series).map(k=>'studio explore '+k),
    ...Object.keys(c.names).filter(k=>k!=='plain').map(k=>'studio verify '+k),'studio guard']
}
export function installPermit(work,id){
  const file=path.join(work,'stunt-permit.mjs')
  fs.writeFileSync(file,fs.readFileSync('security/stunt-permit.mjs'),{mode:0o600,flag:'wx'})
  json(path.join(work,'commands.json'),vocabulary(id))
  return file
}
export function checkPermit(){
  const raw=command('openclaw',['plugins','inspect','stunt-permit','--runtime','--json'])
  const info=JSON.parse(raw)
  insist(info.plugin?.id==='stunt-permit'&&info.plugin.status==='loaded'&&info.typedHooks?.some(h=>h.name==='before_tool_call'),'OpenClaw command policy unavailable')
}
export function verifyPermits(work,proof){
  const records=fs.readFileSync(path.join(work,'permits.ndjson'),'utf8').trim().split('\n').map(s=>JSON.parse(s))
  const live=proof.agent.calls.map(c=>({command:c.command}))
  insist(records.every(r=>typeof r.command==='string')&&isDeepStrictEqual(records,live),'Permit log disagrees with OpenClaw actions')
  proof.security.commandPolicy={hook:'before_tool_call',sha256:hash(fs.readFileSync(path.join(work,'stunt-permit.mjs'))),permitted:records.length}
}
