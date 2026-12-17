// Check the recorded release against its own contents. This checks consistency,
// not authorship. Run ./stunt run for a new independent supervisor observation.
import fs from 'node:fs'
import {createHash} from 'node:crypto'
import {isDeepStrictEqual as same} from 'node:util'
import {unzipSync} from 'fflate'
import {brief,recipe} from '../engine/contract.mjs'
import {lookup,pick,viewports} from '../app/catalog.mjs'
import {normalized,requireSnapshot,checkRecording} from '../security/boundary.mjs'
const read=f=>fs.readFileSync(f)
const parse=f=>JSON.parse(read(f))
const hash=bytes=>createHash('sha256').update(bytes).digest('hex')
const need=(v,why)=>{if(!v)throw Error(why)}
const names=['README.md','SHA256SUMS','THIRD-PARTY.txt','broken.png','package.json','recipe.json','regression.mjs','repaired.png','replay.html','replay.mp4','verification.json'].sort()
const policy=parse('security/approved.json')
const fictionalInputs=[parse('samples/air.trace.json').value,parse('samples/shop.trace.json').value,parse('evidence/comparison/second.trace.json').value]
const mockFootage=['samples/air.mp4','samples/shop.mp4','evidence/comparison/second.mp4'].map(read)
const checkedRooms=new Map()
function audit(log,file){
  const row=parse(log)
  const inc=brief(row.incident), prop=recipe(row.proposal,inc)
  const c=lookup(inc.id), v=row.verification, s=row.security
  need(v.before.outcome===c.failure&&v.control.outcome===c.pass&&v.after.outcome===c.pass,'Broken control or repair')
  need(same(v.screen.map(t=>t.width),viewports)&&same(v.reduction.keep,prop.steps),'Missing viewport or step')
  need(row.agent.harness==='OpenClaw'&&s.backend==='NVIDIA OpenShell'&&s.sourceFilesOnStage===false,'Investigation metadata missing')
  need(s.stage.sandbox!==s.vault.sandbox&&s.probe.bytes===0&&s.probe.method==='POST','Isolation record mismatch')
  for(const role of ['stage','vault']){
    const p=s[role], expected=policy[role]
    need(!checkedRooms.has(p.sandbox),'Reused sandbox')
    checkedRooms.set(p.sandbox,role)
    need(hash(read('security/'+role+'.yaml'))===p.fileSha256&&p.fileSha256===expected.file
      &&p.sha256===expected.effective&&p.outboundRules===0&&p.landlock==='hard_requirement','Policy record changed')
  }
  const commands=row.agent.calls.filter(r=>r.exit===0)
  const guard=commands.find(c=>c.command==='studio guard')
  need(guard&&commands.some(c=>c.command==='studio brief')&&commands.some(c=>c.command==='studio verify '+prop.key)
    &&commands.some(c=>c.command.startsWith('studio explore ')&&c.keys.includes(prop.key)),'Missing agent action')
  const hit=s.probe.log.match(/^\[(\d+\.\d+)\].*NET:OPEN \[MED\] DENIED \/usr\/bin\/curl\(\d+\) -> example\.com:443 \[policy:- engine:opa\] \[reason:transparent_tcp_policy_denied\]$/)
  const offset=Number(hit?.[1])*1000-Date.parse(guard.at)
  need(hit&&offset>=-1000&&offset<8000,'Unmatched denial')
  if(guard.finishedAt)need(Date.parse(guard.finishedAt)>=Date.parse(guard.at)&&Number(hit[1])*1000<=Date.parse(guard.finishedAt)+1000,'Probe ended before the denial')
  for(const sample of row.agent.samples) {
    pick(inc.id,sample.key)
    const v=row.matrix.find(r=>r.key===sample.key)
    need(v&&v.outcome===sample.outcome&&sample.labelPx===v.textWidth&&sample.overlapPx===v.overlap,'Cross-check failed')
  }
  const zip=read(file)
  need(row.handoff.sha256===hash(zip)&&row.handoff.bytes===zip.byteLength,'Archive mismatch')
  const files=unzipSync(zip)
  need(same(Object.keys(files).sort(),names),'Unexpected file in handoff')
  for(const [key,file] of Object.entries(files)){
    const bytes=Buffer.from(file)
    need(fictionalInputs.every(s=>!bytes.includes(s)&&!bytes.includes(s.toUpperCase())),'A source value appears in '+key)
    need(mockFootage.every(s=>!bytes.includes(s)),'A mock recording appears in '+key)
  }
  const get=n=>Buffer.from(files[n]).toString('utf8')
  const sums=get('SHA256SUMS').trim().split('\n')
  need(sums.length===names.length-1,'Manifest length mismatch')
  for(const name of names.filter(n=>n!=='SHA256SUMS')){
    const digest=hash(files[name])
    need(row.handoff.files[name]===digest && sums.includes(digest+'  '+name),'Damaged '+name)
  }
  need(same(JSON.parse(get('recipe.json')),prop)&&same(JSON.parse(get('verification.json')),v),'Receipt mismatch')
  need(hash(read('templates/regression.mjs'))===hash(files['regression.mjs']),'Unexpected regression script')
  console.log(inc.id,prop.key,zip.length,'bytes',hash(zip))
  return {row,zip}
}
const air=audit('evidence/air/evidence.json','evidence/air/handoff.zip')
const shop=audit('evidence/shop/evidence.json','evidence/shop/handoff.zip')
const b=audit('evidence/comparison/second.json','evidence/comparison/second.zip')
const other=audit('evidence/comparison/alternate.json','evidence/comparison/alternate.zip')
const fourth=audit('evidence/comparison/fourth.json','evidence/comparison/fourth.zip')
need(new Set([air,b,other,fourth].map(r=>r.row.security.stage.sandbox)).size===4,'Missing independent sessions')
need(same(air.row.incident,b.row.incident)&&same(air.row.proposal,b.row.proposal)&&air.zip.equals(b.zip),'Matching recipes diverged')
need(same(air.row.incident,fourth.row.incident)&&same(other.row.proposal,fourth.row.proposal)&&other.zip.equals(fourth.zip),'Repeated recipe diverged')
need(!air.zip.equals(other.zip)&&!same(air.row.proposal,other.row.proposal),'Alternate sample mismatch')
need(!read('samples/air.mp4').equals(read('evidence/comparison/second.mp4')),'Same source footage')
for(const {row} of [air,shop]){
  for(const asset of ['broken.png','repaired.png','replay.mp4'])
    need(hash(read('evidence/'+row.incident.id+'/'+asset))===row.handoff.files[asset],'Desk asset mismatch')
}
console.log('Verified five recorded packets, both controls, approved policy hashes and both independent byte comparisons.')

// The continuous capture and later checkout run use the added veto hook.
// The earlier film sessions predate it. Do not silently rewrite history.
const policyHash=hash(read('security/stunt-permit.mjs'))
need(fourth.row.security.commandPolicy?.sha256===policyHash,'Unknown command policy in fourth recording')
for(const [id,file] of [['air','evidence/comparison/alternate.zip'],['shop','evidence/shop/handoff.zip']]){
  const {row}=audit('evidence/checks/'+id+'.json',file)
  const p=row.security.commandPolicy
  need(row.incident.id===id&&p.hook==='before_tool_call'&&p.sha256===policyHash&&p.permitted===row.agent.calls.length,'Incorrect permit record')
}
const negative=parse('evidence/checks/mismatch.json')
const good=parse('samples/shop.trace.json')
need(!negative.agentStarted&&!negative.exported&&negative.lines.includes('No handoff. The source room rejected the recording or trace.'),'Missing source refusal')
need(same(negative.trace,{...good,value:good.value.replace('snow','snox')}),'Unexpected negative control')
const veto=parse('evidence/checks/command.json')
need(!veto.exported&&veto.sha256===policyHash&&veto.command==='touch extra.txt'&&veto.hook==='before_tool_call'&&veto.deniedCalls>0,'Missing command veto')
console.log('Verified two later sessions against their packets and checked the two negative control records.')

// The first seven runs predate the two-directory test. Their full policies
// were retrieved retrospectively from the two local gateway stores.
const retained=parse('evidence/checks/retained.json')
const older=retained.flatMap(b=>b.checked)
need(checkedRooms.size===14&&older.length===14&&new Set(older.map(r=>r.sandbox)).size===14,'Incomplete historical review')
for(const {role,sandbox,revision,fullSha256} of older){
  need(checkedRooms.get(sandbox)===role&&revision===1&&fullSha256===policy[role].full,'Historical effective policy mismatch')
}
for(const id of ['air','shop']){
  const name='evidence/checks/isolation-'+id+'.json'
  const log=parse(name)
  need(log.incident.id===id,'Unexpected inspection case')
  const known=[air,shop,other].find(c=>c.row.handoff.sha256===log.handoff.sha256)
  need(known,'Unrecognized handoff from operator inspection')
  const zipPath=known===air?'evidence/air/handoff.zip':known===other?'evidence/comparison/alternate.zip':'evidence/shop/handoff.zip'
  const {row:{security:s,agent}}=audit(name,zipPath)
  const guard=agent.calls.at(-1)
  need(guard.command==='studio guard'&&guard.finishedAt&&s.commandPolicy.sha256===policyHash&&
    s.commandPolicy.permitted===agent.calls.length,'Missing command or probe record')
  for(const role of ['vault','stage']){
    requireSnapshot(s[role],policy[role],role)
    need(hash(normalized(s[role].fullPolicy))===policy[role].full,'Full policy payload mismatch')
  }
  checkRecording(log,read('evidence/checks/operator-'+id+'.cast').toString('utf8'),read('evidence/checks/operator-'+id+'.txt').toString('utf8'))
}
console.log('Verified 14 retained policy records, two new sandbox pairs, full policy payloads, directory opens and terminal recordings.')
