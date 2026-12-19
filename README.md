# Linea

Windows 双语字幕练习播放器。看影片、手动分段、盲听重写和对照译文都可以在本机完成。

[构建与运行](#使用与开发)　·　[使用说明](docs/使用说明.txt)　·　[日间界面](docs/images/linea-day.png)　·　[夜间界面](docs/images/linea-night.png)　·　[发版清单](docs/RELEASE.md)

![Linea 夜间界面](docs/images/linea-night.png)

## 目录

| 位置 | 用途 |
| --- | --- |
| `src/desktop/` | C# 窗口、WebView2、全屏和本地引擎通信 |
| `src/web/` | 页面模板、样式和交互代码 |
| `src/engine/` | 本地语音识别、翻译、截取和波形处理 |
| `assets/` | 图标、字标、示例素材及来源说明 |
| `scripts/` | 构建、依赖校验、测试、打包和素材生成 |
| `tests/` | 桌面端、网页端和本地引擎测试及样片生成器 |
| `docs/` | 使用说明、截图和发版清单 |
| `dist/Linea/` | 当前 Windows x64 程序，由构建脚本生成 |
| `local-ai/` | 本机 Python 环境、模型、推理程序和识别缓存。不要移动、提交或直接打包 |
| `build/` | 按需生成的下载缓存、隔离测试环境、临时样片和测试结果 |
| `releases/` | 手动打包后生成的版本压缩包 |

## 使用与开发

源码仓库不包含可执行文件、本地模型或个人练习数据。构建完成后打开 `dist/Linea/Linea.exe`。整片识别、翻译、长片波形和片段导出需要另行配置[本地运行环境](docs/RELEASE.md#运行环境与隐私)。

构建需要 Windows x64、PowerShell、Python 3 和 .NET Framework C# 编译器。播放器使用 WebView2 Runtime。首次构建缺少依赖时，脚本从 NuGet 获取固定版本的 WebView2 SDK 并核对文件。

关闭正在运行的 Linea，在项目根目录执行以下命令。

```powershell
.\scripts\build.ps1
.\scripts\test.ps1 -Suite Smoke
.\scripts\package.ps1 -VerifyOnly
```

完整测试还会调用本机 AI 环境和 Microsoft Edge。首次运行网页测试前先安装锁定的 Node.js 开发依赖。

```powershell
npm ci --ignore-scripts
.\scripts\test.ps1 -Suite All
```

单独检查可选 `Storage`、`Fullscreen`、`Wave`、`Clips`、`AI` 或 `Web`。测试会生成样片并使用独立的浏览器配置和翻译缓存。退出测试后可以清理 `build/`。修改图标后执行 `npm run icons`，再重新构建。

## 数据与兼容性

- 当前电脑的练习进度保存在 `%LOCALAPPDATA%\Tingye\WebView`。这个兼容目录和旧存储键仍由 Linea 使用，清理旧程序时应保留。
- 本机运行环境位于根目录 `local-ai/`。桌面程序优先使用与可执行文件相邻的 `local-ai/`，在此工程内也会自动找到根目录的环境。缓存不参与版本打包。
- 修改代码请在 `src/` 下进行。构建会重新生成运行目录内的页面和引擎脚本。
