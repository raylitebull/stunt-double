// Capture the real, locally built desk. Never read a live investigation or operator workspace.
import path from 'node:path'
import {execFileSync} from 'node:child_process'
import fs from 'node:fs'
import {createRequire} from 'node:module'
import {pathToFileURL} from 'node:url'
const lab=path.resolve(process.env.LAB||'..')
const require=createRequire(lab+'/package.json')
const {chromium}=require('playwright')
const {withBrowser,replay}=await import(pathToFileURL(lab+'/engine/browser.mjs'))
const {pick}=await import(pathToFileURL(lab+'/app/catalog.mjs'))
const assets=path.resolve('cut/assets')
fs.mkdirSync(assets,{recursive:true})
const copy=(from,to)=>fs.copyFileSync(lab+'/'+from,assets+'/'+to)
for(const [from,to] of Object.entries({
  'samples/air.png':'original.png','samples/air.mp4':'original.mp4',
  'evidence/air/broken.png':'double.png',
  'evidence/air/repaired.png':'repair.png','evidence/air/replay.mp4':'double.mp4',
  'evidence/comparison/second.png':'second.png',
  'evidence/shop/broken.png':'shop.png','evidence/shop/repaired.png':'shop-fixed.png',
  'node_modules/@fontsource-variable/manrope/files/manrope-latin-wght-normal.woff2':'Manrope.woff2',
  'node_modules/@fontsource-variable/space-grotesk/files/space-grotesk-latin-wght-normal.woff2':'Space.woff2',
  'node_modules/@fontsource/ibm-plex-mono/files/ibm-plex-mono-latin-500-normal.woff2':'Plex.woff2'
}))copy(from,to)
for(const clip of ['double','original'])execFileSync('ffmpeg',['-v','error','-i',assets+'/'+clip+'.mp4','-frames:v','1','-y',assets+'/'+clip+'-start.png'])
const proof=JSON.parse(fs.readFileSync(lab+'/evidence/air/evidence.json'))
await withBrowser(async page=>{
  // The opening changes exactly one input. Replay all five actions, including
  // the same seat option, before the later reduction to two steps.
  const john=await replay(page,{id:'air',value:pick('air','plain'),width:360},{save:assets+'/john.png'})
  if(john.outcome!=='qr-readable'||john.textWidth!==proof.agent.samples[0].labelPx)throw Error('Control has changed')
  for (const [name,key,width] of [['slim','slim',360],['wider','broad',375]]){
    const row=await replay(page,{id:'air',value:pick('air',key),width},{save:assets+'/'+name+'.png',sequence:['fill','submit']})
    const ref=width===360?proof.matrix.find(s=>s.key===key):proof.verification.screen.find(s=>s.width===width)
    for(const k of ['outcome','textWidth','overlap'])if(row[k]!==ref[k])throw Error('Trial changed since recording')
    console.log(name,row.outcome,row.textWidth,row.overlap)
  }
},2)

const browser=await chromium.launch({args:['--disable-gpu','--disable-dev-shm-usage']})
const boxes={}
try {
  const page=await browser.newPage({viewport:{width:1440,height:900},deviceScaleFactor:2,reducedMotion:'reduce'})
  const errors=[]
  page.setDefaultTimeout(5000)
  page.on('pageerror',err=>errors.push(err.message))
  page.on('request',req=>{if(/^https?:/.test(req.url()))errors.push('Unexpected request')})
  const handle=sel=>page.locator(sel).first()
  const click=async sel=>{await handle(sel).click();await page.mouse.move(1,1)}
  const capture=async (name,selectors=[],crop)=>{
    await page.evaluate(async()=>{await document.fonts.ready;await Promise.all([...document.images].filter(el=>el.offsetWidth).map(el=>el.decode()))})
    await page.waitForTimeout(110)
    const target=crop?handle(crop):page
    boxes[name]={}
    for(const sel of selectors){
      const r=await handle(sel).boundingBox()
      if(!r)throw Error('Missing capture target '+sel)
      boxes[name][sel]=Object.fromEntries(Object.entries(r).map(([k,v])=>[k,Math.round(v*10)/10]))
    }
    await target.screenshot({path:assets+'/'+name+'.png',animations:'disabled'})
  }
  await page.goto(pathToFileURL(lab+'/dist/index.html').href)
  await page.waitForSelector('#finding strong')
  const ui=['[data-key=plain]','[data-key=broad]','#repair','#detail','#export','#width','#finding','#replacement','[data-tab=trace]']
  await capture('desk',ui)
  await click('[data-key=plain]');await capture('control',ui)
  await click('[data-key=broad]')
  await page.locator('#width').click({position:{x:145,y:11}});await page.mouse.move(1,1);if(await handle('#size').innerText()!=='375 px')throw Error('Viewport changed');await capture('wide',ui)
  await click('#reset');await click('#repair');await capture('fixed',ui)
  await click('#reset');await click('#export');await capture('handoff',['#modal','.download-row .primary'])
  await click('#close')
  await click('[data-tab=trace]');await capture('trace',['.commands','.reduction'])
  await capture('commands',[],'.commands')
  await click('[data-tab=shell]')
  await capture('shell',['.flowchart','.guard'])
  await handle('.gate').evaluate(el=>el.scrollIntoView({block:'center'}))
  await capture('contract',['.gate','#tamper'])
  await click('#tamper');await capture('denied',['.gate','#tamper','#decision'])
  // Keep the compare button at the same film mark even when the document
  // has more material below it. The two captures have different heights.
  await handle('.compare').evaluate(el=>window.scrollBy(0,el.getBoundingClientRect().top-246))
  await capture('twins',['.compare','#compare'])
  await click('#compare');await page.waitForSelector('.comparison-result')
  await handle('.compare').evaluate(el=>window.scrollBy(0,el.getBoundingClientRect().top-96))
  await capture('equal',['.compare','.comparison-result','#compare'])
  console.log(await handle('#compareResult').innerText())
  await click('[data-tab=lab]');await click('#other')
  await capture('checkout',['#repair','#finding','#replacement'])
  await click('#repair');await capture('checkout-fix',['#repair','#finding','#replacement'])
  fs.writeFileSync('boxes.json',JSON.stringify(boxes,null,2))
  if(errors.length)throw Error(errors.join(', '))
}finally{await browser.close()}
