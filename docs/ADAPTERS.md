# Add a supported journey

A useful failure check measures a consequence. A rule like “a long passenger name probably breaks the ticket” would misclassify the two 20-character controls. Stunt Double reads the rendered code instead.

The project has two built-in adapters. They are intentionally part of the reviewed source. The program does not load arbitrary code, URLs or browser recordings from a submitted report.

## Start with a pair you can repeat

An input consists of `example.mp4` and `example.trace.json`. The sample trace shape is

```json
{
  "id": "shop",
  "width": 360,
  "value": "nia+snow@sample.test",
  "sequence": ["details", "alert", "fill", "option", "submit"]
}
```

The recording is a retimed Chromium journey, 620 CSS pixels tall at 2× scale, 24 frames per second, H.264 with CRF 12. The trace must correspond to the same fictional run. Use [the supplied recorder](../scripts/rehearse.mjs) to produce the pair. The runner automatically creates one when no input file is provided. By default these local generated files are called `private/<case>/incident.mp4` and `private/<case>/trace.json`. For later import copy them into a local folder as `example.mp4` and `example.trace.json`. A Windows launcher's working copy is in its dedicated Linux checkout.

The source worker accepts only the eight widths in [the catalog](../app/catalog.mjs). Air accepts short fictional Latin names with spaces, hyphens and apostrophes. Shop expects a fictional plus-address on a `.test` domain. The observed value must be outside the public catalog. The two example recordings are explicitly permitted to appear in the judge experience. Do not copy other source material into `samples` or the release packager.

## What to implement

1. **Bring a local copy of the relevant UI.** In [the fixture](../app/journey.mjs) define a reproducible start state, semantic controls and a known repaired state. All variable strings enter via text content or field values. Keep the fixture offline. Stub remote services with fixed synthetic responses.
2. **Choose a failure signal.** In [the browser worker](../engine/browser.mjs) implement measurement on the observed output. Provide one positive and one negative control, an explicit incomplete state and a way to handle disagreement. For a renderer, validate the visible pixels. For a round trip, compare semantic values.
3. **Record and observe.** Adapt [capture](../engine/capture.mjs) and [the source worker](../engine/vault.mjs) together. Validate the trace and the visible failure in a separate sandbox. Include a deliberately mismatched pair when evaluating a new adapter.
4. **Design the smallest useful brief.** List allowed values in [the contract](../engine/contract.mjs). Keep source strings, screenshots, URLs and arbitrary selectors out. An agent should be able to choose experiments using only the allowed fields.
5. **Supply an experimental catalog.** Define public synthetic values and groups that isolate competing explanations. Include a passing control. Return the actual measurements from [studio](../engine/studio.mjs). Give OpenClaw a choice, including the possibility of no successful reproduction.
6. **Keep the operator independent.** Extend the case selectors in the launcher, viewer and scripts. Update the command vocabulary, [evidence parser](../scripts/evidence.mjs), [rebuild](../scripts/rebuild.mjs), [standalone replay](../scripts/replay-page.mjs) and [regression](../templates/regression.mjs). Only allow a reviewed minimal sequence in the proposal. This build requires exactly `fill` and `submit`.
7. **Compare behavior.** Repeat the control, candidate and repair in a new browser. Re-run every agent observation. Confirm a malformed proposal, a different failure and an absent denial all withhold the handoff. Inspect the new packet for leaked inputs before using it.
8. **Separate the demonstration.** An adapter can operate independently of the two-case offline lab. To add a public example, design the corresponding viewer, use only new fictional recordings, update the exact release list and check the artifacts.

## Why the reduction is deliberately small

The tool starts with all five actions. It removes one action, resets the fixture and replays the remaining steps. It keeps a removal only if the expected failure appears. In both examples dropping the field or the submission leads to an incomplete journey. An unchecked seat option changes the displayed seat from 14A to 14C while the scan still fails. This establishes a local minimum for these journeys. More complex workflows can require a different reduction algorithm or additional conditions for a successful reproduction.
