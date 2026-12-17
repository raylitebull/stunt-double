import fs from 'node:fs'
import path from 'node:path'
import {zipSync} from 'fflate'
import {withBrowser,replay,minimize} from '../engine/browser.mjs'
import {brief,recipe} from '../engine/contract.mjs'
import {film} from '../engine/capture.mjs'
import {actions,lookup,pick,viewports} from '../app/catalog.mjs'
import {json,insist,hash} from './evidence.mjs'
import {standalone} from './replay-page.mjs'

export function notices() {
  const sources=['@fontsource-variable/manrope','@fontsource-variable/space-grotesk','@fontsource/dm-serif-display','@fontsource/barlow-condensed','@fontsource/ibm-plex-mono','qrcode','dijkstrajs','jsqr','fflate']
  return sources.map(p=>{
    const dir=path.join('node_modules',p)
    const file=fs.readdirSync(dir).find(n=>/^license(\.md)?$/i.test(n))
    const {version}=JSON.parse(fs.readFileSync(path.join(dir,'package.json')))
    return p+' '+version+' | https://www.npmjs.com/package/'+p+'\n\n'+fs.readFileSync(path.join(dir,file),'utf8')
  }).join('\n\n------------------------------------\n\n')
}
export async function rebuild(proof,dir) {
  // The verifier runs independently from operator files. Reject deviations
  // before constructing the handoff. No sandbox download is repackaged.
  const incident=brief(proof.incident)
  const safe=recipe(proof.proposal,incident)
  const {id,key,width}=safe
  const c=lookup(id), value=pick(id,key)
  const output=path.join(dir,'packet')
  fs.mkdirSync(output,{recursive:true})
  const config={id,value,width}
  const matrix=[]
  const verification=await withBrowser(async page=>{
    const actual=await minimize(page,config)
    insist(JSON.stringify(actual.keep)===JSON.stringify(safe.steps),'Step reduction disagrees')
    const opts={sequence:safe.steps}
    const control=await replay(page,{...config,value:c.control},{...opts,save:dir+'/control.png'})
    const before=await replay(page,config,{...opts,save:output+'/broken.png'})
    const after=await replay(page,{...config,fixed:true},{...opts,save:output+'/repaired.png'})
    insist(before.outcome===c.failure && after.outcome===c.pass && control.outcome===c.pass,'Independent replay disagrees')
    const keys=new Set([...proof.agent.samples.map(s=>s.key),...(id==='air'?['slim','broad','summit','peak']:['dash','tag','short','long'])])
    for(const k of keys){
      const row=await replay(page,{...config,value:pick(id,k)},opts)
      for(const obs of proof.agent.samples.filter(s=>s.key===k)){
        insist(obs.outcome===row.outcome&&obs.labelPx===row.textWidth&&obs.overlapPx===row.overlap,'Host cannot reproduce observation '+k)
      }
      matrix.push({key:k,...row})
    }
    const screen=[]
    for(const w of viewports)screen.push(await replay(page,{...config,width:w},opts))
    const clip=await film(page,config,output+'/replay.mp4',safe.steps)
    insist(clip.outcome===before.outcome,'Recording diverged')
    return {control,before,after,actionsBefore:actions.length,reduction:actual,screen,clipFrames:clip.frames,clipRate:clip.fps}
  },2)

  json(output+'/recipe.json',safe)
  json(output+'/verification.json',verification)
  fs.writeFileSync(output+'/replay.html',standalone(safe))
  fs.copyFileSync('templates/regression.mjs',output+'/regression.mjs')
  fs.writeFileSync(output+'/THIRD-PARTY.txt',notices())
  json(output+'/package.json',{name:'stunt-double-'+id,private:true,type:'module',scripts:{replay:'node regression.mjs'},dependencies:{playwright:'1.66.0',jsqr:'1.4.0',pngjs:'7.0.0'}})
  const report=`# ${c.title}

This packet contains a synthetic reproduction for ${c.product}. It works offline. Open replay.html, watch replay.mp4, or inspect the two PNGs. The user journey runs against a local demo fixture.

## Reproduction

At ${width} CSS pixels, enter **${value}** in the ${c.field.toLowerCase()} field and choose **${c.submit}**.

| Condition | Observed |
| --- | --- |
| Control input | ${verification.control.outcome} |
| Synthetic replacement | ${verification.before.outcome} |
| Same replacement with repair | ${verification.after.outcome} |

${id==='air'?`The passenger label overlaps ${verification.before.overlap} pixels of the QR canvas horizontally. Both jsQR and ZXing-C++ failed on the visible code in the original build and decoded the expected payload after repair. Reserve the code width and wrap long labels.`:`An unescaped plus in the email is decoded as a space. The repair serializes the email with URLSearchParams before parsing it.`}

The five recorded actions reduced to entering the field and submitting the form. Removing either of these two actions prevents the failure from appearing. This is a local minimum over this sequence.

## Browser check

With Node.js 24 and internet access for initial dependency installation, run

    npm install
    npx playwright install chromium
    npm run replay

The check expects a passing control, a failing original build and a passing repaired build. The regression script reads ${id==='air'?'a real Chromium screenshot using jsQR':'both DOM values'} and exits nonzero on disagreement. It targets the included demo app. Review before sharing. No original session, raw trace, transcript, credentials or uploads are included.
`
  fs.writeFileSync(output+'/README.md',report)
  const list=['recipe.json','verification.json','replay.html','regression.mjs','replay.mp4','broken.png','repaired.png','README.md','package.json','THIRD-PARTY.txt']
  const files=Object.fromEntries(list.map(n=>[n,fs.readFileSync(path.join(output,n))]))
  const hashes=Object.fromEntries(list.map(n=>[n,hash(files[n])]))
  files['SHA256SUMS']=Buffer.from(list.map(n=>hashes[n]+'  '+n).join('\n')+'\n')
  fs.writeFileSync(output+'/SHA256SUMS',files['SHA256SUMS'])
  // A fixed DOS epoch removes the packaging clock from the output. This
  // lets two operators compare packets for the same approved recipe.
  const zip=zipSync(files,{level:6,mtime:new Date(1980,0,1,0,0,0)})
  fs.writeFileSync(dir+'/handoff.zip',zip)
  const evidence={...proof,verification,matrix,handoff:{bytes:zip.length,sha256:hash(zip),files:hashes}}
  json(dir+'/evidence.json',evidence)
  console.log('Verified',id,'·',key,'·',safe.steps.join(' → '),'·',verification.before.outcome,'→',verification.after.outcome)
  return evidence
}
