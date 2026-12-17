import {mount,preview,HEIGHT} from '../app/journey.mjs'
import {lookup,pick,viewports} from '../app/catalog.mjs'
import {recipe} from '../engine/contract.mjs'
import {icon,escape as esc} from './icons.mjs'
import {trace,security,guide,handoff} from './panels.mjs'
import {comparison,attachComparison} from './compare.mjs'
import {inspectEvidence,controls} from './audit.mjs'
import {isolation,attachIsolation} from './isolation.mjs'

const $=s=>document.querySelector(s), $$=s=>[...document.querySelectorAll(s)]
const cases=JSON.parse($('#data').textContent)
for(const i of $$('[data-icon]'))i.innerHTML=icon(i.dataset.icon)
let id, data, proof, c, air, key, width, fixed, tab='lab', version=0
let zoom=false
let playing=false, seeking=false, inspecting=false, requestedFrame, generation=0
const left=$('#sourceVideo'),right=$('#replay'), slider=$('#position'), scale=$('#width')
const fmt=t=>Math.floor(t/60)+':'+String(Math.floor(t%60)).padStart(2,'0')
const length=()=>isFinite(left.duration)?left.duration:0
const fraction=(el,f)=>el.style.setProperty('--fill',100*f+'%')
const label=(sel,txt,cls='')=>{const el=$(sel); el.textContent=txt;el.className=cls}
const modal=$('#modal')
const selectCase=caseId=>{
  stopReview()
  id=caseId;data=cases[id];proof=data.proof;c=lookup(id);air=id==='air'
  $('#case').innerHTML=`<b>Case 0${air?'1':'2'}</b> / ${esc(c.product)} ${icon('down')}`
  $('#other').innerHTML=icon(air?'bag':'plane')+(air?'Try checkout':'Try boarding pass')
  $('#title').textContent=c.title
  $('#fieldLabel').textContent=c.field
  $('#source').src=data.source
  left.src=data.sourceVideo;right.src=data.replay
  left.onloadedmetadata=()=>$('#duration').textContent=fmt(length())
  $('#duration').textContent='0:06'
  $('#trace').innerHTML=trace(proof)
  $('#shell').innerHTML=security(proof)+(air?comparison(data):'')+isolation(data)+controls(cases.review)
  attachIsolation(data,cases.review)
  $('#seeTerminal').onclick=showTerminal
  attachComparison(data)
  $('#audit').onclick=async()=>{
    const current=data,button=$('#audit')
    button.disabled=true
    try{
      const report=await inspectEvidence(current,cases.review)
      if(current===data)open('Local evidence check',report)
    }catch{
      if(current===data)open('Local evidence check','<h2>Check failed</h2><p>The recorded material did not pass all checks. Rebuild the lab and verify the source files before using this packet.</p>')
    }finally{button.disabled=false}
  }
  $('#tamper').onclick=validate
  for(const item of $$('[data-case]'))item.setAttribute('aria-current',item.dataset.case===id)
  $('#viewport').hidden=$('#custom').hidden=!air
  $('.inspector').classList.toggle('checkout',!air)
  reset()
  switchTab(tab)
}
function validate(){
  const output=$('#decision'), button=$('#tamper')
  const add=button.dataset.active!=='yes'
  const sample={...proof.proposal,...(add?{attachment:'incident.mp4'}:{})}
  button.dataset.active=add?'yes':'no'
  button.innerHTML=icon(add?'reset':'file')+(add?'Remove attachment':'Add incident.mp4')
  $('#payload').textContent=JSON.stringify(sample,null,2)
  try {
    recipe(sample,proof.incident)
    output.className='gate-result accept'
    output.textContent='Accepted · known fields only'
  }catch{
    output.className='gate-result reject'
    output.textContent='Rejected · unexpected field “attachment”'
  }
}
function reset(){
  stopReview();setZoom(false)
  key=proof.proposal.key;width=proof.proposal.width;fixed=false
  choices();refresh()
}
function choices(){
  const selected=proof.proposal.key
  const keys=['plain',air?'slim':'dash',selected]
  if(key!=='typed'&&!keys.includes(key))keys[1]=key
  $('#custom').textContent=key==='typed'?'Use examples':'Try a name'
  $('#picks').innerHTML=keys.map((k,i)=>i===1&&key==='typed'?'<input id="typed" maxlength="27" autocomplete="off" spellcheck="false" placeholder="Fictional name only" aria-label="Fictional name for local preview">':`<button class="pick" data-key="${k}"><span class="radio"></span><span class="value">${esc(pick(id,k))}</span><span class="tag">${['Control',air?'Trial':'Variant','Double'][i]}</span></button>`).join('')
}
function setZoom(next){
  zoom=next
  $('.stage').classList.toggle('zoom',zoom)
  $('#detail').setAttribute('aria-pressed',String(zoom))
  $('#detail').title=zoom?'Show full screens':'Zoom to the failure'
  $('#detail').setAttribute('aria-label',$('#detail').title)
  $('#detail span').textContent=zoom?'Full view':'Inspect'
  resize()
}
function resize(){
  if(tab!=='lab')return
  const calc=(sel,w)=>{
    const el=$(sel), mat=el.parentElement
    const crop=!zoom?{x:0,y:0,w,h:HEIGHT}:air?{x:w-200,y:337,w:184,h:180}:{x:26,y:397,w:w-52,h:125}
    const ratio=Math.min((mat.clientWidth-4)/crop.w,mat.clientHeight/crop.h,zoom?4:1.55)
    el.style.cssText=`width:${ratio*crop.w}px;height:${ratio*crop.h}px;--asset-w:${ratio*w}px;--asset-h:${ratio*HEIGHT}px;--crop-y:${-ratio*crop.y}px;--crop-x:${-ratio*crop.x}px`
    return ratio
  }
  calc('#original',proof.incident.width)
  const w=inspecting?proof.proposal.width:width
  const ratio=calc('#replacement',w)
  $('#preview').style.cssText=`width:${w}px;height:${HEIGHT}px;transform:scale(${ratio})`
}
const observer=new ResizeObserver(()=>{if(proof)resize()})
for(const el of $$('.mat'))observer.observe(el)
function statuses(failed,disagreement){
  label('#sourceStatus',air?'No scan':'Rejected')
  label('#castStatus',disagreement?'Split read':air?(failed?'No scan':'Scans'):(failed?'Rejected':'Accepted'),disagreement?'neutral':failed?'':'pass')
}
async function refresh(){
  const token=++version
  const value=key==='typed'?$('#typed').value.trim()||'Guest':pick(id,key)
  const isMatch=key===proof.proposal.key,isControl=key==='plain'
  const recorded=width===proof.incident.width
  const shot=recorded&&(isMatch||(isControl&&!fixed))
  for(const b of $$('[data-key]')){
    b.classList.toggle('active',key===b.dataset.key)
    b.setAttribute('aria-pressed',String(key===b.dataset.key))
  }
  scale.value=String(viewports.indexOf(width));fraction(scale,scale.value/7)
  $('#size').textContent=width+' px';scale.setAttribute('aria-valuetext',width+' pixels')
  $('#repair').setAttribute('aria-checked',String(fixed))
  $('#castName').textContent=key==='typed'?'Local preview':fixed?'Repaired':isMatch?'Synthetic double':isControl?'Control':'Trial'
  $('#source').hidden=false
  $('#result').hidden=!shot
  $('#preview').hidden=!!shot
  if(shot)$('#result').src=isControl?data.control:fixed?data.fixed:data.broken
  else mount($('#preview'),{id,value,fixed,submitted:true})
  resize()
  await document.fonts.ready
  if(version!==token||inspecting)return
  const v=proof.verification
  let row
  if(shot)row=isControl?v.control:fixed?v.after:v.before
  else if(!fixed && isMatch)row=v.screen.find(s=>s.width===width)
  else if(!fixed && recorded)row=proof.matrix.find(s=>s.key===key)
  const observed=Boolean(row)
  if(!row){
    const sample=preview($('#preview'))
    row={outcome:sample.failed?c.failure:c.pass,overlap:sample.overlap,textWidth:sample.name?.width}
  }
  const split=row.outcome==='ambiguous',fail=row.outcome===c.failure
  statuses(fail,split)
  const outcome=split?'Readers disagree':fail?'Failure reproduced':fixed?'Repair verified':'Failure disappears'
  const matched=observed?outcome:fail?'Preview fails':'Preview passes'
  let explanation
  if(air){
    const n=row.overlap || 0
    const reader=observed?(split?'Only one reader decoded the screenshot.':fail?'Neither QR reader decoded it.':'Both QR readers decoded it.'):'Local jsQR preview only.'
    explanation=fixed?`The repair reserves space for the code. ${reader}`:
      `${n?'The label covers '+n+' px of the code.':'The '+row.textWidth+' px label clears the code.'} ${reader}`
  }else explanation=fail?'The form decodes “+” as a space. The address received differs from the one entered.':fixed?'Encoding the address before parsing preserves the email exactly.':'This address survives checkout unchanged. Try the plus sign in the double.'
  if(key==='typed')explanation=($('#typed').value.trim()?value.length+' letters and spaces. ':'Empty field uses “Guest”. ')+(row.overlap||0)+' px overlap. Preview only. Use fictional names.'
  $('#finding').innerHTML=`<strong class="${fail||split?'':'ok'}">${icon(fail||split?'focus':'ok')}${matched}</strong><p>${explanation}</p>`
  $('#statusLine').innerHTML=icon('clip')+(observed?'Recorded evidence':'Interactive preview')+' · '+(air?'Kite Air':'Pine &amp; Post')+' · Fictional data'
  $('#reset').disabled=!!(isMatch&&!fixed&&recorded)
}
function transport(){
  const complete=length()&&left.currentTime>=length()-.015
  const pct=length()?Math.min(left.currentTime/length(),1):0
  slider.value=pct*1000;fraction(slider,pct)
  $('#time').textContent=fmt(left.currentTime)
  $('#play').innerHTML=icon(playing?'pause':complete?'reset':'play')+(playing?'Pause':complete?'Replay':inspecting?'Resume':'Play run')
  $('#play').setAttribute('aria-label',playing?'Pause recorded comparison':'Play recorded comparison')
  if(playing) requestedFrame=requestAnimationFrame(transport)
}
function pause(){
  generation++;playing=false
  left.pause();right.pause()
  cancelAnimationFrame(requestedFrame)
  transport()
}
function stopReview(){
  pause();seeking=false;inspecting=false;left.hidden=true;right.hidden=true
  left.currentTime=right.currentTime=0
  transport()
}
function review(){
  if(zoom)setZoom(false)
  if(!inspecting){
    key=proof.proposal.key;width=proof.proposal.width;fixed=false
    choices();refresh()
  }
  inspecting=true;version++
  $('#source').hidden=$('#result').hidden=$('#preview').hidden=true
  left.hidden=right.hidden=false
  label('#sourceStatus','5 steps','neutral');label('#castStatus','2 steps','neutral')
  $('#castName').textContent='Synthetic double'
  $('#statusLine').innerHTML=icon('clip')+'Recorded browser journeys · Retimed for comparison'
  $('#finding').innerHTML=`<strong>${icon('clip')}Two actions remain</strong><p>OpenClaw drops three optional actions. Both journeys end with the same failure.</p>`
  $('#reset').disabled=false
  resize()
}
async function play(){
  if(!length()||!right.duration)return
  if(playing){pause();return}
  if(left.ended||left.currentTime>=length()-.02)left.currentTime=0
  review()
  const g=++generation
  right.currentTime=left.currentTime/length()*right.duration
  right.playbackRate=right.duration/length()
  try{await Promise.all([left.play(),right.play()]);if(g!==generation)return;playing=true;transport()}
  catch{if(g===generation){stopReview();refresh();$('#statusLine').textContent='Playback unavailable. Open the MP4 in the handoff.'}}
}
left.onended=()=>{
  pause();inspecting=false;left.hidden=right.hidden=true
  refresh();transport()
}
$('#play').onclick=play
slider.oninput=()=>{
  if(!length())return
  const fraction=Number(slider.value)/1000
  const running=playing||seeking
  pause();seeking=running;review()
  left.currentTime=length()*fraction;right.currentTime=right.duration*fraction
  transport()
}
slider.onchange=()=>{if(seeking){seeking=false;play()}}
function expand(set){
  $('.stage').classList.toggle('expanded',set)
  $('#expand').innerHTML=icon(set?'collapse':'expand')
  $('#expand').setAttribute('aria-label',set?'Collapse comparison':'Expand comparison')
  resize()
}
$('#detail').onclick=()=>{
  if(inspecting){stopReview();refresh()}
  setZoom(!zoom)
}
$('#custom').onclick=()=>{
  if(!air)return
  stopReview()
  if(key==='typed'){key='slim';choices();refresh();return}
  const initial=pick(id,key)
  key='typed';choices()
  const typed=$('#typed')
  typed.value=initial
  typed.oninput=()=>{
    typed.value=typed.value.replace(/[^A-Za-z '-]/g,'')
    refresh()
  }
  typed.onkeydown=e=>{if(e.key==='Escape'){key='slim';choices();refresh();$('#custom').focus()}}
  refresh();typed.focus();typed.select()
}
$('#expand').onclick=()=>expand(!$('.stage').classList.contains('expanded'))
function switchTab(which){
  if(inspecting){stopReview();refresh()}
  tab=which
  for(const section of ['lab','trace','shell'])$('#'+section).hidden=section!==tab
  for(const b of $$('[data-tab]')){
    b.classList.toggle('active',b.dataset.tab===tab)
    if(b.dataset.tab===tab)b.setAttribute('aria-current','page');else b.removeAttribute('aria-current')
  }
  $('#shieldLine').hidden=tab==='shell'
  if(tab==='lab')resize()
}
function open(label,content){
  if(playing)pause()
  $('#modalLabel').textContent=label;$('#modalBody').innerHTML=content
  if(!modal.open)modal.showModal()
  modal.scrollTop=0
}
function menu(v){$('#caseMenu').hidden=!v;$('#case').setAttribute('aria-expanded',v?'true':'false')}
$('#case').onclick=()=>menu($('#caseMenu').hidden)
$('#other').onclick=()=>selectCase(air?'shop':'air')
$('#repair').onclick=()=>{stopReview();fixed=!fixed;refresh()}
$('#reset').onclick=reset
scale.oninput=()=>{stopReview();width=viewports[+scale.value];refresh()}
$('#info').onclick=()=>open('About this lab',guide())
$('#close').onclick=()=>modal.close()
$('#export').onclick=()=>open('Verified packet / '+c.code,handoff(data))
$('.word').onclick=e=>{e.preventDefault();switchTab('lab');reset()}
document.addEventListener('click',e=>{
  const b=e.target.closest('button')
  if(!e.target.closest('.choose'))menu(false)
  if(e.target===modal){
    const box=modal.getBoundingClientRect()
    if(e.clientX<box.left||e.clientX>box.right||e.clientY<box.top||e.clientY>box.bottom)modal.close()
  }
  if(!b)return
  if(b.dataset.case){menu(false);selectCase(b.dataset.case)}
  if(b.dataset.tab||b.dataset.goto){
    modal.close();switchTab(b.dataset.tab||b.dataset.goto);window.scrollTo(0,0)
  }
  if(b.dataset.key){const edited=key==='typed';stopReview();key=b.dataset.key;if(edited)choices();refresh()}
  if(b.dataset.trial){switchTab('lab');reset();key=b.dataset.trial;choices();refresh();window.scrollTo(0,0)}
  if(b.id==='licensesLink')open('Third-party notices','<pre>'+esc($('#licenses pre').textContent)+'</pre>')
})
document.addEventListener('keydown',e=>{
  if(e.key==='Escape'&&!modal.open){menu(false);if($('.stage').classList.contains('expanded'))expand(false);else if(zoom)setZoom(false)}
  if(e.code==='Space'&&!modal.open&&tab==='lab'&&!e.target.closest('button,a,input,summary')){e.preventDefault();play()}
})
function showTerminal(){
  switchTab('shell')
  $('#terminal').open=true
  requestAnimationFrame(()=>$('#terminal').scrollIntoView({block:'start'}))
}
function fragment(){
  if(location.hash==='#operator')showTerminal()
  if(location.hash==='#checkout'){selectCase('shop');switchTab('lab')}
  if(location.hash==='#compare'){
    if(!air)selectCase('air')
    switchTab('shell')
    requestAnimationFrame(()=>$('.compare').scrollIntoView({block:'start'}))
  }
}
selectCase('air')
fragment()
window.addEventListener('hashchange',fragment)
