// Optional static preview. No backend, account, analytics or deployment step.
import fs from 'node:fs'
import {icon} from '../desk/icons.mjs'

const read=f=>fs.readFileSync(f)
const font=(name,dir)=>'@font-face{font-family:'+name+';font-weight:200 800;src:url(data:font/woff2;base64,'+
  read('node_modules/@fontsource'+dir+'-normal.woff2').toString('base64')+') format("woff2")}'
export function staticSite(kit,source){
  const fonts=font('Space','-variable/space-grotesk/files/space-grotesk-latin-wght')+
    font('Manrope','-variable/manrope/files/manrope-latin-wght')+
    font('Plex','/ibm-plex-mono/files/ibm-plex-mono-latin-500')
  const srt=kit['Stunt-Double.srt'].toString('utf8')
  const captions='WEBVTT\n\n'+srt.replace(/(\d\d:\d\d:\d\d),(\d{3})/g,'$1.$2')
  const mark=read('desk/body.html').toString().match(/<svg class="logo".*?<\/svg>/)[0]
  const film=read('desk/film.html').toString().replace('/* fonts */',fonts)
    .replace('<!--mark-->',mark).replace('<!--right-->',icon('right')).replaceAll('<!--download-->',icon('download'))
    .replace('<!--vtt-->','data:text/vtt;base64,'+Buffer.from(captions).toString('base64'))
  const nav=`<a href="watch.html" class="watch-link">${icon('play')} <span>Watch demo</span></a>`
  const css=`.watch-link{display:inline-flex;align-items:center;gap:7px;line-height:1;font-size:13px;font-weight:720;white-space:nowrap;margin-left:4px;padding:10px 0}
  .watch-link svg{color:#d84612;width:15px;height:15px}
  .watch-link:hover{color:#ab350c}
  @media(min-width:761px) and (max-width:895px){.mast .top{gap:2vw}.watch-link span{font-size:12px}.mast nav{gap:15px}.mast nav button i{display:none}}
  @media(max-width:550px){.mast .mode{display:none}.mast .utility{gap:10px}}
  @media(max-width:360px){.watch-link span{display:none}.mast .utility{gap:12px}}`
  const home=kit['Stunt-Double.html'].toString().replace('</style><body>',css+'</style><body>')
    .replace('<button id="info"',nav.replace('href=', 'aria-label="Watch demo" href=')+'<button id="info"')
    .replace('<title>','<meta name="referrer" content="no-referrer"><meta name="description" content="Use two fictional apps to see how OpenClaw can reproduce a failure without the original identity."><title>')
  if(!home.includes('href="watch.html"')||!home.includes('.watch-link{'))throw Error('Missing lab navigation')
  const files={
    'index.html':Buffer.from(home),'watch.html':Buffer.from(film),
    'live.png':read('docs/live.png'),'live-air.json':kit['evidence/live-air.json'],
    'Stunt-Double-Source.zip':source
  }
  for(const name of ['Stunt-Double.html','Stunt-Double.mp4','Live-run-6x.mp4','Stunt-Double.srt','Thumbnail.png','CREDITS.md','Preview.gif'])files[name]=kit[name]
  return files
}
