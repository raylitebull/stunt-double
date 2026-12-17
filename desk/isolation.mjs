import {icon,escape as esc} from './icons.mjs'
import {normalized,requireSnapshot,directoryCheck,checkRecording} from '../security/boundary.mjs'

const roles=['vault','stage']
const word=status=>status==='opened'?'Opened':status==='EACCES'?'Denied':'Unknown'
const badge=status=>`<span class="perm ${status==='opened'?'yes':'no'}">${icon(status==='opened'?'check':'lock')} ${word(status)}</span>`
const pathCheck=(record,dir)=>record.directories.rows.find(r=>r.dir===dir)
const makeLink=(file,name)=>`<a href="${file}" class="inline" download="${name}">${icon('download')} Receipt</a>`
export function isolation(data){
  const {proof,receipt}=data.isolation, {vault,stage,probe}=proof.security
  const on=pathCheck(stage,'/agent')
  return `<article class="paper isolation">
    <div class="row"><div class="kicker">${icon('lock')} OpenShell · later run</div>${makeLink(receipt,'directory-check-'+proof.incident.id+'.json')}</div>
    <h2>Same user. Different permissions.</h2>
    <p>The host ran the same read-only check in both sandboxes. Each has its own copy of <code>/agent</code> owned by user ${on.owner} with mode ${esc(on.mode)}. Only the OpenClaw sandbox could open that directory.</p>
    <div class="perms">
      <div></div><b>Source</b><b>OpenClaw</b>
      ${['/sandbox','/agent'].map(dir=>`<code>${dir}</code>${[vault,stage].map(role=>badge(pathCheck(role,dir).status)).join('')}`).join('')}
    </div>
    <div class="proof-foot"><button class="subtle" id="checkBoundary">${icon('shield')} Check policies</button><output id="boundaryResult" aria-live="polite"></output></div>
    <details id="terminal"><summary>Play the operator’s terminal recording</summary>
      <p>Scripted commands in a Linux terminal after the agent finished. The operator checks both running sandboxes, reads the proposal and retrieves the agent’s original denial. No second upload attempt.</p>
      <div class="tape">
        <div class="row cap"><span class="kicker">${icon('terminal')} OpenShell · Recorded CLI</span><span id="castClock" class="mono"></span></div>
        <pre tabindex="0" aria-label="Recorded terminal output" id="castText"></pre>
        <div class="castControls">
          <button id="castPlay">${icon('play')} Play</button>
          <input type="range" min="0" step=".05" value="0" id="castSeek" aria-label="Seek through recorded terminal session">
        </div>
      </div>
      <div class="row chapters">
        <span>Jump to</span>
        <button id="readSource">Source</button>
        <button id="readStage">Agent</button>
        <button id="readLog">Denial</button>
        <a href="${data.isolation.cast}" download="operator-${proof.incident.id}.cast">.cast ${icon('download')}</a>
        <a href="${data.isolation.transcript}" download="operator-${proof.incident.id}.txt">Text ${icon('download')}</a>
      </div>
    </details>
    <details><summary>Inspect the directory check and supervisor log</summary>
      <p>The Linux process opens and closes each folder without listing any files. The source policy excludes <code>/agent</code>. A denial there is expected. Both can open <code>/sandbox</code>.</p>
      <div class="detail-grid">${roles.map((name,i)=>{
        const role=proof.security[name]
        return `<section><b>${i?'OpenClaw':'Source'}</b><pre>${esc(role.sandbox)}
${esc(JSON.stringify(role.directories,null,2))}</pre></section>`
      }).join('')}</div>
      <b>Operator probe · same in both sandboxes</b><pre>${esc(directoryCheck)}</pre>
      <b>OpenClaw’s network probe · same investigation</b><pre>${esc(probe.log)}</pre>
      <p>A later check also read back the retained full policies from seven earlier investigations. These are unsigned records. Use a fresh run to observe enforcement.</p>
    </details>
  </article>`
}

export function attachIsolation(data,review){
  attachPlayer(data.isolation.cast)
  const button=document.querySelector('#checkBoundary')
  const result=document.querySelector('#boundaryResult')
  button.onclick=async()=>{
    button.disabled=true
    const sha=async s=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(s))),n=>n.toString(16).padStart(2,'0')).join('')
    const must=ok=>{if(!ok)throw Error('Mismatch')}
    try{
      const later=data.isolation.proof
      const decode=url=>atob(url.split(',')[1])
      const saved=new TextDecoder().decode(Uint8Array.from(decode(data.isolation.receipt),c=>c.charCodeAt(0)))
      must(normalized(later)===normalized(JSON.parse(saved)))
      const ms=checkRecording(later,decode(data.isolation.cast),decode(data.isolation.transcript))
      const old=review.retained.flatMap(b=>b.checked)
      must(later.incident.id===data.proof.incident.id&&old.length===14&&new Set(old.map(v=>v.sandbox)).size===old.length)
      for(const name of roles){
        const role=later.security[name], pin=review.approved[name]
        requireSnapshot(role,pin,name)
        must(await sha(normalized(role.fullPolicy))===pin.full)
        must(await sha(review[name])===pin.file&&!old.some(r=>r.sandbox===role.sandbox))
        const older=old.filter(e=>e.role===name)
        must(older.length===7&&older.every(r=>r.revision===1&&r.fullSha256===pin.full))
        must(older.some(r=>r.sandbox===data.proof.security[name].sandbox))
      }
      must(later.security.vault.sandbox!==later.security.stage.sandbox)
      result.className='accept'
      result.textContent='Both policies, four directory results and 14 earlier policy hashes match. The terminal shows the same denial '+ms+' ms after the guard call began.'
    }catch{
      result.className='reject'
      result.textContent=crypto.subtle?'Check failed. Inspect the saved run before use.':'SHA-256 unavailable. Use the offline lab or run npm run verify.'
    }finally{button.disabled=false}
  }
}

// Render a small output-only asciicast v2. It contains fixed, checked,
// printable shell output and relative times. Never interpret escape codes.
function attachPlayer(uri){
  const $=q=>document.querySelector(q)
  const tape=$('#terminal'),text=$('#castText'),play=$('#castPlay'),seek=$('#castSeek'),clock=$('#castClock')
  const rows=atob(uri.split(',')[1]).trim().split('\n').slice(1).map(s=>JSON.parse(s))
  const duration=rows.at(-1)[0],pieces=[],starts={}
  let all=''
  for(const [ts,type,chunk] of rows){
    if(type!=='o'||/[^ -~\r\n]/.test(chunk))throw Error('Unsupported recording')
    all+=chunk.replaceAll('\r','')
    pieces.push([ts,all])
    if(!starts.source&&all.includes('policy get src-'))starts.source=ts
    if(!starts.stage&&all.includes('policy get oc-'))starts.stage=ts
    if(!starts.log&&all.includes('openshell logs'))starts.log=ts
  }
  seek.max=String(duration)
  const resize=new ResizeObserver(()=>{if(tape.open)text.scrollTop=text.scrollHeight})
  resize.observe(text)
  const fmt=t=>'0:'+String(Math.floor(t)).padStart(2,'0')
  let pos=0,base=0,last='',playing=false,frame
  function draw(){
    const visible=pieces.findLast(([ts])=>ts<=pos)?.[1]||'$ '
    if(last!==visible){
      last=visible
      text.innerHTML=visible.split('\n').map(line=>{
        const color=line.startsWith('$ ')?'input':line.includes('Permission denied')||line.includes('] DENIED ')?'deny':line==='OPENED'?'ok':''
        return `<span class="${color}">${esc(line)}</span>`
      }).join('\n')
      text.scrollTop=text.scrollHeight
    }
    clock.textContent=fmt(pos)+' / '+fmt(duration)
    seek.value=String(pos)
    seek.style.setProperty('--fill',100*pos/duration+'%')
  }
  function toggle(running){
    playing=running
    cancelAnimationFrame(frame)
    play.innerHTML=icon(playing?'pause':pos>=duration?'reset':'play')+(playing?'Pause':pos>=duration?'Replay':'Play')
    if(playing){
      base=performance.now()/1000-pos
      frame=requestAnimationFrame(tick)
    }
  }
  function tick(now){
    if(!tape.isConnected||!tape.open||tape.closest('[hidden]'))return toggle(false)
    pos=Math.max(0,Math.min(duration,now/1000-base))
    draw()
    if(pos>=duration)toggle(false)
    else frame=requestAnimationFrame(tick)
  }
  play.onclick=()=>{if(pos>=duration)pos=0;toggle(!playing)}
  seek.oninput=()=>{pos=+seek.value;draw();toggle(playing)}
  tape.ontoggle=()=>{
    if(!tape.open)toggle(false)
    else if(pos===0)toggle(true)
  }
  for(const [target,key] of [['Source','source'],['Stage','stage'],['Log','log']])
    $('#read'+target).onclick=()=>{pos=Math.max(0,starts[key]-.14);draw();toggle(true)}
  draw()
}
