# Dedicated Worker handoff — dungeon.mitchellknoth.com

Nothing in this change deploys, modifies DNS, changes account settings or connects a model provider. These are future operator steps after review/authorization. The target is a **separate** Worker named `one-life-dungeon`; do not modify the portfolio's root `wrangler.jsonc`, domain, agent bindings or workflow.

## Before any public deployment

1. Review the local commit, four-region behavior, canonical replay, release checks and the unranked label. Re-run `npm run dungeon:quality` and the portfolio quality suite.
2. Set a dedicated operating budget: the app currently caps authenticated starts at 20/day, 900 actions/run and 100,000 accounted tokens/run; there is no inference provider and the offline policy costs $0 in API calls. These are application limits, **not a Cloudflare dollar cap**. Review the CPU limit (10 seconds), Durable Object writes/reads, retention, public replay traffic and account spending controls. Establish quota alerts and a tested disable/rollback procedure before opening public traffic. A model adapter would need its own spend enforcement and receipt-backed token accounting before use.
3. Use separate deployment credentials/environment scoped to the new Worker/resources as supported. Do not reuse a secret embedded in source, the local integration fixture token, or the portfolio agent's budget.
4. Generate and store a strong operator `RUN_START_TOKEN` using the new Worker's secret mechanism. Keep it out of browser bundles, Git, URLs and logs. For a future browser operator console, add owner authentication (for example an appropriately scoped Access application), rather than exposing a shared token to visitors.
5. Add audit retention/cleanup, public-read abuse controls and operational monitoring before treating the service as production ready. The campaign prototype persists audits and has a start quota, but does not yet expire Durable Object records or impose a hard monetary cap.

## Deployment sequence after authorization

From repository root:

```sh
npm ci
npm run dungeon:quality
# Authenticate the operator and select the intended Cloudflare account outside source.
npx wrangler secret put RUN_START_TOKEN --config apps/one-life/wrangler.jsonc
npx wrangler deploy --config apps/one-life/wrangler.jsonc
```

The checked-in config intentionally has no domain route, and disables workers.dev and preview URLs. Attach **only** `dungeon.mitchellknoth.com` to **one-life-dungeon** as a Worker Custom Domain, after confirming the zone and any existing record. Do not change the apex, www or portfolio routing. A later reviewed config may declare that custom domain in this app's config; it must never be added to the root portfolio Worker.

Verify the deployed exact version through `/`, `/demo.json`, `/?demo=defeat`, and a separately authenticated `POST /api/runs`, then the returned public replay and protected audit. Unauthenticated starts must fail, arbitrary/ranked scenario requests must fail, the daily quota must fail closed, and client-supplied tactical actions must not be accepted. Inspect a real mobile device and a keyboard/screen-reader flow.

Keep `RANKED_ENABLED=false`. The implementation rejects ranked/custom-seed starts regardless of this variable; changing the variable alone does not enable ranking. Public completed replays expose no hidden state, seed or private reasoning. Real ranked runs require an access-controlled held-out registry, immutable experiment identity/configuration, calibrated difficulty, trusted usage/cost accounting, a restricted model driver and the ranking gates in `eval/PROTOCOL.md`.

Rollback only the new Worker version or detach its custom domain. The existing portfolio remains independently served. The static spectator can still be served locally if the run service is disabled.
