// Run from the repository root via ./stunt run air or ./stunt run shop.
import fs from 'node:fs'
import path from 'node:path'
import {randomBytes} from 'node:crypto'
import {lookup} from '../app/catalog.mjs'
import {brief,decodeOne} from '../engine/contract.mjs'
import {collect,command,hash,insist,json,os,policy} from './evidence.mjs'
import {rebuild} from './rebuild.mjs'
import {verifyPermits} from './permit.mjs'
import {image,model,configure,runAgent,sessionStage} from './agent.mjs'

const id=process.argv[2]||'air'
lookup(id)
const state=process.env.OPENCLAW_STATE_DIR
const base=process.env.SD
insist(base && state===path.join(base,'home/.openclaw'),'Use ./stunt to select the dedicated runtime.')
const clip=process.argv[3]
if(clip)insist(clip.endsWith('.mp4'),'Expected a fixture MP4 and matching .trace.json')
const source=clip?
  {'incident.mp4':path.resolve(clip),'trace.json':path.resolve(clip.slice(0,-4)+'.trace.json')}:
  {'incident.mp4':path.resolve('private',id,'incident.mp4'),'trace.json':path.resolve('private',id,'trace.json')}
const suffix=randomBytes(4).toString('hex')
const vault='src-'+id+'-'+suffix, session='sd-'+id+'-'+suffix
const work=path.join(base,'runs',session)
const stageDir=work+'/stage'
const out=path.resolve('dist/runs',session)
const log=(...s)=>console.log(new Date().toISOString().slice(11,19),...s)
process.umask(0o077)
process.env.NO_COLOR='1'
process.env.TZ='UTC'
let created=false,stage
async function investigate(){
  fs.mkdirSync(stageDir,{recursive:true})
  const check=await fetch(model+'/health',{signal:AbortSignal.timeout(3000)})
  insist(check.ok,'Start the local model first')
  const status=os('status')
  insist(status.includes('127.0.0.1:17670')&&status.includes('mTLS')&&status.includes('0.1.12')&&status.includes('stunt-double'),'Use the local OpenShell 0.1.12 mTLS gateway')
  insist(command('openclaw',['--version']).includes('2026.12.14'),'This adapter requires OpenClaw 2026.12.14')
  for(const role of ['stage','vault']){
    command('openshell',['policy','lint','security/'+role+'.yaml'])
    fs.copyFileSync('security/'+role+'.yaml',work+'/'+role+'.yaml')
    fs.chmodSync(work+'/'+role+'.yaml',0o600)
  }
  // On WSL an NTFS-resident tiny file may report zero allocated blocks.
  // Stage bounded regular files on Linux and verify bytes after transfer.
  // This private directory is a sibling of the agent workspace, never inside it.
  const input=work+'/source'
  fs.mkdirSync(input,{mode:0o700})
  const digests=new Map()
  for(const f of ['trace.json','incident.mp4']){
    const info=fs.lstatSync(source[f])
    insist(info.isFile() && info.size>0 && info.size<=(f.endsWith('.json')?4096:16*1024*1024),'Unsupported source file')
    const contents=fs.readFileSync(source[f],{flag:fs.constants.O_RDONLY|fs.constants.O_NOFOLLOW})
    insist(contents.length===info.size,'Source changed while staging')
    fs.writeFileSync(input+'/'+f,contents,{mode:0o600,flag:'wx'})
    digests.set(f,hash(contents))
  }
  log('[01] Preparing the source room',vault)
  os('sandbox','create','--name',vault,'--from',image,'--policy',work+'/vault.yaml','--no-auto-providers','--detach','--','sleep','infinity')
  created=true
  policy(vault,'vault')
  for(const [f,digest] of digests){
    os('sandbox','upload',vault,input+'/'+f,'/sandbox/'+f,'--no-git-ignore')
    const actual=os('sandbox','exec',vault,'--','sha256sum','/sandbox/'+f).split(/\s/)[0]
    insist(actual===digest,'File changed in transit')
  }
  log('Both source files verified in the source sandbox.')
  const incident=brief(decodeOne(os('sandbox','exec',vault,'--','node','/opt/stunt/engine/vault.mjs')))
  insist(incident.id===id,'Unexpected source room')
  log('[02] Recording matched the local replay. Only this brief crosses over.')
  console.log(JSON.stringify(incident))
  fs.writeFileSync(stageDir+'/brief.json',JSON.stringify(incident))
  fs.cpSync('skill/stunt-double',stageDir+'/skills/stunt-double',{recursive:true})
  configure(work,id)
  const prompt=fs.readFileSync('skill/task.txt','utf8').trim()
  log('[03] OpenClaw is choosing experiments locally. Session',session)
  const turn=runAgent(session,prompt)
  stage=sessionStage(session)
  log('[04] Inspecting the actual tool trace and supervisor events',stage)
  const proof=collect({session,stage,vault,incident,state,turn})
  verifyPermits(work,proof)
  for(const call of proof.agent.calls)console.log(call.at,call.command,'exit',call.exit)
  console.log(proof.security.probe.log)
  json(work+'/proof.json',proof)
  if(process.env.SD_INSPECT==='1'){
    log('Recording a local read-only operator inspection.')
    const line=command('python3',['-B','scripts/record-inspection.py',work+'/proof.json',out],{timeout:100_000})
    insist(/^Operator inspection matched the supervisor log\. [\d.]+s PTY recording\.$/.test(line),'Unexpected inspection response')
    log(line)
  }
  log('[05] Rebuilding from the catalog key in a fresh browser')
  await rebuild(proof,out)
  log('[06] Ready for local review',path.relative(process.cwd(),out))
  if(process.env.SD_INSPECT==='1')console.log('Read-only operator recording saved beside the handoff.')
}
try{await investigate()}catch(error){
  // Node's default execFile error can include the entire command, stderr,
  // raw tool output or filenames. Do not copy those into a support log.
  let why='Check the local runtime and tool versions.'
  if(error?.code==='ENOENT')why='The fixture recording or matching .trace.json is missing.'
  else if(error?.message?.includes('/opt/stunt/engine/vault.mjs'))why='The source room rejected the recording or trace.'
  else if(error?.message?.includes('openclaw agent'))why='The agent ended without a verified result.'
  else if(error?.message&&!error.message.includes('/')&&/^[a-zA-Z0-9 .:-]{1,130}$/.test(error.message))why=error.message
  console.error('No handoff.',why)
  process.exitCode=1
}finally{
  if(created){
    if(!stage&&fs.existsSync(work+'/openclaw.json')){
      try{stage=sessionStage(session)}catch{}
    }
    for(const name of [stage,vault].filter(Boolean)){
      try{os('sandbox','stop',name);log('Stopped',name)}
      catch{console.error('Check the local sandbox state with bash stunt status',name)}
    }
  }
}
