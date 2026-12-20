"""Local videos covering native playback, unsupported sound and unsupported video."""
import subprocess
from pathlib import Path
from struct import pack

import imageio_ffmpeg


base = Path(__file__).resolve().parents[2] / 'build/tests'
for lang, line in [('eng', 'The coast.'), ('zho', '海岸。')]:
    (base / (lang + '.srt')).write_text('1\n00:00:00,500 --> 00:00:02,500\n' + line + '\n',
                                       encoding='utf-8')
for name, video, audio, seconds in [('直放.MKV', 'libx264', 'aac', 6),
                                    ('声音 兼容.mkv', 'libx264', 'ac3', 65),
                                    ('高清.mkv', 'libx265', 'eac3', 6),
                                    ('画面.mkv', 'mpeg4', 'aac', 25)]:
    extra = ['-pix_fmt', 'yuv420p10le', '-preset', 'ultrafast',
             '-x265-params', 'log-level=error'] if video == 'libx265' else []
    delay = '1.5' if audio == 'eac3' else '0'
    subprocess.run([imageio_ffmpeg.get_ffmpeg_exe(), '-v', 'error', '-nostdin', '-y',
                    '-f', 'lavfi', '-i', 'testsrc2=size=320x180:rate=24',
                    '-itsoffset', delay, '-f', 'lavfi', '-i', 'sine=sample_rate=48000',
                    '-i', 'eng.srt', '-i', 'zho.srt', '-t', str(seconds),
                    '-map', '0:v', '-map', '1:a', '-map', '2:s', '-map', '3:s',
                    '-c:v', video, *extra, '-g', '144', '-c:a', audio, '-c:s:0', 'srt',
                    '-c:s:1', 'ass', '-metadata:s:s:0', 'language=eng',
                    '-metadata:s:s:1', 'language=zho', name],
                   cwd=base, check=True, creationflags=subprocess.CREATE_NO_WINDOW)
(base / 'broken.mkv').write_bytes(b'bad data')


def segment(t, kind, payload=b''):
    return pack('>2sIIBH', b'PG', t * 90000, 0, kind, len(payload)) + payload


def caption(t, end):
    # Small white "Hi" on a transparent PGS plane. Explicit clear event at end.
    w, h, x, y = 64, 24, 128, 140
    def ink(i, j):
        return i < 6 or 27 <= i < 33 or (10 <= j <= 14 and i < 33) or (49 <= i < 56 and j not in (5, 6, 7))
    pixels = b''.join(bytes(1 if ink(i, j) else 2 for i in range(w)) + b'\0\0' for j in range(h))
    obj = pack('>HBB', 0, 0, 192) + (len(pixels) + 4).to_bytes(3, 'big') + pack('>HH', w, h) + pixels
    return (segment(t, 0x16, pack('>HHBHBBBBHBBHH', 320, 180, 32, t*2, 128, 0, 0, 1, 0, 0, 0, x, y))
            + segment(t, 0x17, pack('>BBHHHH', 1, 0, x, y, w, h))
            + segment(t, 0x14, bytes([0, 0, 1, 235, 128, 128, 255, 2, 16, 128, 128, 0]))
            + segment(t, 0x15, obj) + segment(t, 0x80)
            + segment(end, 0x16, pack('>HHBHBBBB', 320, 180, 32, t*2+1, 0, 0, 0, 0)) + segment(end, 0x80))


(base / 'captions.sup').write_bytes(caption(1, 3) + caption(19, 22) + caption(48, 49))
subprocess.run([imageio_ffmpeg.get_ffmpeg_exe(), '-v', 'error', '-nostdin', '-y',
                '-i', '声音 兼容.mkv', '-f', 'lavfi', '-i', 'sine=frequency=880:sample_rate=48000:duration=65',
                '-itsoffset', '1', '-i', 'captions.sup', '-map', '0:v', '-map', '0:a', '-map', '1:a',
                '-map', '0:s', '-map', '2:s', '-c', 'copy', '-c:a:1', 'aac', '-filter:a:1', 'volume=0.1',
                '-metadata:s:a:0', 'language=zho', '-metadata:s:a:1', 'language=eng',
                '-metadata:s:s:2', 'language=eng', '多轨.mkv'],
               cwd=base, check=True, creationflags=subprocess.CREATE_NO_WINDOW)
