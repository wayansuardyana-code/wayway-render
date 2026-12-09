# WayWay render pod: Blender 5.2.1 (Cycles/EEVEE) + chrome-headless-shell on NVIDIA Vulkan + ffmpeg + node 22 + three r187 deps.
FROM ubuntu:24.04
ENV DEBIAN_FRONTEND=noninteractive NVIDIA_VISIBLE_DEVICES=all NVIDIA_DRIVER_CAPABILITIES=all \
    PATH=/opt/node/bin:/opt/blender:/opt/ww/bin:$PATH NODE_PATH=/opt/ww/node_modules:/opt/ww/three_r187/node_modules \
    LANG=C.UTF-8 TZ=Asia/Jakarta
RUN apt-get update && apt-get install -y --no-install-recommends \
      ca-certificates curl xz-utils tar gzip bzip2 unzip jq procps tzdata \
      ffmpeg python3 python3-numpy python3-pil \
      vulkan-tools libvulkan1 libegl1 libgles2 libgl1 libglvnd0 libgbm1 libdrm2 \
      libxi6 libxxf86vm1 libxfixes3 libxrender1 libxkbcommon0 libxkbcommon-x11-0 libsm6 libice6 libx11-6 libxext6 libxrandr2 libxinerama1 libxcursor1 libdbus-1-3 libwayland-client0 libwayland-egl1 libdecor-0-0 \
      fonts-dejavu-core fonts-noto-core \
    && rm -rf /var/lib/apt/lists/*
# NVIDIA EGL/Vulkan loader files (driver libs are injected at runtime by the NVIDIA container toolkit)
RUN mkdir -p /usr/share/glvnd/egl_vendor.d /etc/vulkan/icd.d \
 && echo '{"file_format_version":"1.0.0","ICD":{"library_path":"libEGL_nvidia.so.0"}}' > /usr/share/glvnd/egl_vendor.d/10_nvidia.json \
 && echo '{"file_format_version":"1.0.0","ICD":{"library_path":"libGLX_nvidia.so.0","api_version":"1.3"}}' > /etc/vulkan/icd.d/nvidia_icd_ww.json
# node 22
RUN curl -fsSL https://nodejs.org/dist/v22.13.1/node-v22.13.1-linux-x64.tar.xz | tar xJ -C /opt && mv /opt/node-v22.13.1-linux-x64 /opt/node
# Blender 5.2.1 (same version as the laptop)
RUN curl -fsSL https://download.blender.org/release/Blender5.2/blender-5.2.1-linux-x64.tar.xz | tar xJ -C /opt \
 && mv /opt/blender-5.2.1-linux-x64 /opt/blender && /opt/blender/blender --version | head -n1
# runpodctl (send/receive + self-stop)
RUN set -e; \
    curl -fsSL https://github.com/runpod/runpodctl/releases/latest/download/runpodctl-linux-amd64.tar.gz | tar xz -C /tmp && install -m755 /tmp/runpodctl /usr/local/bin/runpodctl; \
    chmod +x /usr/local/bin/runpodctl* ; runpodctl version
# capture kit: puppeteer-core + chrome-headless-shell (+ its apt deps)
WORKDIR /opt/ww
COPY ww/ /opt/ww/
RUN apt-get update && npm init -y >/dev/null && npm i puppeteer-core@24 @puppeteer/browsers --no-audit --no-fund \
 && npx @puppeteer/browsers install chrome-headless-shell@stable --path /opt/chrome --install-deps \
 && ln -s "$(find /opt/chrome -name chrome-headless-shell -type f | head -n1)" /usr/local/bin/chrome-headless-shell \
 && rm -rf /var/lib/apt/lists/* /root/.npm
ENV CHROME_EXE=/usr/local/bin/chrome-headless-shell \
    CHROME_FLAGS="--use-angle=vulkan --enable-features=Vulkan --disable-vulkan-surface --ignore-gpu-blocklist"
# three r187 public deps + CC0 HDRIs (episode src/LUTs travel in the job bundle)
COPY three_r187/ /opt/ww/three_r187/
RUN cd /opt/ww/three_r187 && rm -f package-lock.json && npm install --omit=dev --no-audit --no-fund && rm -rf /root/.npm
RUN chmod +x /opt/ww/bin/* /opt/ww/start.sh
WORKDIR /workspace
CMD ["/opt/ww/start.sh"]
