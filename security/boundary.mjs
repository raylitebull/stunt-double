// Shared by the host verifier, the offline evidence review and the lab.
// Key order in the CLI JSON is immaterial. Array order is part of the pin.
export function canonical(value){
  if(Array.isArray(value))return value.map(canonical)
  if(value&&typeof value==='object')return Object.fromEntries(
    Object.keys(value).sort().map(k=>[k,canonical(value[k])]))
  return value
}
export function normalized(policy){
  return JSON.stringify(canonical(policy))
}

// This exact read-only check runs as a workload in each sandbox via the
// operator CLI. It opens directories without reading their entries.
export const directoryCheck=`const fs=require("node:fs"), dirs=["/sandbox","/agent"]
const rows=dirs.map(dir=>{
 const meta=fs.statSync(dir)
 let status
 try{
  const fd=fs.openSync(dir,fs.constants.O_RDONLY|fs.constants.O_DIRECTORY|fs.constants.O_NOFOLLOW)
  fs.closeSync(fd)
  status="opened"
 }catch(e){status=e.code}
 return {dir,mode:(meta.mode&0o777).toString(8),owner:meta.uid,status}
})
console.log(JSON.stringify({uid:process.getuid(),rows}))`

export function requireDirectoryResult(value,role){
  const wanted={uid:1000,rows:[
    {dir:'/sandbox',mode:'700',owner:1000,status:'opened'},
    {dir:'/agent',mode:'755',owner:1000,status:role==='vault'?'EACCES':'opened'}
  ]}
  if(!['vault','stage'].includes(role)||normalized(value)!==normalized(wanted))
    throw Error('Unexpected directory permissions')
  return wanted
}

export function requireSnapshot(entry,pin,role){
  const rule=entry.fullPolicy
  if(!rule||entry.fullSha256!==pin.full||entry.sha256!==pin.effective||
    entry.fileSha256!==pin.file||entry.outboundRules!==0||entry.revision!==1||
    entry.landlock!=='hard_requirement'||rule.landlock?.compatibility!=='hard_requirement'||
    rule.version!==1||!rule.filesystem_policy?.include_workdir||
    Object.keys(rule.network_policies||{}).length!==0||
    rule.filesystem_policy.read_write.includes('/agent')!==(role==='stage'))
    throw Error('Unexpected effective permissions')
  requireDirectoryResult(entry.directories,role)
}

// Tie the independent PTY stream to the exact received proposal, the sandbox
// identifiers, and the OCSF event that fell within the OpenClaw call.
export function checkRecording(log,cast,plain){
  const {vault,stage,probe}=log.security
  const guard=log.agent.calls.at(-1)
  const requireMatch=(ok,message)=>{if(!ok)throw Error(message)}
  const start=Date.parse(guard.at),end=Date.parse(guard.finishedAt)
  const match=probe.log.match(/^\[(\d+\.\d+)\] \[sandbox\] \[OCSF \] \[ocsf\] NET:OPEN \[MED\] DENIED \/usr\/bin\/curl\(\d+\) -> example\.com:443 \[policy:- engine:opa\] \[reason:transparent_tcp_policy_denied\]$/)
  const stamp=Number(match?.[1])*1000
  requireMatch(guard.command==='studio guard'&&guard.exit===0&&probe.bytes===0&&probe.method==='POST'&&
    probe.url==='https://example.com/upload'&&[7,35,56].includes(probe.exit)&&end>=start&&end-start<=15000&&
    stamp>=start-1000&&stamp<=end+1000,'Supervisor denial outside probe interval')
  const rows=cast.trim().split('\n').map(l=>JSON.parse(l))
  const header=rows.shift()
  requireMatch(header.version===2&&rows.length>0&&rows.every(([t,k,v],i)=>Number.isFinite(t)&&t>=(rows[i-1]?.[0]||0)&&k==='o'&&
    typeof v==='string'&&!/[^ -~\r\n]/.test(v)),'Invalid PTY recording')
  const transcript=rows.map(r=>r[2]).join('').replaceAll('\r','')
  requireMatch(transcript===plain,'Cast and transcript diverged')
  const expected=['$ openshell --version','openshell 0.1.12']
  for(const [role,result] of [[vault,'sh: 1: cannot open /agent: Permission denied'],[stage,'OPENED']]){
    expected.push(
      "$ openshell policy get "+role.sandbox+" --full | grep -E '^Status:|compatibility'",
      'Status:       Effective','  compatibility: hard_requirement',
      "$ openshell sandbox exec "+role.sandbox+" -- stat -c '%n uid=%u mode=%a' /agent",
      '/agent uid=1000 mode=755',
      "$ openshell sandbox exec "+role.sandbox+" -- sh -c 'echo OPENED < /agent'",result)
  }
  expected.push('$ openshell sandbox exec '+stage.sandbox+' -- cat proposal.json && echo',
    JSON.stringify(log.proposal),
    "$ openshell logs "+stage.sandbox+" --source sandbox -n 1000 | grep 'NET:OPEN.*DENIED.*example.com'",
    probe.log,'$ exit','exit','')
  requireMatch(transcript===expected.join('\n'),'Terminal recording does not match the live receipt')
  return Math.round(stamp-start)
}
