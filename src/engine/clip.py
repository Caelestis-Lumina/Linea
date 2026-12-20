"""Export to a new staging file. Only the native Save dialog decides the destination."""
import json, math, subprocess, sys, tempfile
from pathlib import Path
import av
import imageio_ffmpeg
for s in [sys.stdin,sys.stdout,sys.stderr]:s.reconfigure(encoding='utf8')
def emit(event,**kw):
    print(json.dumps(dict(event=event,**kw),ensure_ascii=False),flush=True)
def extract(job):
    start,end=float(job['start']),float(job['end'])
    if not 0<=start<end<=float(job['duration'])+.001 or not math.isfinite(end):
        raise ValueError('请检查起止标记。')
    length=end-start
    src=Path(job['path'])
    dest=Path(job['temp'])
    audio=job['audio']
    still=job['sample'] and not audio
    if dest.exists() or dest.resolve()==src.resolve():raise ValueError('请使用新的文件名。')
    emit('progress',percent=0)
    with av.open(str(src),options={'protocol_whitelist':'file'}) as m:
        if not m.streams.audio:raise ValueError('这部影片没有音轨。')
        if not (m.streams.video or audio or still):raise ValueError('未找到视频画面，请选择仅音频。')
    args=[imageio_ffmpeg.get_ffmpeg_exe(),'-nostdin','-n','-hide_banner','-loglevel','error',
          '-nostats','-progress','pipe:1','-stats_period','0.35']
    if still:
        args+=['-loop','1','-framerate','25','-i',str(Path(__file__).with_name('coast.png'))]
    args+=['-protocol_whitelist','file','-ss',f'{start:.6f}','-i',str(src),'-t',f'{length:.6f}']
    if not audio:
        # Hold the first included frame over the partial frame at the start. Clamp
        # the last packet to the selected end, including for low frame rate videos.
        filters=f"settb=AVTB,trim=end={length:.6f},setpts='if(eq(N,0)*lt(PTS,120000),0,PTS)',pad=ceil(iw/2)*2:ceil(ih/2)*2"
        args+=['-map','0:V:0','-vf',filters,
               '-c:v','libx264','-preset','veryfast','-crf','18','-pix_fmt','yuv420p','-threads','6','-fps_mode','vfr',
               '-enc_time_base:v','1:90000','-bf','0','-bsf:v',f"setts=duration='max(1,min(if(gt(DURATION,1),DURATION,9000),{round(length*90000)}-PTS))'"]
    args+=['-map','1:a:0' if still else f"0:a:{job.get('audioTrack',0)}",'-c:a','aac','-b:a','192k','-ac','2','-ar','48000',
           '-sn','-dn','-map_metadata','-1','-map_chapters','-1','-movflags','+faststart',
           '-f','ipod' if audio else 'mp4',str(dest)]
    with tempfile.TemporaryFile() as err,subprocess.Popen(args,stdin=subprocess.DEVNULL,stdout=subprocess.PIPE,
            stderr=err,creationflags=subprocess.CREATE_NO_WINDOW) as proc:
        last=0
        for raw in proc.stdout:
            if raw.startswith(b'out_time_us='):
                try:now=min(99,int(int(raw.partition(b'=')[2])/10000/length))
                except ValueError:continue
                if now>last:emit('progress',percent=now);last=now
        if proc.wait():
            err.seek(0);print(err.read(4096).decode('utf8','replace'),file=sys.stderr)
            raise ValueError('未能导出片段，请检查音视频格式、保存位置和剩余空间。')
    with av.open(str(dest)) as result:
        if not result.streams.audio or (not audio and not result.streams.video):
            raise ValueError('这个范围缺少画面或声音，请调整标记。')
        if not result.duration or abs(result.duration/av.time_base-length)>max(.2,length*.001):
            raise ValueError('片段时长与所选范围不符，请检查音轨和标记。')
    emit('clip',seconds=round(length,3),bytes=dest.stat().st_size)
if __name__=='__main__':
    try:extract(json.loads(sys.stdin.readline()))
    except Exception as e:
        import traceback
        traceback.print_exc(file=sys.stderr)
        emit('error',message=str(e) if type(e) is ValueError else '导出失败，请确认源文件可读取，保存位置可写。')
        sys.exit(1)
