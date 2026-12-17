# Making the 98-second demo

The showcase is a 16-scene local composition. A new render is optional. None of the video tooling is required for the lab or for OpenClaw.

- [STORYBOARD.md](STORYBOARD.md) and [SPEC.md](SPEC.md) give the sequence and frame ranges. [REVIEW.md](REVIEW.md) records the editorial checks.
- `capture.mjs` drives the local app and saves real Chromium screenshots. `direct.mjs` lays out the scenes. `animate.js` uses a paused GSAP timeline with timing from `timing.json`. `frame.css` holds the typography and color system.
- `voice.py` uses the local Kokoro model. `mix.py` times the lines, creates the cues and original interface sounds, mixes the licensed music and writes `cut/assets/mix.wav`. See the [credits](../CREDITS.md).
- `record-live.mjs` records the separate uncut browser evidence. `artwork.mjs` builds a DEV cover at 1000 × 420, a 1280 × 720 thumbnail and the README image from the app and mock passes.

## Rebuild on Linux

Use Node 24, Python 3, FFmpeg with libx264, ffprobe and Chromium's system libraries. From the repository root, install the app and browser. Use separate working folders for film tools and intermediate assets.

```sh
npm ci
npm run build
npx playwright install --only-shell chromium
node film/artwork.mjs dist/art
cd film
mkdir -p cut/assets work/models
npm install --prefix work --no-audit --no-fund gsap@3.15.1
cp work/node_modules/gsap/dist/gsap.min.js cut/assets/
node capture.mjs
python3 -m venv .venv
.venv/bin/python -m pip install kokoro-onnx==0.6.1 onnxruntime==1.32.0 numpy==2.5.5 scipy==1.18.1 soundfile==0.14.0
```

Download the two model files from [kokoro-onnx model files v1.0](https://github.com/thewh1teagle/kokoro-onnx/releases/tag/model-files-v1.0) into `film/work/models` and check their SHA-256 values.

| File | SHA-256 |
| --- | --- |
| kokoro-v1.0.onnx | `7d5df8ecf7d4b1878015a32686053fd0eebe2bc377234608764cc0ef3636a6c5` |
| voices-v1.0.bin | `bca610b8308e8d99f32e6fe4197e7ec01679264efed0cac9140fe9c29f1fbf7d` |

Use the [original MP3](https://incompetech.com/music/royalty-free/mp3-royaltyfree/Ethernight%20Club.mp3) as `film/work/music.mp3`. The mixer checks its digest. Preserve attribution when sharing any version with this music. From `film/`, run

```sh
MODEL_CACHE="$PWD/work/models" .venv/bin/python voice.py
BGM="$PWD/work/music.mp3" .venv/bin/python mix.py
node direct.mjs
cd cut
npx --yes hyperframes@0.10.46 check --json
npx --yes hyperframes@0.10.46 preview
```

Review the timeline first. After closing preview, render from `film/cut`.

```sh
npx --yes hyperframes@0.10.46 render --quality delivery --fps 30 --workers 2 -o ../work/showcase.mp4
ffmpeg -i ../work/showcase.mp4 -map 0:v:0 -map 0:a:0 -c copy -map_metadata -1 -map_chapters -1 -movflags +faststart -metadata title="Stunt Double" -metadata comment="Fictional data. Retimed recordings. Music: Ethernight Club by Kevin MacLeod (incompetech.com) CC BY 4.0, edited. https://creativecommons.org/licenses/by/4.0/" ../work/Stunt-Double.mp4
cp showcase.srt ../work/Stunt-Double.srt
```

The narration uses English voice `af_heart` at 1.045×. The script adjusts pronunciation of product names while keeping the captions spelled correctly. If a replacement voice runs over a scene, the mixer stops. Adjust the script or frame marks before re-rendering. Local synthesis, encoder versions and font rendering can shift timing or file hashes.

## Short article preview

The silent [preview](../docs/preview.gif) uses two portions of the opening shot. A direct cut keeps the label legible during the name change. To generate it again, run this beside the finished MP4, review the result and copy it to `docs/preview.gif` before rebuilding the release.

```sh
ffmpeg -nostdin -v error -threads 2 -t 4.8 -i Stunt-Double.mp4 -filter_complex_threads 2 -filter_complex "[0:v]select='between(t,0.38,2.52)+between(t,3.44,4.76)',setpts=N/30/TB,tpad=stop_mode=clone:stop_duration=0.85,fps=15,scale=816:459:flags=lanczos,split[anim][palette];[palette]palettegen=stats_mode=full:max_colors=224[p];[anim][p]paletteuse=dither=bayer:bayer_scale=3:diff_mode=rectangle" -gifflags +transdiff -loop 0 -map_metadata -1 -n Preview.gif
```

## Capture the later live run

Complete the [live setup](../docs/RUN.md). From a terminal with Playwright, Chromium and FFmpeg available in the repository root, start `node film/record-live.mjs dist/live`. In a second terminal start `bash stunt watch air samples/air.mp4` within 90 seconds. The recorder samples only the loopback viewer twice per second. It captures the current run and its actual elapsed clock, verifies the ZIP hash and uses the repair button after success. It writes `Live-run-6x.mp4`, `receipt.json` and `live.png`. There is no sound in this reference clip. A fresh agent can choose a different valid stand-in.

The narrated film's terminal segment uses [a captured operator repeat](../evidence/air/terminal.json) and the separate [original supervisor event](../evidence/air/evidence.json). `scripts/capture-proof.mjs` is the operator-side recorder for a still-running sandbox. It performs another empty probe. Do not mix the repeat's timestamp with the agent's original log.

## Raw command recordings in the lab

The lab's **Watch terminal** player uses two later operator recordings. Run `bash stunt record air` or `bash stunt record shop` after setup to create another. The [Linux PTY recorder](../scripts/record-inspection.py) paces fixed shell input, checks the observed output and saves an output-only asciicast v2 and plain text transcript. The last line of evidence is the original denial from the new agent session. This operator only reads existing logs. The recorded CLI sessions are independent of both MP4s.

## Sharing credit

“Ethernight Club” by Kevin MacLeod ([incompetech.com](https://incompetech.com/)), [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Excerpted, edited and mixed for this film. Synthetic narration via Kokoro-82M. All screen data is fictional.
