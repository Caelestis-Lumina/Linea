"""Runs under the isolated Python shipped inside Setup, before any app files change."""
import ctypes
import hashlib
import json
import os
from pathlib import Path
import shutil
import subprocess
import sys
import time
from urllib.error import URLError
from urllib.request import Request, urlopen
import zipfile

BLOCK = 2**20


def status(label, percent=0):
    print(f'LINEA {percent} {label}', flush=True)


def valid(path, spec):
    if not path.is_file() or path.stat().st_size != spec['size']:
        return False
    with path.open('rb') as f:
        return hashlib.file_digest(f, 'sha256').hexdigest() == spec['sha256']


def transfer(stream, dest, spec, label):
    count, shown = 0, -1
    h = hashlib.sha256()
    while buf := stream.read(BLOCK):
        count += len(buf)
        if count > spec['size']:
            raise ValueError(f'Unexpected size: {label}')
        dest.write(buf)
        h.update(buf)
        percent = count * 100 // spec['size']
        if shown != percent:
            status(label, percent)
            shown = percent
    if count != spec['size'] or h.hexdigest() != spec['sha256']:
        raise ValueError(f'SHA-256 mismatch: {label}')


def fetch(url, dest, spec):
    tmp = dest.with_suffix(dest.suffix + '.partial')
    try:
        for attempt in range(3):
            try:
                status(dest.name)
                req = Request(url, headers={'User-Agent': 'Linea-Setup/1'})
                with urlopen(req, timeout=60) as src, tmp.open('wb') as out:
                    if not src.url.startswith('https://'):
                        raise ValueError('Non-HTTPS download')
                    transfer(src, out, spec, dest.name)
                tmp.replace(dest)
                return
            except (URLError, TimeoutError, ConnectionError) as exc:
                if getattr(exc, 'code', 0) in (401, 403, 404) or attempt == 2:
                    raise
                time.sleep(2 ** attempt)
    finally:
        tmp.unlink(missing_ok=True)


def acquire(src, work, spec, release=None):
    name = spec['url'].rsplit('/', 1)[1]
    for file in (src / 'offline' / name, src / name):
        if file.is_file():
            status(name)
            if not valid(file, spec):
                raise ValueError(f'SHA-256 mismatch: {name}')
            return file
    file = work / name
    if not valid(file, spec):
        if release:
            try:
                fetch(release + name, file, spec)
                return file
            except (URLError, TimeoutError, ConnectionError):
                # Some assets must be acquired directly from their publisher.
                pass
        fetch(spec['url'], file, spec)
    return file


def unpack_wheel(file, dest, spec):
    # Only the exact pinned wheels are supported; none have .data relocation rules.
    with file.open('rb') as stream:
        if hashlib.file_digest(stream, 'sha256').hexdigest() != spec['sha256']:
            raise ValueError(f'Unexpected wheel: {file.name}')
        with zipfile.ZipFile(stream) as archive:
            for name in archive.namelist():
                if (not (dest / name).resolve().is_relative_to(dest.resolve())
                        or name.split('/')[0].endswith('.data')):
                    raise ValueError(f'Unsupported wheel path: {name}')
            archive.extractall(dest)


def model_files(src, work, root, previous, model, base_url):
    path = root / model['path']
    path.parent.mkdir(parents=True, exist_ok=True)
    status(path.name)
    old = previous / model['path']
    if valid(path, model):
        return
    if valid(old, model):
        shutil.copyfile(old, path)
    else:
        try:
            with path.open('wb') as dest:
                for part in model['parts']:
                    file = src / part['name']
                    if not file.exists():
                        file = work / part['name']
                        if not valid(file, part):
                            fetch(base_url + part['name'], file, part)
                    with file.open('rb') as stream:
                        transfer(stream, dest, part, file.name)
                    if file.parent == work:
                        file.unlink()
        except (URLError, TimeoutError, ConnectionError):
            # A private or unpublished release cannot serve anonymous requests.
            path.unlink(missing_ok=True)
            status('Hugging Face / ' + path.name)
            fetch(model['url'], path, model)
    status('SHA-256 / ' + path.name)
    if not valid(path, model):
        raise ValueError(f'Model checksum failed: {path.name}')


def website_runtime(root):
    loader = ctypes.WinDLL(str(root / 'WebView2Loader.dll'))
    version = ctypes.c_wchar_p()
    hr = loader.GetAvailableCoreWebView2BrowserVersionString(None, ctypes.byref(version))
    if hr or not version.value:
        return False
    ctypes.windll.ole32.CoTaskMemFree(version)
    return True


def prerequisites(root, source, work, manifest):
    status('Visual C++ Runtime')
    try:
        for dll in ['msvcp140.dll', 'msvcp140_1.dll', 'vcruntime140_1.dll']:
            ctypes.WinDLL(str(Path(os.environ['SystemRoot']) / 'System32' / dll))
    except OSError:
        file = acquire(source, work, manifest['vc'])
        # Execute only a verified copy in Setup's private temp folder.
        private = work / 'vc_redist.x64.exe'
        if file != private:
            shutil.copyfile(file, private)
        if not valid(private, manifest['vc']):
            raise ValueError('Visual C++ checksum failed')
        rc = subprocess.run([private, '/install', '/quiet', '/norestart']).returncode
        if rc not in (0, 1638):
            raise RuntimeError(f'Visual C++ Runtime returned {rc}. Restart Windows and retry.')
    status('Microsoft Edge WebView2')
    if not website_runtime(root):
        offline = source / 'offline/MicrosoftEdgeWebView2RuntimeInstallerX64.exe'
        setup = work / 'webview2setup.exe'
        if offline.is_file():
            setup = work / offline.name
            shutil.copyfile(offline, setup)
            if not valid(setup, manifest['webview']):
                raise ValueError('WebView2 checksum failed')
        subprocess.run([setup, '/silent', '/install'], check=True)
        if not website_runtime(root):
            raise RuntimeError('Install Microsoft Edge WebView2 Runtime and retry')


def main():
    source, previous = map(Path, sys.argv[1:3])
    work = Path(__file__).resolve().parent
    root = work / 'bundle'
    manifest = json.loads((work / 'manifest.json').read_text('utf-8'))
    if sys.executable.lower() != str(root / 'local-ai/py/Scripts/python.exe').lower():
        raise RuntimeError('Setup requires the private interpreter')
    prerequisites(root, source, work, manifest)
    packages = Path(sys.prefix) / 'Lib/site-packages'
    for item in manifest['wheels']:
        if item['mode'] == 'cuda' and '--cuda' not in sys.argv:
            continue
        file = acquire(source, work, item, manifest['release'])
        unpack_wheel(file, packages, item)
    status('Checking Python / FFmpeg / llama.cpp')
    import av, ctranslate2, faster_whisper, onnxruntime, imageio_ffmpeg
    os.environ.pop('IMAGEIO_FFMPEG_EXE', None)
    ffmpeg = Path(imageio_ffmpeg.get_ffmpeg_exe()).resolve()
    if not ffmpeg.is_relative_to(packages):
        raise RuntimeError('Missing embedded FFmpeg')
    for cmd in ([ffmpeg, '-version'], [root / 'local-ai/llama/llama-completion.exe', '--version']):
        subprocess.run(cmd, check=True, capture_output=True, timeout=90, creationflags=subprocess.CREATE_NO_WINDOW)
    for model in manifest['models']:
        model_files(source, work, root, previous, model, manifest['release'])
    status('Linea', 100)


if __name__ == '__main__':
    try:
        main()
    except Exception as exc:
        print(f'ERROR {type(exc).__name__}: {str(exc)[:220]}', flush=True)
        raise
