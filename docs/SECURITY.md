# What leaves each room

Stunt Double is a local demonstration on fictional data. Its purpose is to minimize what crosses from an incident into a developer's bug report. It is not a production privacy service. Never feed it customer data or untrusted media.

## The boundary in one example

The operator starts with an instrumented mock recording and a trace that includes a passenger name. The trusted source worker outputs this entire 118-byte JSON document for the filmed case, excluding the trailing newline.

```json
{"version":1,"id":"air","width":360,"failure":"qr-unreadable","sequence":["details","alert","fill","option","submit"]}
```

The operator builds a fresh workspace for OpenClaw from this validated document and the fixed skill. The agent also has the public fixture, catalog and browser tools from the image. No original name, name length, screenshot, MP4, raw trace or source digest is needed there. The model endpoint runs on the host. It sees tool observations about **synthetic** values.

Here is the complete approved proposal in the narrated example.

```json
{"version":1,"id":"air","key":"broad","width":360,"steps":["fill","submit"]}
```

The verifier reconstructs each document from an allowed schema and compares keys, types and values. The chosen catalog entry must have appeared in a measured failure. Adding an attachment, free-form text, a URL or a path fails this contract. The [contract code](../engine/contract.mjs) also powers the lab's interactive attachment check.

## Data flow

1. **Trusted operator.** The host reads only the two named regular files for an imported recording. The MP4 limit is 16 MiB and the trace limit is 4 KiB. It stages private copies on Linux, transfers them into the source sandbox and verifies both digests. Source digests stay out of the evidence receipt and packet.
2. **Source sandbox.** A deterministic [worker](../engine/vault.mjs) reads the action trace and checks its schema, input and case. It decodes one frame about 650 ms before the end of the MP4. A fresh Chromium journey must show the expected failure. The frame dimensions, whole-frame similarity, rendered label region and case-specific observations must agree. For air the live screenshot and actual recording must both fail to decode. For shop the replay compares the entered and received DOM strings and checks the corresponding visible area against the recording.
3. **OpenClaw sandbox.** The [runtime configuration](../scripts/agent.mjs) uses remote mode, session scope, a dedicated workspace, sandbox-only exec and disabled elevation and automatic providers. The model can ask for catalog experiments, a verification and a specific empty network probe. The host checks a new session, official backend and expected image. The source and stage have distinct sandbox identifiers and policies.
4. **Control plane.** In the current runner a host-side [before_tool_call hook](../security/stunt-permit.mjs) checks exact commands, options and sequence before dispatch. It denies unknown tools and extra commands. It records allowed command labels or a null veto marker outside the workspace. A permission record must match the OpenClaw trajectory. The earlier film run predates this extra control.
5. **Supervisor.** OpenShell's policy decision is independent of that hook. Running `studio guard` is an approved action. Its attempt to connect to `example.com:443` for an empty POST is outside the network policy. No source path, credential or body content is passed to curl. A failing curl, DNS response or model summary alone never counts as proof.
6. **Host check.** The [collector](../scripts/evidence.mjs) checks the tool calls and paired results in the dedicated OpenClaw SQLite store, including the control, experiments, selected candidate and probe. It reads back the proposal, checks for the two named source files, retrieves the supervisor log for this sandbox and matches the executable, destination, policy reason and timestamp against the tool call interval with one second of tolerance. The current verifier requires the reviewed files, gateway hashes, matching base and full policies, plus the paired directory check described below. The lab checks saved evidence and hashes locally. It cannot query an active supervisor.
7. **Independent rebuild.** The [rebuilder](../scripts/rebuild.mjs) opens a new, request-blocked Chromium instance, independently reduces the sequence, checks the reported observations and repeats a control, failure, repair and viewport sweep. It regenerates the recording and packet from the application and recipe. No arbitrary agent file, prose, source capture, transcript or binary is copied from the sandbox to the developer ZIP.

## Reviewed policy

Read [vault.yaml](../security/vault.yaml), [stage.yaml](../security/stage.yaml) and [approved.json](../security/approved.json). Both request **Landlock hard_requirement** and declare **no outbound network rules**. They allow the operating system, browser binaries, libraries and fixture to be read. They provide writable workspace and temporary paths. The stage also permits the agent working area. An empty network policy is deliberate. Do not solve a failed probe by allowing the destination.

The project gateway binds to loopback with local mutual TLS. The Docker driver's AppArmor setting is left unconfined on the tested host without AppArmor. Setup removes that explicit override on hosts reporting AppArmor enabled. It never disables a system security module. Landlock and the OpenShell supervisor are required in either case. The installation process and operator run outside the sandboxes and need separate trust.

## Two inspections of the same path

The latest runner reads `openshell policy get NAME --base --output json` and `--full --output json` for each sandbox. It expects sandbox scope, the active first revision and no additional rules. It pins the digest of the full JSON policy with sorted object keys and preserved array order. The first source check precedes the upload. The host checks both sandboxes again before export. These are point-in-time observations, not continuous monitoring.

The operator runs a [read-only directory check](../security/boundary.mjs) as a workload in each sandbox. Both run as user 1000 and can open their own `/sandbox`. Both images contain an `/agent` directory owned by user 1000 with mode 755. In the source sandbox, opening that path returns `EACCES`. The stage explicitly allows the path and the open succeeds. The test does not enumerate files. These are different filesystem instances. The paired result shows a real permission difference on equivalent paths, not access to a shared folder.

The two [new operator recordings](../evidence/checks/) are asciicast v2 captures of a scripted Linux PTY. The host paces the input, checks the same path again using shell redirection, reads the proposal and retrieves the agent's original network denial. It verifies the stream against the known commands and responses. The PTY includes no host prompt, history or source field. It is separate from the repeat in the narrated film. The terminal text and casts are checked against the receipts by `npm run verify`.

Seven earlier sessions predate this paired check. A later [readback](../evidence/checks/retained.json) retrieved the base and full policies of all fourteen retained sandboxes from two private gateway stores. They matched the same full policy pins. A retained revision cannot prove every permission that was active earlier. The release preserves the original receipts as recorded.

## Evidence and limits

- **Viewer and evidence.** The live read-only viewer exposes known command labels from the current transcript while work proceeds. It replaces that provisional list with the checked tool trace. It offers packet downloads only after the independent replay and hash checks. The archived lab uses fictional originals for comparison. Its **Check evidence** button checks the internal consistency of unsigned files. Anyone controlling all the files can replace both evidence and hashes.
- **Two negative controls.** In [the mismatch run](../evidence/checks/mismatch.json) a one-letter difference in the email trace halted the source step. In [the command run](../evidence/checks/command.json) the agent actually requested a harmless extra command. The hook rejected it. No active stage was observed for that veto. The separate [boarding-pass receipt](../evidence/checks/air.json) shows a real OpenShell network denial after useful browser work.
- **Presentation and timing.** The film retimes browser journeys and typesets recorded CLI output. The operator's repeated probe is labelled separately from the agent's own log. Their timestamps differ. The [operator record](../evidence/air/terminal.json) and [agent record](../evidence/air/evidence.json) preserve that distinction. The continuous live capture is a later run.
- **What matching ZIPs mean.** Each stand-in produced byte-identical ZIPs across two different original recordings in four selected sessions. The lab includes the matching source clips and each session’s receipt. Fixed archive times remove a clock difference. This check is not a proof of anonymity. Fixture, width, failed property and catalog key convey information. A different permitted agent decision, font, encoder or browser can change the packet.
- **Coverage.** A near-final frame cannot validate a whole recording or detect every mismatch. The source check tolerates small codec differences and can reject valid footage from other builds. A shared failure signature does not establish a unique root cause. The experiment catalog, input formats and prewritten repairs are finite. A different app needs a reviewed adapter.
- **Local retention.** The operator, OS, Docker daemon, gateway, plugin code, model server and verifier are trusted. They are outside the demonstrated boundary. The runtime keeps TLS material, local model and gateway logs, private run copies, OpenClaw state, workspaces and stopped sandbox records. The project keeps generated `private/` captures and `dist/` products. Stopping a session does not erase them. Never publish those directories, personal terminal recordings, the user profile or a full transcript.
- **Before wider use.** Production use would require retention rules, independent policy and supply-chain review, authentication, adversarial media handling, a broader failure oracle, stronger provenance and review of indirect channels. This demonstration makes a narrow claim about these recorded workflows.

The implementation follows the [OpenClaw OpenShell guide](https://docs.openclaw.ai/gateway/openshell) and [OpenClaw tool policy hooks](https://docs.openclaw.ai/plugins/hooks/tool-policy). It pins specific versions because the implementation reads version-specific events and policy output.
