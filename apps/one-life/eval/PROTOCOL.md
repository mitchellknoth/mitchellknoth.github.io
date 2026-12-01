# One Life evaluation protocol v2

This release is an unranked, 20-floor development campaign. The engine and canonical trace are independent of Harbor/Pier. A trial is one fresh party on one seed, from town through conquest, irreversible wipe, invalid action, provider outage, decision timeout or a frozen budget limit. Neither a turn nor a floor is a separate task. The fictional dungeon is not a code-execution sandbox.

## Trusted boundary

The engine owns state and legal transitions. A controller receives a cloned observation and chooses one exact legal action. It receives no shell, network tools, state handle, seed, hidden rooms, grader or write access to the rules. The injected structured adapter has a tested JSON contract; no paid model/provider adapter is configured or claimed tested. Public UI controls only replay playback. In a future ranked track, run start must remain authenticated and a single external model driver controls all party decisions; a CLI agent with shell belongs to a separately labelled division.

The verifier replays submitted actions through its trusted engine and scenario, then derives conquest, floors cleared, maximum achieved depth, level and outcome. Model-authored rewards, snapshots and scores are never authoritative. Canonical internal events carry pre-state, action and post-state with engine/content version. Full audit is authenticated; public replays contain only observation/action projections and no chain-of-thought. A replay rewind is not a second life.

## Freeze before each experiment

`manifest.json` pins engine/content, source hashes, observation/prompt/adapter, public seed-set ID, exact offline model/provider/reasoning identity, action/token/deadline budgets, repeats and retry policy. Change the manifest version for a new configuration; never silently overwrite a ranked experiment. Actual provider model/reasoning, sampling parameters, SDK, token accounting and pricing must be frozen before a real model trial is rankable. Current provider is `none`, model `offline-policy`, reasoning `none`; cost is $0, with zero API calls.

Public seeds and recorded scripts are development fixtures. **No held-out seeds exist in the repository, app assets or controller input.** Provision a separate, access-controlled seed registry outside this repository for ranking; publish only its seed-set ID/commitment. Use unique trial IDs and commit the scenario/configuration before execution. Do not expose active held-out replays or seeds/maps. This custody workflow is pending and ranking stays disabled.

## Trials and faults

Use the same matched seed set for each controller. Repeats are separately reported independent trials; retain every attempt. Never select the best of k or restart a loss. An invalid action or action/token-budget exhaustion is an agent outcome, not death and not a free rerun. Only a host-attested environment/provider failure permits one separately recorded rerun under the identical configuration; retain both records and the receipt. A model claiming outage is not a receipt. No retry is automatic in these scripts (`--max-retries 0`). A full wipe locks that trial even if recruits remain.

The verifier emits `reward.txt`, `reward.json`, and `result.json`. Reward is cleared floors / configured campaign length for completed game outcomes; invalid, outage and budget outcomes receive 0. Publish separate conquest rate, depth, cleared floors, attained level, survivors and outcome counts, so a partial run and infrastructure fault do not disappear into a mean reward. Token/cost fields require trusted provider usage; do not infer token use from response length. The offline fixtures use no tokens/cost. Latency is measured per full trial and runner overhead separately.

## Calibration and release gates

Run `npm run dungeon:test` for economics, deterministic replay, hidden information, malformed actions, forged scores/states, duplicates, post-terminal events, budget/outage separation, boss progression and irreversible defeat. Browser tests cover the real entry, next event, seek, rewind, boss telegraph, viewport overflow, keyboard controls, both themes and reduced motion. Worker integration checks authenticated start, durable audit/readback and rejection of tactical mutation.

`node --experimental-strip-types apps/one-life/eval/cli.ts calibrate` compares random legal, a simple observation-only heuristic and frozen known-good scripts on six public seeds at story/standard/veteran (54 separate trials). The recorded scripts are difficulty-specific correctness fixtures derived during development, **not an independently designed policy or a model capability claim**. Story and standard saturate the heuristic (6/6 conquests each); veteran produces six heuristic wipes. Random trials hit the action budget on all story/standard seeds; veteran has one wipe and five budget outcomes. This polarization remains a calibration limitation. These are regression signals only. `npm run dungeon:rank-gate` intentionally fails while saturation, held-out custody, independent difficulty review or real restricted-driver evidence is missing.

`compare.ts` reports paired mean differences for conquest, floors cleared and level, with a deterministic 5,000-draw seed-cluster percentile bootstrap. With repeats, aggregate within each seed/controller first, then resample seed clusters. Publish paired seed and trial counts; do not treat actions as independent samples. Tiny public deterministic fixtures do not support generalization to models, and degenerate intervals under saturation are not evidence of certainty. Expand held-out difficulty and repeat stochastic controllers before ranking.

## Harbor and Pier

Pinned package versions: Harbor 0.27.0; datacurve-pier 0.3.1. `export-tasks.py` emits one full-expedition task per public seed. `external_agent.py` runs the frozen offline scripted fixture on the host; the framework never exposes its environment handle to that policy. Both runners explicitly set `verifier.environment_mode="separate"`. A fresh no-network verifier container receives a read-only bind mount of `canonical.json` written by the trusted host engine; that receipt is never uploaded or mounted into the controller container. Both use the same trusted Node trace verifier, not separate scoring logic. It recomputes transitions and hashes normalized observations, accepted actions, terminal reason and final state. The controller-container action submission is ignored by this verifier. Canonical engine events remain authoritative; no ATIF export is claimed.

Task containers request no Internet. A stock CLI agent is unsafe for the intended ranked division even if a task folder contains the trusted verifier: it could inspect or modify files. These tasks are explicitly external-driver/unranked smoke tests. The minimal custom Docker provider creates and inspects `network=none` on both agent and verifier containers, with a distinct container per role. It checks the receipt mount is read-only. The offline host driver can run without network or credentials; downloading pinned packages/images during setup is separate from a trial. Runner capability failures must be reported, not resolved by relaxing network policy. `framework_cli.py` relocates local cache files only because this cloud session's home directory is read-only.

## References and application

Anthropic's [Demystifying evals for AI agents](https://www.anthropic.com/research/demystifying-evals-for-ai-agents) motivates whole-trial outcome grading, calibrated baselines and transcript inspection. OpenAI's [Separating signal from noise in coding evaluations](https://openai.com/index/separating-signal-from-noise-coding-evaluations/) motivates negative cases and checking that failures reflect the specified task rather than a brittle grader. NIST's [statistical evaluation guidance](https://www.nist.gov/news-events/news/2026/02/new-report-expanding-ai-evaluation-toolbox-statistical-models) motivates explicit estimands, matched sampling and uncertainty limits. These are design influences, not certification or validation of this benchmark.

Framework sources: [Harbor](https://github.com/harbor-framework/harbor), [Pier](https://github.com/datacurve-ai/pier). Actual installed-run evidence and unresolved runtime limitations are recorded in `VERIFICATION.md`.

## Campaign v2 contract

Engine `one-life/0.2.0`, content `four-regions/2`, canonical/public schema `/2`, observation `/2`, prompt `/2` and adapter `/2` are explicit protocol boundaries. The canonical smoke freezes a 20-floor story run, 900 accepted actions maximum, 100,000 token ceiling, and 10-second decision deadline. The trusted config carries campaign length and difficulty; no client can override the Worker start config. The low-level default five-floor standard test is a different frozen configuration, never pooled into the campaign experiment.

Bosses at floors 5/10/15/20 have front-two, rear-two, party-wide, and front-two/mana-drain telegraphs respectively. Nonfinal region clears open town once. Supply grants are recorded in state and cannot repeat; equipment replaces its slot bonus; dead members and cleared floors cannot be reset. Final-floor victory ends the life immediately. The public observation exposes tuning and achieved boss clears, never the hidden seed/map.

The exact v1 engine/runner is archived under `src/legacy/`. Its verifier reproduces the original final hash. New grading rejects mixed versions. Old stored audits are projected with their original verifier; do not relabel v1 scores as v2 campaign scores.

`fake-exercise` exercises the same structured adapter with an offline JSON fixture provider: 441 legal decisions complete the frozen story campaign. Malformed JSON and action batches are invalid-action outcomes; simulated provider failure is an outage, and the host deadline is a separate `provider_timeout` outcome. A timeout alone does not attest an environment/provider fault or authorize a rerun. The provider receives exactly observation, schema and prompt, with no tools or mutable state handle. This verifies the boundary contract only; no real provider SDK, rate limits, trusted usage receipts, stochastic model behavior or network isolation of a live provider process has been validated.

Report `provider_timeout`, `provider_outage`, `invalid_action`, `budget_exhausted`, `party_wipe` and `success` separately. The first four receive reward zero. No deadline or provider retry is automatic. A model loss is never rerun.
