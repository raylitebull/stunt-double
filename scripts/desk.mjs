import fs from 'node:fs'
import {createHash} from 'node:crypto'
import {notices} from './rebuild.mjs'

const file=p=>fs.readFileSync(p)
const data=(mime,p)=>'data:'+mime+';base64,'+file(p).toString('base64')
const sha=p=>createHash('sha256').update(file(p)).digest('hex')
export async function buildDesk({head,fonts,bundle}){
  const cases={}
  for(const id of ['air','shop']){
    const dir='evidence/'+id+'/'
    const proof=JSON.parse(file(dir+'evidence.json'))
    if(proof.incident.id!==id || sha(dir+'handoff.zip')!==proof.handoff.sha256)throw Error('Handoff mismatch')
    for(const n of ['broken.png','repaired.png','replay.mp4'])
      if(sha(dir+n)!==proof.handoff.files[n])throw Error('Evidence file mismatch '+n)
    cases[id]={proof,receipt:data('application/json',dir+'evidence.json'),source:data('image/png','samples/'+id+'.png'),sourceVideo:data('video/mp4','samples/'+id+'.mp4'),
      replay:data('video/mp4',dir+'replay.mp4'),broken:data('image/png',dir+'broken.png'),fixed:data('image/png',dir+'repaired.png'),
      control:data('image/png',dir+'control.png'),packet:data('application/zip',dir+'handoff.zip')}
    const later='evidence/checks/isolation-'+id+'.json'
    const cast='evidence/checks/operator-'+id+'.cast'
    cases[id].isolation={proof:JSON.parse(file(later)),receipt:data('application/json',later),
      cast:data('application/x-asciicast',cast),
      transcript:data('text/plain','evidence/checks/operator-'+id+'.txt')}
  }
  const path='evidence/comparison/'
  const comparison={}
  for(const name of ['second','alternate','fourth']){
    const proof=JSON.parse(file(path+name+'.json'))
    if(proof.incident.id!=='air'||sha(path+name+'.zip')!==proof.handoff.sha256)throw Error('Comparison mismatch')
    comparison[name]={proof,packet:data('application/zip',path+name+'.zip'),receipt:data('application/json',path+name+'.json')}
  }
  comparison.second.source=data('image/png',path+'second.png')
  comparison.second.sourceVideo=data('video/mp4',path+'second.mp4')
  cases.air.comparison=comparison
  cases.review={
    vault:file('security/vault.yaml').toString('utf8'),stage:file('security/stage.yaml').toString('utf8'),
    approved:JSON.parse(file('security/approved.json')),command:JSON.parse(file('evidence/checks/command.json')),
    mismatch:JSON.parse(file('evidence/checks/mismatch.json')),
    retained:JSON.parse(file('evidence/checks/retained.json'))
  }
  const styles=['desk/desk.css','desk/panels.css','desk/details.css'].map(p=>file(p).toString()).join('\n')
  const main=file('desk/body.html').toString()
  const js=await bundle('desk/desk.mjs','Desk')
  const payload=JSON.stringify(cases).replaceAll('<','\\u003c')
  const html=head+`<title>Stunt Double — Replay lab</title><style>${fonts}${styles}</style><body>${main}
  <script type="application/json" id="data">${payload}</script>
  <script>${js}</script>
  <details hidden id="licenses"><summary>Third-party notices</summary><pre>${notices().replaceAll('&','&amp;').replaceAll('<','&lt;')}</pre></details>
  </body></html>`
  fs.writeFileSync('dist/index.html',html)
  console.log('Offline desk · '+(Buffer.byteLength(html)/1048576).toFixed(2)+' MiB')
}
