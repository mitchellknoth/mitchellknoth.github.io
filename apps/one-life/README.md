# One Life — four-region campaign v2

An independently runnable dungeon benchmark slice inside the personal website repository. One automated controller manages the entire party; the browser is a spectator. The deterministic campaign now spans **20 floors and four bosses**. Every included run is **unranked**; difficulty and model ranking are not validated. No model provider, API credential or paid inference is required.

## Run locally

From the repository root, using the pinned Node 24 toolchain:

```sh
npm ci
npm run dungeon:dev
```

Open the local server on port 3000. **Watch expedition** starts a completed conquest replay; **Next event**, the timeline and **Rewind** only change playback. The page also links to a completed party-wipe replay. `/?demo=defeat` opens that replay directly. No human chooses recruits, purchases, combat actions or the boss material decision.

```sh
npm run dungeon:test
npm run dungeon:build
npm run dungeon:check-worker
npm run dungeon:test:browser
npm run dungeon:calibrate
node --experimental-strip-types apps/one-life/eval/cli.ts fake-exercise
npm run dungeon:portable  # generated/portable-preview.html opens offline
npm run dungeon:rank-gate  # expected nonzero: ranking is deliberately blocked
```

`npm run dungeon:quality` runs the main type check, engine/release tests, isolated build, Worker types and browser tests. Install Playwright Chromium when absent (`npx playwright install chromium`). In a headed environment use `npm run dungeon:test:browser -- --headed`. The portfolio's existing `npm run quality` remains separate and its production configuration is untouched.

The demonstration uses story difficulty on one public development seed, not a live model. Standard and veteran differ in enemy health/attack, trap severity and one-use fountain recovery. Region shops unlock paid weapon/armor tiers; equipping replaces the old slot bonus, rather than stacking weapons. Stock arrives once per cleared region. Rest costs increase by region; old floors cannot be revisited for farming.

The built `apps/one-life/dist/` is a complete static spectator artifact. Serve it with any static HTTP server, for example `python3 -m http.server 3000 --directory apps/one-life/dist`. Generated fixtures are rebuilt from the engine, never hand-authored outcome panels.

## What works

- Six differently statted recruits, four active seats, a fixed 110-gold purse, finite merchant stock, paid hiring/shopping/equipment/rest, and meaningful formation ordering.
- Independently derived floor and loot seed streams. The twenty floors have different enemies, scaled statistics, branching exploration, traps, one-time caches and fountains. Unseen room contents and the seed are absent from observations.
- Turn-based attack, guard, healing, magic and consumables; round-based enemy retaliation, mana and armor, XP/level gains, permanent member deaths and an irreversible full wipe.
- Bosses at 5/10/15/20: Bone Warden (front two), Glass Seer (rear two), Ash Regent (party-wide), and Last Gate (front two plus mana drain). Each telegraphs its special attack and alternates with recovery. After nonfinal bosses, return to town for paid rest, remaining recruits and a material sell/craft choice; continue into the next region. Floor 20 ends the life. No dead character can be re-hired.
- A pure engine, provider-neutral structured-decision interface, observation-only offline heuristic/random policies, frozen scripts, canonical pre/action/post audit and trusted action replay grading.
- A separate Worker with authenticated unranked run start, daily start quota and durable chunked audit storage. Public replay is an observation-only projection; private audit requires authentication. There is no tactical action endpoint.

## Architecture

- `src/engine.ts`: deterministic rules and hidden state. Only `observe()` crosses the controller boundary.
- `src/runner.ts`: controller adapter, budgets, outcomes, canonical events, verifier and public projection. The injected structured adapter is contract-tested with fixtures; no real provider adapter is claimed validated.
- `src/main.tsx`, `src/style.css`: responsive spectator UI using the repository's shared Button/Card primitives, locally hosted fonts and two themes.
- `worker/index.ts`, `wrangler.jsonc`: independent Worker and Durable Objects. No change to root Worker routes/bindings or the portfolio agent's tools.
- `eval/`: frozen protocol/manifest, baseline calibration, seed-level paired comparison, one-seed-per-task Harbor/Pier export, external driver, no-network containers and a shared grading implementation in separate verifiers.
- `test/`: mechanics, irreversibility, hidden information, replay forgery, budgets/faults, frozen boundaries, public UI and Worker integration.

## Worker locally

Build the spectator first. Put a **local-only** value of at least 24 characters in ignored `apps/one-life/.dev.vars` as `RUN_START_TOKEN=...`, then run `npm run dungeon:worker` (port 3001). Keep the token on the operator side, not in the browser. `POST /api/runs` accepts only `{ "scenario": "lantern-01" }` and a Bearer token. The response returns a run ID; `/?run=<id>` on this Worker loads its public replay. `GET /api/runs/<id>/audit` also requires the operator token. The local integration test uses a plainly labelled non-production fixture token; see `test/worker.integration.mjs`.

For integration verification with that local fixture token:

```sh
DUNGEON_API_URL=http://127.0.0.1:3001 node --test apps/one-life/test/worker.integration.mjs
```

There are no active held-out seeds and no real model rankings. See [evaluation protocol](eval/PROTOCOL.md), [verification](VERIFICATION.md), and [deployment handoff](DEPLOYMENT.md).

## Reproduce the runner smoke

Requires Docker, Python 3.12+, Node 24.22.3 and the pinned image in Docker's local cache. Package/image downloads are setup operations; the trial containers have no network. Use separate Python virtual environments because the runners have different dependency graphs:

```sh
python3 -m venv /tmp/one-life-harbor-venv
/tmp/one-life-harbor-venv/bin/pip install harbor==0.27.0
python3 -m venv /tmp/one-life-pier-venv
/tmp/one-life-pier-venv/bin/pip install datacurve-pier==0.3.1
docker pull node:24.22.3-slim@sha256:873f586f3794f52281bd039bf02c048a0be08fde619338f9941bad1eb6b34530
PATH=/tmp/one-life-harbor-venv/bin:$PATH sh apps/one-life/eval/run-smoke.sh harbor harbor-review
PATH=/tmp/one-life-pier-venv/bin:$PATH sh apps/one-life/eval/run-smoke.sh pier pier-review
python3 apps/one-life/eval/compare-runners.py /tmp/one-life-smoke-jobs/harbor-review /tmp/one-life-smoke-jobs/pier-review
```

Choose fresh job names on later runs; retain failed infrastructure attempts. `run-smoke.sh` returns the actual CLI exit status. The two final verified runs used explicit separate verifier containers with read-only trusted canonical receipts. The custom provider checks `network=none`; no model receives Docker or shell access. This is an offline external-driver smoke, not evidence that a stock shell agent is safe for ranked play. See the checked-in [equivalence receipt](eval/evidence/runner-equivalence.json) and [protocol](eval/PROTOCOL.md).

## Protocol versions and old replays

Current engine `one-life/0.2.0`, content `four-regions/2`, replay/public schemas `/2`, observation `/2`, prompt `/2`, and adapter IDs `/2` explicitly supersede the v1 slice. A trial configuration pins 5/10/15/20 floors and story/standard/veteran. Low-level defaults remain five-floor standard for existing mechanics tests; the app, Worker, canonical smoke and frozen experiment use 20-floor story with a 900-action budget.

`src/legacy/` preserves the exact v1 engine/runner from `77e3d4a`. The legacy verifier reproduces its 124-action final hash; v2 grading rejects v1/mixed manifests. `node --experimental-strip-types apps/one-life/eval/cli.ts legacy-verify old-replay.json trusted-scenario.json result.json` uses the archived verifier. Existing stored Worker audits retain their original engine and project through the matching public verifier. [Original verification](VERIFICATION-v1.md) and the original v1 ZIPs are retained separately.

`eval/cli.ts freeze-public-scripts` is an explicit developer operation that regenerates public correctness traces for all three difficulties. Do not run it as an experiment retry or silently change a frozen ranked configuration. Calibration consumes the frozen file and reports each difficulty separately; these scripts mirror a heuristic and are not independent capability evidence.

The portable builder embeds public replay fixtures, fonts, CSS and JavaScript into one HTML file and applies `connect-src none`. It works from `file://` and includes the conquest and defeat demonstrations. It contains no canonical audits, hidden seeds or backend. The original v1 portable HTML is delivered separately; its engine/protocol is not relabeled.
