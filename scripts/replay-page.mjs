import fs from 'node:fs'
import {pick,lookup} from '../app/catalog.mjs'

// Everything in this page comes from the fixed app and a validated catalog key.
// It has no fetching, storage or dependency on the operator's workspace.
export function standalone(proposal){
  const {id,key,width}=proposal, spec=lookup(id)
  const value=pick(id,key)
  const template=fs.readFileSync('dist/fixture.html','utf8')
  return template.replace('<title>Stunt Double • Local fixture','<title>Stunt Double • Synthetic replay')
    .replace('<div id="fixture"></div>',`
<style>
html{background:#121314;color:#f5f4ed;font:500 15px/1.5 Manrope,sans-serif}
body{overflow:auto;min-height:100svh;display:grid;place-items:center}
#layout{display:flex;align-items:center;justify-content:center;flex-wrap:wrap;gap:clamp(26px,6vw,94px);padding:30px 12px;width:100%;box-sizing:border-box}
#narrative{max-width:min(390px,90vw)}
#frame{width:${width}px;height:620px;border-radius:20px;overflow:hidden;box-shadow:0 24px 60px #0005}
#tag{font:500 11px Plex,monospace;text-transform:uppercase;letter-spacing:1.6px;color:#ff794c}
h1{font-size:clamp(32px,5vw,47px);letter-spacing:-.05em;line-height:1.06;margin:24px 0}
p{margin:12px 0;color:#bfc0bd}
button{color:#fff;font:700 14px Manrope,sans-serif;cursor:pointer;background:#252628;border:1px solid #444649;border-radius:8px;padding:12px 16px}
#run{color:#151515;background:#ff794c;border:1px solid #ff794c}
#readout{display:block;color:#ff9168;margin:24px 0;font:500 14px Plex,monospace}
#readout.pass{color:#91d8a8}
nav{display:flex;flex-wrap:wrap;gap:8px}
@media(max-width:500px){#narrative{max-width:92vw}#layout{padding-inline:0}#frame{transform-origin:top left}}
</style>
<div id="layout">
<section id="narrative"><div id="tag">Stunt Double &nbsp; / &nbsp; Synthetic replay</div>
<h1>${spec.title}</h1>
<p>${spec.product.replace('&','&amp;')} · ${width} CSS pixels · Two actions</p>
<p>The fixture enters <strong>${value}</strong> and submits the form. Compare the broken and repaired versions with the same input.</p>
<output aria-live="polite" id="readout"></output>
<nav><button id="run">Replay bug</button><button id="fix">Try repair</button><button id="control">Control</button></nav>
<p style="font-size:12px">${id==='air'?'Preview uses jsQR on a reconstruction of the visible code. Run the supplied script for a real screenshot scan.':'Both email values are read directly from the page.'} This local example uses fictional data.</p>
</section>
<div id="scale"><div id="frame"><div id="fixture"></div></div></div></div>`)
    .replace('</body>',`<script>
const host=document.querySelector('#fixture'), output=document.querySelector('#readout')
const settings=${JSON.stringify({id,value,control:spec.control,width}).replaceAll('<','\\u003c')}
const delay=ms=>new Promise(r=>setTimeout(r,ms))
let cycle=0
async function show(mode,animate){
  const current=++cycle
  const fixed=mode==='fix', value=mode==='control'?settings.control:settings.value
  output.className=''
  output.textContent='Entering synthetic input…'
  host.dataset.ready='no'
  Journey.mount(host,{id:settings.id,fixed})
  const field=host.shadowRoot.querySelector('#field')
  if(animate){for(const char of value){if(current!==cycle)return;field.value+=char;await delay(35)}await delay(300)}
  if(current!==cycle)return
  field.value=value
  host.shadowRoot.querySelector('button').click()
  await document.fonts.ready
  if(current!==cycle)return
  const result=Journey.preview(host)
  output.className=result.failed?'':'pass'
  output.textContent=(mode==='run'?'Original build':fixed?'Repaired build':'Control')+' / '+(settings.id==='air'?(result.failed?'Unreadable':'Readable'):(result.failed?'Address changed':'Address preserved'))
  host.dataset.ready=mode
}
function fit(){
  const s=Math.min(1,innerWidth/settings.width)
  document.querySelector('#scale').style.cssText='width:'+settings.width*s+'px;height:'+620*s+'px'
  document.querySelector('#frame').style.transform='scale('+s+')'
}
fit();addEventListener('resize',fit)
for(const btn of document.querySelectorAll('nav button'))btn.onclick=()=>show(btn.id,true)
document.fonts.load('800 19px Manrope').then(()=>show('run',false))
</script></body>`)
}
