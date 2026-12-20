"""The two test tracks have different tones. Measure playback, export and ASR input."""
import io
import json
import runpy
import subprocess
import sys
from pathlib import Path

import av
import numpy as np

base = Path(__file__).resolve().parents[2] / 'build/tests'
engine = base / 'host/engine'
film = base / '多轨.mkv'
worker = runpy.run_path(str(engine / 'worker.py'))


def tone(samples, rate, expected):
    block = samples[rate//4:rate*3//4]
    hz = np.abs(np.fft.rfft(block)).argmax() * rate / len(block)
    assert abs(hz - expected) < 3, (hz, expected)


def check_audio(source, expected):
    with av.open(source) as container:
        cvt = av.AudioResampler(rate=16000, layout='mono', format='fltp')
        samples = []
        for frame in container.decode(audio=0):
            samples.extend(f.to_ndarray().ravel() for f in cvt.resample(frame))
            if frame.time and frame.time > 2:
                break
        tone(np.concatenate(samples), 16000, expected)


assert worker['key_for'](film) == worker['key_for'](film, 0) != worker['key_for'](film, 1)
for track, hz in enumerate((440, 880)):
    _, samples = next(worker['audio_chunks'](film, track))
    tone(samples, 16000, hz)
    job = dict(op='mkvStream', audioTrack=track, path=str(film), start=0, copy=True, hevc=False)
    result = subprocess.run([sys.executable, '-I', '-B', str(engine / 'mkv.py')],
                            input=json.dumps(job).encode(), stdout=subprocess.PIPE, check=True,
                            creationflags=subprocess.CREATE_NO_WINDOW)
    check_audio(io.BytesIO(result.stdout), hz)
check_audio(str(base / '已截取-00-00-00.000_00-00-02.000.m4a'), 880)
print('PASS MKV playback, exported audio and recognition input match the selected track')
