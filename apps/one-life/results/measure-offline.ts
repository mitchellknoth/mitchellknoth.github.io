/** Offline, real host measurements. No generated score is accepted without trusted replay verification. */
import { readFileSync, writeFileSync, rmSync, mkdirSync } from "node:fs";
import { resolve } from "node:path";
import { createHash } from "node:crypto";
import { gzipSync } from "node:zlib";
import { cpus } from "node:os";
import {
  runTrial,
  verifyReplay,
  heuristicAdapter,
  randomAdapter,
  scriptedAdapter,
  type Adapter,
} from "../src/runner.ts";
const root = import.meta.dirname,
  sha = (b: Uint8Array) => createHash("sha256").update(b).digest("hex");
const scripts = JSON.parse(
  readFileSync(resolve(root, "../eval/scripted-public.json"), "utf8"),
);
const config = {
    maxActions: 900,
    maxTokens: 100000,
    timeoutMs: 10000,
    totalFloors: 20 as const,
    difficulty: "story" as const,
  },
  seeds = ["lantern-01", "lantern-02"];
const entries = [];
mkdirSync(resolve(root, "receipts"), { recursive: true });
for (const id of ["scripted", "heuristic", "random"])
  for (const seed of seeds) {
    const delegate =
      id === "scripted"
        ? scriptedAdapter(scripts.story[seed])
        : id === "heuristic"
          ? heuristicAdapter
          : randomAdapter(42);
    let first: number | undefined,
      startedAt = "";
    const adapter: Adapter = {
      id: delegate.id,
      decide(o) {
        if (first === undefined) {
          first = performance.now();
          startedAt = new Date().toISOString();
        }
        return delegate.decide(o);
      },
    };
    const r = await runTrial(seed, adapter, config),
      ended = performance.now(),
      finishedAt = new Date().toISOString();
    verifyReplay(r, seed, config);
    const runId = `${id}-${seed}-v2`,
      canonical = `receipts/${runId}.json.gz`,
      encoded = gzipSync(JSON.stringify(r));
    writeFileSync(resolve(root, canonical), encoded);
    const revision = delegate.id,
      clock = {
        schema: "one-life-host-life/1",
        measurementOrigin: "trusted-host",
        startBoundary: "first-decision",
        endBoundary: "trusted-terminal-outcome",
        adapter: r.adapter,
        canonicalSha256: sha(encoded),
        seed,
        config,
        modelId: null,
        revision,
        outcome: r.outcome,
        startedAt,
        finishedAt,
        monotonicStartMs: first!,
        monotonicEndMs: ended,
        elapsedMs: ended - first!,
        providerWaitMs: null,
        runtime: process.version,
        hardware: cpus()[0]?.model ?? "not recorded",
      };
    const clockPath = `receipts/${runId}-clock.json`,
      clockBytes = Buffer.from(JSON.stringify(clock, null, 2) + "\n");
    writeFileSync(resolve(root, clockPath), clockBytes);
    entries.push({
      id: runId,
      kind: "baseline",
      controller: {
        name:
          id === "scripted"
            ? "Scripted reference"
            : id === "heuristic"
              ? "Heuristic policy"
              : "Random legal policy",
        provider: "None (offline policy)",
        modelId: null,
        revision,
        effort: "not applicable",
        quantization: null,
      },
      definition: {
        engine: r.engine,
        content: r.content,
        observation: "party-observation/2",
        prompt: "one-action-no-tools/2",
        adapter: r.adapter,
        harness: `monotonic-local/1 · Node ${process.version}`,
        seedSetId: "public-baselines-two-seeds/v1",
        seeds,
        repeatsPerSeed: 1,
        config,
        timingScope:
          "First controller decision to trusted terminal outcome; excludes startup, queue and replay playback",
        generation: null,
      },
      seed,
      repeat: 1,
      canonical,
      canonicalSha256: sha(encoded),
      clock: clockPath,
      clockSha256: sha(clockBytes),
      clockFormat: "host-life/1",
      measurementNote:
        "Actual offline controller decisions, measured with the host monotonic clock. No model inference or provider calls.",
    });
    console.log(runId, r.outcome, clock.elapsedMs.toFixed(2) + " ms");
  }
const manifest = {
  schema: "one-life-reviewed-ingestion/1",
  rankingEnabled: false,
  sourceSnapshot: "b5d91d34c4b87563827f0b32529fc2f06bedb8bf",
  expectedEngineSha256: sha(readFileSync(resolve(root, "../src/engine.ts"))),
  expectedRunnerSha256: sha(readFileSync(resolve(root, "../src/runner.ts"))),
  measurementHarnessSha256: sha(readFileSync(import.meta.filename)),
  publicPanels: { "public-baselines-two-seeds/v1": seeds },
  entries,
};
writeFileSync(
  resolve(root, "reviewed-manifest.json"),
  JSON.stringify(manifest, null, 2) + "\n",
);
