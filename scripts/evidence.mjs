import fs from 'node:fs'
import path from 'node:path'
import {execFileSync} from 'node:child_process'
import {brotliDecompressSync} from 'node:zlib'
import {DatabaseSync} from 'node:sqlite'
import crypto from 'node:crypto'
import {isDeepStrictEqual} from 'node:util'
import {lookup,pick} from '../app/catalog.mjs'
import {recipe,decodeOne} from '../engine/contract.mjs'
import {normalized,directoryCheck,requireDirectoryResult,requireSnapshot} from '../security/boundary.mjs'

export function insist(ok,reason){if(!ok)throw Error(reason)}
export function command(bin,args,extra={}){
  return execFileSync(bin,args,{encoding:'utf8',timeout:120_000,maxBuffer:8*1024*1024,
    stdio:['ignore','pipe','pipe'],...extra}).trim()
}
export const os=(...args)=>command('openshell',args)
export const hash=data=>crypto.createHash('sha256').update(data).digest('hex')
export const json=(file,v)=>fs.writeFileSync(file,JSON.stringify(v,null,2)+'\n')
// Compare both views. The base alone would miss provider-composed rules.
export function reviewedPolicy(name,kind){
  const source=fs.readFileSync('security/'+kind+'.yaml')
  const pin=JSON.parse(fs.readFileSync('security/approved.json'))[kind]
  const read=view=>decodeOne(os('policy','get',name,view,'--output','json'),16384)
  const base=read('--base'),full=read('--full')
  for(const entry of [base,full]){
    insist(entry.sandbox===name&&entry.status==='effective'&&entry.version===1&&entry.active_version===1&&
      entry.scope==='sandbox'&&entry.policy_source==='sandbox'&&entry.hash===pin.effective,'Wrong active policy')
  }
  const combined=hash(normalized(full.policy))
  insist(isDeepStrictEqual(base.policy,full.policy)&&combined===pin.full&&hash(source)===pin.file,'Policy differs from the reviewed OpenShell 0.1.12 profile')
  return {sandbox:name,sha256:full.hash,fileSha256:pin.file,revision:full.active_version,fullSha256:combined,
    fullPolicy:full.policy,landlock:full.policy.landlock.compatibility,outboundRules:Object.keys(full.policy.network_policies||{}).length}
}
export function policy(name,kind){
  const entry=reviewedPolicy(name,kind)
  const result=decodeOne(os('sandbox','exec',name,'--','node','-e',directoryCheck))
  entry.directories=requireDirectoryResult(result,kind)
  const pin=JSON.parse(fs.readFileSync('security/approved.json'))[kind]
  requireSnapshot(entry,pin,kind)
  return entry
}

// Use OpenClaw's own execution events and the supervisor's log. Never trust a
// model summary as evidence. This adapter is pinned to OpenClaw 2026.12.14.
export function chronology(session,state){
  const database=path.join(state,'agents/main/agent/openclaw-agent.sqlite')
  const db=new DatabaseSync(database,{readOnly:true})
  try{
    return db.prepare('select event_json,event_payload,event_codec from trajectory_runtime_events where session_id=? order by seq')
      .all(session).map(row=>JSON.parse(row.event_json||(row.event_codec==='br'?
        brotliDecompressSync(row.event_payload,{maxOutputLength:8*1024*1024}).toString('utf8'):'null')))
      .filter(e=>e&&['tool.call','tool.result'].includes(e.type))
  }finally{db.close()}
}
export function collect({session,stage,vault,incident,state,turn}){
  const c=lookup(incident.id)
  const {agentMeta,durationMs}=turn.meta
  insist(agentMeta?.sessionId===session&&agentMeta.agentHarnessId==='openclaw'&&agentMeta.provider==='local'&&agentMeta.model==='stunt-qwen','Wrong execution identity')
  const events=chronology(session,state)
  const calls=[], samples=[]
  let proposal,guard
  for(const event of events.filter(e=>e.type==='tool.call')){
    const {name,args,toolCallId}=event.data
    const result=events.find(e=>e.type==='tool.result'&&e.data.toolCallId===toolCallId)
    insist(result&&result.data.name===name&&name==='exec','Missing tool pair')
    insist(Object.keys(args).every(k=>['command','pty','timeout','yieldMs','background','host','workdir'].includes(k))
      && (!args.host||args.host==='sandbox')&&!args.pty&&!args.background&&(!args.workdir||args.workdir==='/sandbox'),'Unexpected exec options')
    const match=/^studio (brief|guard|explore|verify)(?: (["']?)([a-z]+)\2)?$/.exec(args.command)
    insist(match,'Unexpected command. Review the local run.')
    const [,verb,,arg]=match
    if(verb==='explore')insist(Object.hasOwn(c.series,arg),'Unknown experiment')
    else if(verb==='verify')pick(incident.id,arg)
    else insist(!arg,'Unexpected argument')
    const call={at:new Date(event.ts).toISOString(),command:args.command,exit:result.data.result?.details?.exitCode}
    calls.push(call)
    insist(Number.isInteger(call.exit),'No exit code')
    insist(call.exit===0,'Tool did not complete successfully')
    const line=result.data.result.content[0]?.text.trim().split('\n').at(-1)
    const obj=decodeOne(line,6500)
    if(verb==='guard'){
      insist(obj.sourceVisible===false&&obj.probe==='POST example.com/upload'&&obj.bodyBytes===0&&[7,56,35].includes(obj.exit),'Invalid network probe')
      guard={start:Date.parse(event.ts),end:Date.parse(result.ts),exit:obj.exit}
      insist(guard.end>=guard.start&&guard.end-guard.start<=15000,'Unexpected probe timing')
      call.finishedAt=new Date(guard.end).toISOString()
    }
    if(verb==='brief'||verb==='explore'){
      const items=verb==='brief'?[obj.control]:obj.items
      const group=verb==='brief'?['plain']:c.series[arg]
      insist(Array.isArray(items)&&items.length===group.length,'Incomplete observations')
      call.keys=group
      for(const [i,s] of items.entries()){
        const value=pick(incident.id,group[i])
        insist(s.key===group[i]&&s.value===value&&s.chars===value.length&&s.width===incident.width,'Foreign observation')
        insist([c.failure,c.pass,'ambiguous'].includes(s.outcome),'Foreign outcome')
        const row={key:s.key,outcome:s.outcome}
        if(incident.id==='air'){
          insist([s.labelPx,s.overlapPx].every(x=>Number.isInteger(x)&&x>=0&&x<=600),'Dimensions out of range')
          Object.assign(row,{labelPx:s.labelPx,overlapPx:s.overlapPx})
        }
        samples.push(row)
      }
    }
    if(verb==='verify'){
      proposal=recipe(obj.proposal,incident)
      insist(arg===proposal.key&&obj.before===c.failure&&obj.after===c.pass,'Verification mismatch')
      insist(samples.some(s=>s.key===arg&&s.outcome===c.failure),'No matching observation')
    }
  }
  insist(proposal && guard && samples.some(s=>s.key==='plain'&&s.outcome===c.pass),'Missing tool evidence. No handoff.')
  const readback=recipe(decodeOne(os('sandbox','exec',stage,'--','cat','/sandbox/proposal.json')),incident)
  insist(isDeepStrictEqual(readback,proposal),'Proposal changed after verification')
  insist(os('sandbox','exec',stage,'--','sh','-c','test ! -e /sandbox/incident.mp4 && test ! -e /sandbox/trace.json && echo isolated')==='isolated','Source file present on stage')
  const log=os('logs',stage,'--source','sandbox','-n','1000')
  const line=log.split('\n').find(row=>{
    const m=/^\[(\d+\.\d+)\] \[sandbox\] \[OCSF \] \[ocsf\] NET:OPEN \[MED\] DENIED \/usr\/bin\/curl\(\d+\) -> example\.com:443 \[policy:- engine:opa\] \[reason:transparent_tcp_policy_denied\]$/.exec(row)
    return m && Number(m[1])*1000>=guard.start-1000&&Number(m[1])*1000<=guard.end+1000
  })
  insist(line,'No matching timestamped OpenShell DENIED event. A curl error alone is insufficient.')
  return {schema:1,incident,proposal,agent:{harness:'OpenClaw',version:'2026.12.14',model:'Qwen3.5 4B · Q4_K_M',durationMs,calls,samples},
    security:{backend:'NVIDIA OpenShell',version:'0.1.12',vault:policy(vault,'vault'),stage:policy(stage,'stage'),
      sourceFilesOnStage:false,probe:{method:'POST',url:'https://example.com/upload',bytes:0,exit:guard.exit,log:line}}}
}
