import os,sys,json; os.environ['HF_HOME']='/tmp/claude-0/s/094195508918/scratchpad/whisper'
from scipy.io import wavfile; import numpy as np
from faster_whisper import WhisperModel
m=WhisperModel('small.en',device='cpu',compute_type='int8')
for n in sys.argv[1:]:
    pre=n
    sr,x=wavfile.read(f'{n}/data/a16k.wav'); x=x.astype(np.float32)/32768
    segs,_=m.transcribe(x,word_timestamps=True,language='en')
    W=[dict(w=w.word,s=w.start,e=w.end) for s in segs for w in s.words]
    json.dump(W,open(f'{n}/data/words.json','w'))
    print(n,len(W),' '.join(w['w'] for w in W)[:3000])
