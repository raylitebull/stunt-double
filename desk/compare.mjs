import {pick} from '../app/catalog.mjs'
import {icon,escape as esc} from './icons.mjs'

const bytes=uri=>Uint8Array.from(atob(uri.slice(uri.indexOf(',')+1)),c=>c.charCodeAt(0))
const equal=(a,b)=>a.length===b.length && a.every((val,i)=>b[i]===val)
const digest=async data=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',data)),n=>n.toString(16).padStart(2,'0')).join('')

export function comparison(data) {
  const {second,alternate,fourth}=data.comparison
  const examples=[
    {label:'A',src:data,records:[data,alternate]},
    {label:'B',src:second,records:[second,fourth]}
  ]
  return `<article class="paper compare">
    <div class="kicker">${icon('copy')} Packet comparison · four recorded sessions</div>
    <div class="row"><h2>Does the original name leave a trace?</h2>
      <button class="primary" id="compare">${icon('shield')} Compare files</button></div>
    <p>Two mock recordings, each investigated twice. OpenClaw chose both stand-ins for each recording. Compare the embedded MP4s and the two pairs of ZIPs here in your browser.</p>
    <div class="twins">${examples.map(({label,src,records})=>`<section>
      <div class="row"><h3>Recording ${label}</h3><a download="mock-${label}.mp4" href="${src.sourceVideo}">Mock MP4 ${icon('download')}</a></div>
      <div class="strip-shot"><img src="${src.source}" alt="Crop from fictional boarding pass ${label}"></div>
      ${records.map(({proof,packet,receipt},i)=>{
        const id=label+(i+1)
        return `<div class="packet-row" data-run="${id}"><div>
          <strong>${esc(pick('air',proof.proposal.key))}</strong><code>${proof.handoff.sha256.slice(0,20)}…</code></div>
          <div class="pair-links"><a download="run-${id}.json" href="${receipt}">Receipt</a>
          <a download="run-${id}.zip" href="${packet}">ZIP ${icon('download')}</a></div>
        </div>`
      }).join('')}
    </section>`).join('')}</div>
    <output id="compareResult" aria-live="polite"></output>
    <p class="caveat">The same recipe produced identical files on this build. The case, viewport and failure remain visible. Matching files cannot establish anonymity.</p>
  </article>`
}
export function attachComparison(data){
  const button=document.querySelector('#compare'), out=document.querySelector('#compareResult')
  if(!button)return
  button.onclick=async()=>{
    button.disabled=true
    out.textContent='Comparing…'
    try {
      const {second,alternate,fourth}=data.comparison
      const runs=[data,second,alternate,fourth]
      const [a,b,c,d]=runs.map(r=>bytes(r.packet))
      const [mp4A,mp4B]=[data,second].map(r=>bytes(r.sourceVideo))
      if(!equal(a,b)||!equal(c,d)||equal(a,c)||equal(mp4A,mp4B))throw Error('Files differ from the record')
      if(new Set(runs.map(r=>r.proof.security.stage.sandbox)).size!==4)throw Error('Repeated session')
      const sums=crypto.subtle?await Promise.all([a,b,c,d,mp4A,mp4B].map(digest)):null
      if(sums && runs.some((r,i)=>sums[i]!==r.proof.handoff.sha256))throw Error('Recorded SHA-256 mismatch')
      out.innerHTML=`<div class="comparison-result">${icon('ok')}<div><strong>Two different MP4s. Both pairs of ZIPs match.</strong><p>Mara · all ${a.length.toLocaleString('en-US')} bytes match. Wren · all ${c.length.toLocaleString('en-US')} bytes match. The recipes produce different ZIPs.</p></div></div>`+(sums?`<details><summary>Computed SHA-256 digests</summary>${['A · Mara','B · Mara','A · Wren','B · Wren','A · MP4','B · MP4'].map((label,i)=>`<div class="digest">${label}<code>${sums[i]}</code></div>`).join('')}</details>`:'')
    }catch{out.textContent='Could not confirm the comparison. Review the files directly.'}
    finally{button.disabled=false}
  }
}
