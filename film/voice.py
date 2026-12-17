"""Regenerate local VO with Kokoro-82M. Use only the fictional script."""
import os, json
from pathlib import Path
import numpy as np
import soundfile as sf
import onnxruntime as ort
from kokoro_onnx import Kokoro
cache=Path(os.environ['MODEL_CACHE'])
cfg=ort.SessionOptions()
cfg.intra_op_num_threads=3
cfg.inter_op_num_threads=1
session=ort.InferenceSession(str(cache/'kokoro-v1.0.onnx'),sess_options=cfg,providers=['CPUExecutionProvider'])
synth=Kokoro.from_session(session,str(cache/'voices-v1.0.bin'))
vo=Path('voice')
vo.mkdir(exist_ok=True)
samples=[]
metrics=[]
for key,script in json.loads(Path('narration.json').read_text()):
    prompt=script.replace('OpenClaw','Open Claw').replace('OpenShell','Open Shell').replace('NVIDIA','Envidia').replace('Lili','Lily').replace('’',"'")
    y,sr=synth.create(prompt,voice='af_heart',speed=1.045,lang='en-us',sentence_pause=.20)
    y=y.astype(np.float32)
    y=y*.81/np.max(np.abs(y))
    sf.write(vo/(key+'.wav'),y,sr,subtype='PCM_24')
    metrics.append({"id":key,"voice":script,"duration":len(y)/sr})
    samples.extend([y,np.zeros(int(sr*.40))])
    print(key,round(len(y)/sr,3))
sf.write(vo/'listen.wav',np.concatenate(samples),sr)
(vo/'metrics.json').write_text(json.dumps(metrics,indent=2))
print('Voice including rests',round(sum(len(a)/sr for a in samples),2))
