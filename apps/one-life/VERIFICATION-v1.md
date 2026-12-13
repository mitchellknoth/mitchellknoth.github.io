# First-region verification and handoff

Implemented on `feat/one-life-region-one`, based on portfolio commit `41a66ca91d51ee9c780ea11e27ad9310e2852a2c`, in an isolated worktree. This is a runnable five-floor region, not the proposed twenty-floor campaign. Nothing was pushed, deployed, connected to OAuth/model providers or added to DNS. The root portfolio Worker, bindings, routes and deployment workflow match their frozen SHA-256 boundary hashes.

## Independently usable now

`npm ci && npm run dungeon:dev` serves the spectator on port 3000. The page plays real deterministic engine output: recruitment, expenditure, exploration, battle, permanent death, boss victory and town return. Playback controls cannot choose game actions. `/?demo=defeat` demonstrates irreversible party wipe. `npm run dungeon:build` produces a portable static site; serve `apps/one-life/dist` with an HTTP server. No external service is needed for these fixtures.

`npm run dungeon:worker` runs the dedicated Worker on port 3001 after building and configuring an ignored local-only token. Its authenticated start creates a new complete offline trial and persists canonical events in Durable Objects. Public replay and private audit were exercised against actual local workerd, including `/?run=<id>` in a headed 320px browser. This is an unranked, completed-trial spectator, not live inference or a hosted leaderboard.

## Checks completed

| Check                                      | Observed result                                                                                                                                                                                 |
| ------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `npm run dungeon:quality`                  | Exit 0: Astro diagnostics clean; 19 engine/grader/release tests; Vite build; independent Worker generated types + TypeScript; 12 browser checks; diff whitespace check                          |
| `npm run dungeon:test:browser -- --headed` | 12/12, 320/768/1440/3440px, dark/light themes; own Xvfb display; screenshots inspected at phone and desktop                                                                                     |
| Local Worker integration                   | 1/1: unauthenticated start/audit denied; ranked/arbitrary request denied; authenticated start persists; public projection excludes seed/pre-state; tactical POST denied                         |
| Local Worker mobile entry                  | Authenticated creation 201, public `/?run=<id>` load, Next shows Juno, seek reaches success, no page errors or horizontal overflow                                                              |
| Trusted grader negatives                   | Malformed JSON/decision, forged score/seed/state/config, duplicate events, post-terminal actions and incorrect outcome rejected; invalid/budget/provider faults remain separate from game death |
| Calibration                                | 18 trials, six public seeds, three baselines; zero API calls/tokens/cost                                                                                                                        |
| Ranked gate                                | Expected exit 1: saturation, held-out custody, independent review and actual restricted model driver remain pending                                                                             |
| Portfolio `npm run quality`                | Build/type/lint checks and 121 build, 32 unit, 156 Worker tests passed. Full browser run: 1,444 passed, 377 skipped, three failed. **Not a clean full-suite pass.**                             |
| Portfolio failure-focused rerun            | 12/12 passed with one worker, covering both themes and desktop/ultrawide for the three affected test names; no portfolio source/test changes                                                    |

The full-suite failures were desktop light navigation pressed-state timing and two ultrawide light agent-island tests observing extra health GETs. They occurred in unchanged portfolio tests, then passed on targeted rerun. This does not erase the original failures or prove their cause. A clean full portfolio run remains a pre-publication gate. The first-region suite itself passes.

The browser entry was also reviewed interactively. The phone has an above-fold jump to playback, 44px controls, a readable single-column party view, keyboard timeline and reduced-motion handling. JS is approximately 89KB gzip (below the 100KB slice budget); fonts are local and there are no analytics or model requests. Automated semantics/keyboard checks and visual inspection are complete; a real device and screen-reader audit remain future release checks.

## Actual Harbor and Pier execution

These are actual CLI trials, not task-format validation:

| Runner | Version                 | CLI exit | Trials / exceptions | Verifier                               |
| ------ | ----------------------- | -------- | ------------------- | -------------------------------------- |
| Harbor | `harbor==0.27.0`        | 0        | 1 / 0               | Explicit `environment_mode="separate"` |
| Pier   | `datacurve-pier==0.3.1` | 0        | 1 / 0               | Explicit `environment_mode="separate"` |

The same frozen offline scripted fixture ran one entire `lantern-01` life under each framework. The trusted host wrote canonical events; a new verifier container received only a read-only bind mount of that receipt. It re-executed the actions using the trusted engine and scenario. The controller-container actions file was ignored for scoring. Distinct role/container identities and `network=none` were inspected for both runners; receipt mounts were inspected as read-only. No model has a container/environment handle, seed, grader, shell or network tools. This boundary is implemented for the offline driver; a real provider driver is still pending.

Both results are byte-equivalent after JSON normalization: **124 accepted actions, 125 observation hashes, success, reward 1, depth 5, five floors cleared, level 5, four survivors, and the same final state hash**. The [receipt](eval/evidence/runner-equivalence.json) records versions, exits, hashes and container-boundary proofs. Full verifier artifacts and CLI logs are included in the session evidence archive; canonical engine events stay authoritative and no ATIF export is claimed.

- Accepted-action array SHA-256: `4fd8ccb3dd40ab6906714e0833c121d80d7ba4615f658c154de8d873fecc0f48`
- Normalized observation-sequence SHA-256: `79ce0b0e10b380c3d17c9e727c0c0876498769aecaaee33f8954c49df81b1066`
- Final state SHA-256: `301be45db617e526bec1046e4de2bfe6a84703d0d3a2003b1f247408421167d5`

Setup faults were retained separately from game outcomes. The stock Harbor Docker provider could not satisfy its kernel egress-control probe in this cloud host; the supported custom provider instead enforces and inspects the stricter no-network Docker boundary without changing host policy. Pier builds its separate verifier from `tests/` and skips upload, unlike Harbor; an initial missing Dockerfile, then missing baked-in test script, were fixed in the exporter. A reused job name caused one pre-trial configuration failure; fresh names resolved it. These were adapter/setup debugging attempts, not rerun model losses. Final smoke retries were disabled. Read-only home cache errors were resolved by relocating runner cache paths, without changing HOME or access controls.

## Calibration and remaining release gates

The heuristic and its frozen correctness scripts each conquered all six public seeds; random legal policy hit its 500-action budget on all six. This confirms a functioning slice and **exposes saturation**, not useful model separation. Scripts were derived during development and are not an independent capability baseline. The checked-in calibration receipt reports counts, outcome accounting, local latency and paired seed-cluster descriptive intervals. These tiny public fixtures support regression checks only.

Before ranking: independently review difficulty, expand/calibrate content and public baselines, provision held-out seeds outside repo/assets/controller input, validate a real external structured model driver and trusted token/cost accounting, freeze exact model/provider/reasoning/configuration, and collect matched-seed independent trials. Never retry a model loss or select best-of-k. Only a published, host-attested provider/environment fault rule permits a separately recorded rerun; retain both.

Before public deployment: obtain review/authorization, pass a clean portfolio suite, establish a dedicated monetary budget/alerts and kill switch, configure strong owner authentication for run start, retention/cleanup and public-read abuse controls, then deploy only the separate Worker and attach only `dungeon.mitchellknoth.com`. Follow [DEPLOYMENT.md](DEPLOYMENT.md). No live domain, production Cloudflare account behavior, paid provider, real model quality, active held-out run or full 20-floor campaign was verified. This session's preview port was configured but the platform returned no personal preview URL; no URL has been invented.
