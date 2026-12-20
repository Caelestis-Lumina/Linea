# Linea

**English** · [简体中文](README.zh-CN.md) · [Releases](https://github.com/Caelestis-Lumina/Linea/releases)

Practice listening to English by writing bilingual subtitles in Linea, a video player for Windows. Watch a scene, mark a line of dialogue, and write what you heard in English and how you would say it in Chinese. Check the reference when you're ready.

![Linea in dark mode with the video and bilingual editor side by side](docs/images/linea-night.png)

[Get started](#get-started) · [Keyboard shortcuts](#keyboard-shortcuts) · [Build from source](#build-from-source) · [Light mode](docs/images/linea-day.png) · [Cursors](docs/images/linea-cursors.png) · [Credits](docs/images/linea-credits.png)

## Get started

The app interface and detailed setup guides are currently in Simplified Chinese. You can try the bundled sample without downloading any models.

- **Windows x64 installer** — If your release includes `Linea-<version>-Setup-x64.exe`, run it to set up the app and its local AI environment. Keep any matching model parts beside the installer. It downloads missing components as needed. See the [installer guide](docs/INSTALLER.md).
- **Source or basic ZIP** — [Build the app](#build-from-source) or extract the ZIP, then open `Linea.exe`. Playback, writing, and subtitle export work without AI. See [local AI setup](docs/LOCAL_AI.md) to add transcription, translation, waveforms, and clip export.

### Try a scene

1. Start with the sample or choose **打开影片** to open a local video. Load English and Chinese subtitle files separately if you have them. Use **CC** to control which tracks appear.
2. Press **Alt + M** at the start and end of a line. Pausing and replaying leave your marks alone. Expand the waveform to drag a mark or fine-tune its timing.
3. Press **Tab** to write the English line, then **Tab** again to add your Chinese translation. **Alt + U** shows the reference at the bottom of the picture while watching or below your draft while writing.
4. Revisit the line for another attempt. Both fields start blank. The eye icon reveals your last three versions. Choose **… → 导出字幕** to export the latest version of each line as English, Chinese, or bilingual SRT.

For a difficult exchange, **… → 导出片段** saves an MP4 with sound or an audio-only M4A. Choose marks or enter exact times. The export leaves out Linea's overlays and drafts.

### Film library

Open **影片库** to browse the poster grid. Source builds default to the Git-ignored `Media/` folder at the repository root. Choose another folder under **偏好设置 → 影片资源目录**. Click **刷新** after adding films.

- Linea scans the selected folder and its immediate subfolders for MP4, MKV, WebM, MOV and M4V files. One folder per film works best.
- Place a JPG, PNG or WebP with the same base name beside the film. A single-film folder can also use `poster.jpg` or `cover.jpg`. Linea shows a default poster when needed and always includes the title.
- Linea matches one English and one Chinese subtitle track when available. In shared folders, use names like `Film.en.srt` and `Film.zh.srt`. Click the film title to choose other subtitles or embedded MKV tracks. Audio comes from the film itself.

### Open an MKV

Choose **打开影片** and select an MKV. The desktop app plays compatible streams directly and converts unsupported codecs locally on demand. The original file stays unchanged. Click the film title to choose tracks.

- **MKV 音轨** selects the audio for playback, waveforms, English transcription and clip export. Changing tracks stops an active transcription. Linea keeps completed results separately for each track.
- **观影字幕** lets you display a PGS, VobSub or DVB bitmap track. Use **CC** to toggle it or **Alt + U** to peek while watching. Linea displays the original images without OCR.
- For text, select **文字字幕** and choose a track under **MKV 内封字幕**. Select **用作英文** for English or **用作中文** for Chinese. Repeat for a second track. Linea imports text and timing from SRT, ASS / SSA and WebVTT tracks without styling.

## Keyboard shortcuts

| Key | Action |
| --- | --- |
| Space | Play or pause in the player. Insert a space while typing. |
| Tab / Shift + Tab | Cycle through the player, English field, and Chinese field in either direction. |
| Alt + M | Add a mark at the playhead. |
| `Alt + [` / `Alt + ]` | Replay from the previous mark or jump to the next one. |
| Alt + U | Show the reference. Choose toggle or hold in preferences. |
| Alt + F | Enter or exit fullscreen. |
| ← / → | In fullscreen, tap to jump back or forward by 3 seconds by default. Adjust the interval in preferences. Hold to rewind or fast-forward at 3× and release to resume the previous state. Rewind uses silent, repeated seeks. |
| Enter | Confirm a draft while editing. In fullscreen with the editor closed, show or hide the controls. |

Hold **Alt** for a shortcut reminder. See the [user guide](docs/使用说明.txt) for marker editing, undo, and other shortcuts.

## Local AI and data

- English transcription uses `Systran/faster-whisper-large-v3`. Translation uses `unsloth/Qwen3-4B-Instruct-2507-GGUF` at `Q4_K_M` with nearby dialogue for context. The weights total about 5.6 GB. Once installed, both run locally without API keys. AI suggestions never replace your drafts.
- MKV compatibility playback, audio track selection, embedded subtitles, waveforms and clip export need only the [Python media packages](docs/LOCAL_AI.md). You can skip both models. The standalone web page uses the browser's built-in decoders.
- Reopen the original video to resume. Linea keeps practice data in `%LOCALAPPDATA%\Tingye\WebView` for compatibility with older versions. Export SRT files regularly to back up your work.
- Linea checks for `local-ai/` beside the executable first. A development build in `dist/Linea/` also checks the repository root. Personal data, caches, and model weights stay out of Git.

## Build from source

You need Windows x64, PowerShell, Python 3, the .NET Framework C# compiler, and WebView2 Runtime. To get the source with Git, run these commands in PowerShell.

```powershell
git clone https://github.com/Caelestis-Lumina/Linea.git
Set-Location .\Linea
```

Close Linea and run the following from the repository root. The first build fetches the pinned WebView2 SDK from NuGet if needed and verifies the files.

```powershell
.\scripts\build.ps1
.\scripts\test.ps1 -Suite Smoke
.\scripts\package.ps1 -VerifyOnly
.\dist\Linea\Linea.exe
```

For the full test suite, configure the [local AI environment](docs/LOCAL_AI.md) and install Microsoft Edge and Node.js with npm.

```powershell
npm ci --ignore-scripts
.\scripts\test.ps1 -Suite All
```

You can also run `Storage`, `Fullscreen`, `Wave`, `Clips`, `MKV`, `Library`, `AI`, or `Web` individually. Tests use separate browser profiles and translation caches. After changing the app icon, run `npm run icons` and rebuild.

## Repository layout

| Path | Contents |
| --- | --- |
| `src/desktop/` | C# window, WebView2 host, fullscreen behavior, and engine communication |
| `src/web/` | Player interface, styles, and interactions |
| `src/engine/` | Transcription, translation, waveform, and clip export workers |
| `assets/` | Branding, sample media, and credits |
| `installer/` | Windows setup wizard, dependency sources, and checksums |
| `scripts/` · `tests/` | Build and packaging tools, tests, and fixtures |
| `docs/` | Guides, screenshots, and [release checklist](docs/RELEASE.md) |
| `dist/Linea/` · `build/` · `releases/` | Generated app, build and test files, and local release artifacts |
| `local-ai/` | Machine-specific runtime, models, and cache |

Edit files in `src/`. Rebuilding regenerates the page and engine scripts in the output directory.

## License

Unless otherwise noted, Linea is licensed under the [Apache License 2.0](LICENSE). Windows builds include the license in `Linea-LICENSE.txt`. Third-party code, models, runtimes, and assets retain their own licenses. See [third-party notices](docs/THIRD_PARTY.md).
