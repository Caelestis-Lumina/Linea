"""Inspect a selected Matroska file or stream it locally to WebView2."""
import base64
import io
import json
import os
import subprocess
import sys

import imageio_ffmpeg


PICTURES = {'pgssub': 'PGS', 'hdmv_pgs_subtitle': 'PGS', 'dvdsub': 'VobSub',
            'dvd_subtitle': 'VobSub', 'dvbsub': 'DVB', 'dvb_subtitle': 'DVB'}


def describe(s):
    return dict(index=s.index, language=s.metadata.get('language', '')[:16],
                title=s.metadata.get('title', '')[:60], codec=PICTURES.get(s.name, s.name))


def tracks(path):
    import av
    with av.open(path, format='matroska', options={'protocol_whitelist': 'file'}) as src:
        video = next((s for s in src.streams.video
                      if not s.disposition & s.disposition.attached_pic), None)
        if video is None:
            raise ValueError('没有找到 MKV 视频画面。')
        # Only copy video that the local MediaSource decoder can accept.
        extra = video.codec_context.extradata or b''
        codec = ''
        if video.name == 'h264' and len(extra) >= 4 and extra[0] == 1:
            codec = 'avc1.' + extra[1:4].hex()
        elif video.name == 'hevc' and len(extra) >= 13 and extra[0] == 1:
            profile = extra[1] & 31
            if profile in (1, 2):
                codec = f'hvc1.{profile}.{6 if profile == 1 else 4}.L{extra[12]}.B0'
        audio = src.streams.audio
        direct = not audio or (len(audio) == 1 and audio[0].name in
                               ('aac', 'mp3', 'opus', 'vorbis', 'flac'))
        subs = [describe(s) for s in src.streams.subtitles
                if s.name in ('srt', 'subrip', 'ass', 'ssa', 'webvtt')]
        pictures = [describe(s) for s in src.streams.subtitles if s.name in PICTURES]
        return dict(event='tracks', duration=(src.duration or 0) / av.time_base,
                    codec=codec, audioTracks=[describe(s) for s in audio], direct=direct,
                    subtitles=subs, pictures=pictures)


def input_args(path, seek=()):
    os.environ.pop('IMAGEIO_FFMPEG_EXE', None)
    return [imageio_ffmpeg.get_ffmpeg_exe(), '-nostdin', '-hide_banner', '-loglevel', 'error',
            '-protocol_whitelist', 'file', '-f', 'matroska', *seek, '-i', path]


def stream(job):
    # Preserve the source clock across seeks, including B-frames before the
    # requested position. A fresh fragmented MP4 starts at each unbuffered seek.
    args = input_args(job['path'], ['-copyts', '-start_at_zero', '-ss', str(job['start'])])
    track = job.get('audioTrack', 0)
    args += ['-map', '0:V:0', '-map', f'0:a:{track}' if track else '0:a:0?', '-sn', '-dn',
             '-map_metadata', '-1', '-map_chapters', '-1']
    if job['copy']:
        args += ['-c:v', 'copy']
        if job['hevc']:
            args += ['-tag:v', 'hvc1']
    else:
        args += ['-vf', 'pad=ceil(iw/2)*2:ceil(ih/2)*2', '-c:v', 'libx264',
                 '-pix_fmt', 'yuv420p', '-preset', 'ultrafast', '-tune', 'zerolatency',
                 '-crf', '18', '-g', '48', '-fps_mode', 'vfr', '-threads', '6']
    # Materialize any leading silence on delayed audio tracks. MediaSource
    # otherwise waits for both audio and video to cover the start of the film.
    first = round(job['start'] * 48000)
    args += ['-af', f'aresample=48000:async=1:first_pts={first}',
             '-c:a', 'aac', '-b:a', '192k', '-ac', '2', '-ar', '48000',
             '-avoid_negative_ts', 'disabled', '-frag_duration', '1000000',
             '-movflags', '+frag_keyframe+empty_moov+delay_moov+default_base_moof',
             '-f', 'mp4', 'pipe:1']
    # Inherit the host's binary pipe. No temporary film or local server.
    return subprocess.run(args, stdin=subprocess.DEVNULL,
                          creationflags=subprocess.CREATE_NO_WINDOW).returncode


def subtitle(job):
    args = input_args(job['path']) + ['-map', f"0:{job['index']}", '-c:s', 'srt',
                                      '-fs', '8000000', '-f', 'srt', 'pipe:1']
    result = subprocess.run(args, stdin=subprocess.DEVNULL, stdout=subprocess.PIPE,
                            timeout=120, check=True, creationflags=subprocess.CREATE_NO_WINDOW)
    if len(result.stdout) >= 8000000:
        raise ValueError('内封字幕超过 8 MB，请选择其他字幕。')
    return dict(event='subtitle', text=result.stdout.decode('utf-8', 'replace'))


def pictures(job):
    """Read a short window of transparent subtitle frames, including clear events."""
    import av
    start = job['start']
    # Seek before the requested time to recover captions already on screen.
    origin = max(0, start - 10)
    length = str(start + 20 - origin)
    args = input_args(job['path'], ['-ss', str(origin), '-t', length])
    args += ['-filter_complex', f"[0:{job['index']}]format=rgba[pic]", '-map', '[pic]',
             '-fps_mode', 'passthrough', '-enc_time_base:v', 'filter', '-c:v', 'png',
             '-threads', '2', '-t', length, '-fs', '8000000', '-f', 'nut', 'pipe:1']
    result = subprocess.run(args, stdin=subprocess.DEVNULL, stdout=subprocess.PIPE,
                            timeout=20, check=True, creationflags=subprocess.CREATE_NO_WINDOW)
    if len(result.stdout) >= 8000000:
        raise ValueError('这段图片字幕过大，请切换字幕轨道。')
    frames = []
    try:
        container = av.open(io.BytesIO(result.stdout), format='nut')
    except av.error.InvalidDataError:
        # A window without dialogue contains just the NUT stream header.
        if len(result.stdout) > 1024:
            raise
    else:
        with container:
            previous = None
            for packet in container.demux(video=0):
                if not packet.size or packet.pts is None:
                    continue
                png = bytes(packet)
                if png == previous:
                    continue
                previous = png
                time = round(origin + float(packet.pts * packet.time_base), 3)
                if frames and (time <= start or time == frames[-1]['t']):
                    frames.pop()
                frames.append(dict(t=time, png=base64.b64encode(png).decode('ascii')))
    return dict(event='pictures', frames=frames, end=start + 20)


if __name__ == '__main__':
    job = json.loads(sys.stdin.buffer.readline())
    if job['op'] == 'mkvStream':
        sys.exit(stream(job))
    try:
        if job['op'] == 'mkvInfo':
            result = tracks(job['path'])
        elif job['op'] == 'mkvPicture':
            result = pictures(job)
        else:
            result = subtitle(job)
    except Exception as exc:
        result = dict(event='error', message=str(exc) if type(exc) is ValueError
                      else '无法读取 MKV，请检查文件和本机媒体组件。')
    sys.stdout.reconfigure(encoding='utf-8')
    print(json.dumps(result, ensure_ascii=False))
