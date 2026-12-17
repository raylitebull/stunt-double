import fs from 'node:fs'
import {build} from 'esbuild'
import {fileURLToPath} from 'node:url'

process.chdir(fileURLToPath(new URL('../',import.meta.url)))
fs.mkdirSync('dist',{recursive:true})
const font=(pkg,name,weight,range='')=>{
  const file='node_modules/@fontsource'+pkg+'/files/'+name+'-normal.woff2'
  const family=({'dm-serif-display':'Display','manrope':'Manrope','space-grotesk':'Space','ibm-plex-mono':'Plex','barlow-condensed':'Barlow'})[name.split('-latin')[0]]
  return `@font-face{font-family:${family};font-weight:${weight};font-display:swap;${range}src:url(data:font/woff2;base64,${fs.readFileSync(file,'base64')}) format('woff2')}`
}
const baseFonts=font('-variable/manrope','manrope-latin-wght','200 800')
  +font('-variable/manrope','manrope-latin-ext-wght','200 800','unicode-range:U+0100-024F;')
  +font('/dm-serif-display','dm-serif-display-latin-400','400')
  +font('/ibm-plex-mono','ibm-plex-mono-latin-500','500')
async function bundle(entry,globalName) {
  const built=await build({entryPoints:[entry],bundle:true,format:'iife',globalName,write:false,minify:true,legalComments:'inline',loader:{'.css':'text'},target:'es2022'})
  return built.outputFiles[0].text.replaceAll(/<\/script/gi,'<\\/script')
}
const javascript=await bundle('app/journey.mjs','Journey')
const guard="default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data: blob:; media-src data: blob:; font-src data:; connect-src 'none'; base-uri 'none'; form-action 'none'"
const head=`<!DOCTYPE html><html lang="en"><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="${guard}"><meta name="viewport" content="width=device-width,initial-scale=1">`
const page=head+`<title>Stunt Double • Local fixture</title><style>${baseFonts}*{margin:0} body{overflow:hidden}</style><body><div id="fixture"></div><script>${javascript}</script></body></html>`
fs.writeFileSync('dist/fixture.html',page)
if(!process.argv.includes('--engine')){
  const fonts=baseFonts+font('-variable/space-grotesk','space-grotesk-latin-wght','300 700')+font('/barlow-condensed','barlow-condensed-latin-700','700')
  const { buildDesk } = await import('./desk.mjs')
  await buildDesk({head,fonts,bundle})
}
