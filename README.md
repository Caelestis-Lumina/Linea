# Linea

Windows 双语字幕练习播放器。看影片、手动分段、盲听重写和对照译文都可以在本机完成。

**Windows x64 用户**可以在有安装器的版本中使用 `Linea-版本号-Setup-x64.exe`。安装器会自动配置本地 AI，支持同目录模型分卷和联网补齐。详见[安装与打包](docs/INSTALLER.md)。在「更多 → 致谢」可查看和复制 [Linea 源码仓库](https://github.com/Caelestis-Lumina/IELTS_tool)及第三方项目地址。[查看致谢界面](docs/images/linea-credits.png) · [查看三种指针](docs/images/linea-cursors.png)

[构建与运行](#使用与开发)　·　[本地 AI 部署](docs/LOCAL_AI.md)　·　[使用说明](docs/使用说明.txt)　·　[日间界面](docs/images/linea-day.png)　·　[夜间界面](docs/images/linea-night.png)　·　[发版清单](docs/RELEASE.md)

![Linea 夜间界面](docs/images/linea-night.png)

## 目录

| 位置 | 用途 |
| --- | --- |
| `src/desktop/` | C# 窗口、WebView2、全屏和本地引擎通信 |
| `src/web/` | 页面模板、样式和交互代码 |
| `src/engine/` | 本地语音识别、翻译、截取和波形处理 |
| `assets/` | 图标、字标、示例素材及来源说明 |
| `installer/` | 安装向导、独立环境配置、依赖来源及摘要 |
| `scripts/` | 构建、依赖校验、测试、打包和素材生成 |
| `tests/` | 桌面端、网页端和本地引擎测试及样片生成器 |
| `docs/` | 使用说明、本地 AI 部署指南、截图和发版清单 |
| `dist/Linea/` | 当前 Windows x64 程序，由构建脚本生成 |
| `local-ai/` | 本机 Python 环境、模型、推理程序和识别缓存。不要移动、提交或直接打包 |
| `build/` | 按需生成的下载缓存、隔离测试环境、临时样片和测试结果 |
| `releases/` | 本地生成的版本安装器、模型分卷、校验清单和可选基础 ZIP |

## 使用与开发

源码仓库不包含可执行文件、本地模型或个人练习数据。构建完成后打开 `dist/Linea/Linea.exe`。只看影片、写字幕和导出字幕可以跳过 AI 安装。

**从源码或基础 ZIP 手动配置完整功能时，请按[本地 AI 部署指南](docs/LOCAL_AI.md)操作。** 英文识别采用 `Systran/faster-whisper-large-v3`，英译中采用 `unsloth/Qwen3-4B-Instruct-2507-GGUF` 的 `Q4_K_M` 版本。两份权重合计约 5.6 GB，安装后可离线使用。长片波形和片段导出只需配置 Python 运行环境，无需下载模型。

构建需要 Windows x64、PowerShell、Python 3 和 .NET Framework C# 编译器。播放器使用 WebView2 Runtime。首次构建缺少依赖时，脚本从 NuGet 获取固定版本的 WebView2 SDK 并核对文件。

关闭正在运行的 Linea，在项目根目录执行以下命令。

```powershell
.\scripts\build.ps1
.\scripts\test.ps1 -Suite Smoke
.\scripts\package.ps1 -VerifyOnly
```

完整测试还会调用[本地 AI 环境](docs/LOCAL_AI.md)和 Microsoft Edge。首次运行网页测试前先安装锁定的 Node.js 开发依赖。

```powershell
npm ci --ignore-scripts
.\scripts\test.ps1 -Suite All
```

单独检查可选 `Storage`、`Fullscreen`、`Wave`、`Clips`、`AI` 或 `Web`。测试会生成样片并使用独立的浏览器配置和翻译缓存。退出测试后可以清理 `build/`。修改图标后执行 `npm run icons`，再重新构建。

## 数据与兼容性

- 当前电脑的练习进度保存在 `%LOCALAPPDATA%\Tingye\WebView`。这个兼容目录和旧存储键仍由 Linea 使用，清理旧程序时应保留。
- 本机运行环境位于根目录 `local-ai/`。桌面程序优先使用与可执行文件相邻的 `local-ai/`，在此工程内也会自动找到根目录的环境。缓存不参与版本打包。
- 修改代码请在 `src/` 下进行。构建会重新生成运行目录内的页面和引擎脚本。

## 许可证

除另有说明外，Linea 项目采用 [Apache License 2.0](LICENSE)（`Apache-2.0`）。Windows 发行包中的协议全文见 `Linea-LICENSE.txt`。

第三方代码、模型、运行库及其他第三方素材仍适用各自的许可证。详见[第三方声明](docs/THIRD_PARTY.md)。
