# Linea

[English](README.md) · **简体中文** · [版本发布](https://github.com/Caelestis-Lumina/Linea/releases)

Linea 是一款 Windows 影片播放器，适合通过制作双语字幕练习英语听力。看到喜欢的片段，标出一句对白，写下听到的英文和自己的中文翻译，想核对时再看参考字幕。

![Linea 夜间界面，左侧为影片，右侧为双语字幕编辑区](docs/images/linea-night.png)

[快速上手](#快速上手) · [常用快捷键](#常用快捷键) · [从源码构建](#从源码构建) · [日间界面](docs/images/linea-day.png) · [指针样式](docs/images/linea-cursors.png) · [致谢](docs/images/linea-credits.png)

## 快速上手

应用界面和详细指南目前使用简体中文。内置示例自带参考字幕，不下载模型也能体验听写流程。

- **Windows x64 安装版**　若发布版本提供 `Linea-版本号-Setup-x64.exe`，运行安装器即可配置应用和本地 AI 环境。已下载的同版本模型分卷放在安装器旁，缺少的组件会按需下载。详见[安装与打包](docs/INSTALLER.md)。
- **源码或基础 ZIP 包**　[从源码构建](#从源码构建)或解压 ZIP 后，打开 `Linea.exe`。播放、书写和导出字幕无需 AI。若要识别、翻译、查看波形或截取片段，请参阅[本地 AI 部署指南](docs/LOCAL_AI.md)。

### 用一段对白试试

1. 播放内置示例，或点 **打开影片** 选择本地视频。有英文和中文字幕文件时，可以分别加载，用 **CC** 选择显示哪一轨。
2. 在一句对白的开头和结尾分别按 **Alt + M** 打点。暂停和重听不会新增标记。展开波形后可以拖动标记，或用左右方向键微调时间。
3. 按 **Tab** 写下英文，再按一次填写中文。按 **Alt + U** 核对时，观影状态下的参考字幕出现在画面底部，书写时则显示在草稿下方。
4. 再次回到这句时，输入框会留空，点眼睛可回看最近三版。选择 **… → 导出字幕**，按每句最新的自写内容导出英文、中文或双语 SRT。

遇到难辨的对白，可用 **… → 导出片段**，按标记或手输时间截取带原声的 MP4 或纯音频 M4A。导出文件不包含播放器界面和草稿。

### 影片库

点 **影片库** 浏览海报墙。源码版默认读取工程根目录的 `Media/`，该目录已被 Git 忽略。可以在 **偏好设置 → 影片资源目录** 更换目录。添加影片后点 **刷新** 即可。

- 扫描所选目录和一级子目录内的 MP4、MKV、WebM、MOV、M4V。建议每部影片单独放一个文件夹。
- 把封面放在影片旁，使用同名的 JPG、PNG 或 WebP。单片目录也可用 `poster.jpg` 或 `cover.jpg`。缺少封面时显示默认海报，片名始终可见。
- Linea 自动匹配一组中英文字幕。多片目录可用 `片名.en.srt` 和 `片名.zh.srt` 区分。点片名可改选同目录字幕、其他字幕文件或 MKV 内封轨道。音轨使用影片内的音频。

### 打开 MKV

点 **打开影片** 选择 MKV。桌面版优先直接播放，遇到不兼容的编码时使用本机媒体组件按需转换，不改动原片。点片名即可选择轨道。

- **MKV 音轨** 可切换原声与配音。播放、波形、英文识别和片段导出使用所选音轨。切换会停止正在进行的识别，已完成的结果按音轨分别保存。
- **观影字幕** 可选择 PGS、VobSub 或 DVB 图片轨。按 **CC** 控制显示，观影时按 **Alt + U** 可临时查看。图片按原样显示，不做文字识别。
- 选择 **文字字幕** 后，在 **MKV 内封字幕** 中选一条文字轨，点 **用作英文** 或 **用作中文**。可分别导入两条。支持 SRT、ASS / SSA 和 WebVTT，保留文字和时间，不保留排版。

## 常用快捷键

| 按键 | 功能 |
| --- | --- |
| 空格 | 在播放器中播放或暂停，在输入框中插入空格 |
| Tab / Shift + Tab | 在播放器、英文框和中文框之间正向或反向切换 |
| Alt + M | 在当前播放位置添加标记 |
| `Alt + [` / `Alt + ]` | 从上一个标记重听，或跳到下一个标记 |
| Alt + U | 查看参考字幕，可在偏好设置中选择单击切换或按住预览 |
| Alt + F | 进入或退出全屏 |
| ← / → | 全屏观影时短按后退或前进，默认 3 秒，可在偏好设置中修改。长按以 3 倍速快退或快进，松开恢复原状态。快退使用静音跳帧 |
| Enter | 书写时确认本段，全屏且稿纸收起时显示或隐藏控件 |

按住 **Alt** 可查看快捷键提示。标记编辑、撤销和其他操作见[使用说明](docs/使用说明.txt)。

## 本地 AI 与数据

- 英文识别使用 `Systran/faster-whisper-large-v3`，英译中使用 `unsloth/Qwen3-4B-Instruct-2507-GGUF` 的 `Q4_K_M` 版本，结合前后对白翻译。两份模型权重合计约 5.6 GB，安装后均在本机运行，无需 API 密钥。AI 参考不会覆盖草稿。
- MKV 兼容播放、音轨切换、内封字幕、波形和片段导出只需[配置 Python 媒体依赖](docs/LOCAL_AI.md)，可跳过两份模型。单独打开网页时仅能播放浏览器可直接解码的音视频。
- 重新打开原视频可恢复进度。为兼容旧版，练习数据仍保存在 `%LOCALAPPDATA%\Tingye\WebView`，清理旧程序时请保留这个目录。建议定期导出 SRT 备份。
- Linea 优先使用与可执行文件相邻的 `local-ai/`。从工程的 `dist/Linea/` 启动时，也会查找根目录的运行环境。个人数据、缓存和模型权重不随源码提交。

## 从源码构建

准备 Windows x64、PowerShell、Python 3、.NET Framework C# 编译器和 WebView2 Runtime。可在 PowerShell 中用 Git 下载源码。

```powershell
git clone https://github.com/Caelestis-Lumina/Linea.git
Set-Location .\Linea
```

关闭正在运行的 Linea，在项目根目录执行以下命令。首次构建缺少依赖时，脚本会从 NuGet 获取固定版本的 WebView2 SDK 并校验文件。

```powershell
.\scripts\build.ps1
.\scripts\test.ps1 -Suite Smoke
.\scripts\package.ps1 -VerifyOnly
.\dist\Linea\Linea.exe
```

完整测试需要配置[本地 AI 环境](docs/LOCAL_AI.md)，并安装 Microsoft Edge、Node.js 和 npm。

```powershell
npm ci --ignore-scripts
.\scripts\test.ps1 -Suite All
```

也可单独运行 `Storage`、`Fullscreen`、`Wave`、`Clips`、`MKV`、`Library`、`AI` 或 `Web`。测试使用独立的浏览器配置和翻译缓存。修改图标后执行 `npm run icons`，再重新构建。

## 目录结构

| 位置 | 用途 |
| --- | --- |
| `src/desktop/` | C# 窗口、WebView2、全屏和本地引擎通信 |
| `src/web/` | 播放界面、样式和交互逻辑 |
| `src/engine/` | 语音识别、翻译、波形处理和片段导出 |
| `assets/` | 应用标识、示例素材与致谢清单 |
| `installer/` | Windows 安装向导、依赖来源及校验值 |
| `scripts/` · `tests/` | 构建与打包工具、测试及样片生成器 |
| `docs/` | 使用说明、截图和[发版清单](docs/RELEASE.md) |
| `dist/Linea/` · `build/` · `releases/` | 生成的应用、构建和测试文件、本地发布产物 |
| `local-ai/` | 本机专用运行环境、模型和缓存 |

请在 `src/` 下修改应用代码。重新构建会覆盖输出目录内生成的页面和引擎脚本。

## 许可证

除另有说明外，Linea 采用 [Apache License 2.0](LICENSE)。Windows 发行包中的协议全文见 `Linea-LICENSE.txt`。第三方代码、模型、运行库及素材仍适用各自的许可，详见[第三方声明](docs/THIRD_PARTY.md)。
