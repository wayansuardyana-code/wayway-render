# wayway-render (RunPod pod image)

Render-ready pod: Blender 5.2.1 (same as laptop), chrome-headless-shell on NVIDIA Vulkan ANGLE, ffmpeg, node 22, puppeteer-core, three r187 deps + CC0 HDRIs, runpodctl.
Image: `ghcr.io/wayansuardyana-code/wayway-render:v1` (built by GitHub Actions on push).

On boot (`/opt/ww/start.sh`): self-stop timer (`WW_MAX_SECONDS`, default 3 h) -> `ww-gpucheck` (Chrome must say NVIDIA, else `WW_GPU_FAIL`) -> runs `WW_JOB_B64` (base64 bash) if given -> idles until deleted.
Tools in PATH: `blender`, `ww-cap <jobs.json> --root <dir>` (cap187 job format, Vulkan flags preset), `ww-gpucheck`, `ffmpeg`, `node`, `runpodctl`.
Episode code (built main.js, LUTs, assets) travels in the job bundle, not in the image.
Laptop launcher: `D:\WAYAN\INSTALLER\runpod\ww-pod.ps1`.
