"""Build one offline page. Keep the installed page and isolated tests separate."""
from pathlib import Path
import array
import base64
import json
import sys
import wave

ROOT = Path(__file__).resolve().parents[1]
WEB = ROOT / 'src/web'
SAMPLE = ROOT / 'assets/sample'
BRAND = ROOT / 'assets/brand'
JS = ('editor', 'revisions', 'timeline', 'dialogs', 'cinema', 'local', 'clips', 'ambient', 'markers')
CSS = ('cinema', 'surfaces', 'window')


def read(path):
    return path.read_text(encoding='utf-8')


def encoded(path):
    return base64.b64encode(path.read_bytes()).decode('ascii')


def build(folder):
    with wave.open(str(SAMPLE / 'coast.wav')) as audio:
        pcm = array.array('h', audio.readframes(audio.getnframes()))
    peaks = [max(map(abs, pcm[i:i + 256])) for i in range(0, len(pcm), 256)]
    highest = max(peaks) or 1
    levels = [round((v / highest) ** .5, 3) for v in peaks]
    replacements = {
        '/*CSS*/': ''.join(read(WEB / 'styles' / (n + '.css')) for n in CSS),
        '/*SCRIPT*/': '\n'.join(read(WEB / 'scripts' / (n + '.js')) for n in JS),
        '__COVER__': encoded(SAMPLE / 'coast-evening.png'),
        '__AUDIO__': encoded(SAMPLE / 'coast.wav'),
        '__CUES__': read(SAMPLE / 'cues.json'),
        '__WAVE__': json.dumps(levels),
        '__ICON__': encoded(BRAND / 'linea.svg'),
        '__WORDMARK__': read(BRAND / 'wordmark.svg'),
    }
    page = read(WEB / 'index.html')
    for marker, body in replacements.items():
        if page.count(marker) != 1:
            raise ValueError(f'Unexpected template marker: {marker}')
        page = page.replace(marker, body)
    folder.mkdir(parents=True, exist_ok=True)
    (folder / 'studio.html').write_text(page, encoding='utf-8')


if __name__ == '__main__':
    build(Path(sys.argv[1]) if len(sys.argv) > 1 else ROOT / 'dist/Linea')
