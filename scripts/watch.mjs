// Read-only single-run viewer. The browser has no "execute", "upload" or
// filesystem API. Only a local operator can start an investigation.
import fs from 'node:fs'
import http from 'node:http'
import path from 'node:path'
import {spawn} from 'node:child_process'
import {createInterface} from 'node:readline'
import {DatabaseSync} from 'node:sqlite'
import {zstdDecompressSync} from 'node:zlib'
import {brief,recipe} from '../engine/contract.mjs'
import {hash,insist} from './evidence.mjs'
import {lookup,pick} from '../app/catalog.mjs'
import {vocabulary} from './permit.mjs'

const id=process.argv[2]||'air', c=lookup(id)
const {SD,OPENCLAW_STATE_DIR:store}=process.env
insist(SD&&store===path.join(SD,'home/.openclaw'),'Start with ./stunt watch')
const host='127.0.0.1', port=4189
const state={id,product:c.product,title:c.title,phase:'starting',start:Date.now(),calls:[]}
const logo=fs.readFileSync('desk/body.html','utf8').match(/<svg class="logo".*?<\/svg>/)[0]
const html=fs.readFileSync('desk/watch.html','utf8').replace('<!--mark-->',logo)
const assets=new Map()
function load(route,file,type,download){
  assets.set(route,{bytes:fs.readFileSync(file),type,download})
}
load('/space.woff2','node_modules/@fontsource-variable/space-grotesk/files/space-grotesk-latin-wght-normal.woff2','font/woff2')
load('/manrope.woff2','node_modules/@fontsource-variable/manrope/files/manrope-latin-wght-normal.woff2','font/woff2')
load('/plex.woff2','node_modules/@fontsource/ibm-plex-mono/files/ibm-plex-mono-latin-500-normal.woff2','font/woff2')
let session,stage,vault,child,done=false,closing=false
const logCommands=new Set(vocabulary(id))
function refresh(){
  if(!session||!['agent','checking'].includes(state.phase)||done)return
  let db
  try{
    // The full trajectory can be flushed at the end of a turn. Show only
    // allowlisted command labels from the append-only working transcript
    // while it runs, then replace them with the independently checked trace.
    db=new DatabaseSync(path.join(store,'agents/main/agent/openclaw-agent.sqlite'),{readOnly:true})
    const rows=db.prepare(`select event_json,event_zstd,created_at from transcript_events
      where session_id=? and message_role in ('assistant','toolResult') order by seq limit 96`).all(session)
    const events=rows.map(r=>({time:r.created_at,message:JSON.parse(
      r.event_json||zstdDecompressSync(r.event_zstd,{maxOutputLength:1024*1024}).toString('utf8')).message}))
    const calls=[]
    for(const {message,time} of events){
      if(message?.role!=='assistant'||!Array.isArray(message.content))continue
      for(const entry of message.content){
        const cmd=entry.arguments?.command
        if(entry.type!=='toolCall'||entry.name!=='exec'||!logCommands.has(cmd))continue
        const res=events.find(r=>r.message?.role==='toolResult'&&r.message.toolCallId===entry.id)?.message
        calls.push({at:new Date(time).toISOString(),command:cmd,status:!res?'running':res.details?.exitCode===0?'done':'error'})
      }
    }
    state.calls=calls
  }catch{
    // During startup the isolated OpenClaw database may not yet exist or be unlocked.
    // The final source of truth is the verifier's paired, validated tool trace.
  }finally{db?.close()}
}
function receive(line){
  console.log(line)
  let m
  if((m=line.match(/\[01\] Preparing the source room (src-(?:air|shop)-([a-f0-9]{8}))$/))){
    vault=m[1];session='sd-'+id+'-'+m[2];state.vault=vault;state.phase='source'
  }else if(line.endsWith('Both source files verified in the source sandbox.')){
    state.transferred=true
  }else if(line.startsWith('{"version":')&&state.phase==='source'){
    state.incident=brief(JSON.parse(line))
  }else if(line.includes('[03] OpenClaw')&&session&&line.endsWith(session)){
    state.phase='agent'
    state.policyReady=true
  }else if((m=line.match(/\[04\] Inspecting .* (oc-[a-z0-9]{16})$/))){
    stage=m[1];state.stage=stage;state.phase='checking';refresh()
  }else if(line.includes('[05] Rebuilding')&&stage){
    const checked=JSON.parse(fs.readFileSync(path.join(SD,'runs',session,'proof.json')))
    insist(checked.security.stage.sandbox===stage&&checked.security.vault.sandbox===vault,'Unexpected sandbox pair')
    state.phase='rebuild'
    state.calls=checked.agent.calls.map(r=>({at:r.at,command:r.command,status:r.exit===0?'done':'error'}))
    state.block=checked.security.probe.log
    state.permits=checked.security.commandPolicy.permitted
    const proposed=recipe(checked.proposal,state.incident)
    state.value=pick(id,proposed.key)
  }
}
function finish(code){
  if(code===0&&state.phase==='rebuild'){
    const folder=path.join('dist/runs',session)
    const receipt=JSON.parse(fs.readFileSync(folder+'/evidence.json'))
    const {handoff,verification:v}=receipt
    insist(hash(fs.readFileSync(folder+'/handoff.zip'))===handoff.sha256,'Unexpected handoff')
    insist(v.before.outcome===c.failure&&v.after.outcome===c.pass,'Unexpected outcome')
    for(const [name,type] of [['broken.png','image/png'],['repaired.png','image/png'],['replay.mp4','video/mp4']]){
      const file=folder+'/packet/'+name
      insist(hash(fs.readFileSync(file))===handoff.files[name],'Unexpected media')
      load('/'+name,file,type)
    }
    load('/evidence.json',folder+'/evidence.json','application/json','evidence.json')
    load('/handoff.zip',folder+'/handoff.zip','application/zip','stunt-double-'+id+'.zip')
    state.sha=handoff.sha256
    state.bytes=handoff.bytes
    state.results=[v.control.outcome,v.before.outcome,v.after.outcome]
    state.phase='verified'
  }else state.phase='failed'
}
function stop(){
  if(!done){
    closing=true
    console.log('The active run will finish before the viewer exits.')
    return
  }
  server.close(()=>process.exit(state.phase==='verified'?0:1))
  server.closeAllConnections()
}
const server=http.createServer((req,res)=>{
  res.setHeader('Cache-Control','no-store')
  res.setHeader('Content-Security-Policy',"default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src 'self'; font-src 'self'; media-src 'self'; connect-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'")
  res.setHeader('X-Content-Type-Options','nosniff')
  res.setHeader('Cross-Origin-Resource-Policy','same-origin')
  res.setHeader('Referrer-Policy','no-referrer')
  const deny=()=>res.writeHead(404).end()
  if(!['GET','HEAD'].includes(req.method)||req.headers.host!==host+':'+port||req.headers['sec-fetch-site']==='cross-site')return deny()
  const send=(type,body)=>{
    res.writeHead(200,{'Content-Type':type,'Content-Length':Buffer.byteLength(body)})
    res.end(req.method==='HEAD'?undefined:body)
  }
  if(req.url==='/')return send('text/html; charset=utf-8',html)
  if(req.url==='/state')return send('application/json',JSON.stringify(state))
  const item=assets.get(req.url)
  if(!item||(state.phase!=='verified'&&!req.url.endsWith('.woff2')))return deny()
  if(item.download)res.setHeader('Content-Disposition','attachment; filename="'+item.download+'"')
  send(item.type,item.bytes)
})
server.on('error',e=>{console.error('Viewer unavailable on 127.0.0.1:4189',e.code);process.exit(1)})
server.listen(port,host,()=>{
  console.log('Follow this investigation at http://'+host+':'+port+'/')
  const args=['stunt','run',id,process.argv[3]||'']
  const env={SD_ROOT:SD,PATH:'/usr/local/bin:/usr/bin:/bin',HOME:process.env.HOME,LANG:'C.UTF-8',SD_FICTIONAL_INPUT:process.env.SD_FICTIONAL_INPUT,SD_WIDTH:process.env.SD_WIDTH}
  child=spawn('bash',args,{env,stdio:['ignore','pipe','inherit'],detached:true})
  const clock=setInterval(refresh,1100)
  const lines=createInterface({input:child.stdout})
  lines.on('line',receive)
  child.once('close',code=>{
    clearInterval(clock)
    try{finish(code)}catch{state.phase='failed';console.error('Unable to verify the local run. Downloads withheld.')}
    state.end=Date.now();done=true
    setTimeout(stop,20*60*1000).unref()
    if(closing)stop()
    else console.log('Press Ctrl+C to close the local viewer. It closes after 20 minutes.')
  })
})
process.on('SIGINT',stop)
process.on('SIGTERM',stop)
