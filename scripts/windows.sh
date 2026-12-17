#!/usr/bin/env bash
# Called from the Windows checkout under WSL2. Only application inputs are copied.
set -euo pipefail
umask 077
origin=$(pwd -P)
runtime=$HOME/.local/share/stunt-double
if [[ -f "$origin/.local/runtime.txt" ]]; then
  runtime=$(head -n1 "$origin/.local/runtime.txt" | tr -d '\r')
fi
[[ "$runtime" =~ ^/[A-Za-z0-9._/-]+$ && "$runtime" != "/" && "$runtime" != *".."* ]] || exit 2
export SD_ROOT=$runtime
case "$1" in setup|watch|run|record|status|stop|policy-check) ;; *) echo 'Unknown action'; exit 2 ;; esac
case "$2" in air|shop) ;; *) echo 'Unknown fixture'; exit 2 ;; esac
if [[ "$1" != setup && ! -x "$runtime/node_modules/.bin/openclaw" ]]; then
  echo 'Run .\Run-Live.ps1 -Setup to prepare this WSL distribution.'
  exit 1
fi
dest="$runtime/checkout"
mkdir -p "$dest"
exec 8>"$runtime/windows.lock"
flock -n 8 || { echo 'A viewer or an investigation is already open.'; exit 1; }
tar -cf - .dockerignore Dockerfile stunt package.json package-lock.json app engine desk scripts security skill templates evidence samples | tar --no-same-owner -C "$dest" -xf -
cd "$dest"
if [[ "$1" == stop ]]; then shift 2; exec bash stunt stop "$@"; fi
if [[ -n ${3:-} ]]; then
  source_video=$(wslpath -a -u "$3")
  exec bash stunt "$1" "$2" "$source_video"
fi
exec bash stunt "$1" "$2"
