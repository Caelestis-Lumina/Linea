"""Build an unpublished, versioned Windows setup plus verified model parts."""
import argparse
import hashlib
import json
from pathlib import Path
import re
import shutil
import subprocess
import sys
import tempfile
import zipfile

import models

ROOT = Path(__file__).resolve().parents[1]
SOURCE = ROOT / 'installer'
BUILD = ROOT / 'build/installer'
DOWNLOADS = BUILD / 'downloads'
sys.path.insert(0, str(SOURCE))
from provision import fetch, valid, unpack_wheel

PART = 1024 ** 3
REPO = 'https://github.com/Caelestis-Lumina/IELTS_tool/releases/download/'


def get(path, spec):
    path.parent.mkdir(parents=True, exist_ok=True)
    if not path.exists():
        fetch(spec['url'], path, spec)
    if not valid(path, spec):
        raise ValueError(f'Corrupt or changed input: {path}')
    return path


def copy(src, dest):
    if not src.is_file() or src.is_symlink() or not src.stat().st_size:
        raise ValueError(f'Invalid file: {src}')
    dest.parent.mkdir(parents=True, exist_ok=True)
    shutil.copyfile(src, dest)


def digest(file):
    with file.open('rb') as f:
        return hashlib.file_digest(f, 'sha256').hexdigest()


def split(out, version, repo, filename, size, expected):
    kind = 'whisper' if repo == models.asr else 'qwen'
    path = models.root / kind / filename
    parts = []
    whole = hashlib.sha256()
    if path.stat().st_size != size:
        raise ValueError(f'Rerun scripts/models.py for {filename}')
    with path.open('rb') as f:
        for i in range(0, size, PART):
            name = f'Linea-{version}-{kind}-{1+i//PART:02}.bin'
            h = hashlib.sha256()
            count = min(PART, size-i)
            with (out / name).open('xb') as dest:
                remaining = count
                while remaining:
                    data = f.read(min(remaining, 4*1024**2))
                    if not data:
                        raise EOFError(filename)
                    h.update(data)
                    whole.update(data)
                    dest.write(data)
                    remaining -= len(data)
            parts.append(dict(name=name, size=count, sha256=h.hexdigest()))
    if whole.hexdigest() != expected:
        raise ValueError(f'Unexpected model: {filename}')
    return dict(path=f'local-ai/models/{kind}/{filename}', size=size, sha256=expected,
                url=f'https://huggingface.co/{repo}/resolve/{models.revisions[repo]}/{filename}',
                parts=parts)


def stage_files(stage, out, args):
    root = stage / 'bundle'
    ai = root / 'local-ai'
    py = ai / 'py/Scripts'
    libs = py / 'Lib/site-packages'
    notices = root / 'notices'
    for name in (ROOT / 'scripts/desktop-files.txt').read_text('utf-8').splitlines():
        copy(BUILD / 'desktop' / name, root / name)
    sources = json.loads((SOURCE / 'sources.json').read_text('utf8'))
    wheels = json.loads((SOURCE / 'wheels.json').read_text('utf8'))
    offline = out / 'offline'
    for name, spec in sources.items():
        if name.endswith('.json'):
            item = models.root / 'whisper' / name
            if not valid(item, spec):
                raise ValueError(f'Unexpected {name}. Run scripts/models.py')
            copy(item, ai / 'models/whisper' / name)
            continue
        optional = name in ('vc_redist.x64.exe', 'MicrosoftEdgeWebView2RuntimeInstallerX64.exe')
        if optional and not args.offline:
            continue
        item = get(DOWNLOADS / name, spec)
        if name.endswith('.txt'):
            copy(item, notices / name)
        elif name.startswith('python-'):
            with zipfile.ZipFile(item) as z:
                z.extractall(py)
            (py / 'python313._pth').write_text('python313.zip\n.\nLib\\site-packages\n', encoding='ascii')
        elif name.startswith('llama-'):
            with zipfile.ZipFile(item) as z:
                for entry in z.namelist():
                    if (entry.startswith('LICENSE') or entry == 'llama-completion.exe'
                            or (entry.endswith('.dll') and ('-impl.' not in entry or entry == 'llama-completion-impl.dll'))):
                        z.extract(entry, ai / 'llama')
        elif optional:
            copy(item, offline / name)
    for pkg in wheels:
        if pkg['mode'] != 'bundled' and not args.offline:
            continue
        name = pkg['url'].rsplit('/', 1)[1]
        item = get(BUILD / 'wheels' / name, pkg)
        if pkg['mode'] == 'bundled':
            unpack_wheel(item, libs, pkg)
        else:
            copy(item, offline / name)
    for file in ('sources.json', 'wheels.json'):
        copy(SOURCE / file, notices / file)
    copy(ROOT / 'assets/credits.json', notices / 'credits.json')
    copy(BUILD / 'compiler/license.txt', notices / 'Inno-Setup-LICENSE.txt')
    copy(ROOT / 'docs/THIRD_PARTY.md', notices / 'THIRD_PARTY.md')
    print('Verifying and splitting model weights...', flush=True)
    manifest = dict(release=REPO + 'v' + args.version + '/',
                    wheels=[w for w in wheels if w['mode'] != 'bundled'],
                    models=[split(out, args.version, *m) for m in models.files],
                    vc=sources['vc_redist.x64.exe'], webview=sources['MicrosoftEdgeWebView2RuntimeInstallerX64.exe'])
    (stage / 'manifest.json').write_text(json.dumps(manifest, indent=2), 'utf8')


def build(args):
    if not re.fullmatch(r'[0-9]+\.[0-9]+\.[0-9]+(?:-[A-Za-z0-9]+(?:\.[A-Za-z0-9]+)*)?', args.version):
        raise ValueError('Invalid release version')
    dest = (BUILD / 'test-release' if args.test else ROOT / 'releases') / args.version
    if dest.exists():
        raise FileExistsError(f'Release already exists: {dest}')
    dest.parent.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory(dir=BUILD) as temp:
        stage = Path(temp)
        out = stage / 'out'
        out.mkdir()
        stage_files(stage, out, args)
        cmd = [str(BUILD / 'compiler/ISCC.exe'), '/Q', f'/DVersion={args.version}',
               f'/DOutput={out}', f'/DStage={stage}', f'/DDownloads={DOWNLOADS}']
        if args.test:
            cmd.append('/DTestBuild')
        subprocess.run(cmd + [str(SOURCE / 'Linea.iss')], check=True)
        artifacts = sorted(p for p in out.iterdir() if p.is_file())
        if len(artifacts) != 7 or not (out / f'Linea-{args.version}-Setup-x64.exe').is_file():
            raise ValueError('Expected Setup and six model parts')
        if any(p.stat().st_size >= 2**31 for p in artifacts):
            raise ValueError('GitHub asset too large')
        (out / 'SHA256SUMS.txt').write_text(''.join(f'{digest(p)}  {p.name}\n' for p in artifacts), 'ascii')
        out.rename(dest)
    print(f'Local output: {dest}')


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--version', required=True)
    parser.add_argument('--offline', action='store_true', help='Prepare a private cache, never publish this directory')
    parser.add_argument('--test', action='store_true', help='Build without uninstall registry entries')
    build(parser.parse_args())
