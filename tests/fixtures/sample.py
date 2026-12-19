from pathlib import Path
import av, numpy as np
from fractions import Fraction
import wave
base=Path(__file__).resolve().parents[2]
outdir=base/'build/tests'
outdir.mkdir(parents=True,exist_ok=True)
with wave.open(str(base/'assets/sample/coast.wav')) as w:raw=np.frombuffer(w.readframes(w.getnframes()),dtype=np.int16);hz=w.getframerate()
# A self-contained file for media import. Use the sample's still as its cover, with no text track.
with av.open(str(base/'assets/sample/coast-evening.png')) as image:
    frame=next(image.decode(video=0)).reformat(width=854,height=480,format='yuv420p')
with av.open(str(outdir/'coast.mp4'),'w') as out:
    video=out.add_stream('libx264',rate=10);video.cctx.width=854;video.cctx.height=480;video.cctx.pix_fmt='yuv420p'
    sound=out.add_stream('aac',rate=hz);sound.cctx.layout='mono'
    for n in range(141):
        frame.pts=n;frame.time_base=Fraction(1,10)
        for pkt in video.encode(frame):out.mux(pkt)
    for pkt in video.encode(None):out.mux(pkt)
    for i in range(0,len(raw),1024):
        f=av.AudioFrame.from_ndarray(raw[i:i+1024].reshape(1,-1),format='s16',layout='mono')
        f.sample_rate=hz;f.time_base=Fraction(1,hz);f.pts=i
        for pkt in sound.encode(f):out.mux(pkt)
    for pkt in sound.encode(None):out.mux(pkt)
print('mp4 ready')
with wave.open(str(outdir/'across-blocks.wav'),'wb') as out:
    out.setparams((1,2,hz,0,'NONE','not compressed'))
    out.writeframes(raw.tobytes())
    out.writeframes(bytes(2*(int(hz*236.1)-len(raw))))
    out.writeframes(raw.tobytes())
print('boundary test ready')
