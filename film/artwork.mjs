// Cover, thumbnail and README image. All graphics come from the captured
// fictional boarding passes, app mark and bundled typefaces.
import fs from 'node:fs'
import path from 'node:path'
import {chromium} from 'playwright'
import {pathToFileURL} from 'node:url'

const target=path.resolve(process.argv[2]||'dist/art')
fs.mkdirSync(target,{recursive:true})
const inline=(type,file)=>'data:'+type+';base64,'+fs.readFileSync(file).toString('base64')
const font=(name,dir)=>'@font-face{font-family:'+name+';font-weight:300 700;src:url('+inline('font/woff2','node_modules/@fontsource'+dir+'-normal.woff2')+')}'
const fonts=font('Space','-variable/space-grotesk/files/space-grotesk-latin-wght')+
  font('Plex','/ibm-plex-mono/files/ibm-plex-mono-latin-500')
const mark=fs.readFileSync('desk/body.html','utf8').match(/<svg class="logo".*?<\/svg>/)[0]
const ticket=(name,file)=>`<div class="ticket ${name}"><div class="paper"><img src="${inline('image/png',file)}"></div></div>`
const styles=`
  *{box-sizing:border-box}
  body{margin:0;overflow:hidden;background:#1b1d1f;color:#faf9f5;font-family:Space}
  .brand{position:absolute;display:flex;align-items:center;font-size:23px;letter-spacing:-.05em;left:55px;top:48px;gap:7px;font-weight:700}
  .logo{width:43px;color:#ff7040}
  h1{position:absolute;top:127px;left:52px;margin:0;font:650 81px/.985 Space;letter-spacing:-.076em}
  h1 span{color:#ff7749}
  .credit{position:absolute;top:348px;left:58px;font:500 13px Plex;text-transform:uppercase;letter-spacing:.07em;color:#d0d2cf}
  .credit b{margin:0 6px;color:#ff7946}
  .ticket{position:absolute;width:249px;aspect-ratio:328/414;filter:drop-shadow(0 18px 22px #0005)}
  .paper{position:absolute;inset:0;overflow:hidden;border-radius:5.48%/4.35%;
    mask-image:radial-gradient(circle at 0% 54.34%,transparent 3.2%,black 3.4%),radial-gradient(circle at 100% 54.34%,transparent 3.2%,black 3.4%);
    mask-composite:intersect}
  img{width:109.7561%;display:block;position:absolute;left:-4.87805%;top:-31.40097%}
  .left{left:502px;top:53px;transform:rotate(-9deg)}
  .right{left:701px;top:57px;transform:rotate(8deg)}
  .thumb .brand{left:69px;top:93px;font-size:33px;gap:11px}
  .thumb .logo{width:62px;height:45px}
  .thumb h1{left:62px;top:225px;font-size:108px;line-height:1}
  .thumb .credit{left:72px;top:581px;font-size:18px}
  .thumb .ticket{width:345px}
  .thumb .left{left:667px;top:102px;transform:rotate(-10deg)}
  .thumb .right{left:873px;top:185px;transform:rotate(8deg)}
`
const browser=await chromium.launch({args:['--disable-gpu']})
try{
  for(const [w,h,mode,file] of [[1000,420,'cover','DEV-Cover.png'],[1280,720,'thumb','Thumbnail.png']]){
    const p=await browser.newPage({viewport:{width:w,height:h}})
    await p.setContent(`<!DOCTYPE html><html lang="en"><meta charset="utf-8"><style>${fonts+styles}</style><body class="${mode}">
      <div class="brand">${mark}Stunt Double</div>
      <h1>New name.<br><span>Same bug.</span></h1>
      <div class="credit">OpenClaw <b>×</b> NVIDIA OpenShell</div>
      ${ticket('left','samples/air.png')}${ticket('right','evidence/air/broken.png')}
      </body></html>`)
    await p.evaluate(async()=>{await document.fonts.ready;await Promise.all([...document.images].map(i=>i.decode()))})
    await p.screenshot({path:path.join(target,file)})
    await p.close()
  }
  const p=await browser.newPage({viewport:{width:1440,height:910}})
  await p.goto(pathToFileURL(path.resolve('dist/index.html')).href)
  await p.evaluate(async()=>{await document.fonts.ready;await Promise.all([...document.images].map(i=>i.decode()))})
  await p.locator('#finding strong').first().waitFor()
  await p.screenshot({path:path.join(target,'replay.png')})
}finally{await browser.close()}
