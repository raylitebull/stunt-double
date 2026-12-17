// Authoring source for a self-contained, locally editable HyperFrames timeline.
import fs from 'node:fs'
import path from 'node:path'
const read=f=>fs.readFileSync(f,'utf8')
const lab=path.resolve(process.env.LAB||'..')
const timing=JSON.parse(read('timing.json'))
const shots=Object.fromEntries(timing.map(m=>[m.id,m]))
const proof=JSON.parse(read(lab+'/evidence/air/evidence.json'))
const terminal=JSON.parse(read(lab+'/evidence/air/terminal.json')).events
const actual=read(lab+'/desk/body.html').match(/<svg class="logo".*?<\/svg>/)[0]
const tick='<svg viewBox="0 0 40 40"><path fill="none" stroke="currentColor" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round" d="M7 20l9 9L34 10"/></svg>'
const logo='<div class="brand tiny at" style="left:109px;top:82px">'+actual+'Stunt Double</div>'
const dots='<div class="dots"></div>'
const html=[]
const esc=t=>String(t).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;')
const attr=id=>id?' id="'+id+'"':''
const at=(content,x,y,w,size,cls='',id='',style='')=>`<div${attr(id)} class="at ${cls}" style="left:${x}px;top:${y}px;width:${w}px;${size?'font-size:'+size+'px;':''}${style}">${content}</div>`
const head=(v,x,y,w,size,id='',cls='')=>at(v,x,y,w,size,'head '+cls,id)
const mono=(v,x,y,w,size=28,id='',cls='')=>at(v,x,y,w,size,'mono '+cls,id)
const line=(v,x,y,w,size=32,id='',cls='')=>at(v,x,y,w,size,'line '+cls,id)
const hair=(x,y,w,id='')=>at('',x,y,w,0,'hair',id)
const layer=(id,v,cls='')=>`<div id="${id}" class="layer ${cls}">${v}</div>`
const box=(x,y,w,h,cls,id='')=>at('',x,y,w,0,cls,id,'height:'+h+'px')
const crop=(key,srcWidth,sx,sy,sw,sh,x,y,w,id,cls='')=>{
  const r=w/sw
  return `<div class="crop ${cls}"${attr(id)} style="left:${x}px;top:${y}px;width:${w}px;height:${sh*r}px"><img data-layout-allow-overflow src="assets/${key}.png" style="width:${srcWidth*r}px;left:${-sx*r}px;top:${-sy*r}px"></div>`
}
const strip=(key,x,y,w,id='',cls='chit')=>crop(key,360,19,358,322,138,x,y,w,id,cls)
const pass=(key,x,y,w,id,cls='ticket')=>crop(key,360,16,130,328,414,x,y,w,id,cls)
const desk=(key,x,y,w,id,cls='')=>crop(key,1440,0,0,1440,900,x,y,w,id,cls)
function shot(id,cls,content){
  const m=shots[id]
  if(!m)throw Error(id)
  html.push(`<section class="clip shot ${cls}" id="${id}" data-track-index="1" data-start="${m.frame/30}" data-duration="${m.frames/30}">${content}</section>`)
}
function pointer(id,x,y){
  return at(`<svg viewBox="0 0 53 65"><path d="M4 4 46 36 27 38 18 57Z" fill="#17181a" stroke="white" stroke-width="4" stroke-linejoin="round"/></svg>`,x-4,y-4,53,0,'pointer',id)+box(x-56,y-56,112,112,'ring',id+'-ring')
}
const labels=['View flight info','Enable reminders','Enter passenger','Select seat','Get boarding pass']
const steps=(x,y,mode)=>labels.map((v,i)=>`<div id="${mode}${i}" class="step ${mode==='r'?'reduction':''}" style="left:${x}px;top:${y+i*98}px"><span class="idx">0${i+1}</span><span class="step-text">${v}</span><span class="tick">${tick}</span>${mode==='r'&&[0,1,3].includes(i)?'<i class="cross" style="width:'+([318,355,0,238][i])+'px"></i>':''}</div>`).join('')
const films=[]
function phone(name,poster,scene,delay,duration,x,y,w){
  const pos='left:'+x+'px;top:'+y+'px;width:'+w+'px;height:'+(w*620/360)+'px'
  films.push(`<video class="clip screencap" id="video-${scene}" style="${pos}" muted playsinline preload="auto" data-track-index="2" data-start="${(shots[scene].frame/30+delay).toFixed(3)}" data-duration="${duration}" src="assets/${name}.mp4"></video>`)
  return `<div id="phone-${scene}" class="screencap" style="${pos}"><img src="assets/${name}-start.png"><img id="end-${scene}" src="assets/${poster}.png"></div>`
}
const meta=proof.agent.samples
const stages=proof.security
const bytes=Buffer.byteLength(JSON.stringify(proof.incident))
const blob=JSON.stringify(proof.incident,null,2)
const key=stages.stage.sandbox
const keyStamp=mono('NVIDIA OpenShell',106,77,800,31,'','orange')+line(key,1160,76,650,30,'','grey center')
const count=proof.handoff.bytes.toLocaleString('en-US')

shot('scan','dark',dots+logo+
  mono('Mobile check-in   /   Fictional data',114,250,890,29,'','grey')+
  layer('failed-title',head('This pass<br><span class="hot">won’t scan.</span>',105,320,900,151)+line('<i class="baddot"></i>0 of 2 readers',117,786,800,42,'','hot'))+
  layer('john-title',head('John Doe<br><span class="green">gets through.</span>',105,325,970,135)+line('<i class="okdot"></i>2 of 2 readers',117,786,800,42,'','green'))+
  hair(112,727,788)+
  pass('original',1100,119,666,'first-pass')+pass('john',1100,119,666,'second-pass')+
  at('',1525,608,238,0,'scanbar bad','scan-fail')+at('',1525,608,238,0,'scanbar yes','scan-pass')
)
shot('trigger','',
  mono('Support ticket   /   KT 218',103,86,1200,29,'','hot')+
  head('Hide the name.',98,206,850,105,'hide-name')+
  at('Original recording',106,401,600,36,'copy grey','input-label')+
  strip('original',100,480,822,'before-label')+
  head('Lose the bug.',1000,206,845,105,'lose-bug','hot')+
  at('Placeholder',1007,401,640,36,'copy grey','output-label')+
  strip('john',1000,480,822,'after-label')+
  box(136,623,713,71,'highlight','privacy-box')+
  box(1533,521,269,282,'callout','clear-code')+
  line('Unreadable',112,873,700,34,'bad-comparison','hot')+
  line('Readable',1010,873,700,34,'good-comparison','green')
)
shot('double','',
  layer('desk-establish',desk('control',96,0,1728,'app-before')+desk('desk',96,0,1728,'app-after')+pointer('choose-double',1542,550))+box(0,742,1920,338,'','logo-mask')+box(0,0,1920,305,'','logo-top')+
  layer('name-band',box(0,919,1920,161,'','name-bg')+mono('Original',50,943,860,28,'','center grey')+mono('Synthetic double',1010,943,860,28,'','center orange')+at('Grace Winters Blackwood',50,986,860,47,'center copy')+at('Mara Moon Winterwood',1010,986,860,47,'center copy'))
)
shot('observe','',
  phone('original','original','observe',.55,6.32,213,94,518)+
  mono('01   /   NVIDIA OpenShell',918,112,850,29,'','hot')+
  head('Source sandbox',910,205,952,96,'vault-title')+
  steps(924,354,'o')+line('qr-unreadable',924,882,850,41,'vault-failure','hot')
)
shot('brief','dark',
  mono('02   /   OpenClaw sandbox',106,104,930,29,'','orange')+
  head('<span style="font-family:Plex;font-size:143px;letter-spacing:-.085em">'+bytes+'</span> bytes.',96,296,885,151,'byte-size')+
  at('The complete incident brief',108,504,798,46,'copy','brief-copy')+
  hair(112,675,679)+
  line('Name stays in the source room.',111,738,818,35,'name-stays','grey')+
  line('So does the recording.',111,810,818,35,'video-stays','grey')+
  box(929,112,876,856,'shell-bg')+
  at(blob.split('\n').map(s=>'<div class="jsonrow">'+esc(s).replace(/(&quot;|")([^"]+)("):/g,'<span class="orange">$1$2$3</span>:')+'</div>').join(''),994,172,775,37,'code','brief-data')
)
shot('search','',
  mono('Tool trace   /   Qwen3.5 4B on CPU',99,94,1230,29,'','hot')+
  head('OpenClaw tries<br>short names.',93,198,885,94,'search-title')+
  meta.slice(1,5).map((s,i)=>`<div class="test" style="left:102px;top:${460+i*93}px" id="test${i}"><span class="tname">${['Vivi Bell','Wes Wood','Max Finch','Willa Marlowe'][i]}</span><span class="result">${s.outcome==='qr-readable'?'SCANS':'FAILED'}</span></div>`).join('')+
  crop('commands',672.5,0,0,672.5,570,873,125,956,'call-log','new')+
  box(902,415,902,101,'callout','active-call')+
  line('Next experiment  →  shape',104,898,780,36,'next-shape','hot')
)
shot('shape','dark',
  mono('Kite Air   /   360 px viewport',103,75,1366,28,'','grey')+
  head('20 characters each.',98,143,1700,102,'shape-title')+
  crop('slim',360,18,369,324,117,107,307,907,'lili-identity','chit')+
  crop('double',360,18,369,324,117,107,658,907,'mara-identity','chit')+
  layer('lili-width',head('186 px',1130,350,710,105)+line('Both readers scan',1138,499,750,36,'','green'))+
  layer('mara-width',head('251 px',1130,702,710,105)+line('Both readers fail',1138,849,730,36,'','hot'))+
  box(700,765,161,114,'highlight','overlap')+
  at('',700,739,161,0,'dim hot','measure')+
  line('57 px overlap',1113,898,678,32,'distance','grey')
)
function inspector(before,after,action,y,label){
  const sr=1430/875
  const portrait=action==='fix'
  return layer(action+'-view',crop(before,1440,519,210,875,633,0,23,1430,action+'-initial')+
    crop(after,1440,519,210,875,633,0,23,1430,action+'-after')+
    pointer('p-'+action,((portrait?1340:1168)-519)*sr,(y-210)*sr+23))+
    mono(label,1448,151,444,28,action+'-cap','center grey')+
    (portrait?crop('double',360,228,375,104,104,1537,265,261,'detail-before','chit')+
        crop('repair',360,228,375,104,104,1537,265,261,'detail-after','chit'):
        line('+15 px',1464,285,413,49,'fifteen','center'))+
    head(portrait?'0 / 2':'360',1445,portrait?608:452,444,129,action+'-value','center hot')+
    head(portrait?'2 / 2':'375',1445,portrait?608:452,444,129,action+'-changed','center green')+
    mono(portrait?'Successful scans':'CSS pixels',1448,portrait?789:640,444,29,'','center grey')+
    (portrait?'':at('Both readers fail',1436,762,466,47,'copy center hot','no-read')+at('Both readers scan',1436,762,466,47,'copy center green','two-read'))
}
shot('width','',inspector('desk','wide','width',549,'Viewport'))
shot('reduce','dark',
  mono('OpenClaw   /   studio verify broad',112,101,1100,28,'','orange')+
  head('Five actions',101,182,931,105,'five-steps')+head('Two actions',101,182,931,105,'two-steps')+
  steps(117,361,'r')+line('fill  →  submit',120,896,845,41,'remaining','green')+
  phone('double','double','reduce',.28,4.15,1124,86,522)
)
const guard=terminal[2], proposal=terminal[1], repeat=terminal[3]
if(!guard.command.includes(key)||!repeat.output.includes('DENIED')||proposal.output!==JSON.stringify(proof.proposal))throw Error('Sandbox transcript changed')
shot('probe','dark',keyStamp+
  head('Can it upload?',100,155,1650,111,'probe-title')+
  at('Operator replay · 0-byte upload',108,293,1680,45,'copy orange','probe-caption')+
  box(103,377,1704,552,'shell-bg')+
  mono('OpenShell CLI   /   Same agent sandbox',155,428,1610,29,'','grey')+
  line('$ '+esc(proposal.command),156,509,1590,32,'show-key','orange')+
  line(esc(proposal.output),156,569,1595,30,'proposal-line')+
  line('$ '+esc(guard.command),156,682,1630,34,'send-command','orange')+
  at(esc(guard.output.split('false,')[1].split(',"proof"')[0]),156,761,1582,36,'code','probe-message')
)
const raw=proof.security.probe.log
const [left,tail]=raw.split('DENIED ')
const [proc,engine]=tail.split(' [policy:')
const stamp=String(Number(raw.match(/^\[(.*?)\]/)[1])*1000)
const denialTime=new Date(Number(stamp)).toISOString().slice(11,23)
const agentTime=proof.agent.calls.at(-1).at.slice(11,23)
shot('deny','dark',keyStamp+
  head('The agent’s supervisor log.',100,184,1770,105,'supervisor-title')+
  box(103,355,1704,495,'shell-bg')+
  line('$ openshell logs '+key+' --source sandbox -n 1000',156,419,1580,35,'log-query','grey')+
  line(esc(left),155,518,1600,35,'log-prefix')+
  line('<span class="accent">DENIED</span>  '+esc(proc),155,594,1610,43,'log-event')+
  line(esc('[policy:'+engine),155,696,1620,31,'log-engine','grey')+
  line('OpenClaw  '+agentTime+' UTC',114,912,790,32,'agent-at')+
  line('OpenShell  '+denialTime+' UTC',1014,912,795,32,'deny-at','orange')
)
shot('contract','',
  mono('Local contract check',106,136,821,28,'','hot')+
  head('Attach the<br>recording?',98,287,760,116,'attach-title')+
  head('Rejected.',99,656,704,112,'rejected-title','hot')+
  crop('contract',1440,741,158,652,625,897,100,916,'clean-contract','new')+
  crop('denied',1440,741,158,652,625,897,100,916,'dirty-contract','new')+
  pointer('tamper',1111,747)
)
shot('fix','',inspector('desk','fixed','fix',629,'QR readers'))
shot('twins','',mono('Packet comparison',101,77,1500,28,'','hot')+
  head('Same recipe. Same ZIP.',94,145,1330,101,'same-key')+
  strip('original',99,317,811,'twin-one')+
  strip('second',1003,317,811,'twin-two')+
  crop('twins',1440,1195,309,162,50,1487,148,340,'compare-btn','new')+pointer('compare-hit',1683,202)+
  line('Source A',105,696,720,30,'twin-a','grey')+line('Source B',1010,696,720,30,'twin-b','grey')+
  head('All '+count+' bytes match.',93,805,1710,103,'zip-size','green')+
  line('SHA-256    '+proof.handoff.sha256,101,960,1730,29,'zip-digest','grey')
)
shot('checkout','dark',dots+
  mono('Case 02   /   Pine &amp; Post',108,92,1400,29,'','orange')+
  head('A plus sign<br>becomes<br>a space.',101,252,890,132,'plus-title')+
  line('Receipt email',110,831,810,38,'','grey')+
  crop('shop',360,16,134,328,434,1074,80,694,'shop-old','new')+
  crop('shop',360,24,400,247,115,889,318,936,'shop-detail','new')+
  box(1045,424,41,83,'highlight','plus-good')+box(1046,621,18,85,'highlight','plus-bad')
)
shot('handoff','dark',
  layer('packet-layer',crop('handoff',1440,441,135.5,558,628,110,84,802,'packet','new')+
  mono('Case 01  /  Boarding pass',1033,135,800,29,'','orange')+
  head('One ZIP.',1023,231,849,126,'packet-title')+
  line('$ node regression.mjs',1035,498,785,36,'reg-command','grey')+
  at('<div>control  <span class="green">PASS</span> (expected)</div><div>run      <span class="hot">FAIL</span> (expected)</div><div>fix      <span class="green">PASS</span> (expected)</div>',1036,595,766,39,'code','reg-lines')+
  pointer('download',365,817))+
  layer('seal',at(actual+'Stunt Double',0,300,1920,151,'brand','seal-mark')+
    at('The passenger stays out of the ticket.',100,570,1720,54,'center copy','signoff')+
    mono('OpenClaw  ×  NVIDIA OpenShell',100,751,1720,29,'built-with','center orange')+
    at('“Ethernight Club” · Kevin MacLeod · incompetech.com · CC BY 4.0 · edited',100,911,1720,0,'center license','byline'))
)
const duration=(timing.at(-1).frame+timing.at(-1).frames)/30
const timeline=read('animate.js').replace('/*TIMING*/',JSON.stringify(timing))
const page=`<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><title>Stunt Double • The disappearing bug</title><style>${read('frame.css')}</style><script src="assets/gsap.min.js"></script></head><body>
<div id="main" data-composition-id="stunt-double" data-start="0" data-width="1920" data-height="1080" data-duration="${duration}" data-fps="30">
${html.join('\n')}
${films.join('\n')}
<audio id="sound" class="clip" data-start="0" data-track-index="3" data-duration="${duration}" src="assets/mix.wav"></audio>
</div><script>${timeline}</script></body></html>`
fs.writeFileSync('cut/index.html',page)
console.log('Stunt Double',timing.length,'scenes ·',duration,'s')
