import QRCode from 'qrcode'
import jsQR from 'jsqr'
import { lookup, HEIGHT, QR_VALUE } from './catalog.mjs'
import style from './journey.css'

const wing = `<svg width="29" height="25" viewBox="0 0 34 29" fill="currentColor"><path d="M1 1h32L15 10zM5 10l10 3L33 4 17 20zM11 20l6 3L33 8 19 28z"/></svg>`
const plane = `<svg viewBox="0 0 60 60" fill="currentColor"><path d="M56 30q-1-3-7-4l-11-1L22 4h-6l9 21-14 2-6-7H1l3 10-3 10h4l6-7 14 2-9 21h6l16-21 11-1q6-1 7-4z"/></svg>`
const pine = `<svg width="28" height="28" viewBox="0 0 30 30" fill="currentColor"><path d="m15 1 8 10h-4l7 8h-5l7 7H2l7-7H4l7-8H7zM14 26h2v4h-2z"/></svg>`
const mug = `<svg viewBox="0 0 260 155" aria-label="Forest green illustrated mug" role="img">
<ellipse cx="130" cy="138" rx="88" ry="9" fill="#573b1d" opacity=".14"/>
<g transform="rotate(-9 130 90)">
<path d="M173 51q60-21 49 24-10 35-49 30" fill="none" stroke="#154933" stroke-width="14"/>
<path d="M65 35H182l-5 89q-1 18-51 17t-56-17Z" fill="#115440"/>
<path d="M69 57q60 13 111-1M69 112q57 16 108-1" fill="none" stroke="#ffe0a2" stroke-width="3"/>
<path d="M71 68q60 13 109 0M71 103q59 13 106 0" fill="none" stroke="#ffe0a2" stroke-width="3" stroke-dasharray="3 5"/>
<ellipse cx="123.5" cy="35" rx="59" ry="12" fill="#fff4dd"/><ellipse cx="123" cy="35" rx="52" ry="8" fill="#633924"/>
<g stroke="#ffe0a2" stroke-width="3.6"><path d="M124 78v24m-12-12h24m-20-8 16 16m-16 0 16-16M92 76v19m-9-10 18 2m-15-9 13 16m-14-2 14-13m59-4v20m-10-9 18-2m-15-6 13 13m-13 2 14-17"/></g>
</g><g stroke="#fcf5dd" stroke-width="3.5" fill="none"><path d="M45 31v24M33 43h24m162 64v14m-7-7h14M182 7v15m-7-8h14"/></g></svg>`

function header(air) {
  return `<header><div class="brand">${air ? wing+'KITE AIR' : pine+'Pine &amp; Post'}</div><span>${air ? 'MY TRIPS' : 'BAG (1)'}</span></header>`
}
const route = `<div class="route"><div><b>LHR</b><span>London</span></div><i></i>${plane}<i></i><div><b>CPH</b><span>Copenhagen</span></div></div>`
const product = `<div class="product"><div>${mug}</div><section><b>Winter mug</b><span>Pine green · 350 ml</span></section><strong>€24</strong></div>`
function form(id, value) {
  const air = id==='air', c = lookup(id)
  return `<div class="sheet"><div class="summary">${air ? route : product}</div>
    <details><summary data-act="details">${air?'Flight details':'Gift details'}</summary><p>${air?'KT 218 · Direct · 1 h 55 min':'Stoneware · Hand glazed'}</p></details>
    <form><label for="field">${c.field}</label><input id="field" autocomplete="off" type="${air?'text':'email'}" placeholder="${air?'First and last name':'you@example.test'}" required maxlength="54" />
    <label class="choice"><input type="checkbox" data-act="alert"/>${air?'Send me boarding reminders':'Get product news'}</label>
    <label class="choice"><input type="checkbox" data-act="option"/>${air?'Choose window seat 14A':'Add gift wrapping'}</label>
    <button data-act="submit">${c.submit} <span>→</span></button></form></div>`
}

function pass(seat) {
  return `<article class="pass"><div class="sky"><svg viewBox="0 0 380 160" preserveAspectRatio="none" aria-hidden="true"><g fill="none" stroke="white" opacity=".15"><circle cx="308" cy="234" r="220"/><circle cx="308" cy="234" r="200"/><circle cx="308" cy="234" r="180"/><circle cx="308" cy="234" r="160"/><circle cx="308" cy="234" r="140"/><circle cx="308" cy="234" r="120"/><circle cx="308" cy="234" r="100"/><circle cx="308" cy="234" r="80"/></g></svg>
    <div class="kicker"><span>FLIGHT KT 218</span><span>23 DEC</span></div>${route}</div>
    <section class="info"><div><small>BOARDING</small><b>08:45</b></div><div><small>GATE</small><b>04</b></div><div><small>SEAT</small><b>${seat?'14A':'14C'}</b></div></section>
    <div class="perforation"></div>
    <section class="identity"><div class="text"><small>PASSENGER</small><strong class="name"></strong><small>ECONOMY · GROUP 2</small></div><canvas class="qr" width="100" height="100" aria-label="Boarding code"></canvas></section>
    <div class="strip">${wing} <span>KITE AIR</span><span>BOARDING PASS</span></div>
  </article><div class="notice">Show this pass at the gate</div>`
}
function receipt(ok) {
  return `<article class="receipt">${product}
    <div class="state ${ok?'good':''}"><b>${ok?'✓':'!'}</b><h2>${ok?'Receipt sent':'Delivery failed'}</h2><p>${ok?'Your address was preserved.':'The email address changed at checkout.'}</p></div>
    <section class="pair"><small>ENTERED</small><strong class="entered"></strong><small>RECEIVED</small><strong class="received"></strong></section>
    <div class="strip">${pine} <span>ORDER PP 062</span><span>DEMO</span></div></article>`
}

// All variable text enters via textContent or native fields.
export function mount(host, {id, value='', fixed=false, submitted=false, option=false}) {
  const c=lookup(id), air=id==='air'
  const root=host.shadowRoot || host.attachShadow({mode:'open'})
  const render = (done, text, opt) => {
    // The broken version treats form encoding as a string concatenation.
    const decoded = air ? '' : new URLSearchParams(fixed ? new URLSearchParams({email:text}).toString() : 'email='+text).get('email')
    const ok = text === decoded
    root.innerHTML=`<style>${style}</style><main class="${id} ${fixed?'fixed':''}">${header(air)}
      <h1>${done ? (air?'Boarding pass':'Order summary') : c.entry}</h1>
      ${done ? (air ? pass(opt) : receipt(ok)) : form(id,text)}
    </main>`
    const el = s=>root.querySelector(s)
    host.dataset.stage=done?'result':'input'
    if(done && air) {
      el('.name').textContent=text
      const qr = QRCode.create(QR_VALUE,{errorCorrectionLevel:'M'}).modules
      const ctx=el('.qr').getContext('2d')
      ctx.fillStyle='white';ctx.fillRect(0,0,100,100)
      ctx.fillStyle='#06102b'
      for(let y=0;y<qr.size;y++) for(let x=0;x<qr.size;x++) if(qr.get(y,x))ctx.fillRect(8+x*4,8+y*4,4,4)
    } else if(done){
      el('.entered').textContent=text
      el('.received').textContent=decoded
      el('.received').classList.toggle('different',!ok)
    } else {
      el('#field').value=text
      el('form').onsubmit=e=>{e.preventDefault();render(true,el('#field').value,el('[data-act=option]').checked)}
    }
  }
  render(submitted, value, option)
}
export function measure(host) {
  const root=host.shadowRoot
  const qr=root.querySelector('.qr')
  if(!qr) {
    const entered=root.querySelector('.entered')?.textContent
    if(!entered) throw Error('Finish checkout first')
    return {match:entered === root.querySelector('.received').textContent}
  }
  const rel=host.getBoundingClientRect()
  const scale=rel.width/host.offsetWidth
  const q=qr.getBoundingClientRect(), n=root.querySelector('.name').getBoundingClientRect()
  const box=r=>({x:Math.round((r.left-rel.left)/scale),y:Math.round((r.top-rel.top)/scale),width:Math.round(r.width/scale),height:Math.round(r.height/scale)})
  const name=box(n), code=box(q)
  const overlap=Math.max(0,Math.min(code.x+code.width,name.x+name.width)-Math.max(code.x,name.x))
  return {name,code,overlap}
}
// Offline desk preview. The engine instead scans a real screenshot with two readers.
export function preview(host) {
  const geo=measure(host)
  if(!geo.code) return { ...geo, failed: !geo.match }
  const {name,code}=geo
  const c=document.createElement('canvas');c.width=c.height=100
  const ctx=c.getContext('2d',{willReadFrequently:true})
  ctx.drawImage(host.shadowRoot.querySelector('.qr'),0,0)
  const s=getComputedStyle(host.shadowRoot.querySelector('.name'))
  ctx.fillStyle='white';ctx.fillRect(name.x-code.x,name.y-code.y,name.width,name.height)
  if(geo.overlap) {
    ctx.fillStyle=s.color;ctx.font=s.fontWeight+' '+s.fontSize+' '+s.fontFamily;ctx.textBaseline='middle'
    ctx.fillText(host.shadowRoot.querySelector('.name').textContent.toUpperCase(),name.x-code.x, name.y-code.y+name.height/2)
  }
  return {...geo,failed:jsQR(ctx.getImageData(0,0,100,100).data,100,100)?.data!==QR_VALUE}
}
export {HEIGHT}
