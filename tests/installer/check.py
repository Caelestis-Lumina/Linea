"""Exercise the installed runtime with no development environment on PATH."""
import argparse
import json
import os
from pathlib import Path
import subprocess
import tempfile


def check(root, cuda):
    runtime = root / 'local-ai'
    engine = root / 'engine'
    python = runtime / 'py/Scripts/python.exe'
    windows = Path(os.environ['SystemRoot'])
    env = dict(os.environ, LINEA_RUNTIME=str(runtime), PATH=os.pathsep.join(map(str, [windows / 'System32', windows])))
    for key in ('PYTHONPATH', 'PYTHONHOME', 'IMAGEIO_FFMPEG_EXE', 'TINGYE_CPU'):
        env.pop(key, None)
    if not cuda:
        env['TINGYE_CPU'] = '1'

    def run(script, event, **args):
        job = dict(duration=14.05, path=str(engine / 'coast.wav'), force=True, **args)
        result = subprocess.run([python, '-B', '-I', '-X', 'utf8', script], cwd=engine, env=env,
                                input=json.dumps(job) + '\n', text=True, encoding='utf-8',
                                capture_output=True, timeout=320)
        if result.returncode:
            raise RuntimeError(result.stderr[-1600:] + result.stdout[-300:])
        message = json.loads(result.stdout.strip().splitlines()[-1])
        if message['event'] != event:
            raise RuntimeError(str(message)[:500])
        print('PASS', event, flush=True)
        return message

    with tempfile.TemporaryDirectory() as temp:
        env['LINEA_CACHE'] = temp
        peaks = run('waveform.py', 'wave', start=1, end=5)['peaks']
        assert len(peaks) > 150 and max(peaks) > 0
        for audio in (True, False):
            out = Path(temp) / ('audio.tmp' if audio else 'video.tmp')
            clip = run('clip.py', 'clip', audio=audio, sample=True, start=3.2, end=6.6, temp=str(out))
            assert clip['seconds'] == 3.4 and out.stat().st_size == clip['bytes'] > 1000
        result = run('worker.py', 'transcript', op='transcribe')
        print(result['device'], len(result['segments']), 'segments', flush=True)
        assert len(result['segments']) >= 3 and result['device'] == ('cuda' if cuda else 'cpu')
        reply = run('worker.py', 'translation', op='translate', target='Is this the last train to the coast?',
                    before='', after='I thought we had plenty of time.')
        assert any('\u4e00' <= c <= '\u9fff' for c in reply['choices'][0])
        print(reply['choices'][0], flush=True)


if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('folder', type=Path)
    parser.add_argument('--cuda', action='store_true')
    args = parser.parse_args()
    check(args.folder.resolve(), args.cuda)
