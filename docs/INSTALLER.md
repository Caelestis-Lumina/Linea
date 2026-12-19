# Linea 的 Windows 安装器

项目仓库为 [Caelestis-Lumina/IELTS_tool](https://github.com/Caelestis-Lumina/IELTS_tool)。安装包在本地生成，维护者可以按需发布到[同仓库的 Releases](https://github.com/Caelestis-Lumina/IELTS_tool/releases)。

## 在新电脑上安装

适用于 Windows 10 版本 2004 及以上或 Windows 11，面向 x64 电脑。系统盘和目标盘各预留约 10 GB，二者相同时建议至少 18 GB。还要给手动下载的文件留空间。

1. 运行对应版本的 `Linea-版本号-Setup-x64.exe`。如果已下载六个同版本的模型分卷，原样放在安装器旁边，无需手动解压或合并。
2. 默认安装到当前用户的 `%LOCALAPPDATA%\Programs\Linea`。普通电脑可直接使用 CPU。配备兼容的 NVIDIA 显卡并安装驱动后，可勾选 CUDA 12 语音加速，额外下载约 630 MB。显卡驱动由设备用户或系统管理员维护。
3. 向导准备独立的 Python、llama.cpp、识别与媒体组件，校验约 5.6 GB 的两份模型。缺少 WebView2 或 Visual C++ 运行库时，向导调用微软安装程序，可能需要授权或重启。
4. 打开 Linea，在「更多」里运行整片英文识别。暂停后试试翻译、展开音频波形，再从「导出片段」保存一小段视频。后续处理都在本地运行。

若拿到的是本机自备的离线目录，请保持以下相对位置。缺少某些组件时，向导会尝试联网。校验失败会终止本轮安装，请按提示替换损坏文件。重新安装会校验并复用安装目录里匹配的模型。

```text
0.1.0-preview.1/
  Linea-0.1.0-preview.1-Setup-x64.exe
  Linea-0.1.0-preview.1-whisper-01.bin  …  03.bin
  Linea-0.1.0-preview.1-qwen-01.bin     …  03.bin
  SHA256SUMS.txt
  offline/      本地可选缓存，包含原始 wheel 和微软运行库安装程序
```

在 Windows「设置 → 应用」中卸载。练习记录和 AI 缓存保留在 `%LOCALAPPDATA%\Tingye`，卸载后可供重装使用。

## 下载与校验顺序

- 安装器内含桌面程序、素材、WebView2 SDK 与引导程序、CPython 3.13.9 嵌入版、llama.cpp b13515、Whisper 配置、常规依赖和授权声明。安装无需系统 Python 或 pip。
- 两个模型按 1 GiB 分卷，满足 [GitHub 单个发布附件的大小限制](https://docs.github.com/en/repositories/releasing-projects-on-github/about-releases)。程序优先校验已安装的模型，再找同目录分卷，再取同一仓库 `v版本号` 的 Release 附件。若该版本未发布或仓库需要登录，可回退至 [Systran](https://huggingface.co/Systran/faster-whisper-large-v3) 和 [Unsloth](https://huggingface.co/unsloth/Qwen3-4B-Instruct-2507-GGUF) 固定修订版原文件。原文件回退会重新下载整个模型。
- PyAV、imageio-ffmpeg、CTranslate2 和可选 NVIDIA wheel 的查找顺序为 offline 子目录、安装器旁、同版本 Release、原始 PyPI 文件。当前打包清单没有将这些 wheel 列为公开附件。微软运行库单独按[官方部署方式](https://learn.microsoft.com/en-us/microsoft-edge/webview2/concepts/distribution)处理，WebView2 优先使用离线安装程序。
- 按安装器内置清单校验下载文件的大小与 SHA-256，分卷和整文件分别校验。文件内容错误不会静默切换来源。安装前请从可信渠道核对安装器本身。完整来源与许可见[第三方声明](THIRD_PARTY.md)、[构建来源](../installer/sources.json)和 [Python 包清单](../installer/wheels.json)。

## 维护者构建

准备 Windows x64、PowerShell、.NET Framework 编译器和带 requests 的 Python 3.13。在仓库根目录执行。已有匹配的模型可复用。脚本从经过校验的便携版 Inno Setup 构建，输出目录已存在时会停止，避免覆盖。

```powershell
python -m pip install requests
python scripts/models.py
python -B tests/installer/test_provision.py
.\scripts\installer.ps1 -Version 0.1.0-preview.1
```

生成结果位于 `releases/0.1.0-preview.1/`。为自己准备离线缓存时，在生成命令后附加 `-OfflineCache`。该缓存仅供本机测试和个人部署，发布前需逐项复核上游许可，尤其是 FFmpeg 构建和 NVIDIA 运行库。建议在隔离环境先做一次试装。

```powershell
.\scripts\installer.ps1 -Version 0.1.0-test.1 -TestBuild -OfflineCache
$exe = (Resolve-Path 'build\installer\test-release\0.1.0-test.1\Linea-0.1.0-test.1-Setup-x64.exe').Path
$dest = Join-Path (Get-Location) 'build\installer\trial'
$opts = @('/SP-', '/VERYSILENT', '/SUPPRESSMSGBOXES', '/NOICONS', '/NORESTART', ('/DIR="' + $dest + '"'))
$proc = Start-Process -FilePath $exe -WindowStyle Hidden -ArgumentList $opts -PassThru -Wait
if ($proc.ExitCode) { throw "Setup failed $($proc.ExitCode)" }
python -B tests/installer/check.py $dest
```

`-TestBuild` 跳过卸载注册，仍生成卸载程序。使用单独的空目录试装。验证 CUDA 时给安装器增加 `/TASKS=cuda`，再给 check.py 加 `--cuda`。检查脚本只保留 Windows 目录作为 PATH，验证安装目录内的语音识别、翻译、波形、视频和音频截取。另在干净的 Windows 虚拟机上测试首次安装、升级、卸载及缺少微软组件时的行为。

## 发布边界

安装器脚本不会创建 Git 标签、提交代码或上传文件。公开版本的附件仅选择签名后的安装器、六个模型分卷和更新后的 SHA256SUMS.txt。附件名需与向导内置版本完全一致。模型授权、第三方工具的分发方式、签名与实际下载都需要在[正式发版](RELEASE.md)前复核。
