// Release from an explicit list. Never walk the project, a user's videos,
// the OpenClaw home or the run tree looking for things to ship.
import fs from 'node:fs'
import path from 'node:path'
import {createHash} from 'node:crypto'
import {zipSync,unzipSync} from 'fflate'
import {staticSite} from './site.mjs'
import './verify.mjs'
import './build.mjs'

const source={
  '':'.dockerignore .gitattributes .gitignore CREDITS.md Dockerfile README.md Run-Live.ps1 package.json package-lock.json stunt',
  app:'catalog.mjs journey.css journey.mjs',
  desk:'audit.mjs body.html compare.mjs desk.css desk.mjs details.css film.html icons.mjs isolation.mjs panels.css panels.mjs watch.html',
  docs:'RUN.md SECURITY.md ADAPTERS.md JUDGE.md replay.png live.png preview.gif',
  engine:'browser.mjs capture.mjs contract.mjs pixels.mjs studio.mjs vault.mjs',
  'evidence/air':'broken.png control.png evidence.json handoff.zip repaired.png replay.mp4 terminal.json',
  'evidence/shop':'broken.png control.png evidence.json handoff.zip repaired.png replay.mp4',
  'evidence/comparison':'alternate.json alternate.zip second.json second.mp4 second.png second.zip second.trace.json fourth.json fourth.zip',
  'evidence/checks':'air.json shop.json mismatch.json command.json retained.json isolation-air.json isolation-shop.json operator-air.cast operator-shop.cast operator-air.txt operator-shop.txt',
  'evidence/gate':'effective-policy.txt gateway.txt marker.txt openclaw.json openshell.log',
  film:'README.md REVIEW.md SPEC.md STORYBOARD.md animate.js artwork.mjs capture.mjs direct.mjs frame.css mix.py narration.json record-live.mjs timing.json voice.py',
  samples:'air.mp4 air.png air.trace.json shop.mp4 shop.png shop.trace.json',
  scripts:'agent.mjs build.mjs capture-proof.mjs check-policy.mjs desk.mjs evidence.mjs investigate.mjs package.mjs permit.mjs rebuild.mjs record-inspection.py rehearse.mjs replay-page.mjs runtime.sh serve.mjs site.mjs verify.mjs watch.mjs windows.sh',
  security:'approved.json boundary.mjs gateway.toml stage.yaml stunt-permit.mjs vault.yaml',
  skill:'task.txt','skill/stunt-double':'SKILL.md',templates:'regression.mjs'
}
const output='dist/release'
fs.mkdirSync(output,{recursive:true})
const hash=bytes=>createHash('sha256').update(bytes).digest('hex')
const read=file=>{
  const stat=fs.lstatSync(file)
  if(!stat.isFile()||stat.size===0)throw Error('Missing regular file '+file)
  return fs.readFileSync(file)
}
const sourceFiles={}
for(const [dir,items] of Object.entries(source)){
  for(const name of items.split(' ')){
    const key=path.posix.join(dir,name)
    sourceFiles[key]=read(key)
  }
}
function write(name,data){
  fs.writeFileSync(output+'/'+name,data)
  console.log(name,data.length,hash(data))
}
function archive(name,files){
  const packed=Object.fromEntries(Object.entries(files).sort(([a],[b])=>a<b?-1:1).map(([file,body])=>{
    const mode=file==='stunt'?0o100755:0o100644
    return [file,[body,{os:3,attrs:mode<<16,level:/\.(zip|mp4|png)$/.test(file)?0:7}]]
  }))
  const zipped=zipSync(packed,{mtime:new Date(1980,0,1,0,0,0)})
  const extracted=unzipSync(zipped)
  for(const [file,original] of Object.entries(files))if(!original.equals(extracted[file]))throw Error('Archive check failed on '+file)
  write(name,zipped)
}
const sums=files=>Buffer.from(Object.keys(files).sort().map(k=>hash(files[k])+'  '+k+'\n').join(''))
archive('Stunt-Double-Source.zip',sourceFiles)
const lab=read('dist/index.html')
write('Stunt-Double.html',lab)
const kit=process.argv.indexOf('--kit')
if(kit!==-1){
  const movie=process.argv[kit+1]||'delivery'
  const files={
    'START-HERE.md':read('docs/JUDGE.md'),
    'Preview.gif':read('docs/preview.gif'),
    'Stunt-Double.html':lab,
    'CREDITS.md':read('CREDITS.md'),
    'packets/boarding-pass.zip':read('evidence/air/handoff.zip'),
    'packets/boarding-pass-live.zip':read('evidence/comparison/alternate.zip'),
    'packets/checkout.zip':read('evidence/shop/handoff.zip'),
    'evidence/live-air.json':read('evidence/checks/air.json'),
    'evidence/live-shop.json':read('evidence/checks/shop.json'),
    'evidence/wrong-recording.json':read('evidence/checks/mismatch.json'),
    'evidence/command-veto.json':read('evidence/checks/command.json'),
    'evidence/retained.json':read('evidence/checks/retained.json'),
    ...Object.fromEntries(['air','shop'].flatMap(id=>['isolation-'+id+'.json','operator-'+id+'.cast','operator-'+id+'.txt']
      .map(f=>['evidence/'+f,read('evidence/checks/'+f)])))
  }
  for(const f of ['Stunt-Double.mp4','Stunt-Double.srt','Thumbnail.png','Live-run-6x.mp4'])files[f]=read(path.join(movie,f))
  files.SHA256SUMS=sums(files)
  archive('Stunt-Double-Judge-Kit.zip',files)
  archive('Stunt-Double-Site.zip',staticSite(files,read(output+'/Stunt-Double-Source.zip')))
}
