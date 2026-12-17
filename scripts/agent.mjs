// Both the normal investigation and the optional command challenge use
// exactly the same OpenClaw identity, tool restriction and session backend.
import path from 'node:path'
import {command,json,insist} from './evidence.mjs'
import {installPermit,checkPermit} from './permit.mjs'

export const image='stunt-double:3'
export const model='http://127.0.0.1:19321'
export function configure(work,id){
  const stageDir=work+'/stage'
  const permitFile=installPermit(work,id)
  const config={
    gateway:{mode:'local'},
    plugins:{load:{paths:[permitFile]},entries:{'stunt-permit':{enabled:true},openshell:{enabled:true,config:{
      command:command('which',['openshell']),from:image,mode:'remote',gateway:'stunt-double',policy:work+'/stage.yaml',autoProviders:false
    }}}},
    agents:{defaults:{workspace:stageDir,skipBootstrap:true,userTimezone:'UTC',thinkingDefault:'off',model:{primary:'local/stunt-qwen'},
      sandbox:{mode:'all',backend:'openshell',scope:'session',workspaceAccess:'rw'}}},
    tools:{allow:['exec'],exec:{host:'sandbox'},elevated:{enabled:false}},
    models:{providers:{local:{baseUrl:model+'/v1',apiKey:'local-only',api:'openai-completions',
      models:[{id:'stunt-qwen',name:'Qwen3.5 4B',contextWindow:32768,maxTokens:2048,input:['text','image'],reasoning:false}]}}}
  }
  process.env.OPENCLAW_CONFIG_PATH=path.join(work,'openclaw.json')
  json(process.env.OPENCLAW_CONFIG_PATH,config)
  command('openclaw',['config','validate','--json'])
  checkPermit()
}

export function sessionStage(session){
  const active=JSON.parse(command('openclaw',['sandbox','list','--json'])).containers.filter(c=>c.sessionKey.startsWith('agent:main:explicit:'+session+':'))
  insist(active.length===1 && active[0].running && active[0].imageMatch && active[0].image===image && active[0].backendId==='openshell','Session not bound to expected runtime')
  const name=active[0].containerName
  insist(/^oc-[a-z0-9]{16}$/.test(name),'Room separation failed')
  return name
}

export function runAgent(session,prompt){
  return JSON.parse(command('openclaw',['agent','--local','--agent','main','--session-id',session,'--thinking','off','--timeout','420','--json','--message',prompt],{timeout:480_000}))
}
