"""Seek to the visible interval. Never materialize a whole movie or write PCM to disk."""
import array
import json
import math
import subprocess
import sys

import imageio_ffmpeg

RATE = 8000
HZ = 50

def peaks(job):
    start, end = float(job['start']), float(job['end'])
    if not (0 <= start < end <= float(job['duration']) + .001
            and math.isfinite(end) and end-start <= 60.001):
        raise ValueError('Invalid wave interval')
    # Fill any leading gap on delayed audio tracks to keep peaks on the video clock.
    proc = subprocess.run([
        imageio_ffmpeg.get_ffmpeg_exe(), '-nostdin', '-hide_banner', '-loglevel', 'error',
        '-protocol_whitelist', 'file', '-ss', f'{start:.6f}', '-i', job['path'],
        '-t', f'{end-start:.6f}', '-map', f"0:a:{job.get('audioTrack',0)}", '-vn', '-sn', '-dn',
        '-af', 'aresample=8000:async=1:first_pts=0', '-ac', '1', '-ar', str(RATE),
        '-c:a', 'pcm_s16le', '-f', 's16le', 'pipe:1'],
        stdin=subprocess.DEVNULL, stdout=subprocess.PIPE, stderr=subprocess.DEVNULL,
        timeout=12, check=True, creationflags=subprocess.CREATE_NO_WINDOW)
    samples = array.array('h', proc.stdout)
    step = RATE // HZ
    return [round(255 * math.sqrt(max(map(abs, samples[i:i+step])) / 32768))
            for i in range(0, len(samples), step)]

if __name__ == '__main__':
    sys.stdout.reconfigure(encoding='utf-8')
    try:
        values = peaks(json.loads(sys.stdin.buffer.readline()))
        print(json.dumps(dict(event='wave', peaks=values)))
    except Exception:
        print(json.dumps(dict(event='error', message='这一段暂时无法读取波形，仍可拖动进度和标记。')))
