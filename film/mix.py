"""Lay recorded lines against exact frame marks. Master at 48 kHz, stereo."""
from pathlib import Path
import numpy as np
from scipy import signal
from hashlib import sha256
import soundfile as sf
import subprocess as sp
import re, json, os, textwrap

SR=48000
r=SR//30
marks=json.loads(Path('timing.json').read_text())
frames=marks[-1]['frame']+marks[-1]['frames']
n=r*frames
t=np.arange(n,dtype='float32')/SR
voice=np.zeros(n,dtype=np.float32)
steps={m['id']:m['frame']/30 for m in marks}
takes=json.loads(Path('voice/metrics.json').read_text())
assert len(marks)==len(takes)
srt=[]
starts=[([1.66],['Change the name']),([2.58],['Sometimes']),([1.72,3.55],['OpenClaw','who breaks']),
  ([1.76,3.74,5.67],['Inside','one sandbox','against a replay']),
  ([2.81],['The passenger']),([1.87,4.87],['Four short','Then it']),
  ([2.03,3.04,5.62],['Lili','Mara','Both readers']),([2.16],['and both']),
  ([2.82],['Enter the name']),([1.75],['with an empty']),([2.36,4.78],['Here’s','in the very']),
  ([2.86],['The validator']),([3.61],['Turn on']),([2.84],['Even the zip']),
  ([1.96],['that turns']),([2.46,4.35],['and a regression','The passenger'])]
def tc(sec):
    ms=round(sec*1000)
    return f'{ms//3600000:02}:{ms//60000%60:02}:{ms//1000%60:02},{ms%1000:03}'
def gain(db):return 10**(db/20)
for idx,(m,take) in enumerate(zip(marks,takes)):
    key=m['id']
    assert key==take['id']
    raw,hz=sf.read('voice/'+key+'.wav',dtype='float32')
    y=signal.resample_poly(raw,SR,hz)
    y=signal.sosfilt(signal.butter(2,70,'highpass',fs=SR,output='sos'),y)
    y=y*gain(-19)/np.sqrt(np.mean(y*y))
    y=np.tanh(y*.98)
    y[:240]*=np.linspace(0,1,240)
    y[-480:]*=np.linspace(1,0,480)
    at=(m['frame']+m['offset'])*r
    assert at+len(y)<=(m['frame']+m['frames'])*r
    voice[at:at+len(y)]=y
    start=at/SR
    phrase=take['voice']
    ends,cuts=starts[idx]
    indexes=[0]+[phrase.index(cut) for cut in cuts]+[len(phrase)]
    tm=[0]+ends+[take['duration']+.08]
    for j in range(len(tm)-1):
        segment=textwrap.fill(phrase[indexes[j]:indexes[j+1]].strip(),width=40)
        srt.append(str(len(srt)+1)+'\n'+tc(start+tm[j])+' --> '+tc(start+tm[j+1]-.015)+'\n'+segment)
Path('cut/showcase.srt').write_text('\n\n'.join(srt)+'\n')

track=Path(os.environ.get('BGM','try/Ethernight Club.mp3'))
assert sha256(track.read_bytes()).hexdigest()=='40c13873da38bff6da4e1e8d7e2907e05d4c308d25707aa707f3032bffe74064'
bed=sp.check_output(['ffmpeg','-nostdin','-v','error','-ss','16.400','-i',str(track),'-vn','-t','100','-f','f32le','-ac','2','-ar',str(SR),'-'])
bed=np.frombuffer(bed,dtype='<f4').reshape(-1,2)[:n].copy()
bed*=gain(-29.6)/np.sqrt(np.mean(bed**2))
# Short breaks give the supervisor event, comparison and closing mark their own space.
dbs=np.interp(t,[0,.25,4.5,4.8,9.85,10.38,10.9,16,30.6,31.0,45,54.4,55.0,59,61.55,61.67,62.24,62.6,66.4,71.3,74,78.1,81.4,81.55,82,82.5,89.3,93.1,95.3,95.9,97.3,98.05],
    [-26,0,0,-1,-1,4,0,0,0,1,0,0,-3,-3,-4,-14,-13,-2,0,1,1,1,0,-6,-6,0,0,0,0,6,6,-65])
bed*=np.power(10,dbs[:,None]/20)
sf.write('voice/bed.wav',bed,SR,subtype='PCM_24')

# Dry, non-tonal paper and switch sounds. Only place them on visible actions.
rng=np.random.default_rng(411)
foley=np.zeros(n,dtype=np.float32)
def sound(scene,offset,duration,lo,hi,level,sweep=False):
    at=int((steps[scene]+offset)*SR)
    count=int(duration*SR)
    noise=signal.sosfilt(signal.butter(2,[lo,hi],'bandpass',fs=SR,output='sos'),rng.normal(size=count))
    x=np.arange(count)/count
    env=np.sin(x*np.pi)**3 if sweep else np.exp(-x*7)*(1-np.exp(-x*150))
    a=noise*env
    foley[at:at+len(a)]+=a*gain(level)/np.max(np.abs(a))
def tap(scene,offset,level=-18):
    sound(scene,offset+.014,.049,1700,5300,level)
    sound(scene,offset+.018,.070,170,550,level+1)
    sound(scene,offset+.066,.032,2400,6800,level-7)
for key,at in [('scan',3.31),('double',3.01),('width',1.66),('contract',2.55),('fix',4.01),('twins',3.07),('handoff',2.91)]:
    tap(key,at)
for at in [1.32,1.98,2.61,4.08,4.76]:tap('observe',at,-24)
for at in [1.96,2.34,2.72,3.1]:tap('search',at,-26)
for at in [.75,1.15,1.55]:tap('reduce',at,-23)
for key,at in [('trigger',-.115),('double',-.1),('brief',-.1),('shape',-.08),('probe',-.1),('deny',2.3),('twins',-.07),('handoff',4.12)]:
    sound(key,at,.28,240,3300,-26,True)
    sound(key,at+.08,.20,80,330,-24,True)
sf.write('voice/foley.wav',foley,SR,subtype='PCM_24')
mix=bed+voice[:,None]+foley[:,None]
sf.write('voice/pre.wav',mix,SR,subtype='FLOAT')
def process(params,name=None):
    cmd=['ffmpeg','-nostdin','-hide_banner','-y','-i','voice/pre.wav','-filter:a','loudnorm=I=-15.5:TP=-1.8:LRA=8:print_format=json'+params,'-ar','48000']
    cmd+=['-c:a','pcm_s24le',name] if name else ['-f','null','-']
    res=sp.run(cmd,check=True,stderr=sp.PIPE,text=True)
    parsed=json.loads(re.findall(r'\{\s*\n\s*"input_i".*?\}',res.stderr,re.S)[-1])
    print('LUFS',parsed['input_i'],'→',parsed['output_i'],'dBTP',parsed['output_tp'])
    return parsed
a=process('')
process(':measured_I={input_i}:measured_LRA={input_lra}:measured_TP={input_tp}:measured_thresh={input_thresh}:offset={target_offset}:linear=true'.format(**a),'cut/assets/mix.wav')
print('Length',n/SR,'seconds,',len(srt),'captions')
