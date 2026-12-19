# Linea 第三方组件与声明

在「更多 → 致谢」中可搜索项目。安装目录的 notices 文件夹保存模型及推理组件的许可证、下载来源和 SHA-256。各组件的授权以其原文为准。

- 英文识别使用 [Whisper](https://github.com/openai/whisper) 的 [Systran 转换权重](https://huggingface.co/Systran/faster-whisper-large-v3)，并使用 [Silero VAD](https://github.com/snakers4/silero-vad)、[faster-whisper](https://github.com/SYSTRAN/faster-whisper) 及 [CTranslate2](https://github.com/OpenNMT/CTranslate2)。转换及量化均由上游提供。Linea 将文件按字节分卷，安装后复原。
- 翻译使用 [Qwen3-4B-Instruct-2507](https://huggingface.co/Qwen/Qwen3-4B-Instruct-2507) 的 [Unsloth Q4_K_M GGUF](https://huggingface.co/unsloth/Qwen3-4B-Instruct-2507-GGUF) 和 [llama.cpp](https://github.com/ggml-org/llama.cpp)。LLVM OpenMP 声明随 local-ai/llama 提供。
- [Python 嵌入式发行版](https://docs.python.org/3.13/using/windows.html#the-embeddable-package) 的许可证在 local-ai/py/Scripts 下。Python 软件包的完整声明见 Lib/site-packages 中的各包及其 dist-info 目录，含 ONNX Runtime、NumPy、OpenBLAS 等第三方声明。wheels.json 记录上游版本、原始分发文件及校验值。表中的许可证字段只指对应 Python 包，内嵌库另有条款。
- [PyAV](https://github.com/PyAV-Org/PyAV) 和 [imageio-ffmpeg](https://github.com/imageio/imageio-ffmpeg) 的原始 wheel 附带 [FFmpeg](https://ffmpeg.org/legal.html) 及其他编解码组件。安装器按 PyPI 原包的摘要校验。CTranslate2 的 Windows 包及可选 CUDA 加速组件含 NVIDIA 库，详见对应组件目录及 [NVIDIA 条款](https://docs.nvidia.com/cuda/eula/index.html)。不要将本地 offline 缓存随公开发布附件上传。
- [WebView2](https://learn.microsoft.com/en-us/microsoft-edge/webview2/concepts/distribution) 的 SDK 许可和声明在安装目录的 LICENSE.txt 和 NOTICE.txt，运行时及 Visual C++ 运行库按 Microsoft 条款提供。安装器由 [Inno Setup](https://jrsoftware.org/files/is/license.txt) 生成，简体中文翻译由 Zhenghan Yang 维护。
