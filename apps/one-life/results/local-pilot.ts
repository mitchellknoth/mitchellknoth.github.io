/** Explicit operator-only local collection; never imported by the browser or build. No hosted inference. */
import { readFileSync, writeFileSync } from "node:fs";
import { gzipSync } from "node:zlib";
import { createHash } from "node:crypto";
import { cpus } from "node:os";
import {
  runTrial,
  verifyReplay,
  structuredAdapter,
  InvalidDecision,
} from "../src/runner.ts";
import { stable } from "../src/engine.ts";
const root = import.meta.dirname;
const provenance = JSON.parse(readFileSync(process.argv[2], "utf8"));
const sha = (v: any) => createHash("sha256").update(v).digest("hex");
const config = {
  maxActions: 12,
  maxTokens: 100000,
  timeoutMs: 60000,
  totalFloors: 20 as const,
  difficulty: "story" as const,
};
const seeds = ["lantern-01", "lantern-02"];
const entries = [];
const name = process.argv[3],
  prefix = process.argv[4];
if (!name || !/^[a-z0-9-]+$/.test(prefix ?? ""))
  throw new Error(
    "Pass provenance JSON, model display name, and unique run prefix",
  );
for (const seed of seeds) {
  let first: number | undefined,
    startedAt = "",
    wait = 0,
    usage = { input: 0, output: 0 },
    spent = 0;
  const calls: any[] = [];
  const request = async (path: string, body: any) => {
    const before = performance.now();
    const remaining = 120000 - (before - first!);
    if (remaining <= 0)
      throw new Error("Local pilot total elapsed cap reached");
    let r: Response;
    try {
      r = await fetch("http://127.0.0.1:3010" + path, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(
          Math.max(1, Math.min(45000, Math.floor(remaining))),
        ),
      });
    } finally {
      wait += performance.now() - before;
    }
    const result = await r.json();
    if (!r.ok) throw new Error("Local inference transport failed: " + r.status);
    return result;
  };
  const inner = structuredAdapter(
    "model-local-llama-json/1",
    async ({ observation, prompt }) => {
      const messages = [
        { role: "system", content: prompt },
        { role: "user", content: JSON.stringify(observation) },
      ];
      const templated = await request("/apply-template", {
        messages,
        add_generation_prompt: true,
      });
      const tokenized = await request("/tokenize", {
        content: templated.prompt,
        add_special: true,
      });
      const input = tokenized.tokens.length;
      if (input + 128 > 8192 || spent + input + 128 > config.maxTokens)
        throw new InvalidDecision("Local preflight context/token cap");
      const response = await request("/completion", {
        prompt: templated.prompt,
        n_predict: 128,
        temperature: 0,
        seed: 42,
        cache_prompt: false,
        json_schema: {
          type: "object",
          additionalProperties: false,
          required: ["action"],
          properties: { action: { enum: observation.legalActions } },
        },
      });
      usage = {
        input: response.tokens_evaluated,
        output: response.tokens_predicted,
      };
      if (!Number.isInteger(usage.input) || !Number.isInteger(usage.output))
        throw new Error("Missing trusted local runtime token accounting");
      spent += usage.input + usage.output;
      calls.push({
        observationSha256: sha(stable(observation)),
        inputTokens: usage.input,
        preflightTokens: input,
        outputTokens: usage.output,
        outputSha256: sha(response.content),
        stopType: response.stop_type,
      });
      if (response.stop_type === "limit")
        throw new InvalidDecision("Local generation output cap reached");
      return response.content;
    },
  );
  const adapter = {
    id: inner.id,
    async decide(o: any) {
      if (first === undefined) {
        first = performance.now();
        startedAt = new Date().toISOString();
      }
      const d = await inner.decide(o);
      return { ...d, usage };
    },
  };
  const replay = await runTrial(seed, adapter, config),
    end = performance.now(),
    finishedAt = new Date().toISOString();
  const verified = verifyReplay(replay, seed, config);
  const id = prefix + "-" + seed + "-pilot1",
    encoded = gzipSync(JSON.stringify(replay)),
    canonical = "receipts/" + id + ".json.gz";
  writeFileSync(root + "/" + canonical, encoded, { flag: "wx" });
  const clock = {
    schema: "one-life-host-life/1",
    measurementOrigin: "trusted-host",
    startBoundary: "first-decision",
    endBoundary: "trusted-terminal-outcome",
    adapter: adapter.id,
    canonicalSha256: sha(encoded),
    seed,
    config,
    modelId: provenance.model,
    revision: provenance.revision,
    outcome: replay.outcome,
    startedAt,
    finishedAt,
    monotonicStartMs: first,
    monotonicEndMs: end,
    elapsedMs: end - first!,
    providerWaitMs: wait,
    runtime: "llama.cpp b12898 a3f7cb2b9; Node " + process.version,
    hardware: cpus()[0].model + "; CPU only; 2 inference threads",
    modelArtifact: provenance,
    calls,
  };
  const clockPath = "receipts/" + id + "-clock.json",
    clockBytes = Buffer.from(JSON.stringify(clock, null, 2) + "\n");
  writeFileSync(root + "/" + clockPath, clockBytes, { flag: "wx" });
  entries.push({
    id,
    kind: "pilot",
    controller: {
      name,
      provider: "Local CPU · no hosted inference",
      modelId: provenance.model,
      revision: provenance.revision,
      effort: "not applicable",
      quantization: "Q4_K_M",
    },
    definition: {
      engine: replay.engine,
      content: replay.content,
      observation: "party-observation/2",
      prompt: "one-action-no-tools/2",
      adapter: adapter.id,
      harness: "local-llama-pilot/1 · llama.cpp b12898 · CPU 2 threads",
      seedSetId: "public-local-pilot-two-seeds/v1",
      seeds,
      repeatsPerSeed: 1,
      config,
      timingScope:
        "First controller decision to trusted terminal outcome; excludes startup, queue and replay playback",
      generation: {
        temperature: 0,
        seed: 42,
        contextTokens: 8192,
        maxOutputTokens: 128,
        lifeCapMs: 120000,
        transportDeadlineMs: 45000,
        legalActionGrammar: true,
      },
    },
    seed,
    repeat: 1,
    canonical,
    canonicalSha256: sha(encoded),
    clock: clockPath,
    clockSha256: sha(clockBytes),
    clockFormat: "host-life/1",
    measurementNote:
      "Actual local open-weight CPU inference. Lower 12-action pilot cap; not comparable to the 900-action baselines or a full benchmark life. Every accepted action selected by the model under a legal-action JSON grammar; no fallback. Inference transport wait measured separately; setup excluded.",
  });
  console.log(
    JSON.stringify({
      id,
      outcome: replay.outcome,
      actions: replay.events.length,
      summary: verified.summary,
      wallMs: clock.elapsedMs,
      tokens: replay.tokens,
      calls: calls.length,
    }),
  );
}
writeFileSync(process.argv[5], JSON.stringify(entries, null, 2) + "\n", {
  flag: "wx",
});
