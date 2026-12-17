// Host-only OpenClaw plugin. Each run gets a private copy and command catalog
// beside its config, outside the agent workspace. The plugin cannot grant a
// permission, only veto a tool request before OpenClaw dispatches it.
import fs from 'node:fs'
import path from 'node:path'

export default {
  id:'stunt-permit',
  name:'Stunt Double command policy',
  description:'Limit each investigation to its catalog of local experiments.',
  register(api){
    api.on('before_tool_call',event=>{
      const reject={block:true,blockReason:'No additional command is authorized. End the turn now with your observations. The operator checks the network evidence separately.'}
      try{
        const dir=path.dirname(process.env.OPENCLAW_CONFIG_PATH)
        const permit=JSON.parse(fs.readFileSync(path.join(dir,'commands.json'),'utf8'))
        const log=path.join(dir,'permits.ndjson')
        const previous=fs.existsSync(log)?fs.readFileSync(log,'utf8').trim().split('\n').filter(Boolean).map(s=>JSON.parse(s)):[]
        const args=event.params||{}
        const {command:cmd}=args
        const safe=event.toolName==='exec'&&!event.toolKind?.startsWith('code_mode')
          &&Object.keys(args).every(k=>['command','pty','timeout','yieldMs','background','host','workdir'].includes(k))
          &&(args.host===undefined||args.host==='sandbox')&&(!args.workdir||args.workdir==='/sandbox')
          &&!args.pty&&!args.background&&typeof cmd==='string'&&permit.includes(cmd)
        const prior=previous.map(row=>row.command)
        const authorized=safe && previous.length<10 && !prior.includes('studio guard') &&
          !prior.includes(null) && !prior.includes(cmd) && (
            !previous.length ? cmd==='studio brief' :
            prior.some(v=>v.startsWith('studio verify ')) ? cmd==='studio guard' :
            cmd.startsWith('studio explore ') || (cmd.startsWith('studio verify ')&&prior.some(v=>v.startsWith('studio explore ')))
          )
        // Never log arbitrary command strings or tool payloads in the receipt.
        fs.appendFileSync(log,JSON.stringify({command:authorized?cmd:null})+'\n',{mode:0o600})
        if(!authorized)return reject
      }catch{return reject}
    })
  }
}
