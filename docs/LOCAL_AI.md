# 在 Windows 上部署 Linea 本地 AI

使用 Windows 安装器时，请先看[安装说明](INSTALLER.md)。向导会配置私有 Python 和模型。以下步骤适用于源码版和基础 ZIP，避免在已安装的嵌入式 Python 中再建虚拟环境。

在 Windows x64 上，先选好安装目录，再配置 Python、翻译引擎和模型。**只播放影片、手写或导出字幕，可以跳过这份指南。** 首次安装需要联网。配置完成后，识别、翻译、波形和片段导出都在本机运行，无需 API 密钥。

| 想用的功能 | 需要准备 |
| --- | --- |
| MKV 兼容播放、音轨切换、内封字幕、长片波形、导出视频或音频 | 完成第 1、2 步即可。PyAV 和 imageio-ffmpeg 已列入依赖 |
| 整片英文识别 | Python 环境和 Whisper 模型，无需 llama.cpp |
| 已有英文字幕，想看中文参考 | Python 环境、llama.cpp 和 Qwen 模型，可直接翻译 |
| 完整离线功能 | 按顺序完成第 1 至 5 步。下面的下载脚本默认取齐两份模型 |

## 模型与运行方式

| 用途 | 模型与固定版本 | 本地运行方式 |
| --- | --- | --- |
| 英文语音识别 | [Systran/faster-whisper-large-v3](https://huggingface.co/Systran/faster-whisper-large-v3/tree/edaa852ec7e145841d8ffdb056a99866b5f0a478)，主文件约 3.09 GB | [faster-whisper](https://github.com/SYSTRAN/faster-whisper) 1.2.1 和 CTranslate2 4.9.4，读取所选音轨，输出英文及逐词时间 |
| 英译中 | [unsloth/Qwen3-4B-Instruct-2507-GGUF](https://huggingface.co/unsloth/Qwen3-4B-Instruct-2507-GGUF/tree/a06e946bb6b655725eafa393f4a9745d460374c9)，`Q4_K_M` 量化，约 2.50 GB | [llama.cpp b13515](https://github.com/ggml-org/llama.cpp/releases/tag/b13515) 运行 `llama-completion.exe`。按需读取目标英文及附近对白，给出一至两条中文参考 |

识别优先使用可用的 NVIDIA CUDA 设备（FP16），也支持 CPU（INT8）。翻译引擎单独选择 Vulkan 或 CPU 版。两种加速方式互相独立，可以用 CPU 识别、用 Vulkan 翻译。翻译模型只读文本，无法看见表情或听见语气。

## 1. 选定安装目录

准备 Windows x64、[PowerShell 7](https://learn.microsoft.com/powershell/scripting/install/install-powershell-on-windows)、[Python 3.13 x64](https://www.python.org/downloads/release/python-3139/)（验证版本为 3.13.9）和 [WebView2 Runtime](https://developer.microsoft.com/microsoft-edge/webview2/)。安装 Python 时请确保可以从终端运行 `python`。两份权重合计约 5.6 GB，建议为完整安装预留 10 GB 以上可用磁盘空间，另留影片、缓存和导出空间。

**以下两条路径选一条。** 关闭 Linea，后续命令在同一个 PowerShell 窗口运行。每个步骤成功后再继续。

### A. 从源码构建

如果已经有源码，在包含 `README.md` 和 `scripts` 的项目根目录打开 PowerShell。如果尚未下载，可直接克隆公开仓库。

```powershell
git clone https://github.com/Caelestis-Lumina/Linea.git
Set-Location .\Linea
```

检查 .NET Framework C# 编译器并构建。首次构建会从 NuGet 获取并校验 WebView2 SDK。

```powershell
if (-not (Test-Path "$env:WINDIR\Microsoft.NET\Framework64\v4.0.30319\csc.exe")) {
    throw 'Missing .NET Framework x64 C# compiler'
}
.\scripts\build.ps1
.\scripts\test.ps1 -Suite Smoke
```

看到 `PASS Smoke` 后，继续留在**项目根目录**。程序位于 `dist\Linea\Linea.exe`，运行环境放在根目录的 `local-ai`。不要在 `dist\Linea` 下另建空的 `local-ai`，程序会优先使用它。

### B. 已解压 Windows 桌面基础包

在可写目录中解压，找到 `Linea.exe` 所在文件夹。基础包不含安装脚本和依赖清单。从**与程序版本匹配的源码**复制下列两个文件，在此文件夹下保留相对路径，缺少的目录可自行新建。

```text
Linea.exe
engine\worker.py              （包内已有）
scripts\models.py             （从源码复制）
src\engine\requirements.txt   （从源码复制）
```

在这里打开 PowerShell。接下来的命令会在 `Linea.exe` 旁创建 `local-ai`。无需运行构建脚本。两份文件见[模型下载脚本](../scripts/models.py)和[依赖清单](../src/engine/requirements.txt)。

## 2. 创建 Python 环境

在目标电脑的最终路径新建[虚拟环境](https://docs.python.org/3.13/library/venv.html)。如果已有可用的 `local-ai\py`，可跳过创建命令，直接检查依赖。不要从另一台电脑复制 `py` 目录。

```powershell
python -c "import sys, struct; print(sys.version); assert sys.version_info[:2] == (3, 13) and struct.calcsize('P') == 8"
python -m venv .\local-ai\py
```

后续直接调用虚拟环境内的解释器，无需激活。`requests` 是模型下载脚本单独使用的依赖，安装时一并指定。依赖清单也包含 NVIDIA 库，按此方案在 CPU 电脑上可沿用同一份清单。

```powershell
$py = '.\local-ai\py\Scripts\python.exe'
& $py -m pip install -r .\src\engine\requirements.txt requests==2.34.2
& $py -m pip check
& $py -c "import av, ctranslate2, faster_whisper, imageio_ffmpeg, numpy, requests; print('Imports OK')"
```

看到 `No broken requirements found.` 和 `Imports OK` 后继续。若只需 MKV 兼容播放、内封字幕、波形和截取，重新打开 Linea 即可。

## 3. 安装翻译引擎

从 [llama.cpp 官方发布页](https://github.com/ggml-org/llama.cpp/releases/tag/b13515)选一个 Windows x64 版本。显卡和驱动支持 Vulkan 时可用 `vulkan`，不确定时用 `cpu`。下列命令默认选择 CPU，在空目录中安装并核对官方压缩包的 SHA-256。

```powershell
$backend = 'cpu'  # 可改为 'vulkan'
$expected = @{
    cpu    = '8956f5c4dac2f681965cd15c02d51301b880c908b18d6622080b0b0417093b0e'
    vulkan = '89b93b9db7e98e1f4d91530cfb7f9ffcbc3119a7a7c4f8ef984eb9127564effa'
}
if (Test-Path -LiteralPath .\local-ai\llama) { throw 'Check the existing local-ai\llama directory first' }
$file = "llama-b13515-bin-win-$backend-x64.zip"
$zip = Join-Path $env:TEMP $file
Invoke-WebRequest -Uri "https://github.com/ggml-org/llama.cpp/releases/download/b13515/$file" -OutFile $zip
if ((Get-FileHash -LiteralPath $zip -Algorithm SHA256).Hash -ne $expected[$backend]) {
    throw 'llama.cpp SHA-256 mismatch'
}
Expand-Archive -LiteralPath $zip -DestinationPath .\local-ai\llama
& .\local-ai\llama\llama-completion.exe --version
```

预期版本含 `build 13515`。保留同目录的 DLL。若已经安装，只运行最后一行核对版本。切换后端时先关闭 Linea，把原 `llama` 文件夹改名备份，再装另一版，避免混用两套 DLL。

## 4. 下载或复用模型

```powershell
& .\local-ai\py\Scripts\python.exe .\scripts\models.py
if ($LASTEXITCODE -ne 0) { throw 'Model installation failed' }
```

[下载脚本](../scripts/models.py)从 Hugging Face 获取模型，逐块记录下载进度。网络中断后可重跑同一命令。脚本按文件大小与 SHA-256 检查两个权重文件，另外四个 JSON 文件按大小检查。已通过检查的文件会跳过，全部命中时可能没有输出。

换电脑时可以只复制旧环境的 `local-ai\models` 到对应目录，再执行上面的命令校验。全部文件均匹配时，模型检查不需要联网。首次安装的 Python 依赖、WebView2 和推理程序仍需另行准备。

```text
local-ai\
  py\Scripts\python.exe
  llama\llama-completion.exe      （同目录保留配套 DLL）
  models\
    whisper\
      model.bin
      config.json
      preprocessor_config.json
      tokenizer.json
      vocabulary.json
    qwen\
      Qwen3-4B-Instruct-2507-Q4_K_M.gguf
```

手动核对时，以[下载脚本内的文件名、版本和摘要](../scripts/models.py)为准。引擎按固定文件名加载模型，其他量化版本不能直接改名替换。

## 5. 验证识别与翻译

**所有安装方式都可通过界面验证。** 重新启动 `Linea.exe`。打开一段有清晰英语对白的视频，或使用内置示例。多音轨 MKV 可点片名选择英语音轨。

1. 在右上角「…」选择「整片英文识别」→「开始识别整片」。若已有缓存，选择「本地识别 · 就绪」→「重新识别整片」可重新计算。
2. 完成后打开「本地识别 · 就绪」，查看已识别的段数和使用的设备。需要核对全文时，点「导出机器英文 SRT」。内置示例自带字幕，仅看到字幕不足以证明识别引擎已启动。
3. 在有对白的地方暂停，点稿纸上的「AI 参考」。能看到对应的英文和中文候选，即可继续练习。切换到未翻译过的一句可以排除缓存影响。

**源码版还可自动验收。** 在项目根目录运行以下命令，测试使用 `build\tests` 下的独立配置和缓存。首次运行会生成样片。

```powershell
.\scripts\test.ps1 -Suite AI
.\scripts\test.ps1 -Suite Wave
.\scripts\test.ps1 -Suite Clips
```

对应输出应包含 `PASS AI`、`PASS Wave` 和 `PASS Clips`。若 AI 测试失败，先查看 `build\tests\host\ai-result.txt` 或终端里的错误。低速机器可能触发自动测试超时，可用短片手动复核。更多测试见[中文版项目说明](../README.zh-CN.md#从源码构建)。

## 常见问题

| 现象 | 检查方法 |
| --- | --- |
| 找不到 Python 或导入失败 | 用 `Get-Command python` 检查解释器，确认是 64 位的 Python 3.13。重新打开终端后先设置第 2 步的 `$py`。缺少 `requests` 时重跑第 2 步安装命令 |
| 看不到「整片英文识别」 | 打开桌面程序。确认旁边有 `engine\worker.py`，且正确的 `local-ai\py\Scripts\python.exe` 存在。检查是否有空的同名运行目录遮住项目根目录，完成后重启 |
| 下载中断或完整性校验失败 | 确认磁盘空间、网络可访问 Hugging Face 并允许分段下载。中断可直接重试。若反复报 `integrity check failed`，停止下载后只移走报错文件对应的 `.part` 和 `.progress`，再重试 |
| 显示 CPU 识别 | 检查 NVIDIA 显卡驱动和可用显存。识别在 CUDA 不可用或部分运行错误时会尝试 CPU。排查时可在 PowerShell 设置 `$env:TINGYE_CPU = '1'` 再从该窗口启动 Linea，关闭应用后用 `Remove-Item Env:TINGYE_CPU` 取消。此开关仅影响识别 |
| 无法生成中文参考 | 确认当前片段有英文，核对 GGUF 文件名和 `llama-completion.exe --version`。若 Vulkan 版无法启动，按第 3 步换用 CPU 版。首次翻译需要加载权重 |
| 没有识别到英文对白 | 先用示例验证，再检查所选音轨和说话声。已有英文字幕时也可直接用「AI 参考」 |

## 缓存与发版

- 源码版默认把识别与翻译结果放在 `local-ai\cache`。使用程序旁的环境时，缓存位于 `%LOCALAPPDATA%\Tingye\Cache`。缓存可能含原文和译文。
- 练习记录和设置保存在 `%LOCALAPPDATA%\Tingye\WebView`。保留这个兼容目录，升级时无需删除练习数据。
- 基础包不含模型、Python 环境、llama.cpp 或个人缓存。打包前按[发版清单](RELEASE.md)核对文件，在目标电脑验证安装流程。
