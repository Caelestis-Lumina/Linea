"""Build the long media fixture only for tests that need it."""
from pathlib import Path
import subprocess
import imageio_ffmpeg

root = Path(__file__).resolve().parents[2]/'build/tests'
target = root/'long-wave.mp4'
if not target.exists():
    subprocess.run([imageio_ffmpeg.get_ffmpeg_exe(), '-v', 'error', '-nostdin', '-n',
                    '-stream_loop', '13', '-i', str(root/'coast.mp4'), '-t', '182',
                    '-c', 'copy', str(target)], check=True, creationflags=subprocess.CREATE_NO_WINDOW)
