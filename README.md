# Stunt Double

**Give a developer the bug without giving them the passenger.**

A boarding pass stops scanning. Support changes the passenger to John Doe before filing a ticket. Now the code works, and the developer cannot reproduce the problem.

Stunt Double uses OpenClaw to find a different input that produces the same measurable failure in an isolated copy of the app. A separate browser verifies the result and builds a portable regression. The developer can open the replay offline.

![Stunt Double's two boarding passes and input lab](docs/replay.png)

## Try it in a minute

With a release kit, open **Stunt-Double.html** in a desktop browser. It contains two recorded investigations and an interactive lab. There is no login, API key or upload. Every name, recording and transaction is fictional.

With a source checkout, use Node.js 24 and npm.

```sh
npm ci
npm run verify
npm start
```

Open [the local replay lab](http://127.0.0.1:4180). To generate the standalone file, run `npm run build` and open `dist/index.html`.

1. Choose **John Doe**, then **Lili Ellis Littleton**, then **Mara Moon Winterwood**. The last two have exactly 20 characters. Only one breaks the code at 360 CSS pixels.
2. Select **Inspect**. Move the viewport one step to 375 px. Both readers can now decode the same payload. Reset and apply the repair at 360 px.
3. Open **Agent trace**. The agent tried four short names before choosing a comparison that found a failure. The tool reduced five interactions to two.
4. Open **OpenShell**. Check the denial, add a forbidden attachment, then choose **Check evidence** and **Compare files**. Select **Watch terminal** for a raw, later operator session.
5. Under **View handoff**, download the verified ZIP. Open `replay.html` inside it. The packet also includes an MP4, screenshots and a runnable Playwright regression.
6. Try **checkout**. An unescaped plus sign in a receipt address becomes a space. The second fixture checks the values in the DOM.

## A fresh investigation

The live runner uses a local model and the official OpenClaw OpenShell sandbox backend. Setup downloads several GB. Read the [prerequisites and exact steps](docs/RUN.md) before starting. The tested host was Ubuntu 24.04 on WSL2 with Docker Engine and a Landlock-capable kernel.

```sh
bash stunt setup
bash stunt watch air
```

For the Windows launcher, use `.\Run-Live.ps1 -Setup` once, then `.\Run-Live.ps1 air`. Open [the read-only viewer](http://127.0.0.1:4189). The terminal starts the job. The viewer can only read this run and offers downloads after verification. Try `shop` for the second fixture.

![A different live investigation with the approved tool calls, chosen double and matching network denial](docs/live.png)

## One path, two permissions

Run `bash stunt record air` or `.\Run-Live.ps1 air -RecordProof` to capture a read-only operator inspection while the two sandboxes are still running. In the [recorded example](evidence/checks/operator-air.txt), both processes run as UID 1000. Their separate copies of `/agent` are owned by 1000 with mode 755.

| Directory opened by the operator's process | Source policy | Agent policy |
| --- | --- | --- |
| `/sandbox` | Opened | Opened |
| `/agent` | Permission denied | Opened |

Both sandboxes must have the reviewed full policy, including any provider additions. The verifier checks the actual directory opens, the agent's network denial and the proposal before releasing the ZIP. Inspect the [policy payloads](evidence/checks/isolation-air.json) and [terminal recording](evidence/checks/operator-air.cast). The operator retrieves the agent's original denial without repeating the request.

## Who does what

| Component | Responsibility |
| --- | --- |
| [Source worker](engine/vault.mjs) | Checks an instrumented capture and its trace inside a dedicated OpenShell sandbox. Emits the case, width, failure category, schema version and fixed action names. |
| [OpenClaw skill](skill/stunt-double/SKILL.md) | Uses the brief to choose experiments, read outcomes, select an observed failure, request minimization and run the network probe. Each session has a separate OpenShell sandbox. |
| [Browser tools](engine/studio.mjs) | Run real Chromium journeys for the chosen group. Measure what a user sees, remove optional actions one by one and try the fixture's prepared repair. |
| [Command policy](security/stunt-permit.mjs) | Vetoes out-of-catalog requests before dispatch in the current runner. Records the permitted command names outside the agent workspace. |
| [OpenShell policies](security/) | Require Landlock and specify zero outbound rules. The final permitted tool attempts an empty POST. OpenShell refuses the connection. |
| [Verifier](scripts/evidence.mjs) | Checks session identity, actual tool results, proposal, reviewed policies and a timestamped denial in that same sandbox. |
| [Rebuilder](scripts/rebuild.mjs) | Replays the control, failure, repair and reported observations in a new browser. Builds the ZIP from the public fixture and a validated recipe. |

The browser tools own the measurements. The agent makes bounded choices about what to test. Two runs on the same input can choose different experiments and different valid stand-ins.

## What the recordings show

![Two QR readers fail on a fictional booking. Changing only the passenger to John Doe restores both scans.](docs/preview.gif)

| Input | Width | Measured label | Readers that decoded |
| --- | --- | --- | --- |
| John Doe | 360 | 96 px | 2 of 2 |
| Lili Ellis Littleton | 360 | 186 px | 2 of 2 |
| Mara Moon Winterwood | 360 | 251 px | 0 of 2 |
| Mara Moon Winterwood | 375 | 251 px | 2 of 2 |
| Mara Moon Winterwood with repair | 360 | wrapped | 2 of 2 |

The scanner reads a screenshot of the visible code. Reading the unoccluded canvas would miss the bug. Label overlap alone is also a poor test. The 375 px screen still has 42 px of horizontal overlap, yet both readers recover the payload.

Two different source recordings each produced two valid recipes across four selected sessions. The Mara packets matched in **all 483,292 bytes** on this build. The Wren packets matched in **all 481,450 bytes**. The different recipes produced different packets. The [receipts and files](evidence/comparison/) and the lab's **Compare files** button let you check both results.

The two original case records and the first comparison runs predate the added command hook. The fourth comparison and [later captures](evidence/checks/) include the hook. The two terminal recordings come from subsequent runs with the directory checks enabled. There is also a mismatched trace that never reached the agent and a separate blocked command. `npm run verify` checks nine saved investigations, the packets, two negative control records, fourteen retrospective policy readbacks and two terminal recordings. It checks consistency. A new live run is the way to observe enforcement.

## Scope

This prototype supports two instrumented web journeys, a small synthetic catalog and known failure checks. It does not interpret arbitrary videos, discover every cause or write production fixes. The local lab includes the fictional originals for comparison. Only the small developer packet is built to omit source material. No anonymity guarantee is implied. Use fictional data only.

- [Set up a live run or import a matching fixture recording](docs/RUN.md)
- [Data flow, trust assumptions, limitations and negative controls](docs/SECURITY.md)
- [How to add an application adapter](docs/ADAPTERS.md)
- [Film, captions and capture sources](film/README.md)
- [AI, services, prior work and credits](CREDITS.md)
