export type Outcome =
  | "success"
  | "party_wipe"
  | "invalid_action"
  | "budget_exhausted"
  | "provider_outage"
  | "provider_timeout";
export type Controller = {
  name: string;
  provider: string;
  modelId: string | null;
  revision: string | null;
  effort: string | null;
  quantization: string | null;
};
export type Definition = {
  engine: string;
  content: string;
  observation: string;
  prompt: string;
  adapter: string;
  harness: string;
  seedSetId: string;
  seeds: string[];
  repeatsPerSeed: number;
  config: {
    maxActions: number;
    maxTokens: number;
    timeoutMs: number;
    totalFloors: 5 | 10 | 15 | 20;
    difficulty: "story" | "standard" | "veteran";
  };
  timingScope: string;
  generation: Record<string, string | number | boolean> | null;
};
export type PublicRun = {
  id: string;
  kind: "baseline" | "pilot";
  controller: Controller;
  definition: Definition;
  cohort: string;
  scenario: string;
  repeat: number;
  outcome: Outcome;
  conquest: boolean;
  deepestFloorCleared: number;
  depthReached: number;
  highestAdventurerLevel: number;
  survivors: number;
  actions: number;
  wallMs: number;
  startedAt: string;
  finishedAt: string;
  providerWaitMs: number | null;
  receiptSha256: string;
  finalStateSha256: string;
  replayId: string;
  note: string;
};
export type Results = {
  schema: "one-life-results/1";
  rankingEnabled: false;
  ranked: never[];
  runs: PublicRun[];
  methodologyVersion: "one-life-results-method/1";
};
const outcomes = [
  "success",
  "party_wipe",
  "invalid_action",
  "budget_exhausted",
  "provider_outage",
  "provider_timeout",
];
const string = (v: unknown) =>
  typeof v === "string" && v.length > 0 && v.length <= 300;
const integer = (v: unknown) => Number.isInteger(v) && Number(v) >= 0;
const exact = (v: object, keys: string[]) =>
  Object.keys(v).length === keys.length &&
  Object.keys(v).every((k) => keys.includes(k));
const canonical = (v: unknown): string =>
  Array.isArray(v)
    ? "[" + v.map(canonical).join(",") + "]"
    : v && typeof v === "object"
      ? "{" +
        Object.entries(v)
          .sort(([a], [b]) => a.localeCompare(b))
          .map(([k, x]) => JSON.stringify(k) + ":" + canonical(x))
          .join(",") +
        "}"
      : JSON.stringify(v);
/** Public data fails closed. No browser submission or model-authored score is accepted. */
export function validateResults(value: unknown): Results {
  if (!value || typeof value !== "object")
    throw new Error("Invalid results document");
  const d = value as Results;
  if (
    !exact(d, [
      "schema",
      "methodologyVersion",
      "rankingEnabled",
      "ranked",
      "runs",
    ])
  )
    throw new Error("Unknown results fields");
  if (
    d.schema !== "one-life-results/1" ||
    d.methodologyVersion !== "one-life-results-method/1" ||
    d.rankingEnabled !== false ||
    !Array.isArray(d.ranked) ||
    d.ranked.length ||
    !Array.isArray(d.runs)
  )
    throw new Error("Unsupported results or ranking state");
  const ids = new Set<string>();
  const cohorts = new Map<string, string>();
  for (const r of d.runs) {
    if (
      !r ||
      !exact(r, [
        "id",
        "kind",
        "controller",
        "definition",
        "cohort",
        "scenario",
        "repeat",
        "outcome",
        "conquest",
        "deepestFloorCleared",
        "depthReached",
        "highestAdventurerLevel",
        "survivors",
        "actions",
        "wallMs",
        "startedAt",
        "finishedAt",
        "providerWaitMs",
        "receiptSha256",
        "finalStateSha256",
        "replayId",
        "note",
      ])
    )
      throw new Error("Unknown run fields");
    if (
      !r ||
      !string(r.id) ||
      !/^[-a-z0-9]+$/.test(r.id) ||
      ids.has(r.id) ||
      !["baseline", "pilot"].includes(r.kind) ||
      !outcomes.includes(r.outcome)
    )
      throw new Error("Invalid or duplicate run");
    ids.add(r.id);
    if (
      !r.controller ||
      !string(r.controller.name) ||
      !string(r.controller.provider) ||
      !r.definition ||
      !Array.isArray(r.definition.seeds) ||
      !r.definition.seeds.length ||
      !r.definition.seeds.includes(r.scenario) ||
      !string(r.cohort)
    )
      throw new Error("Missing model or comparison identity");
    if (
      !exact(r.controller, [
        "name",
        "provider",
        "modelId",
        "revision",
        "effort",
        "quantization",
      ]) ||
      !exact(r.definition, [
        "engine",
        "content",
        "observation",
        "prompt",
        "adapter",
        "harness",
        "seedSetId",
        "seeds",
        "repeatsPerSeed",
        "config",
        "timingScope",
        "generation",
      ]) ||
      !Number.isInteger(r.definition.repeatsPerSeed) ||
      r.definition.repeatsPerSeed < 1 ||
      new Set(r.definition.seeds).size !== r.definition.seeds.length ||
      !r.definition.seeds.every(string)
    )
      throw new Error("Unknown controller/configuration fields");
    for (const field of [
      r.controller.revision,
      r.controller.effort,
      r.controller.quantization,
    ])
      if (field !== null && !string(field))
        throw new Error("Invalid model variant");
    if (
      ![
        r.definition.engine,
        r.definition.content,
        r.definition.observation,
        r.definition.prompt,
        r.definition.adapter,
        r.definition.harness,
        r.definition.seedSetId,
        r.definition.timingScope,
      ].every(string) ||
      typeof r.note !== "string" ||
      r.note.length > 2000 ||
      (r.definition.generation !== null &&
        (typeof r.definition.generation !== "object" ||
          Array.isArray(r.definition.generation) ||
          !Object.values(r.definition.generation).every(
            (v) =>
              typeof v === "string" ||
              typeof v === "boolean" ||
              (typeof v === "number" && Number.isFinite(v)),
          )))
    )
      throw new Error("Invalid methodology or generation definition");
    const identity = canonical({
      ...r.definition,
      adapter: "party-action-surface/2",
    });
    if (cohorts.has(r.cohort) && cohorts.get(r.cohort) !== identity)
      throw new Error("Mixed comparison configurations");
    cohorts.set(r.cohort, identity);
    const c = r.definition.config;
    if (
      !exact(c, [
        "maxActions",
        "maxTokens",
        "timeoutMs",
        "totalFloors",
        "difficulty",
      ])
    )
      throw new Error("Unknown budget fields");
    if (
      !c ||
      ![5, 10, 15, 20].includes(c.totalFloors) ||
      !["story", "standard", "veteran"].includes(c.difficulty) ||
      ![c.maxActions, c.maxTokens, c.timeoutMs].every(
        (n) => integer(n) && n > 0,
      )
    )
      throw new Error("Invalid budget or difficulty");
    if (
      ![
        r.deepestFloorCleared,
        r.depthReached,
        r.highestAdventurerLevel,
        r.survivors,
        r.actions,
        r.repeat,
      ].every(integer) ||
      r.highestAdventurerLevel < 1 ||
      r.survivors > 4 ||
      r.deepestFloorCleared > c.totalFloors ||
      r.depthReached > c.totalFloors ||
      r.actions > c.maxActions ||
      r.repeat < 1 ||
      r.repeat > r.definition.repeatsPerSeed
    )
      throw new Error("Invalid game result");
    if (
      r.conquest !== (r.outcome === "success") ||
      (r.conquest && r.deepestFloorCleared !== c.totalFloors) ||
      !Number.isFinite(r.wallMs) ||
      r.wallMs < 0 ||
      !Number.isFinite(Date.parse(r.startedAt)) ||
      !Number.isFinite(Date.parse(r.finishedAt)) ||
      (r.providerWaitMs !== null &&
        (!Number.isFinite(r.providerWaitMs) ||
          r.providerWaitMs < 0 ||
          r.providerWaitMs > r.wallMs))
    )
      throw new Error("Invalid outcome or measured duration");
    if (
      !/^[a-f0-9]{64}$/.test(r.receiptSha256) ||
      !/^[a-f0-9]{64}$/.test(r.finalStateSha256) ||
      !/^[a-f0-9]{12}$/.test(r.replayId)
    )
      throw new Error("Missing trusted provenance");
    if (
      (r.kind === "baseline" && r.controller.modelId !== null) ||
      (r.kind === "pilot" && !string(r.controller.modelId))
    )
      throw new Error("Baseline/model identity mismatch");
  }
  return d;
}
export const isFault = (r: PublicRun) =>
  ["provider_outage", "provider_timeout"].includes(r.outcome);
export function median(values: number[]): number | null {
  if (!values.length) return null;
  const a = [...values].sort((a, b) => a - b),
    m = Math.floor(a.length / 2);
  return a.length % 2 ? a[m] : (a[m - 1] + a[m]) / 2;
}
export function aggregate(runs: PublicRun[]) {
  const map = new Map<string, PublicRun[]>();
  for (const r of runs) {
    const key = canonical([r.kind, r.controller, r.cohort, r.definition]);
    map.set(key, [...(map.get(key) ?? []), r]);
  }
  return [...map.entries()].map(([id, rows]) => {
    const completed = rows.filter((r) => !isFault(r)),
      wins = completed.filter((r) => r.conquest).length;
    return {
      id,
      kind: rows[0].kind,
      controller: rows[0].controller,
      definition: rows[0].definition,
      cohort: rows[0].cohort,
      runs: rows,
      wins,
      completed: completed.length,
      faults: rows.length - completed.length,
      clearRate: completed.length ? wins / completed.length : null,
      deepestFloorCleared: Math.max(...rows.map((r) => r.deepestFloorCleared)),
      highestAdventurerLevel: Math.max(
        ...rows.map((r) => r.highestAdventurerLevel),
      ),
      medianMs: median(completed.map((r) => r.wallMs)),
    };
  });
}
export type ResultGroup = ReturnType<typeof aggregate>[number];
export function sortGroups(groups: ResultGroup[], sort: string) {
  return [...groups].sort((a, b) =>
    sort === "time"
      ? (a.medianMs ?? Infinity) - (b.medianMs ?? Infinity)
      : sort === "cleared"
        ? b.deepestFloorCleared - a.deepestFloorCleared
        : sort === "level"
          ? b.highestAdventurerLevel - a.highestAdventurerLevel
          : sort === "rate"
            ? (b.clearRate ?? -1) - (a.clearRate ?? -1)
            : a.controller.name.localeCompare(b.controller.name),
  );
}
export function formatDuration(ms: number | null) {
  if (ms === null) return "—";
  if (ms < 1000) return `${Math.round(ms)} ms`;
  if (ms < 60000) return `${(ms / 1000).toFixed(2)} s`;
  return `${Math.floor(ms / 60000)}m ${Math.round((ms % 60000) / 1000)}s`;
}
