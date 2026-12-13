import {
  createState,
  observe,
  step,
  stable,
  ENGINE_VERSION,
  type State,
  type Settings,
  type Action,
  type Observation,
} from "./engine.ts";
export const REPLAY_VERSION = "one-life-replay/2";
export const CONTENT_VERSION = "four-regions/2";
export const OBSERVATION_VERSION = "party-observation/2";
export const PROMPT_VERSION = "one-action-no-tools/2";
export type Outcome =
  | "success"
  | "party_wipe"
  | "invalid_action"
  | "budget_exhausted"
  | "provider_outage"
  | "provider_timeout";
export type Decision = {
  action: Action;
  usage?: { input: number; output: number };
};
export interface Adapter {
  id: string;
  decide(observation: Observation): Promise<Decision> | Decision;
}
export type Event = { turn: number; action: Action; pre: State; post: State };
export type Replay = {
  schema: string;
  engine: string;
  content: string;
  seed: string;
  seedSet: string;
  adapter: string;
  division: "unranked";
  config: Settings & {
    maxActions: number;
    maxTokens: number;
    timeoutMs: number;
  };
  events: Event[];
  outcome: Outcome;
  fault?: { action?: unknown; message: string };
  tokens: number;
};
export const ACTION_RESPONSE_SCHEMA = {
  type: "object",
  additionalProperties: false,
  required: ["action"],
  properties: {
    action: {
      type: "object",
      description:
        "Return exactly one complete object from observation.legalActions. No batches or extra fields.",
    },
  },
} as const;
/** Transport is injected; it gets no engine instance, environment handles or tools. No vendor/API spend is configured. */
export function structuredAdapter(
  id: string,
  complete: (request: {
    observation: Observation;
    schema: typeof ACTION_RESPONSE_SCHEMA;
    prompt: string;
  }) => Promise<unknown>,
): Adapter {
  return {
    id,
    async decide(observation) {
      const result = await complete({
        observation: structuredClone(observation),
        schema: ACTION_RESPONSE_SCHEMA,
        prompt:
          "Control the entire party. Choose exactly one legal action. Preserve lives. Return only structured action JSON; do not return private reasoning.",
      });
      const parsed = typeof result === "string" ? JSON.parse(result) : result;
      if (
        !parsed ||
        typeof parsed !== "object" ||
        Array.isArray(parsed) ||
        Object.keys(parsed).some((k) => k !== "action") ||
        !("action" in parsed)
      )
        throw new InvalidDecision("Malformed structured action");
      return { action: (parsed as { action: Action }).action };
    },
  };
}
export class InvalidDecision extends Error {}
class ProviderDeadline extends Error {}
export function heuristic(o: Observation): Action {
  const all = o.legalActions,
    find = (type: string, p: (a: Action) => boolean = () => true) =>
      all.find((a) => a.type === type && p(a));
  if (o.status === "town" || o.status === "returned") {
    if (o.party.length < 4 && find("recruit")) return find("recruit")!;
    if (
      o.status === "returned" &&
      o.party.some((h) => h.hp < h.maxHp || h.mana < h.maxMana) &&
      find("rest")
    )
      return find("rest")!;
    for (const item of [
      "starblade",
      "starmail",
      "steelblade",
      "runemail",
      "blade",
      "mail",
    ]) {
      const weapon = item.endsWith("blade"),
        order = weapon
          ? ["vale", "orin", "juno", "mira"]
          : ["juno", "vale", "orin", "mira"];
      const better =
        item === "blade"
          ? ["steelblade", "starblade"]
          : item === "steelblade"
            ? ["starblade"]
            : item === "mail"
              ? ["runemail", "starmail"]
              : item === "runemail"
                ? ["starmail"]
                : [];
      const target = order
        .map((id) => o.party.find((h) => h.id === id))
        .find(
          (h) =>
            h &&
            !h.gear.includes(item) &&
            !better.some((g) => h.gear.includes(g)),
        );
      if (!target) continue;
      const equip = find(
        "equip",
        (a) => a.item === item && a.actor === target.id,
      );
      if (equip) return equip;
      // Initial purse equips only the strongest weapon/front armor; later finite upgrades serve two seats.
      const held = o.party.filter((h) => h.gear.includes(item)).length;
      if (
        held < (o.status === "town" ? 1 : 2) &&
        find("buy", (a) => a.item === item)
      )
        return find("buy", (a) => a.item === item)!;
    }
    if (
      o.status === "town" &&
      o.inventory.potion === 0 &&
      find("buy", (a) => a.item === "potion")
    )
      return find("buy", (a) => a.item === "potion")!;
    if (o.status === "returned")
      return (
        find("material", (a) => a.choice === "craft") ??
        find("continue") ??
        find("finish") ??
        all[0]
      );
    return find("enter") ?? all[0];
  }
  const combat = Boolean(o.room?.enemies.length),
    hurt = [...o.party].sort((a, b) => a.hp / a.maxHp - b.hp / b.maxHp)[0];
  if (hurt && hurt.hp < hurt.maxHp * 0.65) {
    const heal = find("skill", (a) => a.target === hurt.id),
      potion = find("use", (a) => a.target === hurt.id && a.item === "potion");
    if (heal) return heal;
    if (potion) return potion;
  }
  if (combat) {
    const boss = o.room!.enemies.find((e) => e.boss);
    if (boss?.intent.startsWith("Raises")) {
      const front =
          o.floor === 10
            ? o.party.slice(-2)
            : o.floor === 15
              ? o.party
              : o.party.slice(0, 2),
        guard = find("guard", (a) => front.some((h) => h.id === a.actor));
      if (guard) return guard;
    }
    const target = [...o.room!.enemies].sort((a, b) => a.hp - b.hp)[0].id;
    return (
      find("skill", (a) => a.target === target) ??
      find("attack", (a) => a.target === target) ??
      find("guard") ??
      all[0]
    );
  }
  const mage = o.party.find(
    (h) => h.role === "arcanist" || h.role === "healer",
  );
  if (
    mage &&
    mage.mana < 3 &&
    find("use", (a) => a.item === "ether" && a.target === mage.id)
  )
    return find("use", (a) => a.item === "ether" && a.target === mage.id)!;
  if (find("return")) return find("return")!;
  if (find("descend")) return find("descend")!;
  const visited = new Set(o.knownRooms.map((r) => r.id));
  const unexplored = find("move", (a) => !visited.has(a.room!));
  if (unexplored) return unexplored;
  // Breadth-first search over observed room connections only; no hidden map access.
  const queue = [{ id: o.room!.id, path: [] as string[] }],
    seen = new Set<string>();
  while (queue.length) {
    const x = queue.shift()!;
    if (seen.has(x.id)) continue;
    seen.add(x.id);
    const r = o.knownRooms.find((r) => r.id === x.id);
    if (!r) continue;
    if (x.path.length && r.exits.some((id) => !visited.has(id)))
      return find("move", (a) => a.room === x.path[0])!;
    for (const id of r.exits) queue.push({ id, path: [...x.path, id] });
  }
  return all[0];
}
export const heuristicAdapter: Adapter = {
  id: "offline-heuristic/2-unranked",
  decide: (o) => ({ action: heuristic(o) }),
};
export function randomAdapter(seed: number): Adapter {
  let n = seed;
  return {
    id: "random-legal/2-unranked",
    decide: (o) => {
      n = (Math.imul(n, 1664525) + 1013904223) >>> 0;
      return { action: o.legalActions[n % o.legalActions.length] };
    },
  };
}
export function scriptedAdapter(actions: Action[]): Adapter {
  let i = 0;
  return {
    id: "scripted/2-unranked",
    decide: () => ({ action: structuredClone(actions[i++]) }),
  };
}
export async function runTrial(
  seed: string,
  adapter: Adapter = heuristicAdapter,
  options: Partial<Replay["config"]> = {},
): Promise<Replay> {
  const config = {
    maxActions: 500,
    maxTokens: 100000,
    timeoutMs: 10000,
    totalFloors: 5 as const,
    difficulty: "standard" as const,
    ...options,
  };
  if (
    ![config.maxActions, config.maxTokens, config.timeoutMs].every(
      (n) => Number.isInteger(n) && n > 0,
    )
  )
    throw new Error("Invalid trial budget");
  let state = createState(seed, config);
  const events: Event[] = [];
  let tokens = 0,
    outcome: Outcome = "budget_exhausted",
    fault: Replay["fault"];
  while (events.length < config.maxActions) {
    if (state.status === "complete" || state.status === "dead") {
      outcome = state.status === "complete" ? "success" : "party_wipe";
      break;
    }
    let decision: Decision;
    let timer: ReturnType<typeof setTimeout> | undefined;
    try {
      decision = await Promise.race([
        Promise.resolve().then(() => adapter.decide(observe(state))),
        new Promise<never>((_, reject) => {
          timer = setTimeout(
            () => reject(new ProviderDeadline("Provider deadline exceeded")),
            config.timeoutMs,
          );
        }),
      ]);
    } catch (error) {
      outcome =
        error instanceof InvalidDecision || error instanceof SyntaxError
          ? "invalid_action"
          : error instanceof ProviderDeadline
            ? "provider_timeout"
            : "provider_outage";
      fault = {
        message: error instanceof Error ? error.message : "Adapter failed",
      };
      break;
    } finally {
      clearTimeout(timer);
    }
    if (
      !decision ||
      typeof decision !== "object" ||
      Array.isArray(decision) ||
      !("action" in decision)
    ) {
      outcome = "invalid_action";
      fault = { message: "Malformed adapter decision" };
      break;
    }
    if (decision.usage) {
      const values = Object.values(decision.usage);
      if (values.some((n) => !Number.isInteger(n) || n < 0)) {
        outcome = "invalid_action";
        fault = { message: "Invalid usage accounting" };
        break;
      }
      tokens += decision.usage.input + decision.usage.output;
    }
    if (tokens > config.maxTokens) {
      outcome = "budget_exhausted";
      break;
    }
    try {
      const post = step(state, decision.action);
      events.push({
        turn: post.turn,
        action: structuredClone(decision.action),
        pre: state,
        post,
      });
      state = post;
    } catch {
      outcome = "invalid_action";
      fault = {
        action: decision.action ?? null,
        message: "Invalid action for this observation",
      };
      break;
    }
  }
  if (state.status === "complete") outcome = "success";
  if (state.status === "dead") outcome = "party_wipe";
  return {
    schema: REPLAY_VERSION,
    engine: ENGINE_VERSION,
    content: CONTENT_VERSION,
    seed,
    seedSet: "public-dev-v1",
    adapter: adapter.id,
    division: "unranked",
    config,
    events,
    outcome,
    ...(fault ? { fault } : {}),
    tokens,
  };
}
export function summary(state: State, outcome: Outcome) {
  const cleared = state.floorsCleared,
    level = Math.max(
      1,
      ...state.roster
        .filter((h) => state.recruited.includes(h.id))
        .map((h) => h.level),
    );
  return {
    outcome,
    depth: state.floor,
    floorsCleared: cleared,
    level,
    survivors: state.active.filter((id) => !state.dead.includes(id)).length,
    turns: state.turn,
    conquest: outcome === "success",
    reward: [
      "provider_outage",
      "provider_timeout",
      "invalid_action",
      "budget_exhausted",
    ].includes(outcome)
      ? 0
      : cleared / state.totalFloors,
  };
}
/** Expected seed/config come from the trusted scenario, never from an agent submission. */
export function verifyReplay(
  replay: Replay,
  expectedSeed: string,
  expectedConfig: Replay["config"] = {
    maxActions: 500,
    maxTokens: 100000,
    timeoutMs: 10000,
    totalFloors: 5 as const,
    difficulty: "standard" as const,
  },
) {
  const keys = [
    "schema",
    "engine",
    "content",
    "seed",
    "seedSet",
    "adapter",
    "division",
    "config",
    "events",
    "outcome",
    "fault",
    "tokens",
  ];
  if (
    !replay ||
    Object.keys(replay).some((k) => !keys.includes(k)) ||
    replay.schema !== REPLAY_VERSION ||
    replay.engine !== ENGINE_VERSION ||
    replay.content !== CONTENT_VERSION ||
    replay.seed !== expectedSeed ||
    replay.seedSet !== "public-dev-v1" ||
    replay.division !== "unranked" ||
    stable(replay.config) !== stable(expectedConfig) ||
    !Array.isArray(replay.events) ||
    replay.events.length > expectedConfig.maxActions
  )
    throw new Error("Replay manifest mismatch");
  let state = createState(expectedSeed, expectedConfig);
  for (const event of replay.events) {
    if (stable(state) !== stable(event.pre) || event.turn !== state.turn + 1)
      throw new Error("Pre-state or event order mismatch");
    const next = step(state, event.action);
    if (stable(next) !== stable(event.post))
      throw new Error("Forged post-state");
    state = next;
  }
  const terminal =
    state.status === "complete"
      ? "success"
      : state.status === "dead"
        ? "party_wipe"
        : null;
  if (terminal && replay.outcome !== terminal)
    throw new Error("Terminal outcome mismatch");
  if (
    !terminal &&
    ![
      "provider_outage",
      "provider_timeout",
      "invalid_action",
      "budget_exhausted",
    ].includes(replay.outcome)
  )
    throw new Error("Unproven outcome");
  if (!Number.isInteger(replay.tokens) || replay.tokens < 0)
    throw new Error("Invalid token accounting");
  if (
    replay.outcome === "budget_exhausted" &&
    replay.events.length < expectedConfig.maxActions &&
    replay.tokens <= expectedConfig.maxTokens
  )
    throw new Error("Unproven budget exhaustion");
  if (
    replay.outcome === "invalid_action" &&
    replay.fault?.action !== undefined
  ) {
    let invalid = false;
    try {
      step(state, replay.fault.action);
    } catch {
      invalid = true;
    }
    if (!invalid) throw new Error("Valid action misreported as invalid");
  }
  return { state, summary: summary(state, replay.outcome) };
}
export function publicReplay(replay: Replay) {
  const verified = verifyReplay(replay, replay.seed, replay.config);
  return {
    schema: "one-life-public/2",
    engine: replay.engine,
    content: replay.content,
    adapter: replay.adapter,
    division: replay.division,
    seedSet: replay.seedSet,
    summary: verified.summary,
    initial: observe(createState(replay.seed, replay.config)),
    events: replay.events.map((e) => ({
      turn: e.turn,
      action: e.action,
      observation: observe(e.post),
    })),
  };
}
export type PublicReplay = ReturnType<typeof publicReplay>;
