// Standalone browser regression. See README.md in this handoff.
// Reading the untouched QR canvas would miss the overlapping label.
import {chromium} from 'playwright'
import {readFileSync} from 'node:fs'
import {PNG} from 'pngjs'
import jsQR from 'jsqr'

const {id,width}=JSON.parse(readFileSync(new URL('./recipe.json',import.meta.url)))
const browser=await chromium.launch({args:['--disable-gpu','--font-render-hinting=none']})
try{
  const page=await browser.newPage({viewport:{width:1200,height:840},deviceScaleFactor:2})
  await page.route(/^https?:/,r=>r.abort())
  await page.goto(new URL('./replay.html',import.meta.url).href)
  const host=page.locator('#fixture')
  for(const mode of ['control','run','fix']){
    await page.locator('#'+mode).click()
    await page.waitForSelector('#fixture[data-ready="'+mode+'"]',{timeout:6000})
    const rect=await host.boundingBox()
    if(rect?.width!==width)throw Error('Viewport mismatch')
    let ok
    if(id==='air'){
      const box=await host.locator('.qr').boundingBox()
      const shot=PNG.sync.read(await page.screenshot({clip:box}))
      const result=jsQR(new Uint8ClampedArray(shot.data),shot.width,shot.height)
      ok=result?.data==='KT218-LHR-CPH-04'
    }else{
      const a=await host.locator('.entered').textContent()
      const b=await host.locator('.received').textContent()
      ok=Boolean(a)&&a===b
    }
    const expect=mode!=='run'
    console.log(mode.padEnd(8),ok?'PASS':'FAIL',expect===ok?'(expected)':'(unexpected)')
    if(expect!==ok)throw Error('The saved reproduction no longer matches')
  }
}finally{await browser.close()}
