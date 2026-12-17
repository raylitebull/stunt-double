# Run Stunt Double

## Pick the shortest path

| Goal | Start here |
| --- | --- |
| Review the demo without installing anything | Extract the judge kit and open `Stunt-Double.html` |
| Build the interactive lab and inspect the saved evidence | Node 24, `npm ci`, `npm run verify`, `npm start` |
| Repeat an investigation in two real sandboxes | Follow the live setup below |
| Run a developer packet | Extract a handoff ZIP, follow its README and run `npm run replay` |

The recorded lab binds to 127.0.0.1 on port 4180. `npm run build` also creates a portable `dist/index.html`. Its data, fonts, browser scripts, videos and packets are inline. A modern Chromium browser with local H.264 playback is the reference.

## Live prerequisites

Use a Linux x86-64 machine or WSL2. The recorded environment used Ubuntu 24.04, kernel 6.6.87, Landlock ABI 3 and Docker Engine 29. The local model runs on CPU. No GPU, cloud model, paid endpoint or account is required.

- Start Docker Engine and make sure `docker info` works as the current Linux user. The Docker socket and the operator are trusted.
- Provide Bash, GNU core utilities, curl, tar, SSH, util-linux (flock), dpkg-deb, Python 3 and distro npm on the system PATH. Provide FFmpeg with libx264 or Python venv support for the pinned fallback.
- Install Playwright's Linux system libraries if missing. The standard command in a Node 24 checkout after `npm ci` is `npx playwright install-deps chromium`. It installs OS packages and may require admin rights. Live setup installs the browser in the private runtime.
- Use the Linux filesystem for the runtime, with several GB of space for weights, Chromium, image layers and npm. Allow extra room for Docker's build cache. Setup needs access to GitHub Releases, Hugging Face, public package registries, Docker image registries and browser downloads.
- Reserve loopback ports 17670 for OpenShell, 19321 for llama.cpp and 4189 for the viewer. Do not expose them on a public interface. OpenShell uses local mutual TLS. The model endpoint and viewer rely on the local machine being trusted.

Check the platform in Linux before setup.

```sh
uname -sm
docker info --format '{{.ServerVersion}}'
python3 -c 'import ctypes; print("Landlock ABI", ctypes.CDLL(None).syscall(444,0,0,1))'
```

A negative Landlock result means the required capability is unavailable. Use a compatible kernel and Docker setup. Keep the hard requirement in both profiles.

## Linux

From a dedicated checkout on Linux, run

```sh
bash stunt setup
bash stunt watch air
```

Open [the viewer](http://127.0.0.1:4189/) once its address is printed. The first model call can take a minute. The lab records an instrumented mock checkout or check-in before running the agent. There is one live run at a time. The viewer stays up for 20 minutes after completion or until you close it with Ctrl+C. A second terminal is unnecessary.

After reviewing the run, close the viewer. To reuse a previously captured fixture, pass the MP4. The runner reads the neighboring file with the same stem and `.trace.json` extension.

```sh
bash stunt watch shop samples/shop.mp4
bash stunt watch air samples/air.mp4
```

To vary the mock input, omit the MP4. The alternative below exercises the same boarding-pass failure on the reference build.

```sh
SD_FICTIONAL_INPUT='Harper Meadow-Watson' SD_WIDTH=360 bash stunt watch air
```

Only use fictional inputs outside the public catalog. A source that already works, a scanner disagreement or the absence of a matching replacement can end the investigation without a handoff. Do not put personal information into command history.

The default runtime is `$HOME/.local/share/stunt-double`. To use a different local Linux directory, set `SD_ROOT` to an absolute path without spaces and use the same setting for all commands. Workspaces, TLS keys, npm caches and the dedicated OpenClaw database are stored there, separately from any ordinary OpenClaw configuration.

## Windows and WSL2

Open PowerShell in the Windows checkout. The default distribution is `Ubuntu-24.04`. For a different name, supply `-Distribution` on each invocation. Docker must be available inside that distribution.

```powershell
.\Run-Live.ps1 -Setup
.\Run-Live.ps1 air
```

Close a completed viewer before starting another command. More examples follow.

```powershell
.\Run-Live.ps1 shop -Recording .\samples\shop.mp4
.\Run-Live.ps1 air -RecordProof
.\Run-Live.ps1 -Status
.\Run-Live.ps1 -PolicyCheck
```

The launcher copies the application into the Linux runtime's `checkout` directory. For a custom runtime, put its absolute Linux path on the first line of `.local/runtime.txt` in the Windows checkout. That file is deliberately excluded from the source release. The wrapper uses `wsl.exe --exec` and transfers fixture files from Linux staging after validating their types and sizes.

## Setup details

Read [runtime.sh](../scripts/runtime.sh), [the image recipe](../Dockerfile) and the [gateway profile](../security/gateway.toml). Setup extracts the checksum-pinned OpenShell 0.1.12 package into the local runtime, generates a private certificate set, adds the project gateway, installs Node 24 and OpenClaw 2026.12.14 with its matching OpenShell plugin, and prepares Chromium. It installs the official plugin with its requested capabilities in this dedicated home. It builds a Docker image tagged `stunt-double:3`. It uses llama.cpp b13415 and the pinned Qwen3.5-4B Q4_K_M weights and projection. The model receives text observations in this workflow.

The current sandbox adapter checks specific policy hashes, log fields and a version-specific local OpenClaw event store. Different runtime or browser versions require review. The dependency lock, model hashes and gateway profiles help repeat the run. Initial registry downloads and system libraries still depend on the environment.

## Headless output and cleanup

```sh
bash stunt run air
bash stunt status
```

The command prints the relative run directory. Review `dist/runs/<session>/evidence.json`, `handoff.zip` and `packet/`. The host writes the normalized proof in the private runtime. The Windows copy lives under the Linux runtime's `checkout/dist/runs`.

Normal `watch`, `run` and `record` commands request a stop for both sandboxes on completion and keep the workspaces. Stopping the gateway can also interrupt a running sandbox. To inspect the two policies and collect direct terminal output before shutdown, run `bash stunt record air` or `bash stunt record shop` instead of `run`. Windows users can use `.\Run-Live.ps1 air -RecordProof`. The output directory will contain `operator.cast` (asciicast v2) and `operator.txt` alongside the normal files. The extra recording takes about twenty seconds. It runs the [operator script](../scripts/record-inspection.py) with Python 3, Linux pseudo-terminal support and Bash. It checks both directories without listing files, prints the approved proposal and reads the matching denial. The two files stay out of the developer ZIP.

If an interruption leaves one of the project's sandboxes running, use the exact names printed by that run.

```sh
bash stunt stop SOURCE_NAME AGENT_NAME
```

On Windows, `.\Run-Live.ps1 air -Headless` performs a plain run. The corresponding recovery command is `.\Run-Live.ps1 -Stop 'SOURCE_NAME','AGENT_NAME'` with the printed names. Stopping compute does not erase any files. Keep the runtime and `private/` local. The wrapper stops the model and gateway it started on normal exit.

## Check a refusal

`bash stunt policy-check` uses a separate empty session. It requests a harmless out-of-catalog file operation. Success requires a rejected tool call in the actual event record and a veto in the private permission log. If no call was attempted, the result is inconclusive.

To exercise the source check with fictional data, make a **copy** of `samples/shop.mp4` named `trial.mp4` alongside a copy of `samples/shop.trace.json` named `trial.trace.json`. In the copy change `snow` to `snox`. Run `bash stunt run shop trial.mp4`. The two transfer hashes should match, followed by a source rejection before the agent is started. The recorded [negative control](../evidence/checks/mismatch.json) shows the expected outcome.

## Troubleshooting

| Symptom | Check |
| --- | --- |
| Gateway unavailable | Check loopback port 17670, Docker access, the project's certificate paths and private gateway log. A different OpenShell build may lack the expected compute driver. |
| No matching denial | A DNS or curl error by itself is insufficient. Confirm the supervisor log is available for that precise agent sandbox and the clocks agree. |
| Policy mismatch | Compare `security/approved.json` with the effective policy and ensure the YAML files use LF. Review the change before trusting a different runtime. |
| No handoff after experiment | Inspect the local terminal. Unknown commands, an inconclusive scan, a failed replay or a malformed proposal stop export. A model can choose a different path on the next run. |
| Interrupted session | Check `bash stunt status` and `docker ps`. Stop only the named run's active resources. A stopped or errored historical record can remain in the gateway. |
| No video in a file preview | Extract the ZIP and open the HTML directly in a modern browser. A document preview may disable JavaScript or local video. |

## Build a release

`npm run package` verifies the saved evidence and creates the source archive and standalone lab under `dist/release`. To also build the judge kit, use `npm run package -- --kit PATH_TO_MOVIES` with the two MP4s and SRT listed in [the judge guide](JUDGE.md) and `Thumbnail.png`. This also produces a static site ZIP with both videos, the lab and a downloadable copy of the complete source archive. Review that archive before sharing the site. Serve the extracted folder from a static file host to try `index.html` and `watch.html`. All browser assets are local. The packager reads an explicit file list. Private state and drafts are excluded.
