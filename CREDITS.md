# Credits and disclosure

## Original work and AI assistance

Stunt Double was created for the OpenClaw Challenge, Round 2. This project includes the two fictional sites, their intentional defects and prepared repairs, the experiment catalog, recording and verification logic, OpenClaw skill and host hook, sandbox profiles, replay lab, packet generator, story and video composition. It builds on the tools below. The recorded agents worked against synthetic fixtures. No customer recording or outside account was needed.

OpenAI Codex running Astra 6.3 assisted extensively with the concept, programming, troubleshooting, local runs, writing, design, voice script and video production. A separate local Qwen model made the OpenClaw tool choices shown in the evidence. The project requires no paid model endpoint, hosting subscription or other paid service to run. Development assistance and the runtime are distinct. Setup downloads public software and model files.

## Agent and runtime

- [OpenClaw](https://github.com/openclaw/openclaw) 2026.12.14 and the matching [OpenShell sandbox plugin](https://www.npmjs.com/package/@openclaw/openshell-sandbox). The skill uses OpenClaw's execution tool and event history. The integration uses [OpenShell remote mode](https://docs.openclaw.ai/gateway/openshell) and [tool policy hooks](https://docs.openclaw.ai/plugins/hooks/tool-policy).
- [NVIDIA OpenShell](https://github.com/ai-openshell/openshell) 0.1.12, its gateway, sandbox runtime, supervisor and Docker driver. [Docker Engine](https://docs.docker.com/engine/), the official [Node container](https://hub.docker.com/_/node), Ubuntu and Debian provide the execution environment.
- [Qwen3.5-4B](https://huggingface.co/Qwen/Qwen3.5-4B), [Unsloth GGUF conversion](https://huggingface.co/unsloth/Qwen3.5-4B-GGUF), Q4_K_M and matching projection. Local inference via [llama.cpp](https://github.com/ggml-org/llama.cpp) b13415. The public model card identifies the model as Apache 2.0. Weights and inference binaries are downloaded during setup, outside the source and judge archives.

## Browser, code and type

- [Playwright](https://playwright.dev/) 1.66.0 and Chromium for the journeys and recordings. [FFmpeg](https://ffmpeg.org/) with libx264 for video, [imageio-ffmpeg](https://github.com/imageio/imageio-ffmpeg) for the optional local binary and ffprobe for inspection.
- [node-qrcode](https://github.com/soldair/node-qrcode) and [dijkstrajs](https://www.npmjs.com/package/dijkstrajs) for QR construction. [jsQR](https://github.com/cozmo/jsQR) and [ZXing-C++](https://github.com/zxing-cpp/zxing-cpp) through [zxing-wasm](https://github.com/Sec-ant/zxing-wasm) for independent reads. [pngjs](https://github.com/pngjs/pngjs) for pixels.
- [Node.js](https://nodejs.org/), npm, [esbuild](https://esbuild.github.io/) and [fflate](https://github.com/101arrowz/fflate) for local builds and ZIP files.
- Space Grotesk, Manrope, IBM Plex Mono, DM Serif Display and Barlow Condensed from [Fontsource](https://fontsource.org/), under the SIL Open Font License. Shapes and marks for the fictional products were drawn as part of this project.

The source package lock records npm dependencies. Embedded library and font notices are accessible via the lab's help button and in each packet's THIRD-PARTY.txt. Third-party components retain their own terms.

## Showcase

- Original story, HTML timeline, typographic layout and synthesized interface sounds. [HyperFrames](https://github.com/heygen-com/hyperframes) 0.10.46 and [GSAP](https://gsap.com/standard-license/) 3.15.1 for composition and rendering. The source archive includes the project's own production scripts. The CLI and animation library are obtained separately for editing.
- Synthetic English narration, voice `af_heart` from [Kokoro-82M](https://huggingface.co/hexgrad/Kokoro-82M), via [kokoro-onnx](https://github.com/thewh1teagle/kokoro-onnx) and [ONNX Runtime](https://onnxruntime.ai/). Python, NumPy, SciPy and SoundFile for audio processing.
- Music is **[Ethernight Club](https://incompetech.com/music/royalty-free/index.html?isrc=USUAN2100002)** by Kevin MacLeod ([incompetech.com](https://incompetech.com/)), licensed under [Creative Commons Attribution 4.0 International](https://creativecommons.org/licenses/by/4.0/). Excerpted, edited and mixed with narration and sound effects. The track is credited in the film as well.
- The numbered terminal commands and denial come from the saved runs. The film re-typesets the output and retimes app captures for readability. The continuous browser capture is a later run, sampled twice per second and played at 12 fps.

Names of products and technologies identify the components used. No endorsement is implied.
