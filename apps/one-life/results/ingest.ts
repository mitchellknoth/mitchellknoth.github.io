import { createHash } from "node:crypto";
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { resolve } from "node:path";
import { gunzipSync } from "node:zlib";
import { verifyReplay, publicReplay, type Replay } from "../src/runner.ts";
import { stable } from "../src/engine.ts";
import {
  validateResults,
  type Controller,
  type Definition,
  type PublicRun,
  type Results,
} from "./data.ts";
const sha = (v: Uint8Array | string) =>
  createHash("sha256").update(v).digest("hex");
export type ReviewedEntry = {
  id: string;
  kind: "baseline" | "pilot";
  controller: Controller;
  definition: Definition;
  seed: string;
  repeat: number;
  canonical: string;
  canonicalSha256: string;
  clock: string;
  clockSha256: string;
  clockFormat: "framework-job/1" | "local-life/1" | "host-life/1";
  measurementNote: string;
  synthetic?: boolean;
};
export type ReviewedManifest = {
  schema: string;
  rankingEnabled: false;
  sourceSnapshot: string;
  expectedEngineSha256: string;
  expectedRunnerSha256: string;
  entries: ReviewedEntry[];
  publicPanels: Record<string, string[]>;
};
export function ingest(
  manifest: ReviewedManifest,
  read: (path: string) => Uint8Array,
  sourceHashes: { engine: string; runner: string },
) {
  if (
    manifest.schema !== "one-life-reviewed-ingestion/1" ||
    manifest.rankingEnabled !== false ||
    manifest.expectedEngineSha256 !== sourceHashes.engine ||
    manifest.expectedRunnerSha256 !== sourceHashes.runner ||
    !Array.isArray(manifest.entries)
  )
    throw new Error("Unreviewed source, schema or ranking state");
  const runs: PublicRun[] = [],
    replays: Record<string, unknown> = {};
  const bytes = (path: string, expected: string) => {
    if (
      !/^receipts\/[a-z0-9.-]+$/.test(path) ||
      !/^[a-f0-9]{64}$/.test(expected)
    )
      throw new Error("Invalid receipt path/hash");
    const b = read(path);
    if (sha(b) !== expected) throw new Error("Receipt hash mismatch");
    return b;
  };
  for (const entry of manifest.entries) {
    if (
      !manifest.publicPanels ||
      stable(manifest.publicPanels[entry.definition.seedSetId]) !==
        stable(entry.definition.seeds)
    )
      throw new Error("Seed panel is not explicitly public and reviewed");
    if (
      entry.synthetic ||
      !["baseline", "pilot"].includes(entry.kind) ||
      !entry.definition.seeds.includes(entry.seed) ||
      entry.definition.seeds.some((s) => !/^lantern-\d{2}$/.test(s))
    )
      throw new Error(
        "Only reviewed public development lives may be published",
      );
    if (
      (entry.kind === "baseline" &&
        !/^(scripted|offline-heuristic|random-legal)\//.test(
          entry.definition.adapter,
        )) ||
      (entry.kind === "pilot" && !/^model-/.test(entry.definition.adapter))
    )
      throw new Error("Baseline cannot be labeled as a model");
    const encoded = bytes(entry.canonical, entry.canonicalSha256),
      canonical = entry.canonical.endsWith(".gz")
        ? gunzipSync(encoded)
        : encoded;
    const r = JSON.parse(Buffer.from(canonical).toString()) as Replay;
    if (
      r.engine !== entry.definition.engine ||
      r.content !== entry.definition.content ||
      r.adapter !== entry.definition.adapter ||
      entry.definition.observation !== "party-observation/2" ||
      entry.definition.prompt !== "one-action-no-tools/2"
    )
      throw new Error("Harness/observation/adapter mismatch");
    const verified = verifyReplay(r, entry.seed, entry.definition.config);
    const clock = JSON.parse(
      Buffer.from(bytes(entry.clock, entry.clockSha256)).toString(),
    );
    let start: string,
      end: string,
      elapsed: number,
      providerWaitMs: number | null = null;
    if (
      entry.clockFormat !== "host-life/1" ||
      clock.schema !== "one-life-host-life/1" ||
      clock.measurementOrigin !== "trusted-host" ||
      clock.startBoundary !== "first-decision" ||
      clock.endBoundary !== "trusted-terminal-outcome" ||
      clock.adapter !== r.adapter ||
      clock.canonicalSha256 !== entry.canonicalSha256 ||
      clock.seed !== entry.seed ||
      stable(clock.config) !== stable(entry.definition.config) ||
      clock.modelId !== entry.controller.modelId ||
      clock.revision !== entry.controller.revision ||
      clock.outcome !== r.outcome
    )
      throw new Error("Invalid monotonic host measurement receipt");
    if (
      !Number.isFinite(clock.monotonicStartMs) ||
      !Number.isFinite(clock.monotonicEndMs) ||
      clock.monotonicEndMs < clock.monotonicStartMs ||
      Math.abs(
        clock.monotonicEndMs - clock.monotonicStartMs - clock.elapsedMs,
      ) > 0.001
    )
      throw new Error("Invalid monotonic interval");
    start = clock.startedAt;
    end = clock.finishedAt;
    elapsed = clock.elapsedMs;
    providerWaitMs = clock.providerWaitMs;
    const replay = publicReplay(r),
      replayId = sha(stable(replay)).slice(0, 12);
    replays[replayId] = replay;
    const cohort = sha(
      stable({ ...entry.definition, adapter: "party-action-surface/2" }),
    );
    runs.push({
      id: entry.id,
      kind: entry.kind,
      controller: entry.controller,
      definition: entry.definition,
      cohort,
      scenario: entry.seed,
      repeat: entry.repeat,
      outcome: r.outcome,
      conquest: verified.summary.conquest,
      deepestFloorCleared: verified.summary.floorsCleared,
      depthReached: verified.summary.depth,
      highestAdventurerLevel: verified.state.recruited.length
        ? verified.summary.level
        : 0,
      survivors: verified.summary.survivors,
      actions: r.events.length,
      wallMs: elapsed,
      providerWaitMs,
      startedAt: start,
      finishedAt: end,
      receiptSha256: entry.canonicalSha256,
      finalStateSha256: sha(stable(verified.state)),
      replayId,
      note: entry.measurementNote,
    });
  }
  const groups = new Map<string, PublicRun[]>();
  for (const r of runs) {
    const key = stable([r.kind, r.controller, r.cohort]);
    groups.set(key, [...(groups.get(key) ?? []), r]);
  }
  for (const group of groups.values()) {
    const definition = group[0].definition,
      expected = definition.seeds.flatMap((seed) =>
        Array.from(
          { length: definition.repeatsPerSeed },
          (_, i) => `${seed}/${i + 1}`,
        ),
      ),
      actual = group.map((r) => `${r.scenario}/${r.repeat}`);
    if (
      new Set(expected).size !== expected.length ||
      new Set(actual).size !== actual.length ||
      stable([...expected].sort()) !== stable([...actual].sort())
    )
      throw new Error("Incomplete or duplicated matched seed panel");
  }
  const results: Results = {
    schema: "one-life-results/1",
    methodologyVersion: "one-life-results-method/1",
    rankingEnabled: false,
    ranked: [],
    runs,
  };
  return { results: validateResults(results), replays };
}
if (process.argv[1]?.endsWith("/results/ingest.ts")) {
  const root = resolve(import.meta.dirname),
    manifest = JSON.parse(
      readFileSync(resolve(root, "reviewed-manifest.json"), "utf8"),
    );
  const data = ingest(manifest, (p) => readFileSync(resolve(root, p)), {
    engine: sha(readFileSync(resolve(root, "../src/engine.ts"))),
    runner: sha(readFileSync(resolve(root, "../src/runner.ts"))),
  });
  const out = resolve(root, "../generated/public");
  mkdirSync(out, { recursive: true });
  writeFileSync(
    resolve(out, "results.json"),
    JSON.stringify(data.results, null, 2) + "\n",
  );
  for (const [id, replay] of Object.entries(data.replays))
    writeFileSync(
      resolve(out, `replay-${id}.json`),
      JSON.stringify(replay) + "\n",
    );
  console.log(
    `Validated ${data.results.runs.length} measured lives; zero ranked results. Only public projections emitted.`,
  );
}
