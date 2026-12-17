import {lookup,pick,steps} from '../app/catalog.mjs'
import {icon,escape as esc} from './icons.mjs'

const when=ts=>ts.slice(11,19)
const pill=(pass,text)=>`<span class="chip ${pass?'pass':''}">${text}</span>`
export function trace(proof) {
  const {agent,incident,verification,proposal}=proof
  const {id,width}=incident, c=lookup(id),air=id==='air'
  const {trials,keep}=verification.reduction
  const commandName=call=>call.command.split(' ')[1]
  function explain(call) {
    if(call.exit!==0)return 'Command failed'
    switch(commandName(call)){
      case 'brief':return 'Passing control established'
      case 'explore':{
        const matches=call.keys.filter(k=>agent.samples.some(s=>s.key===k&&s.outcome===c.failure)).length
        return matches+' of '+call.keys.length+' matched'
      }
      case 'verify':return 'Reduced and replayed'
      case 'guard':return 'Outbound probe blocked'
    }
  }
  return `<div class="detail-grid">
    <article class="dark commands"><div class="row"><span class="kicker">${icon('terminal')} OpenClaw · exec</span><span class="mono">UTC</span></div>
      <h2>${agent.calls.length} tool calls <span>in ${(agent.durationMs/1000).toFixed(1)}s</span></h2>
      <ol>${agent.calls.map((call,i)=>`<li><time>${when(call.at)}</time><div><code>${esc(call.command)}</code><p>${explain(call)}</p></div><b>${icon(call.exit?'alert':'check')}</b></li>`).join('')}</ol>
      <div class="smallprint">OpenClaw ${agent.version} &nbsp; / &nbsp; ${agent.model} · local</div>
    </article>
    <article class="paper reduction"><div class="row"><span class="kicker">Action reduction</span><span class="mono">${trials.length} → ${keep.length}</span></div><h2>Which steps matter?</h2>
      <p>Each trial removes one action and starts a fresh browser journey. The tool keeps the shorter sequence only when the failure survives.</p>
      <ol>${trials.map(({drop,outcome},i)=>`<li class="${keep.includes(drop)?'kept':''}"><span>0${i+1}</span><b>${steps[id][drop]}</b><span>${keep.includes(drop)?'Required':'Removed'}</span></li>`).join('')}</ol>
      <button class="inline" data-goto="lab">See the two-action replay ${icon('right')}</button>
    </article>
  </div>
  <div class="trials"><div class="row"><h2>Browser observations</h2><span class="mono">${width} PX · CHROMIUM</span></div>
    <p>From the agent’s tool results. The verifier replayed each input in a new browser and checked for agreement.</p>
    <div class="scroll"><table><thead><tr><th>${c.field}</th><th>Characters</th>${air?'<th>Label width</th><th>QR overlap</th>':''}<th>Outcome</th><th></th></tr></thead>
    <tbody>${agent.samples.map(s=>`<tr class="${s.key===proposal.key?'chosen':''}"><td>${esc(pick(id,s.key))} ${s.key===proposal.key?'· selected':''}</td><td>${pick(id,s.key).length}</td>${air?`<td>${s.labelPx} px</td><td>${s.overlapPx} px</td>`:''}<td>${pill(s.outcome===c.pass,s.outcome)}</td><td><button class="inline" data-trial="${s.key}">View ${icon('arrow')}</button></td></tr>`).join('')}</tbody></table></div></div>`
}

export function security(proof){
  const {security:s,incident,proposal}=proof
  const {log}=s.probe
  const room=(role,title,summary,detail)=>`<section><div class="kicker">${icon(role==='vault'?'lock':'copy')} ${title}</div><h2>${summary}</h2><p>${detail}</p>
    <div class="room-meta"><code>${esc(s[role].sandbox)}</code><span>0 outbound rules</span></div></section>`
  return `<div class="flowchart paper">
    ${room('vault','01 / Source sandbox','Observe the failure','A local worker decodes a frame near the end of the video and checks it against the replayed action trace.')}
    <div class="bridge"><i></i><span>Validated brief</span>${icon('right')}</div>
    ${room('stage','02 / OpenClaw sandbox','Find a stand-in','The agent receives a failure category and actions. Its workspace excludes the original MP4 and the raw trace.')}
  </div>
  <div class="detail-grid shell-grid">
    <article class="dark guard"><span class="kicker">${icon('shield')} NVIDIA OpenShell ${s.version} · sandbox log</span>
      <h2>Outbound request blocked</h2>
      <p>OpenClaw ran an empty POST inside its own sandbox. The host matched the curl process and destination to an OpenShell denial during that tool call.</p>
      <pre>${esc(log).replace('DENIED','<mark>DENIED</mark>')}</pre>
      <div class="badge-row"><span>0 bytes in body</span><span>curl exit ${s.probe.exit}</span><span>Landlock required</span></div>
      <button id="audit" class="subtle">${icon('shield')} Check evidence</button>
      <button id="seeTerminal" class="inline">${icon('terminal')} Watch terminal</button>
      <details><summary>Effective policy hashes</summary>${['vault','stage'].map(k=>`<div class="digest">${k}<code>${s[k].sha256}</code></div>`).join('')}</details>
    </article>
    <article class="paper gate"><span class="kicker">Local contract check</span><h2>What can cross?</h2>
      <p>Try adding a source file to the agent’s proposal. This runs the actual handoff validator in your browser. The network event is recorded separately.</p>
      <pre id="payload">${esc(JSON.stringify(proposal,null,2))}</pre>
      <button id="tamper" class="subtle">${icon('file')} Add incident.mp4</button>
      <output class="gate-result" aria-live="polite" id="decision"></output>
      <details><summary>See the source room’s entire brief</summary><pre>${esc(JSON.stringify(incident,null,2))}</pre></details>
    </article>
  </div>`
}
export function handoff(data){
  const {proof:{handoff:h,proposal:p,verification:v}}=data
  return `<h2>Synthetic handoff</h2><p class="modal-text">A fresh browser recreated the failure from an approved catalog entry. The packet contains no source recording or agent transcript.</p>
  <div class="export-view"><img src="${data.broken}" alt="Synthetic reproduction"><div><h3>${esc(pick(p.id,p.key))}</h3>
    <p>${p.width} px · ${p.steps.length} actions · ${(v.clipFrames/v.clipRate).toFixed(1)}s replay</p>
    <ul><li>Offline HTML and MP4</li><li>Broken and repaired screenshots</li><li>Playwright regression script</li><li>Report, recipe and SHA-256 hashes</li></ul></div></div>
  <div class="digest">ZIP · SHA-256<code>${h.sha256}</code></div>
  <div class="download-row"><a class="primary" download="stunt-double-${p.id}.zip" href="${data.packet}">${icon('download')} Download ZIP · ${Math.round(h.bytes/1024)} KB</a>
  <a class="subtle" download="${p.id}-replay.mp4" href="${data.replay}">Replay MP4</a></div>
  <details><summary>Files and checksums</summary>${Object.entries(h.files).map(([name,digest])=>`<div class="digest">${esc(name)}<code>${digest}</code></div>`).join('')}</details>`
}
export function guide(){
  return `<h2>Reproduce the bug with a different identity.</h2><p class="modal-text">Replacing sensitive inputs with placeholders can erase the failure. Stunt Double lets an agent try synthetic substitutes in a second sandbox and verify which ones preserve it.</p>
  <ol class="guide"><li><b>Change the input.</b> Compare the original with a control and the agent’s choice. Resize the synthetic screen, then try the repair. The shorter flight replay skips seat selection, so its default seat is 14C.</li>
  <li><b>Inspect the agent.</b> Review the commands from OpenClaw’s execution records and the independent OpenShell denial.</li>
  <li><b>Take the replay.</b> Download a local packet for the verified case. Changing preview settings never changes the verified inputs.</li></ol>
  <p class="modal-text">All examples are fictional. This offline desk uses two recorded investigations. The worker needs an instrumented fixture, its trace and a recording. It cannot analyze arbitrary screen videos. Use only fictional names in the local preview. It estimates readability with jsQR. Verified QR outcomes come from two readers on Chromium screenshots.</p>
  <div class="download-row"><button data-goto="trace" class="primary">Agent trace ${icon('right')}</button><button id="licensesLink" class="inline">Third-party notices</button></div>`
}
