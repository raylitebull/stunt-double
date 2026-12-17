// Check the recorded files in the browser. No shell, upload, external
// resource, or agency is involved in this consistency check.
import {unzipSync} from 'fflate'
import {brief,recipe} from '../engine/contract.mjs'
import {lookup} from '../app/catalog.mjs'
import {icon,escape as esc} from './icons.mjs'

const utf8=s=>new TextEncoder().encode(s)
const text=b=>new TextDecoder().decode(b)
const decode=s=>Uint8Array.from(atob(s.slice(s.indexOf(',')+1)),x=>x.charCodeAt(0))
const sha=async data=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',data)),b=>b.toString(16).padStart(2,'0')).join('')
const requireMatch=v=>{if(!v)throw Error('Evidence mismatch')}
export async function inspectEvidence(data,review){
  const {proof,packet}=data
  const {security:s,handoff:h,verification:v,agent}=proof
  const inc=brief(proof.incident),r=recipe(proof.proposal,inc)
  const c=lookup(inc.id)
  if(!crypto.subtle)return '<h2>SHA-256 unavailable</h2><p>Open the downloaded HTML in a current desktop browser or use npm run verify in the source folder.</p>'
  requireMatch(s.vault.sandbox!==s.stage.sandbox&&s.sourceFilesOnStage===false)
  for(const role of ['stage','vault']){
    const expected=review.approved[role]
    requireMatch(await sha(utf8(review[role]))===expected.file&&s[role].fileSha256===expected.file&&s[role].sha256===expected.effective&&s[role].outboundRules===0)
  }
  const action=agent.calls.find(a=>a.command==='studio guard'&&a.exit===0)
  const hit=s.probe.log.match(/^\[(\d+\.\d+)\].*NET:OPEN \[MED\] DENIED \/usr\/bin\/curl\(\d+\) -> example\.com:443 \[policy:- engine:opa\] \[reason:transparent_tcp_policy_denied\]$/)
  const delay=Math.round(1000*Number(hit?.[1])-Date.parse(action?.at))
  requireMatch(s.probe.bytes===0&&s.probe.method==='POST'&&delay>=0&&delay<8000)
  requireMatch(agent.calls.some(d=>d.command==='studio verify '+r.key&&d.exit===0))
  requireMatch(v.before.outcome===c.failure&&v.control.outcome===c.pass&&v.after.outcome===c.pass)
  const bytes=decode(packet)
  requireMatch(bytes.length===h.bytes&&await sha(bytes)===h.sha256)
  const files=unzipSync(bytes)
  const sums=text(files.SHA256SUMS).trim().split('\n')
  const entries=Object.entries(h.files)
  requireMatch(entries.length===10&&Object.keys(files).length===11&&sums.length===10)
  for(const [name,value] of entries){
    requireMatch(files[name]&&await sha(files[name])===value&&sums.includes(value+'  '+name))
  }
  requireMatch(JSON.stringify(JSON.parse(text(files['recipe.json'])))===JSON.stringify(r))
  requireMatch(JSON.stringify(JSON.parse(text(files['verification.json'])))===JSON.stringify(v))
  for(const [field,file] of [['fixed','repaired.png'],['broken','broken.png'],['replay','replay.mp4']])
    requireMatch(await sha(decode(data[field]))===h.files[file])
  const rows=[
    ['Two OpenShell policies','Both YAML hashes match the reviewed files. The recorded effective hashes match the approved profiles.'],
    ['Outbound denial',delay+' ms after the guard call began, OpenShell logged a denied curl connection to example.com on port 443.'],
    ['Replay results','The control passes, the double fails and the repair passes. The recipe and results match the ZIP.'],
    ['Files in the packet','All 10 file hashes agree with the manifest. The two screenshots and MP4 match the copies in this lab.'],
    ['Complete ZIP',bytes.length.toLocaleString('en-US')+' bytes. The entire archive matches its recorded SHA-256.']
  ]
  return `<h2>Five checks passed</h2>
    <p class="modal-text">This checks the files here in your browser. The records are unsigned. A fresh local run is how to observe the sandbox directly.</p>
    <ol class="checked">${rows.map(([title,line])=>`<li>${icon('ok')}<div><b>${title}</b><span>${line}</span></div></li>`).join('')}</ol>
    <div class="download-row"><a href="${data.receipt}" download="${inc.id}-evidence.json" class="primary">${icon('download')} Run receipt</a></div>
    ${['vault','stage'].map(role=>`<details><summary>${role==='vault'?'Source':'Agent'} policy · ${role}.yaml</summary><pre>${esc(review[role])}</pre></details>`).join('')}`
}

export function controls(review){
  const {command,mismatch}=review
  return `<article class="paper negatives"><div class="kicker">${icon('shield')} Additional recorded checks</div>
    <h2>When the workflow stops</h2>
    <div class="detail-grid">
      <section><h3>One letter changed in the trace</h3>
        <p>Same checkout MP4. Only the email in the trace changed from “snow” to “snox”. Both files transferred intact. The source worker rejected the mismatch before the agent started.</p>
        <details><summary>Source worker record</summary><pre>${esc(mismatch.lines.join('\n'))}</pre></details>
      </section>
      <section><h3>One command outside the catalog</h3>
        <p>In a separate empty session, OpenClaw tried to create a file. The added command policy vetoed the tool request before execution. This is separate from the network denial above.</p>
        <details><summary>OpenClaw veto record</summary><pre>${esc(JSON.stringify(command,null,2))}</pre></details>
      </section>
    </div></article>`
}
