"""Small fixtures for the same download, reassembly and verification code as Setup."""
import hashlib
import io
from pathlib import Path
import sys
import tempfile
import unittest
from unittest.mock import patch
from urllib.error import HTTPError

sys.path.insert(0, str(Path(__file__).resolve().parents[2] / 'installer'))
import provision as p

RELEASE = 'https://github.com/Caelestis-Lumina/IELTS_tool/releases/download/v1.2.3/'
UPSTREAM = 'https://example.invalid/'


def spec(data, **extra):
    return dict(size=len(data), sha256=hashlib.sha256(data).hexdigest(), **extra)


class InstallTests(unittest.TestCase):
    def setUp(self):
        work = tempfile.TemporaryDirectory()
        self.addCleanup(work.cleanup)
        tmp = Path(work.name)
        self.src, self.work, self.dest, self.previous = (tmp / d for d in ['src', 'work', 'install', 'old'])
        for d in [self.src, self.work, self.dest, self.previous]:
            d.mkdir()
        self.urls = []
        self.files = {}
        self.model = spec(b'abcdef', path='models/a', url=UPSTREAM+'original', parts=[
            spec(b'abc', name='01.bin'), spec(b'def', name='02.bin')])

        def fetch(req, timeout):
            self.urls.append(req.full_url)
            if req.full_url not in self.files:
                raise HTTPError(req.full_url, 404, 'not found', {}, None)
            response = io.BytesIO(self.files[req.full_url])
            response.url = req.full_url
            return response

        fake = patch.object(p, 'urlopen', fetch)
        fake.start()
        self.addCleanup(fake.stop)

    def install(self):
        p.model_files(self.src, self.work, self.dest, self.previous, self.model, RELEASE)
        self.assertEqual((self.dest/'models/a').read_bytes(), b'abcdef')

    def test_mixed(self):
        (self.src/'01.bin').write_bytes(b'abc')
        self.files[RELEASE+'02.bin'] = b'def'
        self.install()
        self.assertEqual(self.urls, [RELEASE+'02.bin'])

    def test_original_source(self):
        self.files[UPSTREAM+'original'] = b'abcdef'
        self.install()
        self.assertEqual(self.urls, [RELEASE+'01.bin', UPSTREAM+'original'])

    def test_corrupt_local(self):
        (self.src/'01.bin').write_bytes(b'bad')
        with self.assertRaisesRegex(ValueError, 'SHA-256'):
            self.install()
        self.assertFalse(self.urls)

    def test_corrupt_remote(self):
        self.files[RELEASE+'01.bin'] = b'xyz'
        with self.assertRaisesRegex(ValueError, 'SHA-256'):
            self.install()
        self.assertEqual(self.urls, [RELEASE+'01.bin'])
        self.assertEqual(list(self.work.iterdir()), [])

    def test_existing(self):
        (self.previous/'models').mkdir()
        (self.previous/'models/a').write_bytes(b'abcdef')
        self.install()
        self.assertFalse(self.urls)

    def test_tool_fallback(self):
        self.files[UPSTREAM+'a.whl'] = b'wheel'
        wheel = spec(b'wheel', url=UPSTREAM+'a.whl')
        self.assertTrue(p.valid(p.acquire(self.src, self.work, wheel, RELEASE), wheel))
        self.assertEqual(self.urls, [RELEASE+'a.whl', UPSTREAM+'a.whl'])


if __name__ == '__main__':
    unittest.main()
