# Linea 发版清单

## 确定发布范围

目前的打包脚本生成 Windows x64 桌面基础包，包含界面、程序、引擎脚本、样例、WebView2 依赖和相应声明。基础包不带 Python、离线模型、推理引擎和个人缓存。单独解压到另一台电脑时，完整的语音识别、翻译、长片波形和片段导出仍需配套运行环境。

在新电脑上使用基础包时，按[本地 AI 部署指南](LOCAL_AI.md)在目标目录新建环境。如果要发布完整离线版，请先准备可迁移的运行环境和单独的安装流程。本机虚拟环境引用本机的 Python 路径，复制该环境到另一台电脑可能无法启动。

## 本地验证

- [ ] 确认版本号、构建目标和变更记录。检查示例、字体、图标、依赖及模型的来源和分发条件。
- [ ] 在项目根目录执行 `npm ci --ignore-scripts` 安装锁定的测试依赖，关闭运行中的 Linea。
- [ ] 执行 `.\scripts\build.ps1`，确认 `dist/Linea/Linea.exe` 能启动。
- [ ] 执行 `.\scripts\test.ps1 -Suite All`。测试结果写入 `build/tests/`。
- [ ] 执行 `.\scripts\package.ps1 -VerifyOnly`，在内存中校验打包清单和压缩后每个文件的内容。此步骤不写入版本包。
- [ ] 在干净的 Windows 环境检查首次启动、媒体解码、全屏、历史迁移、字幕导出和缺少 AI 依赖时的行为。完整离线版另测两种处理器路径和模型安装。

## 生成本地压缩包

确定版本后再执行。以下版本号仅作示例。

```powershell
.\scripts\package.ps1 -Version 1.0.0
```

脚本重新构建桌面程序，仅收录清单内的文件，输出到 `releases/Linea-1.0.0-win-x64.zip` 并打印 SHA-256。它不会覆盖同名压缩包或向外部发送文件。打包前请确认说明文档与拟分发的版本一致。

## 运行环境与隐私

- 基础包需要 WebView2 Runtime。SDK 版本和文件摘要由 `scripts/prepare.ps1` 固定。
- [部署指南](LOCAL_AI.md)列出 Python 3.13 环境、llama.cpp 的 CPU 和 Vulkan 版本、模型来源、校验方法与验收步骤。同步更新[引擎依赖](../src/engine/requirements.txt)、[模型脚本](../scripts/models.py)或[引擎参数](../src/engine/worker.py)时，请同时核对该指南。
- 使用本机环境时，识别与翻译缓存在 `local-ai/cache/`。如果另行部署应用内运行环境，缓存会写入 `%LOCALAPPDATA%\Tingye\Cache`。
- 仅分发经过检查的版本包。保留个人练习、缓存、影片、测试输出和密钥在本机。发布、签名及外部上传由维护者另行决定。
