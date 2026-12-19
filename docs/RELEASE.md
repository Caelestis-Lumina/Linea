# Linea 发版清单

## 确定发布范围

主交付物为 [Windows x64 安装器](INSTALLER.md)，包含程序和私有运行环境，安装时按需获取模型及相关组件。另可生成基础 ZIP，包含界面、程序、引擎脚本、样例、WebView2 依赖和声明。基础包不带 Python、离线模型、推理引擎和个人缓存。

安装器和基础包共享 `scripts/desktop-files.txt` 白名单。使用基础包时，按[本地 AI 部署指南](LOCAL_AI.md)在目标目录新建环境。安装器单独组装可迁移的嵌入式 Python，禁止直接复制开发环境或个人缓存。

## 本地验证

- [ ] 确认版本号、构建目标和变更记录。检查示例、字体、图标、依赖及模型的来源和分发条件。
- [ ] 在项目根目录执行 `npm ci --ignore-scripts` 安装锁定的测试依赖，关闭运行中的 Linea。
- [ ] 执行 `.\scripts\build.ps1`，确认 `dist/Linea/Linea.exe` 能启动。
- [ ] 执行 `.\scripts\test.ps1 -Suite All`。测试结果写入 `build/tests/`。
- [ ] 执行 `.\scripts\package.ps1 -VerifyOnly`，在内存中校验打包清单和压缩后每个文件的内容。此步骤不写入版本包。
- [ ] 在干净的 Windows 环境检查首次启动、媒体解码、全屏、历史迁移、字幕导出和缺少 AI 依赖时的行为。完整离线版另测两种处理器路径和模型安装。

## 生成 Windows 安装器

- [ ] 阅读[安装与打包](INSTALLER.md)和[第三方声明](THIRD_PARTY.md)，确认模型发布、运行库、代码签名和许可证要求。
- [ ] 执行 `python -B tests/installer/test_provision.py` 测试分卷、校验与回退逻辑。
- [ ] 执行 `.\scripts\installer.ps1 -Version 1.0.0`，将示例版本替换为实际版本。按安装说明试装并验证 CPU 和适用的 NVIDIA 加速选项。
- [ ] 需要代码签名时先签名再更新 SHA256SUMS.txt。公开发布时，GitHub Release 标签必须与安装器的 `v版本号` 一致。逐一选择安装器、六个模型分卷和摘要文件。严禁递归上传整个目录或上传 offline 缓存。
- [ ] 在可匿名访问的草稿以外环境验证实际 Release 下载。手动发布由维护者决定，脚本只生成本地文件。

## 生成可选基础压缩包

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
