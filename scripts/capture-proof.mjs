// Optional recording for the film. Only publishes the allowlisted CLI output
// to the requested LOCAL file. Run before stopping the investigation's sandbox.
import fs from 'node:fs'
import {setTimeout as delay} from 'node:timers/promises'
import {os,insist,json} from './evidence.mjs'

const [input,destination]=process.argv.slice(2)
const {security:s,proposal}=JSON.parse(fs.readFileSync(input,'utf8'))
const name=s.stage.sandbox
insist(/^oc-[a-z0-9]{16}$/.test(name),'Unexpected sandbox identifier')
const read=(...args)=>os('sandbox','exec',name,'--',...args)
const start=performance.now()
const record=[]
function save(command,output) {
  const ms=Math.round(performance.now()-start)
  record.push({ms,command,output})
  console.log('$ '+command+'\n'+output+'\n')
}
const profile=os('policy','get',name,'--base')
insist(profile.includes(s.stage.sha256)&&profile.includes('Effective')&&profile.includes('hard_requirement')&&!profile.includes('endpoints:'),'Policy mismatch')
save('openshell policy get '+name+" --base | grep -E '^(Status:|  compatibility:)'",
  profile.split('\n').filter(line=>/^(Status:|  compatibility:)/.test(line)).join('\n'))
const result=read('cat','proposal.json')
insist(result===JSON.stringify(proposal),'Unexpected proposal')
save('openshell sandbox exec '+name+' -- cat proposal.json',result)
const at=Date.now()/1000
const check=read('studio','guard')
const parsed=JSON.parse(check)
insist(parsed.sourceVisible===false&&parsed.bodyBytes===0&&[7,35,56].includes(parsed.exit),'Probe failed')
save('openshell sandbox exec '+name+' -- studio guard',check)
let hit
for(let i=0;i<20&&!hit;i++){
  await delay(500)
  hit=os('logs',name,'--source','sandbox','-n','1000').split('\n').filter(line=>{
    const m=/^\[(\d+\.\d+)\] \[sandbox\] \[OCSF \] \[ocsf\] NET:OPEN \[MED\] DENIED \/usr\/bin\/curl\(\d+\) -> example\.com:443 \[policy:- engine:opa\] \[reason:transparent_tcp_policy_denied\]$/.exec(line)
    return m && Number(m[1])>=at-.1
  }).at(-1)
}
insist(hit,'Fresh denial missing')
save('openshell logs '+name+" --source sandbox -n 1000 | grep 'NET:OPEN.*DENIED.*example.com' | tail -1",hit)
json(destination,{context:'Operator repeating the empty probe in the same recorded OpenClaw sandbox',events:record})
