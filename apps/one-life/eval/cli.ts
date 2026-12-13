import { fakeProvider } from "../src/fake-provider.ts";
import { gradeCanonicalReplay } from "./trace-grade.ts";
import { pairedComparison } from "./compare.ts";
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { resolve, dirname } from "node:path";
import {
  createState,
  step,
  ENGINE_VERSION,
  type Difficulty,
} from "../src/engine.ts";
import {
  runTrial,
  heuristicAdapter,
  randomAdapter,
  scriptedAdapter,
  verifyReplay,
  publicReplay,
  summary,
  CONTENT_VERSION,
  type Replay,
} from "../src/runner.ts";
const args = process.argv.slice(2),
  command = args.shift(),
  root = resolve(import.meta.dirname, "..");
const write = (path: string, data: unknown) => {
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, JSON.stringify(data, null, 2) + "\n");
};
const manifest = JSON.parse(
  readFileSync(resolve(import.meta.dirname, "manifest.json"), "utf8"),
);
if (command === "fixtures") {
  const r = await runTrial(
    manifest.publicSeeds[0],
    undefined,
    manifest.budgets,
  );
  write(resolve(root, "generated/known-good.json"), r);
  write(resolve(root, "generated/public/demo.json"), publicReplay(r));
  const defeat = await runTrial(manifest.publicSeeds[0], {
    id: "guard-only-defeat/1-unranked",
    decide: (o) => ({
      action:
        o.status === "town"
          ? o.party.length
            ? { type: "enter" }
            : { type: "recruit", actor: "juno" }
          : o.room?.id === "r0"
            ? { type: "move", room: "r1" }
            : { type: "guard", actor: "juno" },
    }),
  });
  write(resolve(root, "generated/defeat.json"), defeat);
  write(resolve(root, "generated/public/defeat.json"), publicReplay(defeat));
  console.log(
    `Public replay: ${r.events.length} events, ${r.outcome}. No seed/private state in browser artifact.`,
  );
} else if (command === "baseline") {
  const seed = args[0] ?? manifest.publicSeeds[0],
    path = args[1] ?? resolve(root, "generated/trial.json");
  const adapter =
    args[2] === "scripted"
      ? scriptedAdapter(
          JSON.parse(
            readFileSync(
              resolve(import.meta.dirname, "scripted-public.json"),
              "utf8",
            ),
          )[manifest.budgets.difficulty][seed],
        )
      : heuristicAdapter;
  const r = await runTrial(seed, adapter, manifest.budgets);
  write(path, r);
  console.log(JSON.stringify(verifyReplay(r, seed, r.config).summary));
} else if (command === "verify" || command === "legacy-verify") {
  const r = JSON.parse(readFileSync(args[0], "utf8")) as Replay,
    expectedSeed = JSON.parse(readFileSync(args[1], "utf8")).seed;
  const { verifyReplay: verifyLegacy } =
    await import("../src/legacy/runner.ts");
  const result =
    command === "legacy-verify"
      ? verifyLegacy(r as never, expectedSeed)
      : verifyReplay(r, expectedSeed, manifest.budgets);
  write(args[2], result.summary);
} else if (command === "grade-trace") {
  const replay = JSON.parse(readFileSync(args[0], "utf8")) as Replay;
  const scenario = JSON.parse(readFileSync(args[1], "utf8"));
  const result = gradeCanonicalReplay(replay, scenario.seed, manifest.budgets);
  const out = args[2];
  write(resolve(out, "reward.json"), { reward: result.reward });
  writeFileSync(resolve(out, "reward.txt"), String(result.reward));
  write(resolve(out, "result.json"), result);
  console.log(
    JSON.stringify({
      ...result,
      acceptedActions: result.acceptedActions.length,
      observationHashes: result.observationHashes.length,
    }),
  );
} else if (command === "grade-actions") {
  const out = args[2];
  let result;
  try {
    const submitted = JSON.parse(readFileSync(args[0], "utf8")),
      trusted = JSON.parse(readFileSync(args[1], "utf8"));
    if (
      !submitted ||
      Object.keys(submitted).join(",") !== "actions" ||
      !Array.isArray(submitted.actions) ||
      submitted.actions.length > manifest.budgets.maxActions
    )
      throw new Error("Malformed submission or forged score fields");
    let s = createState(trusted.seed, trusted.config ?? manifest.budgets);
    for (const a of submitted.actions) s = step(s, a);
    const outcome =
      s.status === "complete"
        ? "success"
        : s.status === "dead"
          ? "party_wipe"
          : submitted.actions.length === manifest.budgets.maxActions
            ? "budget_exhausted"
            : "invalid_action";
    result = summary(s, outcome);
  } catch (e) {
    result = {
      reward: 0,
      conquest: false,
      depth: 0,
      level: 1,
      floorsCleared: 0,
      outcome:
        e &&
        typeof e === "object" &&
        "code" in e &&
        ["ENOENT", "EACCES"].includes(String(e.code))
          ? "verifier_error"
          : "invalid_action",
      error: e instanceof Error ? e.message : String(e),
    };
  }
  write(resolve(out, "reward.json"), { reward: result.reward });
  writeFileSync(resolve(out, "reward.txt"), String(result.reward));
  write(resolve(out, "result.json"), {
    engine: ENGINE_VERSION,
    content: CONTENT_VERSION,
    ...result,
  });
  console.log(JSON.stringify(result));
} else if (command === "freeze-public-scripts") {
  const scripts: Record<string, Record<string, unknown>> = {};
  for (const difficulty of manifest.calibrationDifficulties) {
    scripts[difficulty] = {};
    for (const seed of manifest.publicSeeds) {
      const r = await runTrial(seed, heuristicAdapter, {
        ...manifest.budgets,
        difficulty,
      });
      scripts[difficulty][seed] = r.events.map((e) => e.action);
    }
  }
  write(resolve(root, "eval/scripted-public.json"), scripts);
  console.log(
    "Froze public correctness scripts for three difficulties; regenerate only for a versioned experiment.",
  );
} else if (command === "fake-exercise") {
  const fake = fakeProvider();
  const r = await runTrial(
    manifest.publicSeeds[0],
    fake.adapter,
    manifest.budgets,
  );
  const faults = [];
  for (const mode of ["malformed", "batch", "outage", "timeout"] as const) {
    const bad = await runTrial(
      manifest.publicSeeds[0],
      fakeProvider(mode).adapter,
      {
        ...manifest.budgets,
        timeoutMs: mode === "timeout" ? 5 : manifest.budgets.timeoutMs,
      },
    );
    faults.push({
      mode,
      outcome: bad.outcome,
      acceptedActions: bad.events.length,
    });
  }
  const receipt = {
    adapter: r.adapter,
    summary: verifyReplay(r, r.seed, r.config).summary,
    requests: fake.requests.length,
    requestKeys: [...new Set(fake.requests.map((q) => q.keys.join(",")))],
    tools: [],
    networkCalls: 0,
    providerCostUsd: 0,
    tokens: 0,
    faults,
  };
  write(resolve(root, "generated/fake-provider.json"), receipt);
  console.log(JSON.stringify(receipt));
} else if (command === "calibrate") {
  const scripts = JSON.parse(
    readFileSync(resolve(root, "eval/scripted-public.json"), "utf8"),
  );
  const rows: (ReturnType<typeof summary> & {
    seed: string;
    difficulty: Difficulty;
    baseline: string;
    latencyMs: number;
    tokens: number;
    costUsd: number;
  })[] = [];
  for (const difficulty of manifest.calibrationDifficulties)
    for (const seed of manifest.publicSeeds) {
      for (const [name, adapter] of [
        ["heuristic", heuristicAdapter],
        ["scripted", scriptedAdapter(scripts[difficulty][seed])],
        ["random", randomAdapter(42)],
      ] as const) {
        const start = performance.now(),
          r = await runTrial(seed, adapter, {
            ...manifest.budgets,
            difficulty,
          }),
          v = verifyReplay(r, seed, r.config);
        rows.push({
          seed,
          difficulty,
          baseline: name,
          ...v.summary,
          latencyMs: Math.round(performance.now() - start),
          tokens: r.tokens,
          costUsd: 0,
        });
      }
    }
  const byDifficulty = Object.fromEntries(
    manifest.calibrationDifficulties.map((difficulty: string) => {
      const group = rows.filter((r) => r.difficulty === difficulty);
      return [
        difficulty,
        {
          trialCount: group.length,
          seedCount: manifest.publicSeeds.length,
          outcomes: Object.fromEntries(
            ["heuristic", "scripted", "random"].map((baseline) => [
              baseline,
              group
                .filter((r) => r.baseline === baseline)
                .reduce((acc: Record<string, number>, r) => {
                  acc[r.outcome] = (acc[r.outcome] ?? 0) + 1;
                  return acc;
                }, {}),
            ]),
          ),
          comparison: pairedComparison(group, "heuristic", "random"),
        },
      ];
    }),
  );
  const saturated = rows
    .filter(
      (r) =>
        r.baseline === "heuristic" &&
        r.difficulty === manifest.budgets.difficulty,
    )
    .every((r) => r.conquest);
  write(resolve(root, "generated/calibration.json"), {
    manifest,
    trialCount: rows.length,
    rows,
    byDifficulty,
    heuristicSaturated: saturated,
    rankable: false,
    reason:
      "Public difficulty calibration only; no held-out or real model trials. Story is an unranked demonstration.",
  });
  console.log(
    JSON.stringify({
      trials: rows.length,
      heuristicSaturated: saturated,
      byDifficulty,
    }),
  );
} else {
  throw new Error(
    "Use fixtures, baseline [seed] [out] [scripted], verify replay trusted-seed result, grade-actions submission trusted-seed out-dir, or calibrate",
  );
}
