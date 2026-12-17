import fs from 'node:fs'
import {PNG} from 'pngjs'
import {lookup,actions,HEIGHT,widthOf} from '../app/catalog.mjs'
import {scan,agree} from './pixels.mjs'

if(!process.env.PLAYWRIGHT_BROWSERS_PATH && fs.existsSync('/ms-playwright'))process.env.PLAYWRIGHT_BROWSERS_PATH='/ms-playwright'
const {chromium}=await import('playwright')
const pageHtml=fs.readFileSync(new URL('../dist/fixture.html',import.meta.url),'utf8')

export async function withBrowser(run,scale=1) {
  const browser=await chromium.launch({args:['--disable-gpu','--disable-dev-shm-usage','--no-zygote','--in-process-gpu','--font-render-hinting=none']})
  try {
    const page=await browser.newPage({viewport:{width:375,height:HEIGHT},deviceScaleFactor:scale,serviceWorkers:'block',reducedMotion:'reduce'})
    await page.route('**/*',route=>route.abort())
    page.setDefaultTimeout(3500)
    await page.setContent(pageHtml)
    await page.evaluate(async()=>Promise.all(['800 19px Manrope','500 11px Plex','600 14px Manrope'].map(f=>document.fonts.load(f))))
    return await run(page)
  } finally {await browser.close()}
}
export async function begin(page,{id,width,fixed=false}) {
  lookup(id); widthOf(width)
  await page.setViewportSize({width,height:HEIGHT})
  await page.evaluate(async config=>{
    Journey.mount(document.getElementById('fixture'),config)
    await document.fonts.ready
  },{id,fixed})
}
export async function perform(page,act,value){
  if(act==='fill') await page.locator('#field').fill(value)
  else if(actions.includes(act)) await page.locator('[data-act="'+act+'"]').click()
  else throw Error('Unknown action')
}
export async function inspect(page,{id,width},save) {
  const c=lookup(id)
  const geo=await page.evaluate(async()=>{
    await document.fonts.ready
    const host=document.getElementById('fixture')
    if(host.dataset.stage!=='result')return null
    return Journey.measure(host)
  })
  if(!geo)return {outcome:'incomplete',width}
  const shot=await page.screenshot({animations:'disabled'})
  if(save) fs.writeFileSync(save,shot)
  if(id==='air'){
    const readers=await scan(PNG.sync.read(shot),geo.code,width)
    const outcome=!agree(readers)?'ambiguous':readers.jsQR?c.pass:c.failure
    return {outcome,width,readers,overlap:geo.overlap,textWidth:geo.name.width,code:geo.code}
  }
  return {outcome:geo.match?c.pass:c.failure,width,match:geo.match}
}
export async function replay(page,config,{save,sequence=actions}={}) {
  const {value}=config
  await begin(page,config)
  for(const a of sequence) await perform(page,a,value)
  return inspect(page,config,save)
}
export async function minimize(page,config,sequence=actions) {
  const target=lookup(config.id).failure
  let keep=[...sequence]
  const trials=[]
  // Re-run the remaining actions from a fresh page after each deletion.
  for(const step of sequence) {
    const shorter=keep.filter(x=>x!==step)
    const {outcome}=await replay(page,config,{sequence:shorter})
    trials.push({drop:step,outcome})
    if(outcome===target)keep=shorter
  }
  return {keep,trials}
}
