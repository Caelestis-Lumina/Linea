"""Prepare a sample transcript strictly inside the isolated test profile."""
import json
import os
from pathlib import Path
import subprocess
import sys

source = Path(sys.argv[1]).resolve()
runtime = Path(__file__).resolve().parents[2] / 'local-ai'
assert Path(os.environ['LINEA_CACHE']).resolve() == source.parents[1] / 'test-cache'
job = dict(op='transcribe', path=str(source), duration=14.051)
subprocess.run([sys.executable, '-I', '-X', 'utf8', str(source.with_name('worker.py'))],
               env=dict(os.environ, LINEA_RUNTIME=str(runtime)), input=json.dumps(job).encode(),
               stdout=subprocess.DEVNULL, check=True)
