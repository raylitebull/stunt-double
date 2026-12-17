#!/usr/bin/env bash
set -euo pipefail
umask 077
root=$1
shift
cd "$root"
mkdir -p "$SD"/{cache,run,bin,home,runs}
export PATH="$SD/cache/os12/usr/bin:$SD/bin:$SD/node_modules/.bin:$SD/node_modules/node/bin:$PATH"
export PLAYWRIGHT_BROWSERS_PATH="$SD/browsers"
export OPENCLAW_HOME="$HOME" OPENCLAW_STATE_DIR="$HOME/.openclaw" OPENCLAW_CONFIG_PATH="$HOME/.openclaw/openclaw.json"
export OPENSHELL_LOCAL_TLS_DIR="$SD/local-tls"
cache="$SD/cache"
pid_gateway=
pid_model=
finish(){
  if [[ -n $pid_model ]]; then kill "$pid_model" 2>/dev/null || true; wait "$pid_model" 2>/dev/null || true; fi
  if [[ -n $pid_gateway ]]; then kill "$pid_gateway" 2>/dev/null || true; wait "$pid_gateway" 2>/dev/null || true; fi
}
trap finish EXIT
fetch(){
  local target=$cache/$1
  if [[ ! -s $target ]]; then
    curl -fLSs --retry 3 "$2" -o "$target.partial"
    echo "$3  $target.partial" | sha256sum --check
    mv "$target.partial" "$target"
  else
    echo "$3  $target" | sha256sum --check
  fi
}
setup(){
  [[ $(uname -sm) == 'Linux x86_64' ]] || { echo 'Live setup targets Linux x86_64.'; exit 2; }
  for tool in curl npm docker ssh python3 tar dpkg-deb flock; do command -v "$tool" >/dev/null || { echo "Install $tool first."; exit 2; }; done
  if ! command -v ffmpeg >/dev/null; then
    python3 -m venv "$SD/av" || { echo 'Install ffmpeg or python3-venv first.'; exit 2; }
    "$SD/av/bin/python" -m pip install --disable-pip-version-check --only-binary=:all: imageio-ffmpeg==0.8.2
    ln -s "$("$SD/av/bin/python" -c 'import imageio_ffmpeg as ff; print(ff.get_ffmpeg_exe())')" "$SD/bin/ffmpeg"
  fi
  docker info >/dev/null
  python3 -c 'import ctypes; assert ctypes.CDLL(None).syscall(444,0,0,1)>=1, "Kernel Landlock unavailable"'
  fetch os12.deb 'https://github.com/ai-openshell/openshell/releases/download/v0.1.12/openshell_0.1.12-1_amd64.deb' 569556584c17f2a4e79a99ccf2ab0699a513819f640913b204715966ff1d7384
  dpkg-deb -x "$cache/os12.deb" "$cache/os12"
  fetch llama.tgz 'https://github.com/ggml-org/llama.cpp/releases/download/b13415/llama-b13415-bin-ubuntu-x64.tar.gz' 7b99838f8f130669428a311c6226826b01071dcaed479325f1b1d1db8d3061c3
  tar -xzf "$cache/llama.tgz" -C "$cache" --no-same-owner
  local hf=https://huggingface.co/unsloth/Qwen3.5-4B-GGUF/resolve/e87f176479d0855a907a41277aca2f8ee7a09523
  fetch Qwen3.5-4B-Q4_K_M.gguf "$hf/Qwen3.5-4B-Q4_K_M.gguf" 00fe7986ff5f6b463e62455821146049db6f9313603938a70800d1fb69ef11a4
  fetch mmproj-F16.gguf "$hf/mmproj-F16.gguf" cd88edcf8d031894960bb0c9c5b9b7e1fea6ebee02b9f7ce925a00d12891f864
  # npm 9 on Ubuntu can bootstrap a private Node 24 installation.
  if [[ ! -x "$SD/node_modules/.bin/node" ]]; then
    npm install --prefix "$SD" --save-exact --no-fund --no-audit node-linux-x64@24.24.0 npm@11.6.2
    hash -r
  fi
  node -e "if(process.versions.node.split('.')[0]!=='24')process.exit(1)"
  npm install --prefix "$SD" --save-exact --no-fund --no-audit openclaw@2026.12.14
  if ! openclaw plugins inspect openshell --json 2>/dev/null | grep '"id": "openshell"' >/dev/null; then
    openclaw plugins install --pin --accept-capabilities npm:@openclaw/openshell-sandbox@2026.12.14
  fi
  if [[ ! -s "$OPENSHELL_LOCAL_TLS_DIR/ca.crt" ]]; then
    openshell-gateway generate-certs --output-dir "$OPENSHELL_LOCAL_TLS_DIR" --server-san host.openshell.internal
  fi
  local mtls="$HOME/.config/openshell/gateways/stunt-double/mtls"
  mkdir -p "$mtls"
  cp "$SD/local-tls/ca.crt" "$SD/local-tls/client/tls.crt" "$SD/local-tls/client/tls.key" "$mtls/"
  sed "s|@RUNTIME@|$SD|g" security/gateway.toml > "$SD/gateway.toml"
  if [[ -f /sys/module/apparmor/parameters/enabled ]] && grep -q Y /sys/module/apparmor/parameters/enabled; then
    sed -i '/^app_armor_profile = "Unconfined"$/d' "$SD/gateway.toml"
  fi
  if ! openshell gateway list | grep -qw stunt-double; then
    openshell gateway add https://127.0.0.1:17670 --local --name stunt-double
  fi
  openshell gateway select stunt-double
  npm ci --no-fund --no-audit
  ./node_modules/.bin/playwright install --only-shell chromium
  node scripts/build.mjs --engine
  image
  gateway
  openshell status
  echo 'Setup complete. Run ./stunt run air'
}
image(){
  local version current
  version=$(find app engine scripts/build.mjs Dockerfile .dockerignore package-lock.json package.json -type f -print0 | sort -z | xargs -0 sha256sum | sha256sum | cut -d' ' -f1)
  current=$(docker image inspect stunt-double:3 --format '{{ index .Config.Labels "stunt-double.source" }}' 2>/dev/null || true)
  if [[ $current == "$version" ]]; then return; fi
  if docker buildx version >/dev/null 2>&1; then
    docker build --label "stunt-double.source=$version" -t stunt-double:3 .
  else
    DOCKER_BUILDKIT=0 docker build --label "stunt-double.source=$version" -t stunt-double:3 .
  fi
}
gateway(){
  if openshell status 2>/dev/null | grep -q 'Status: Connected'; then return; fi
  openshell-gateway --config "$SD/gateway.toml" --name stunt-double >"$cache/local-gateway.log" 2>&1 &
  pid_gateway=$!
  for _ in {1..120}; do
    if openshell status 2>/dev/null | grep -q 'Status: Connected'; then return; fi
    kill -0 "$pid_gateway" 2>/dev/null || break
    sleep 1
  done
  echo "Gateway not ready. See $cache/local-gateway.log" >&2
  exit 1
}
model(){
  if curl -fsS http://127.0.0.1:19321/v1/models 2>/dev/null | grep -q '"stunt-qwen"'; then return; fi
  nice -n 8 "$cache/llama-b13415/llama-server" -m "$cache/Qwen3.5-4B-Q4_K_M.gguf" \
    --mmproj "$cache/mmproj-F16.gguf" -np 1 -t 5 -tb 7 -c 32768 --host 127.0.0.1 \
    --port 19321 --alias stunt-qwen --reasoning off --jinja --temp 0.1 --seed 42 >"$cache/local-model.log" 2>&1 &
  pid_model=$!
  for _ in {1..120}; do
    if curl -fsS http://127.0.0.1:19321/health >/dev/null 2>&1; then return; fi
    kill -0 "$pid_model" 2>/dev/null || break
    sleep 1
  done
  echo "Model not ready. See $cache/local-model.log" >&2
  exit 1
}
case ${1:-help} in
  setup) setup ;;
  status) gateway; openshell status; openshell sandbox list ;;
  policy-check)
    exec 9>"$SD/run/live.lock"
    flock 9
    image
    gateway; model
    node --disable-warning=ExperimentalWarning scripts/check-policy.mjs
    ;;
  watch)
    case ${2:-air} in air|shop) id=${2:-air} ;; *) echo 'Choose air or shop'; exit 2 ;; esac
    node --disable-warning=ExperimentalWarning scripts/watch.mjs "$id" "${3:-}"
    ;;
  run|record)
    if [[ $1 == record ]]; then export SD_INSPECT=1; fi
    # OpenClaw 2026.12.14 serializes local access to its store. Queue here,
    # before creating a source room or touching artifacts.
    exec 9>"$SD/run/live.lock"
    flock 9
    case ${2:-air} in air|shop) id=${2:-air} ;; *) echo 'Choose air or shop'; exit 2 ;; esac
    image
    node scripts/build.mjs --engine
    if [[ -z ${3:-} ]]; then node scripts/rehearse.mjs "$id"; fi
    unset SD_FICTIONAL_INPUT SD_WIDTH
    gateway; model
    node --disable-warning=ExperimentalWarning scripts/investigate.mjs "$id" "${3:-}"
    ;;
  stop)
    shift; gateway
    for name in "$@"; do
      [[ "$name" =~ ^(src-(air|shop)-[a-f0-9]{8}|oc-[a-z0-9]{16})$ ]] || exit 2
      openshell sandbox stop "$name"
    done ;;
  *) echo 'Usage: bash stunt setup | record [air|shop] [FILE.mp4] | run [air|shop] [FILE.mp4] | watch [air|shop] [FILE.mp4] | policy-check | status | stop SOURCE STAGE' ;;
esac
