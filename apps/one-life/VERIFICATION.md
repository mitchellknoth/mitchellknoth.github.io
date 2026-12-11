# Campaign v2 verification and handoff

Continuation of local commit `77e3d4a` on `feat/one-life-region-one`; portfolio base `41a66ca91d51ee9c780ea11e27ad9310e2852a2c`. No push, PR, deployment, DNS change or paid model call was performed. Portfolio production routes, bindings and workflow retain their frozen hashes.

## Verified campaign behavior

The deterministic campaign now spans 20 named floors in four regions. Incremental 5/10/15/20-floor release gates complete one life and replay identical actions through the trusted engine. Bosses at 5/10/15/20 telegraph front-two, rear-two, party-wide, and front-two/mana-drain attacks. A mechanics test verifies actual damage and mana targets against each telegraph. Town follows nonfinal bosses; a once-only supply ledger, irreversible floor transitions, one-use rooms, finite recruits/stock and consumed materials prevent revival and resource farming. Paid upgrades replace equipment slot bonuses. Rest costs increase by region.

Engine `one-life/0.2.0`, content `four-regions/2`, replay/public/observation/prompt `/2` and adapter `/2` explicitly version the experiment. `src/legacy/` preserves v1 rules byte-for-byte and reproduces the original 124-action final hash. The new verifier rejects mixed manifests; stored v1 Worker audits retain their original projection. The former slice report is [archived separately](VERIFICATION-v1.md).

The app, local Worker and canonical smoke use 20-floor story, maximum 900 accepted actions, 100,000 accounted tokens and a 10-second decision timeout. Direct engine/mechanics defaults remain five-floor standard. These are distinct configurations; scores are never pooled between them. The UI and Worker are unranked and start accepts only six public scenarios with operator authentication.

## Evaluation evidence

Actual Harbor 0.27.0 and datacurve-pier 0.3.1 each ran the same frozen whole-campaign scripted life with `verifier.environment_mode="separate"`, no retries and CLI exit 0, zero exceptions. Both separate verifier containers had inspected `network=none` and a read-only mount of the trusted host canonical receipt; controller-container actions were ignored for grading. The same trusted engine recomputed every transition.

Both runners agreed on **441 accepted actions, 442 normalized observation hashes, success, depth/cleared floors 20, level 15, four survivors, reward 1 and the final state**. See [runner receipt](eval/evidence/runner-equivalence.json).

- Accepted-action array SHA-256: `2a4d69f22c1795936e56b5c6e4e2cbd8c0c8686323125e59bc8e37fcf284b3b9`
- Observation-sequence SHA-256: `da219082321a4df88072c295d27b0719f8feefbfd87125d983995269116f39a6`
- Final state SHA-256: `8fc0c5715144461b9966dfb70fc03bcdf4f7d1f7b8758bbbe9134eb47e76f536`

An initial v2 smoke stopped on a CLI configuration mismatch after generating its trace: the CLI accidentally verified the 20-floor trace with five-floor defaults. It was fixed to use the frozen config and covered by a subprocess test of the actual baseline/trace grader. Both initial exception receipts were retained as harness errors, not game deaths or discarded model losses. Framework CLI exit 0 alone is insufficient: the successful receipt also checks zero trial exceptions and completed trusted verifier artifacts.

Calibration: **54 independent offline trials**, six public seeds, three policies, three difficulties; zero API calls/tokens/cost. Story and standard each have six heuristic and six scripted conquests, with six random budget exhaustions. Veteran has six heuristic and six scripted wipes; random has one wipe and five budget exhaustions. Scripts were derived from the heuristic and are correctness fixtures, not independent ability evidence. Paired seed-cluster descriptive intervals and local latency are reported separately per difficulty in the [calibration receipt](eval/evidence/calibration-summary.json). Difficulty is still polarized and uncalibrated for model ranking.

The [fake-provider receipt](eval/evidence/fake-provider.json) exercises the restricted structured adapter for 441 legal JSON decisions. Its transport sees exactly observation/prompt/schema and no tools, seed or state handle. Malformed JSON and batches terminate as invalid actions; simulated provider failure is an outage, and a host decision deadline is a separately counted `provider_timeout`. Neither fault becomes a game death. A timeout alone does not authorize a rerun. No real provider, model quality, token billing or live network boundary is claimed tested. The executable no-rank gate returns exit 1 for saturation, missing held-out custody, actual restricted model driver validation and independent difficulty review.

## Release checks and local entry

| Check                              | Final result                                                                                                                                       |
| ---------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------- |
| `npm run dungeon:quality`          | Exit 0: clean Astro diagnostics; 29 engine/grader/release tests; Vite build; separate Worker types/TypeScript; 12 browser checks; whitespace check |
| Headed matrix                      | 12/12 at 320/768/1440/3440px in both themes; phone and desktop screenshots inspected                                                               |
| Actual local Worker integration    | 1/1; 20-floor v2 audit, authenticated starts/private audit, safe projection and tactical/ranked rejection                                          |
| Actual Worker phone entry          | 320px headed; authenticated 201, 441-event replay, final boss/telegraph, successful terminal seek, safe public replay download, no errors/overflow |
| Portable v1 and v2                 | `file://` phone playback, next recruit and conquest; v2 also defeat; zero network requests; original v1 remains separate                           |
| Harbor / Pier final protocol       | 1 trial each, zero exceptions, CLI exits 0; full canonical parity with separate no-network verifiers                                               |
| Calibration                        | 54 public offline trials, all outcomes retained; no paid/provider calls                                                                            |
| No-rank gate                       | Expected exit 1 with four explicit blockers                                                                                                        |
| Three broader portfolio test names | 60/60 repeated checks passed, both themes at desktop/ultrawide, two workers, five repeats                                                          |

The three original portfolio failures were not reproduced. No root portfolio test or production source was changed. Extra health GETs are consistent with an island remount/development reload (the health effect depends only on `enabled` and cleans up on remount); this is a hypothesis, not a proven cause. The pressed-state test samples computed translate immediately after mouse-down; an activation/render timing race is also plausible. The discovered shared Vite cache failure is directly evidenced for the dungeon blank page, but is not proven to explain those earlier three failures. The previous full suite still records 1,444 passes, 377 skips and three failures; focused repeat success does not turn it into a clean full-suite pass. A clean full portfolio run remains a publication gate.

During verification a resumed Vite process served a cached production React JSX runtime to development code (`jsxDEV is not a function`), resulting in a blank page. The dungeon shared the portfolio's dependency cache. Its cache is now isolated under ignored `generated/vite-cache`, and the stale task-owned server was restarted. No global cache or system service was changed. Root type checking also excludes generated task exports, while checking their original source; the task exporter carries its legacy dependencies explicitly.

## Delivery and operational boundaries

The immutable v1 spectator/source/evidence ZIPs and screenshot were prepared first and remain intact. Library batch saving failed before upload because the helper's app discovery returned HTTP 401. No Library IDs or native chat attachments were created. Google Drive fallback was denied by automatic approval review because that destination was not explicitly authorized/verified as owner-controlled; no upload occurred, and a specific private-Drive permission question is pending. These failures were not bypassed.

The platform confirms HTTP preview port 3000, but repeated environment status returns no URL; no forwarding/open-preview tool is offered. The portable static ZIP and single-file HTML are prepared for retrieval, but external retrieval remains blocked until an authorized delivery path works. Local Wrangler reports unauthenticated; the Cloudflare connection needs reauthentication. No credential was exposed or account changed. Do not claim a live or externally accessible preview.

Before publication: resolve owner delivery/authentication, pass a clean full portfolio suite, review difficulty, configure a dedicated budget/alerts/disable path, retention and abuse controls, and deploy only the separate Worker after explicit authorization. Before ranking, also establish held-out custody, a validated real restricted driver, frozen provider/model/reasoning and trusted usage/cost receipts, then collect matched-seed independent trials. See [deployment handoff](DEPLOYMENT.md) and [protocol](eval/PROTOCOL.md).
