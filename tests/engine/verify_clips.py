"""Check timeline accuracy of exported MP4 and M4A, including non-keyframe cuts."""
import numpy as np, av, subprocess, sys, json, tempfile
from pathlib import Path
import imageio_ffmpeg
base=Path(__file__).resolve().parents[2]/'build/tests'
def sound(p):
    with av.open(str(p)) as inp:
        cvt=av.AudioResampler(rate=48000,layout='mono',format='fltp')
        blocks=[x.to_ndarray().ravel() for f in inp.decode(audio=0) for x in cvt.resample(f)]
        return np.concatenate(blocks)
def verify(src,p,a,b,audio=False):
    with av.open(str(p)) as x:
        assert len(x.streams.audio)==1 and len(x.streams.video)==int(not audio) and not x.streams.subtitles
        assert abs(x.duration/1e6-(b-a))<0.002
        print(p.name,x.duration/1e6,[s.codec_context.name for s in x.streams])
    original=sound(src)[round(48000*a):round(48000*b)]
    encoded=sound(p)
    n=min(len(original),len(encoded))
    corr=np.corrcoef(original[:n],encoded[:n])[0,1]
    print('audio correlation:',round(corr,5))
    assert corr>.96
verify(base/'coast.mp4',base/'已截取-00-00-03.200_00-00-10.300.mp4',3.2,10.3)
verify(base/'coast.mp4',base/'已截取-00-00-03.200_00-00-06.600.m4a',3.2,6.6,True)
with tempfile.TemporaryDirectory(dir=base) as tmp:
    src=Path(tmp)/'测试 空格.mp4'
    out=Path(tmp)/'out.mp4'
    subprocess.run([imageio_ffmpeg.get_ffmpeg_exe(),'-v','error','-nostdin','-f','lavfi','-i','testsrc2=size=320x180:rate=30:duration=9','-f','lavfi','-i','sine=frequency=411:duration=9:sample_rate=48000','-c:v','libx264','-g','250','-c:a','aac',str(src)],check=True)
    job=dict(path=str(src),temp=str(out),sample=False,audio=False,start=4.317,end=6.721,duration=9)
    r=subprocess.run([sys.executable,'-I','-X','utf8',str(base/'host/engine/clip.py')],input=json.dumps(job),text=True,capture_output=True,encoding='utf-8')
    assert r.returncode==0, (r.stdout,r.stderr)
    verify(src,out,job['start'],job['end'])
    def frames(f):
        with av.open(str(f)) as x:return [v.to_ndarray(format='gray').astype(float) for v in x.decode(video=0)]
    raw=frames(src);encoded=frames(out)
    for i,pts in [(0,job['start']),(-1,job['end'])]:
        nearest=min(range(len(raw)),key=lambda k:np.abs(raw[k]-encoded[i]).mean())
        print('cut',pts,'matched frame',nearest,'time',nearest/30)
        assert abs(nearest/30-pts)<.05 and job['start']<=nearest/30<job['end']
print('PASS')
