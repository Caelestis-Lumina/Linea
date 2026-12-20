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
JS = ('editor', 'revisions', 'timeline', 'mkv', 'shelf', 'dialogs', 'cinema', 'local', 'clips', 'ambient', 'markers', 'shuttle')
CSS = ('cinema', 'surfaces', 'window', 'shelf')


def read(path):
    return path.read_text(encoding='utf-8')


def encoded(path):
    return base64.b64encode(path.read_bytes()).decode('ascii')


def cursor_styles():
    # Embed each SVG so the desktop page needs neither an asset server nor OS settings.
    rules = []
    for theme, colors in [('light', {}), ('dark', {
        '#302a24': '#fff8e8', '#fff9ea': '#342b24', '#efc784': '#916323'
    })]:
        rules.append(f':root[data-theme={theme}]:not(.systemCursor) {{')
        for name, x, y, fallback in [('nib', 2, 2, 'default'), ('hand', 12, 3, 'pointer'),
                                     ('write', 3, 26, 'text')]:
            svg = read(BRAND / f'cursor-{name}.svg')
            for old, new in colors.items():
                svg = svg.replace(old, new)
            data = base64.b64encode(svg.encode('utf-8')).decode('ascii')
            rules.append(f'--cursor-{name}:url("data:image/svg+xml;base64,{data}") {x} {y}, {fallback};')
        rules.append('}')
    return '@media (forced-colors:none) and (any-pointer:fine){\n' + '\n'.join(rules) + '\n}'


def credits():
    groups = json.loads(read(ROOT / 'assets/credits.json'))
    wheels = json.loads(read(ROOT / 'installer/wheels.json'))
    pins = set(read(ROOT / 'src/engine/requirements.txt').splitlines())
    if {w['name'] + '==' + w['version'] for w in wheels} != pins:
        raise ValueError('Update installer/wheels.json for the current requirements')
    for pkg in wheels:
        group = '平台与可选加速组件' if pkg['mode'] == 'cuda' else 'Python 依赖'
        row = [pkg['name'], pkg['version'] + ' · ' + pkg['license']]
        if 'repo' in pkg:
            row.append(pkg['repo'])
        groups[group].append(row)
    return json.dumps(groups, ensure_ascii=False).replace('<', r'\u003c')


def build(folder):
    with wave.open(str(SAMPLE / 'coast.wav')) as audio:
        pcm = array.array('h', audio.readframes(audio.getnframes()))
    peaks = [max(map(abs, pcm[i:i + 256])) for i in range(0, len(pcm), 256)]
    highest = max(peaks) or 1
    levels = [round((v / highest) ** .5, 3) for v in peaks]
    replacements = {
        '/*CSS*/': cursor_styles() + ''.join(read(WEB / 'styles' / (n + '.css')) for n in CSS),
        '/*SCRIPT*/': '\n'.join(read(WEB / 'scripts' / (n + '.js')) for n in JS),
        '__CREDITS__': credits(),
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
